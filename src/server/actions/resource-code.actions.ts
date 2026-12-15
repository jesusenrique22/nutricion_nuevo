"use server";

import { randomInt } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { clinicDateTimeToUtc } from "@/lib/clinic-timezone";
import { formatActionError } from "@/lib/db-errors";
import { limitAccessCodeByKey } from "@/lib/ratelimit";
import { createAccessCodeSchema } from "@/lib/validators/resource";
import { prisma } from "@/server/db/prisma";
import { syncUser } from "@/server/realtime/sync";
import { createNotification } from "@/server/services/notification.service";
import {
  redeemAccessCodeForUser,
  type RedeemTxResult,
} from "@/server/services/resource-code.service";

export type AccessCodeDTO = {
  id: string;
  code: string;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
  /** Quiénes lo canjearon (los más recientes primero). */
  redeemedBy: { name: string; email: string; at: string }[];
};

export type CodeActionResult =
  | { ok: true }
  | { ok: false; message: string };

export type RedeemResult = RedeemTxResult;

async function requireAdmin() {
  const session = await auth();
  return session?.user?.role === "ADMIN" ? session : null;
}

function revalidateCodePaths() {
  revalidatePath("/dashboard/admin/resources");
  revalidatePath("/dashboard/patient/library");
  revalidatePath("/dashboard/admin/patients");
}

// Sin 0/O ni 1/I/L: se dictan y copian sin confusiones.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `ANT-${out}`;
}

// ── Admin ────────────────────────────────────────────────────────────────────

export async function listResourceAccessCodes(
  resourceId: string,
): Promise<AccessCodeDTO[]> {
  if (!(await requireAdmin())) return [];

  const codes = await prisma.resourceAccessCode.findMany({
    where: { resourceId },
    orderBy: { createdAt: "desc" },
    include: {
      purchases: {
        where: { status: "GRANTED" },
        orderBy: { grantedAt: "desc" },
        take: 50,
        select: {
          grantedAt: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });

  return codes.map((c) => ({
    id: c.id,
    code: c.code,
    maxUses: c.maxUses,
    usedCount: c.usedCount,
    expiresAt: c.expiresAt?.toISOString() ?? null,
    active: c.active,
    createdAt: c.createdAt.toISOString(),
    redeemedBy: c.purchases.map((p) => ({
      name: p.user.name,
      email: p.user.email,
      at: (p.grantedAt ?? p.createdAt).toISOString(),
    })),
  }));
}

export async function createResourceAccessCode(
  input: unknown,
): Promise<CodeActionResult> {
  if (!(await requireAdmin())) return { ok: false, message: "No autorizado." };

  const parsed = createAccessCodeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Datos inválidos.",
    };
  }

  const resource = await prisma.resource.findUnique({
    where: { id: parsed.data.resourceId },
    select: { id: true },
  });
  if (!resource) return { ok: false, message: "Recurso no encontrado." };

  const expiresAt = parsed.data.expiresOn
    ? clinicDateTimeToUtc(parsed.data.expiresOn, "23:59")
    : null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return { ok: false, message: "La fecha de vencimiento ya pasó." };
  }

  const custom = parsed.data.code || null;
  // Un código elegido a mano que ya existe es un error; uno al azar se reintenta.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = custom ?? randomCode();
    try {
      await prisma.resourceAccessCode.create({
        data: {
          code,
          resourceId: resource.id,
          maxUses: parsed.data.maxUses ?? null,
          expiresAt,
        },
      });
      revalidateCodePaths();
      return { ok: true };
    } catch (err) {
      const duplicate =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002";
      if (duplicate && !custom) continue;
      if (duplicate) {
        return { ok: false, message: `El código «${code}» ya existe. Elegí otro.` };
      }
      console.error("[createResourceAccessCode]", err);
      return {
        ok: false,
        message: formatActionError(err, "No se pudo crear el código."),
      };
    }
  }
  return { ok: false, message: "No se pudo generar un código. Probá de nuevo." };
}

export async function setResourceAccessCodeActive(
  id: string,
  active: boolean,
): Promise<CodeActionResult> {
  if (!(await requireAdmin())) return { ok: false, message: "No autorizado." };
  try {
    await prisma.resourceAccessCode.update({ where: { id }, data: { active } });
    revalidateCodePaths();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: formatActionError(err, "No se pudo actualizar el código."),
    };
  }
}

/** Borra el código. Quien ya lo canjeó conserva el acceso. */
export async function deleteResourceAccessCode(
  id: string,
): Promise<CodeActionResult> {
  if (!(await requireAdmin())) return { ok: false, message: "No autorizado." };
  try {
    await prisma.resourceAccessCode.delete({ where: { id } });
    revalidateCodePaths();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: formatActionError(err, "No se pudo borrar el código."),
    };
  }
}

// ── Paciente ─────────────────────────────────────────────────────────────────

export async function redeemResourceAccessCode(
  rawCode: unknown,
): Promise<RedeemResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "PATIENT") {
    return { ok: false, message: "Iniciá sesión para canjear un código." };
  }
  const userId = session.user.id;

  // Límite de intentos por cuenta y por conexión: evita adivinar códigos.
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown-ip";
  const [byUser, byIp] = await Promise.all([
    limitAccessCodeByKey(`user:${userId}`),
    limitAccessCodeByKey(`ip:${ip}`),
  ]);
  if (!byUser.success || !byIp.success) {
    return {
      ok: false,
      message: "Demasiados intentos. Esperá unos minutos y probá de nuevo.",
    };
  }

  let result: RedeemTxResult;
  try {
    result = await redeemAccessCodeForUser(userId, rawCode);
  } catch (err) {
    console.error("[redeemResourceAccessCode]", err);
    return {
      ok: false,
      message: formatActionError(err, "No se pudo canjear el código."),
    };
  }

  if (!result.ok) return result;

  try {
    await createNotification({
      recipientId: userId,
      type: "RESOURCE_UNLOCKED",
      title: "Recurso desbloqueado",
      body: `Tu acceso a «${result.resourceTitle}» ya está activo.`,
      payload: {
        resourceId: result.resourceId,
        deepLink: `/dashboard/patient/library/${result.resourceId}`,
      },
    });
    await syncUser(userId, "notifications", { action: "created" });
  } catch (err) {
    console.error("[redeemResourceAccessCode:notify]", err);
  }

  revalidateCodePaths();
  revalidatePath("/dashboard/patient/cart");
  return result;
}
