"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CartLineItem,
  cartItemsTotal,
} from "@/components/cart/cart-line-item";
import { PaymentMethodsCard } from "@/components/cart/payment-methods-card";
import { useDisplayPrice } from "@/components/currency/display-price";
import { formatMoney } from "@/lib/currency/format";
import { normalizeCouponCode } from "@/lib/coupons";
import { couponAppliesToItem } from "@/lib/coupon-scope";
import { submitCart, type CartItemDTO } from "@/server/actions/cart.actions";
import {
  validateCouponForCart,
  type AppliedCouponDTO,
} from "@/server/actions/coupon.actions";
import type { PaymentCheckoutPolicy } from "@/types/payment-checkout-policy";
import type { PaymentMethodId } from "@/lib/payment-methods";

function groupItems(items: CartItemDTO[]) {
  const products = items.filter((i) => i.type === "PRODUCT");
  const resources = items.filter((i) => i.type === "RESOURCE");
  const appointments = items.filter((i) => i.type === "APPOINTMENT");
  const remainderAppointments = items.filter(
    (i) => i.type === "APPOINTMENT_REMAINDER",
  );
  return { products, resources, appointments, remainderAppointments };
}

function CartSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-foreground">
        {title}{" "}
        <span className="font-normal text-foreground/45">({count})</span>
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function PatientCartPanel({
  items,
  checkoutPolicy,
}: {
  items: CartItemDTO[];
  checkoutPolicy: PaymentCheckoutPolicy;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appointmentAdded = searchParams.get("cita") === "agregada";
  const remainderAdded = searchParams.get("saldo") === "agregado";
  const { convert, displayCurrency } = useDisplayPrice();
  const [isPending, startTransition] = useTransition();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId | null>(
    null,
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [proofUrls, setProofUrls] = useState<string[]>([]);
  const [paymentNote, setPaymentNote] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponDTO | null>(
    null,
  );
  const [couponError, setCouponError] = useState<string | null>(null);

  const grouped = useMemo(() => groupItems(items), [items]);

  const hasPaidItems = useMemo(
    () => items.some((i) => i.price && Number(i.price) > 0),
    [items],
  );

  const couponForTotals = useMemo(
    () =>
      appliedCoupon
        ? {
            percentOff: appliedCoupon.percentOff,
            rule: {
              scope: appliedCoupon.scope,
              consultationTypeIds: appliedCoupon.consultationTypeIds,
            },
          }
        : null,
    [appliedCoupon],
  );

  const totals = useMemo(
    () => cartItemsTotal(items, convert, displayCurrency, couponForTotals),
    [items, convert, displayCurrency, couponForTotals],
  );

  // Si se quita del carrito lo último a lo que aplicaba el cupón, se quita el cupón.
  const couponStillApplies =
    !couponForTotals ||
    items.some((item) => couponAppliesToItem(couponForTotals.rule, item));

  useEffect(() => {
    if (!couponStillApplies) {
      setAppliedCoupon(null);
      setCouponInput("");
    }
  }, [couponStillApplies]);

  // Un cupón al 100% puede dejar el pedido en cero: entonces no se pide pago.
  const needsPaymentFields = hasPaidItems && totals.rawSum > 0.004;

  const appointmentTotalHint = useMemo(() => {
    const splitAppts = items.filter(
      (i) =>
        (i.type === "APPOINTMENT" || i.type === "APPOINTMENT_REMAINDER") &&
        i.fullPrice,
    );
    if (splitAppts.length === 0) return undefined;

    const hasRemainder = splitAppts.some(
      (i) => i.type === "APPOINTMENT_REMAINDER",
    );
    const hasAdvance = splitAppts.some((i) => i.type === "APPOINTMENT");

    if (hasRemainder) {
      return "Saldo de cita (cuota 2). Se muestra lo ya abonado y lo que falta pagar. Solo podés confirmar el día de la consulta, dentro del horario agendado.";
    }

    let fullSum = 0;
    let discounted = 0;
    for (const item of splitAppts) {
      const full = convert(
        Number(item.fullPrice),
        item.currency === "USD" ? "USD" : "ARS",
      );
      const itemPct =
        couponForTotals && couponAppliesToItem(couponForTotals.rule, item)
          ? couponForTotals.percentOff
          : 0;
      fullSum += full;
      discounted += itemPct > 0 ? Math.round(full * (100 - itemPct)) / 100 : full;
    }
    const totalLabel = formatMoney(discounted, displayCurrency);
    if (discounted < fullSum) {
      const origLabel = formatMoney(fullSum, displayCurrency);
      const savingsLabel = formatMoney(fullSum - discounted, displayCurrency);
      return `Total de la cita con cupón: ${totalLabel} (antes ${origLabel} · ahorro de ${savingsLabel}). El descuento se resta del saldo final (si es mayor que el saldo, también del adelanto).`;
    }
    if (hasAdvance) {
      return `Total de la cita: ${totalLabel} · acá pagás solo la cuota de adelanto`;
    }
    return undefined;
  }, [items, convert, displayCurrency, couponForTotals]);

  const missingFields = useMemo(() => {
    if (!needsPaymentFields) return [];
    const missing: string[] = [];
    if (!paymentMethod) missing.push("modo de pago");
    if (checkoutPolicy.referenceRequired && !paymentReference.trim()) {
      missing.push(checkoutPolicy.referenceLabel.toLowerCase());
    }
    return missing;
  }, [
    needsPaymentFields,
    paymentMethod,
    paymentReference,
    checkoutPolicy.referenceRequired,
    checkoutPolicy.referenceLabel,
  ]);

  const isCheckoutComplete = missingFields.length === 0;

  useEffect(() => {
    if (items.length > 0 && (appointmentAdded || remainderAdded)) {
      setCheckoutOpen(true);
    }
  }, [items.length, appointmentAdded, remainderAdded]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-foreground/15 bg-muted/20 px-6 py-14 text-center">
        <p className="text-base font-semibold text-foreground/70">
          Tu carrito está vacío
        </p>
        <p className="mt-2 text-sm text-foreground/50">
          {appointmentAdded || remainderAdded
            ? "Tu cita se agregó pero no pudimos cargar el carrito. Recargá la página o volvé a agendar la cita."
            : "Explorá productos, recursos o agendá una cita para empezar tu pedido."}
        </p>
        {(appointmentAdded || remainderAdded) && (
          <button
            type="button"
            onClick={() => router.refresh()}
            className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Recargar carrito
          </button>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard/patient/products"
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Ver productos
          </Link>
          <Link
            href="/dashboard/patient/appointments"
            className="rounded-full border border-foreground/15 px-5 py-2 text-sm font-semibold hover:bg-muted/50"
          >
            Agendar cita
          </Link>
          <Link
            href="/dashboard/patient/cart/historial"
            className="rounded-full border border-foreground/15 px-5 py-2 text-sm font-semibold hover:bg-muted/50"
          >
            Historial de compras
          </Link>
        </div>
      </div>
    );
  }

  function resetCheckoutForm() {
    setPaymentMethod(null);
    setPaymentReference("");
    setProofUrls([]);
    setPaymentNote("");
    setSubmitError(null);
  }

  function handleConfirmPurchase() {
    setSubmitError(null);

    if (needsPaymentFields && missingFields.length > 0) {
      setSubmitError(`Falta completar: ${missingFields.join(", ")}.`);
      return;
    }

    startTransition(async () => {
      try {
        const res = await submitCart({
          paymentMethod: paymentMethod ?? undefined,
          paymentReference: paymentReference.trim() || undefined,
          paymentProofUrls: proofUrls.length > 0 ? proofUrls : undefined,
          paymentNote: paymentNote.trim() || undefined,
          couponCode: appliedCoupon?.code,
        });
        if (res.ok) {
          router.push("/dashboard/patient/cart/historial?pedido=ok");
          router.refresh();
        } else {
          setSubmitError(res.message);
        }
      } catch (err) {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "No se pudo confirmar el pedido. Intentá de nuevo en unos segundos.",
        );
      }
    });
  }

  function handleApplyCoupon() {
    setCouponError(null);
    startTransition(async () => {
      const res = await validateCouponForCart(couponInput);
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(res.message);
        return;
      }
      setAppliedCoupon(res.coupon);
      setCouponInput(res.coupon.code);
      setCouponError(null);
    });
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError(null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
      <div className="space-y-8">
        {appointmentAdded && (
          <p className="rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-foreground/75">
            Cita agregada al carrito. Podés seguir comprando o confirmar el
            pedido cuando quieras.
          </p>
        )}
        {remainderAdded && (
          <p className="rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-foreground/75">
            Saldo agregado al carrito. Confirmá el pago dentro del horario de tu
            cita.
          </p>
        )}

        <CartSection
          title="Productos"
          count={grouped.products.reduce((s, i) => s + i.quantity, 0)}
        >
          {grouped.products.map((item) => (
            <CartLineItem key={item.id} item={item} disabled={isPending} />
          ))}
        </CartSection>

        <CartSection title="Recursos" count={grouped.resources.length}>
          {grouped.resources.map((item) => (
            <CartLineItem key={item.id} item={item} disabled={isPending} />
          ))}
        </CartSection>

        <CartSection title="Citas · adelanto" count={grouped.appointments.length}>
          {grouped.appointments.map((item) => (
            <CartLineItem key={item.id} item={item} disabled={isPending} />
          ))}
        </CartSection>

        <CartSection
          title="Citas · saldo"
          count={grouped.remainderAppointments.length}
        >
          {grouped.remainderAppointments.map((item) => (
            <CartLineItem key={item.id} item={item} disabled={isPending} />
          ))}
        </CartSection>

        {!checkoutOpen ? (
          <div className="flex flex-wrap gap-3 lg:hidden">
            <Link
              href="/dashboard/patient/products"
              className="text-sm font-semibold text-primary hover:underline"
            >
              + Seguir comprando
            </Link>
            <Link
              href="/dashboard/patient/appointments"
              className="text-sm font-semibold text-primary hover:underline"
            >
              + Agregar cita
            </Link>
          </div>
        ) : null}
      </div>

      <aside className="lg:sticky lg:top-6">
        <div className="space-y-4 rounded-2xl border border-foreground/10 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-foreground">Resumen del pedido</h2>

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-foreground/55">
                Productos (
                {grouped.products.reduce((s, i) => s + i.quantity, 0)})
              </dt>
              <dd className="font-medium">{grouped.products.length} líneas</dd>
            </div>
            {grouped.resources.length > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/55">Recursos</dt>
                <dd className="font-medium">{grouped.resources.length}</dd>
              </div>
            )}
            {grouped.appointments.length > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/55">Citas (adelanto)</dt>
                <dd className="font-medium">{grouped.appointments.length}</dd>
              </div>
            )}
            {grouped.remainderAppointments.length > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-foreground/55">Citas (saldo)</dt>
                <dd className="font-medium">
                  {grouped.remainderAppointments.length}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-foreground/10 pt-3">
              <dt className="font-semibold text-foreground">
                {appointmentTotalHint ? "A pagar ahora" : "Total"}
              </dt>
              <dd className="text-2xl font-bold tabular-nums text-primary">
                {totals.label}
              </dd>
            </div>
          </dl>

          {totals.discountLabel ? (
            <p className="text-xs font-medium text-emerald-700">
              Cupón {appliedCoupon?.code}: {totals.discountLabel}
            </p>
          ) : null}

          {appointmentTotalHint ? (
            <p className="text-xs text-foreground/55">{appointmentTotalHint}</p>
          ) : null}

          <div className="space-y-2 border-t border-foreground/8 pt-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-foreground/55">
              Cupón de descuento
            </label>
            {appliedCoupon ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2">
                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    <span className="font-mono">{appliedCoupon.code}</span>
                    {" · "}
                    {appliedCoupon.percentOff}% off
                  </p>
                  <p className="text-xs text-emerald-800/80">
                    Aplica a: {appliedCoupon.scopeLabel}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleRemoveCoupon}
                  className="text-xs font-semibold text-emerald-800 underline disabled:opacity-50"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) =>
                    setCouponInput(normalizeCouponCode(e.target.value))
                  }
                  placeholder="Código"
                  maxLength={32}
                  className="min-w-0 flex-1 rounded-xl border border-foreground/15 bg-white px-3 py-2 text-sm font-mono uppercase outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={isPending || !couponInput.trim()}
                  onClick={handleApplyCoupon}
                  className="shrink-0 rounded-full border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-muted/50 disabled:opacity-50"
                >
                  Aplicar
                </button>
              </div>
            )}
            {couponError ? (
              <p className="text-xs text-red-600">{couponError}</p>
            ) : null}
          </div>

          <p className="text-xs text-foreground/45">
            {totals.units} {totals.units === 1 ? "unidad" : "unidades"} · en{" "}
            {displayCurrency === "USD" ? "dólares" : "pesos"}
          </p>

          {!checkoutOpen ? (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setCheckoutOpen(true)}
                className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                Proceder al pago
              </button>
              <Link
                href="/dashboard/patient/cart/historial"
                className="flex w-full items-center justify-center rounded-full border border-foreground/15 py-2.5 text-sm font-semibold hover:bg-muted/50"
              >
                Ver historial de compras
              </Link>
              <p className="text-center text-xs text-foreground/50">
                Verás los métodos de pago antes de confirmar.
              </p>
              <div className="hidden flex-col gap-2 border-t border-foreground/8 pt-3 lg:flex">
                <Link
                  href="/dashboard/patient/products"
                  className="text-center text-sm font-semibold text-primary hover:underline"
                >
                  Seguir comprando productos
                </Link>
                <Link
                  href="/dashboard/patient/appointments"
                  className="text-center text-sm font-semibold text-primary hover:underline"
                >
                  Agregar otra cita
                </Link>
              </div>
            </div>
          ) : (
            <form
              className="space-y-4 border-t border-foreground/10 pt-4"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmPurchase();
              }}
            >
              <PaymentMethodsCard
                policy={checkoutPolicy}
                selectedMethod={paymentMethod}
                onSelectMethod={(id) => setPaymentMethod(id as PaymentMethodId)}
                reference={paymentReference}
                onReferenceChange={setPaymentReference}
                proofUrls={proofUrls}
                onProofUrlsChange={setProofUrls}
                note={paymentNote}
                onNoteChange={setPaymentNote}
                totalLabel={totals.label}
                totalHint={appointmentTotalHint}
                requireAllFields={needsPaymentFields}
              />

              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {isPending ? "Confirmando…" : "Confirmar pedido"}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setCheckoutOpen(false);
                  resetCheckoutForm();
                }}
                className="w-full rounded-full border border-foreground/15 py-2.5 text-sm font-semibold hover:bg-muted/50 disabled:opacity-50"
              >
                Volver
              </button>

              {needsPaymentFields && !isCheckoutComplete && (
                <p className="text-xs text-foreground/55">
                  Para confirmar necesitás: {missingFields.join(", ")}.
                </p>
              )}

              {submitError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {submitError}
                </p>
              )}
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
