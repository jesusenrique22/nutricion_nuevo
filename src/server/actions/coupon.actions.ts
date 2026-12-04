"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/security/auth-guards";
import { auth } from "@/lib/auth";
import {
  clampPercentOff,
  expiresAtFromDuration,
  generateRandomCouponCode,
  hasRedemptionsRemaining,
  isCouponDuration,
  isValidCouponCodeFormat,
  normalizeCouponCode,
  parseMaxRedemptionsInput,
  type CouponDuration,
} from "@/lib/coupons";
import {
  describeCouponScope,
  isCouponScope,
  type CouponScope,
} from "@/lib/coupon-scope";
import { prisma } from "@/server/db/prisma";
import {
  consultationNamesById,
  resolveCouponForCart,
  scopeRuleOf,
  type AppliedCouponDTO,
} from "@/server/services/coupon.service";
import { formatActionError } from "@/lib/db-errors";

export type { AppliedCouponDTO } from "@/server/services/coupon.service";

export type CouponActionResult =
  | { ok: true }
  | { ok: false; message: string };

export type AdminCouponDTO = {
  id: string;
  code: string;
  percentOff: number;
  duration: CouponDuration;
  maxRedemptions: number | null;
  scope: CouponScope;
  consultationTypeIds: string[];
  /** "Toda la web", "Todas las consultas" o los nombres de los servicios. */
  scopeLabel: string;
  startsAt: string;
  expiresAt: string | null;
  active: boolean;
  redemptionCount: number;
  createdAt: string;
  isExpired: boolean;
  isExhausted: boolean;
};

/**
 * Valida el alcance elegido en el admin. Con "solo algunos servicios" exige al
 * menos uno, y descarta ids que no existen.
 */
async function parseScopeInput(input: {
  scope?: string;
  consultationTypeIds?: string[];
}): Promise<
  | { ok: true; scope: CouponScope; consultationTypeIds: string[] }
  | { ok: false; message: string }
> {
  const scope = input.scope ?? "ALL_CONSULTATIONS";
  if (!isCouponScope(scope)) {
    return { ok: false, message: "Alcance del cupón no válido." };
  }
  if (scope !== "SELECTED_CONSULTATIONS") {
    return { ok: true, scope, consultationTypeIds: [] };
  }

  const requested = [...new Set(input.consultationTypeIds ?? [])];
  const existing = requested.length
    ? await prisma.consultationType.findMany({
        where: { id: { in: requested } },
        select: { id: true },
      })
    : [];
  if (existing.length === 0) {
    return {
      ok: false,
      message: "Elegí al menos un servicio al que aplique el cupón.",
    };
  }
  return {
    ok: true,
    scope,
    consultationTypeIds: existing.map((t) => t.id),
  };
}

function toAdminDto(
  row: {
  id: string;
  code: string;
  percentOff: number;
  duration: CouponDuration;
  maxRedemptions: number | null;
  scope: CouponScope;
  consultationTypeIds: string[];
  startsAt: Date;
  expiresAt: Date | null;
  active: boolean;
  createdAt: Date;
  _count: { redemptions: number };
  },
  consultationNames: Record<string, string>,
): AdminCouponDTO {
  const expired =
    row.expiresAt !== null && row.expiresAt.getTime() <= Date.now();
  const exhausted = !hasRedemptionsRemaining({
    maxRedemptions: row.maxRedemptions,
    redemptionCount: row._count.redemptions,
  });
  return {
    id: row.id,
    code: row.code,
    percentOff: row.percentOff,
    duration: row.duration,
    maxRedemptions: row.maxRedemptions,
    scope: row.scope,
    consultationTypeIds: row.consultationTypeIds,
    scopeLabel: describeCouponScope(scopeRuleOf(row), consultationNames),
    startsAt: row.startsAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    active: row.active,
    redemptionCount: row._count.redemptions,
    createdAt: row.createdAt.toISOString(),
    isExpired: expired,
    isExhausted: exhausted,
  };
}

export async function listCouponsAdmin(): Promise<AdminCouponDTO[]> {
  const admin = await requireAdmin();
  if (!admin) return [];

  const [rows, names] = await Promise.all([
    prisma.coupon.findMany({
      where: { active: true },
      include: { _count: { select: { redemptions: true } } },
      orderBy: { createdAt: "desc" },
    }),
    consultationNamesById(),
  ]);
  return rows.map((row) => toAdminDto(row, names));
}

