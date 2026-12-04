/**
 * A qué ítems del carrito aplica un cupón. Sin I/O: lo usan el carrito (para
 * mostrar el precio) y el checkout del servidor (para cobrarlo), así los dos
 * calculan exactamente lo mismo.
 */

export type CouponScope =
  | "ALL_SITE"
  | "ALL_CONSULTATIONS"
  | "SELECTED_CONSULTATIONS";

export type CouponScopeRule = {
  scope: CouponScope;
  /** Solo cuenta cuando scope = SELECTED_CONSULTATIONS. */
  consultationTypeIds: string[];
};

export type CouponCartItemType =
  | "APPOINTMENT"
  | "APPOINTMENT_REMAINDER"
  | "RESOURCE"
  | "PRODUCT";

export const COUPON_SCOPE_OPTIONS: {
  value: CouponScope;
  label: string;
  hint: string;
}[] = [
  {
    value: "ALL_SITE",
    label: "Toda la web",
    hint: "Consultas, recursos y productos.",
  },
  {
    value: "ALL_CONSULTATIONS",
    label: "Todas las consultas",
    hint: "Cualquier servicio de consulta. Recursos y productos van a precio completo.",
  },
  {
    value: "SELECTED_CONSULTATIONS",
    label: "Solo algunos servicios",
    hint: "Elegís a qué consultas aplica.",
  },
];

export function isCouponScope(value: unknown): value is CouponScope {
  return COUPON_SCOPE_OPTIONS.some((o) => o.value === value);
}

/**
 * El saldo de una cita ya agendada nunca lleva cupón: el descuento de una
 * consulta se aplica al reservarla, así no se pueden sumar dos cupones sobre
 * la misma cita.
 */
export function couponAppliesToItem(
  rule: CouponScopeRule,
  item: { type: CouponCartItemType; consultationTypeId?: string | null },
): boolean {
  switch (item.type) {
    case "APPOINTMENT":
      if (rule.scope === "SELECTED_CONSULTATIONS") {
        return (
          !!item.consultationTypeId &&
          rule.consultationTypeIds.includes(item.consultationTypeId)
        );
      }
      return true;
    case "RESOURCE":
    case "PRODUCT":
      return rule.scope === "ALL_SITE";
    default:
      return false;
  }
}

/** Texto corto para el admin y el carrito: "Toda la web", "Consulta X y Consulta Y"… */
export function describeCouponScope(
  rule: CouponScopeRule,
  consultationNames: Record<string, string>,
): string {
  if (rule.scope === "ALL_SITE") return "Toda la web";
  if (rule.scope === "ALL_CONSULTATIONS") return "Todas las consultas";
  const names = rule.consultationTypeIds
    .map((id) => consultationNames[id])
    .filter(Boolean);
  if (names.length === 0) return "Ningún servicio disponible";
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/** Mensaje cuando el carrito no tiene nada a lo que el cupón aplique. */
export function couponNotApplicableMessage(
  rule: CouponScopeRule,
  consultationNames: Record<string, string>,
): string {
  if (rule.scope === "SELECTED_CONSULTATIONS") {
    return `Este cupón es solo para: ${describeCouponScope(rule, consultationNames)}. No hay ninguno de esos servicios en tu carrito.`;
  }
  if (rule.scope === "ALL_CONSULTATIONS") {
    return "Este cupón es solo para consultas. Agregá una cita al carrito para usarlo.";
  }
  return "Este cupón no aplica al saldo de citas ya agendadas.";
}
