import { accessCodeValueSchema } from "@/lib/validators/resource";
import { prisma } from "@/server/db/prisma";

export const INVALID_ACCESS_CODE =
  "El código no es válido o ya no está activo.";

export type RedeemTxResult =
  | { ok: true; resourceId: string; resourceTitle: string }
  | { ok: false; message: string };

/**
 * Canje de un código de acceso: valida el código, descuenta un uso de forma
 * atómica y habilita el recurso para el usuario. Sin sesión ni límite de
 * intentos: eso lo resuelve la acción que lo llama.
 */
export async function redeemAccessCodeForUser(
  userId: string,
  rawCode: unknown,
): Promise<RedeemTxResult> {
  const parsed = accessCodeValueSchema.safeParse(
    typeof rawCode === "string" ? rawCode.replace(/\s+/g, "") : rawCode,
  );
  if (!parsed.success) return { ok: false, message: INVALID_ACCESS_CODE };
  const code = parsed.data;

  return prisma.$transaction(async (tx): Promise<RedeemTxResult> => {
    const row = await tx.resourceAccessCode.findUnique({
      where: { code },
      include: {
        resource: { select: { id: true, title: true, isPublished: true } },
      },
    });
    if (!row || !row.active || !row.resource.isPublished) {
      return { ok: false, message: INVALID_ACCESS_CODE };
    }
    if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) {
      return { ok: false, message: "Este código ya venció." };
    }

    const existing = await tx.resourcePurchase.findUnique({
      where: { userId_resourceId: { userId, resourceId: row.resourceId } },
      select: { status: true },
    });
    if (existing?.status === "GRANTED") {
      return { ok: false, message: `Ya tenés acceso a «${row.resource.title}».` };
    }

    // Descuenta un uso solo si quedan: atómico frente a canjes simultáneos.
    const claimed = await tx.$executeRaw`
      UPDATE "ResourceAccessCode"
      SET "usedCount" = "usedCount" + 1
      WHERE "id" = ${row.id}
        AND "active" = true
        AND ("maxUses" IS NULL OR "usedCount" < "maxUses")
        AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
    `;
    if (claimed === 0) {
      return { ok: false, message: "Este código ya alcanzó su límite de usos." };
    }

    const now = new Date();
    await tx.resourcePurchase.upsert({
      where: { userId_resourceId: { userId, resourceId: row.resourceId } },
      create: {
        userId,
        resourceId: row.resourceId,
        pricePaid: 0,
        status: "GRANTED",
        grantedAt: now,
        adminNote: `Código ${row.code}`,
        accessCodeId: row.id,
      },
      update: {
        status: "GRANTED",
        grantedAt: now,
        pricePaid: 0,
        adminNote: `Código ${row.code}`,
        accessCodeId: row.id,
        inboxTrashedAt: null,
        inboxDismissedAt: null,
      },
    });

    // Si lo tenía en el carrito, ya no hace falta.
    await tx.cartItem.deleteMany({
      where: { userId, resourceId: row.resourceId },
    });

    return {
      ok: true,
      resourceId: row.resourceId,
      resourceTitle: row.resource.title,
    };
  });
}
