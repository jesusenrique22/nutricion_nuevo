import Link from "next/link";
import { notFound } from "next/navigation";
import { DeletePatientAccountButton } from "@/components/admin/delete-patient-account-button";
import { PatientAdminResourceEditor } from "@/components/admin/patient-admin-resource-editor";
import { PatientContactActions } from "@/components/admin/patient-contact-actions";
import { formatClinicDateTimeLong } from "@/lib/clinic-timezone";
import { PatientFichaSections } from "@/components/admin/patient-ficha-sections";
import { ProfileEmojiBanner } from "@/components/brand/profile-emoji-banner";
import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { getBookableConsultationTypesAdmin } from "@/server/actions/booking.queries";
import { getPatientPendingPayments } from "@/server/actions/payment-admin.queries";
import {
  getPatientAppointmentsAdmin,
  getPatientDetail,
  getPatientPurchasesAdmin,
} from "@/server/actions/patient.queries";
import { getPublishedResourcesForPatientAdmin } from "@/server/actions/resource.queries";
import { getPatientReviewStatusAdmin } from "@/server/actions/review-request.actions";

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [
    patient,
    appointments,
    purchases,
    pendingPayments,
    consultationTypes,
    resourceCatalog,
    reviewStatus,
  ] =
    await Promise.all([
      getPatientDetail(id),
      getPatientAppointmentsAdmin(id),
      getPatientPurchasesAdmin(id),
      getPatientPendingPayments(id),
      getBookableConsultationTypesAdmin(),
      getPublishedResourcesForPatientAdmin(id),
      getPatientReviewStatusAdmin(id),
    ]);

  if (!patient) notFound();

  // Próxima consulta activa: la futura más cercana.
  const now = Date.now();
  const nextAppointment = appointments
    .filter(
      (a) =>
        ["PENDING", "CONFIRMED"].includes(a.status) &&
        new Date(a.start).getTime() > now,
    )
    .sort((a, b) => a.start.localeCompare(b.start))[0];

  return (
    <div className="w-full">
      <Link
        href="/dashboard/admin/patients"
        className="text-sm font-semibold text-primary hover:underline"
      >
        ← Volver a pacientes
      </Link>

      <div className="mt-4 flex w-full flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <ProfileEmojiBanner
            name={patient.name}
            subtitle={
              [patient.email, patient.phone].filter(Boolean).join(" · ") ||
              undefined
            }
            statusLabel={
              FEATURE_FLAGS.FORMS_ENABLED
                ? patient.profile?.hasCompletedIntake
                  ? "Ingreso completado"
                  : "Ingreso pendiente"
                : undefined
            }
            statusTone={
              FEATURE_FLAGS.FORMS_ENABLED
                ? patient.profile?.hasCompletedIntake
                  ? "primary"
                  : "accent"
                : undefined
            }
          />
        </div>
        <DeletePatientAccountButton
          patientId={patient.id}
          patientName={patient.name}
          patientEmail={patient.email}
          redirectTo="/dashboard/admin/patients"
          className="shrink-0 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
        />
      </div>

      <PatientAdminResourceEditor
        patientId={patient.id}
        initialUrl={patient.profile?.adminResourceUrl ?? null}
        initialNote={patient.profile?.adminResourceNote ?? null}
      />

      <PatientContactActions
        patientId={patient.id}
        nextAppointmentLabel={
          nextAppointment
            ? `${nextAppointment.title} · ${formatClinicDateTimeLong(nextAppointment.start)}`
            : null
        }
        reviewStatus={reviewStatus}
      />

      <PatientFichaSections
        patientId={patient.id}
        appointments={appointments}
        purchases={purchases}
        pendingPayments={pendingPayments}
        consultationTypes={consultationTypes}
        resourceCatalog={resourceCatalog}
      />
    </div>
  );
}