export async function createCoupon(input: {
  codeMode: "custom" | "random";
  code?: string;
  percentOff: number;
  duration: string;
  maxRedemptions?: string;
  scope?: string;
  consultationTypeIds?: string[];
}): Promise<CouponActionResult & { code?: string }> {
  try {
    const admin = await requireAdmin();
    if (!admin) return { ok: false, message: "No autorizado." };

    if (!isCouponDuration(input.duration)) {
      return { ok: false, message: "Duración no válida." };
    }

    const percentOff = clampPercentOff(Number(input.percentOff));
    if (percentOff < 1 || percentOff > 100) {
      return { ok: false, message: "El descuento debe ser entre 1% y 100%." };
    }

    let code: string;
    if (input.codeMode === "random") {
      code = generateRandomCouponCode(8);
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = await prisma.coupon.findUnique({ where: { code } });
        if (!exists) break;
        code = generateRandomCouponCode(8);
      }
    } else {
      code = normalizeCouponCode(input.code ?? "");
      if (!isValidCouponCodeFormat(code)) {
        return {
          ok: false,
          message:
            "El código debe tener entre 3 y 32 caracteres (letras, números, - o _).",
        };
      }
    }

    const maxParsed = parseMaxRedemptionsInput(input.maxRedemptions ?? "");
    if (maxParsed === "invalid") {
      return {
        ok: false,
        message:
          "El límite de canjes debe ser un número entero mayor a 0, o dejalo vacío para ilimitado.",
      };
    }

    const scopeParsed = await parseScopeInput(input);
    if (!scopeParsed.ok) return scopeParsed;

    const startsAt = new Date();
    const expiresAt = expiresAtFromDuration(input.duration, startsAt);

    try {
      await prisma.coupon.create({
        data: {
          code,
          percentOff,
          duration: input.duration,
          maxRedemptions: maxParsed,
          scope: scopeParsed.scope,
          consultationTypeIds: scopeParsed.consultationTypeIds,
          startsAt,
          expiresAt,
          active: true,
          createdById: admin.user.id,
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        return {
          ok: false,
          message: "Ese código ya existe. Probá con otro.",
        };
      }
      throw err;
    }

    revalidatePath("/dashboard/admin/cupones");
    return { ok: true, code };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

export async function updateCouponMaxRedemptions(input: {
  couponId: string;
  maxRedemptions: string;
}): Promise<CouponActionResult> {
  try {
    const admin = await requireAdmin();
    if (!admin) return { ok: false, message: "No autorizado." };

    const parsed = parseMaxRedemptionsInput(input.maxRedemptions);
    if (parsed === "invalid") {
      return {
        ok: false,
        message:
          "El límite de canjes debe ser un número entero mayor a 0, o dejalo vacío para ilimitado.",
      };
    }

    const coupon = await prisma.coupon.findUnique({
      where: { id: input.couponId },
      include: { _count: { select: { redemptions: true } } },
    });
    if (!coupon || !coupon.active) {
      return { ok: false, message: "Cupón no encontrado." };
    }

    if (
      parsed !== null &&
      parsed < coupon._count.redemptions
    ) {
      return {
        ok: false,
        message: `No podés bajar el límite por debajo de los canjes actuales (${coupon._count.redemptions}).`,
      };
    }

    await prisma.coupon.update({
      where: { id: input.couponId },
      data: { maxRedemptions: parsed },
    });

    revalidatePath("/dashboard/admin/cupones");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

/** Cambia a qué aplica un cupón ya creado. No toca pedidos ya hechos. */
export async function updateCouponScope(input: {
  couponId: string;
  scope: string;
  consultationTypeIds?: string[];
}): Promise<CouponActionResult> {
  try {
    const admin = await requireAdmin();
    if (!admin) return { ok: false, message: "No autorizado." };

    const scopeParsed = await parseScopeInput(input);
    if (!scopeParsed.ok) return scopeParsed;

    const coupon = await prisma.coupon.findUnique({
      where: { id: input.couponId },
      select: { active: true },
    });
    if (!coupon || !coupon.active) {
      return { ok: false, message: "Cupón no encontrado." };
    }

    await prisma.coupon.update({
      where: { id: input.couponId },
      data: {
        scope: scopeParsed.scope,
        consultationTypeIds: scopeParsed.consultationTypeIds,
      },
    });

    revalidatePath("/dashboard/admin/cupones");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

export async function deleteCoupon(couponId: string): Promise<CouponActionResult> {
  try {
    const admin = await requireAdmin();
    if (!admin) return { ok: false, message: "No autorizado." };

    const coupon = await prisma.coupon.findUnique({ where: { id: couponId } });
    if (!coupon) return { ok: false, message: "Cupón no encontrado." };

    // Soft-delete: deja de poder usarse; mantiene historial de canjes.
    await prisma.coupon.update({
      where: { id: couponId },
      data: { active: false },
    });

    revalidatePath("/dashboard/admin/cupones");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

/** Valida un cupón para el paciente actual (preview en carrito). */
export async function validateCouponForCart(
  rawCode: string,
): Promise<
  | { ok: true; coupon: AppliedCouponDTO }
  | { ok: false; message: string }
> {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "PATIENT") {
      return { ok: false, message: "No autorizado." };
    }
    return await resolveCouponForCart(session.user.id, rawCode);
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}
