import {
  hasRedemptionsRemaining,
  isCouponCurrentlyValid,
  normalizeCouponCode,
} from "@/lib/coupons";
import {
  couponAppliesToItem,
  couponNotApplicableMessage,
  describeCouponScope,
  type CouponScope,
  type CouponScopeRule,
} from "@/lib/coupon-scope";
import { prisma } from "@/server/db/prisma";

/*
 * Lógica de canje de cupones que usa el checkout. Vive fuera de los archivos
 * "use server" a propósito: recibe un userId, así que no debe quedar expuesta
 * como acción llamable desde el navegador.
 */

export type AppliedCouponDTO = {
  id: string;
  code: string;
  percentOff: number;
  scope: CouponScope;
  consultationTypeIds: string[];
  scopeLabel: string;
};

/** Nombres de servicios por id, para describir el alcance de un cupón. */
export async function consultationNamesById(): Promise<Record<string, string>> {
  const types = await prisma.consultationType.findMany({
    select: { id: true, name: true },
  });
  return Object.fromEntries(types.map((t) => [t.id, t.name]));
}

export function scopeRuleOf(row: {
  scope: CouponScope;
  consultationTypeIds: string[];
}): CouponScopeRule {
  return { scope: row.scope, consultationTypeIds: row.consultationTypeIds };
}

/**
 * Valida un código contra el carrito actual del paciente: vigencia, límite de
 * usos, que no lo haya usado antes y que aplique a algo de lo que está
 * comprando. Lo usan la vista previa del carrito y el checkout.
 */
export async function resolveCouponForCart(
  userId: string,
  rawCode: string,
): Promise<
  | { ok: true; coupon: AppliedCouponDTO }
  | { ok: false; message: string }
> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return { ok: false, message: "Ingresá un código de cupón." };

  const coupon = await prisma.coupon.findUnique({
    where: { code },
    include: { _count: { select: { redemptions: true } } },
  });
  if (!coupon || !isCouponCurrentlyValid(coupon)) {
    return { ok: false, message: "Cupón inválido o vencido." };
  }

  if (
    !hasRedemptionsRemaining({
      maxRedemptions: coupon.maxRedemptions,
      redemptionCount: coupon._count.redemptions,
    })
  ) {
    return { ok: false, message: "Este cupón ya alcanzó el límite de usos." };
  }

  const already = await prisma.couponRedemption.findUnique({
    where: { couponId_userId: { couponId: coupon.id, userId } },
  });
  if (already) {
    return { ok: false, message: "Ya usaste este cupón." };
  }

  const rule = scopeRuleOf(coupon);
  const [cartItems, names] = await Promise.all([
    prisma.cartItem.findMany({
      where: { userId },
      select: { type: true, consultationTypeId: true },
    }),
    consultationNamesById(),
  ]);
  if (!cartItems.some((item) => couponAppliesToItem(rule, item))) {
    return { ok: false, message: couponNotApplicableMessage(rule, names) };
  }

  return {
    ok: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      percentOff: coupon.percentOff,
      scope: coupon.scope,
      consultationTypeIds: coupon.consultationTypeIds,
      scopeLabel: describeCouponScope(rule, names),
    },
  };
}

/** Uso interno en checkout: valida y devuelve el cupón listo para aplicar. */
export async function resolveCouponForCheckout(params: {
  userId: string;
  rawCode: string | undefined;
}): Promise<
  | { ok: true; coupon: AppliedCouponDTO }
  | { ok: true; coupon: null }
  | { ok: false; message: string }
> {
  const raw = params.rawCode?.trim();
  if (!raw) return { ok: true, coupon: null };
  return resolveCouponForCart(params.userId, raw);
}

export async function recordCouponRedemption(params: {
  couponId: string;
  userId: string;
  percentOff: number;
}) {
  await prisma.couponRedemption.create({
    data: {
      couponId: params.couponId,
      userId: params.userId,
      percentOff: params.percentOff,
    },
  });
}
