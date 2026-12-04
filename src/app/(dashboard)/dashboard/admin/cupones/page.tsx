import { ContentLobbyShell } from "@/components/brand/content-lobby-shell";
import { AdminCouponsPanel } from "@/components/admin/admin-coupons-panel";
import { getConsultationTypesAdmin } from "@/server/actions/cms.actions";
import { listCouponsAdmin } from "@/server/actions/coupon.actions";

export const dynamic = "force-dynamic";

export default async function AdminCuponesPage() {
  const [coupons, consultationTypes] = await Promise.all([
    listCouponsAdmin(),
    getConsultationTypesAdmin(),
  ]);

  return (
    <ContentLobbyShell
      title="Cupones"
      description="Creá códigos de descuento para tus pacientes, definí su vigencia y a qué servicios aplican."
    >
      <AdminCouponsPanel
        coupons={coupons}
        services={consultationTypes.map((t) => ({
          id: t.id,
          name: t.name,
          isPublished: t.isPublished,
        }))}
      />
    </ContentLobbyShell>
  );
}
