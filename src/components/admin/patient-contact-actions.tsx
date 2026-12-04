"use client";

import { useState, useTransition } from "react";
import { sendNextAppointmentReminder } from "@/server/actions/appointment-reminder.actions";

/**
 * Acciones de contacto con el paciente desde su ficha: recordatorio manual
 * de la próxima consulta.
 */
export function PatientContactActions({
  patientId,
  nextAppointmentLabel,
}: {
  patientId: string;
  /** "Consulta Nutricional · martes 08 de diciembre, 10:00" o null. */
  nextAppointmentLabel: string | null;
}) {
  const [feedback, setFeedback] = useState<
    { tone: "ok" | "error"; text: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();

  function sendReminder() {
    setFeedback(null);
    startTransition(async () => {
      const res = await sendNextAppointmentReminder(patientId);
      setFeedback({ tone: res.ok ? "ok" : "error", text: res.message });
    });
  }

  return (
    <section className="mt-8 w-full rounded-2xl border border-foreground/10 bg-white p-6">
      <h2 className="text-lg font-bold">Recordatorios</h2>
      <p className="mt-1 text-sm text-foreground/50">
        {nextAppointmentLabel ? (
          <>
            Próxima consulta:{" "}
            <strong className="text-foreground/75">{nextAppointmentLabel}</strong>
            . El recordatorio automático sale 24 h antes; con este botón podés
            enviarlo cuando quieras.
          </>
        ) : (
          "Este paciente no tiene consultas próximas agendadas."
        )}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isPending || !nextAppointmentLabel}
          onClick={sendReminder}
          className="rounded-full border border-primary/25 bg-primary/5 px-5 py-2 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
        >
          {isPending ? "Enviando…" : "Enviar recordatorio de próxima consulta"}
        </button>
      </div>
      {feedback && (
        <p
          className={`mt-3 text-sm font-medium ${
            feedback.tone === "ok" ? "text-green-700" : "text-red-600"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
