"use client";

import { useState, useTransition } from "react";
import { sendNextAppointmentReminder } from "@/server/actions/appointment-reminder.actions";
import {
  sendReviewRequest,
  type PatientReviewStatus,
} from "@/server/actions/review-request.actions";
import { formatClinicDateTimeLong } from "@/lib/clinic-timezone";

type Feedback = { tone: "ok" | "error"; text: string } | null;

const REVIEW_STATUS_TEXT: Record<PatientReviewStatus["reviews"][number]["status"], string> = {
  PENDING: "pendiente de aprobar",
  PUBLISHED: "publicada",
  REJECTED: "no aprobada",
};

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <p
      className={`mt-3 text-sm font-medium ${
        feedback.tone === "ok" ? "text-green-700" : "text-red-600"
      }`}
    >
      {feedback.text}
    </p>
  );
}

const buttonClass =
  "rounded-full border border-primary/25 bg-primary/5 px-5 py-2 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-50";

/**
 * Acciones de contacto con el paciente desde su ficha: recordatorio manual de
 * la próxima consulta y pedido de reseña.
 */
export function PatientContactActions({
  patientId,
  nextAppointmentLabel,
  reviewStatus,
}: {
  patientId: string;
  /** "Consulta Nutricional · martes 08 de diciembre, 10:00" o null. */
  nextAppointmentLabel: string | null;
  reviewStatus: PatientReviewStatus | null;
}) {
  const [reminderFeedback, setReminderFeedback] = useState<Feedback>(null);
  const [reviewFeedback, setReviewFeedback] = useState<Feedback>(null);
  const [requestedAt, setRequestedAt] = useState(reviewStatus?.requestedAt ?? null);
  const [sendingReminder, startReminder] = useTransition();
  const [sendingReview, startReview] = useTransition();

  function sendReminder() {
    setReminderFeedback(null);
    startReminder(async () => {
      const res = await sendNextAppointmentReminder(patientId);
      setReminderFeedback({ tone: res.ok ? "ok" : "error", text: res.message });
    });
  }

  function requestReview() {
    setReviewFeedback(null);
    startReview(async () => {
      const res = await sendReviewRequest(patientId);
      setReviewFeedback({ tone: res.ok ? "ok" : "error", text: res.message });
      if (res.ok) setRequestedAt(res.requestedAt);
    });
  }

  const lastReview = reviewStatus?.reviews[0];

  return (
    <section className="mt-8 w-full rounded-2xl border border-foreground/10 bg-white p-6">
      <h2 className="text-lg font-bold">Recordatorios y reseñas</h2>

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-foreground/80">Próxima consulta</h3>
        <p className="mt-1 text-sm text-foreground/50">
          {nextAppointmentLabel ? (
            <>
              <strong className="text-foreground/75">{nextAppointmentLabel}</strong>
              . El recordatorio automático sale 24 h antes; con este botón podés
              enviarlo cuando quieras.
            </>
          ) : (
            "Este paciente no tiene consultas próximas agendadas."
          )}
        </p>
        <div className="mt-3">
          <button
            type="button"
            disabled={sendingReminder || !nextAppointmentLabel}
            onClick={sendReminder}
            className={buttonClass}
          >
            {sendingReminder ? "Enviando…" : "Enviar recordatorio de próxima consulta"}
          </button>
        </div>
        <FeedbackLine feedback={reminderFeedback} />
      </div>

      <div className="mt-6 border-t border-foreground/8 pt-5">
        <h3 className="text-sm font-semibold text-foreground/80">Reseña</h3>
        <p className="mt-1 text-sm text-foreground/50">
          Le llega un correo con el enlace directo para dejar su reseña (y un
          aviso en su panel). Las reseñas siguen pasando por tu aprobación antes
          de publicarse.
        </p>
        <ul className="mt-2 space-y-0.5 text-xs text-foreground/55">
          <li>
            {requestedAt
              ? `Último pedido: ${formatClinicDateTimeLong(new Date(requestedAt))}`
              : "Todavía no le pediste una reseña."}
          </li>
          {lastReview && (
            <li>
              {reviewStatus!.reviews.length === 1
                ? "Ya dejó 1 reseña"
                : `Ya dejó ${reviewStatus!.reviews.length} reseñas`}{" "}
              (la última, {REVIEW_STATUS_TEXT[lastReview.status]}).
            </li>
          )}
        </ul>
        <div className="mt-3">
          <button
            type="button"
            disabled={sendingReview}
            onClick={requestReview}
            className={buttonClass}
          >
            {sendingReview ? "Enviando…" : "Solicitar reseña"}
          </button>
        </div>
        <FeedbackLine feedback={reviewFeedback} />
      </div>
    </section>
  );
}
