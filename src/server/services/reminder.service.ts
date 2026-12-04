import { absoluteUrl, isEmailDeliveryConfigured, sendEmail } from "@/lib/email";
import { appointmentReminderEmail } from "@/lib/email-messages";
import { effectiveMeetingUrl } from "@/lib/meeting-link";
import { prisma } from "@/server/db/prisma";
import { notifyAppointmentReminder } from "@/server/services/appointment-notify.service";
import { getDefaultMeetingUrl } from "@/server/services/meeting-link.service";

/** El recordatorio automático sale para las citas de las próximas 24 h… */
const REMINDER_HOURS_AHEAD = 24;
/** …salvo las que empiezan en menos de 1 h (ya no aporta). */
const MIN_HOURS_AHEAD = 1;

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED"] as const;

export interface ReminderRunResult {
  sent: number;
  failed: number;
}

export type SingleReminderResult =
  | { ok: true; emailSent: boolean }
  | { ok: false; message: string };

type ReminderAppointment = {
  id: string;
  patientId: string;
  startTime: Date;
  modality: string;
  meetingUrl: string | null;
  consultationType: { name: string };
  patient: { name: string; email: string };
};

const reminderInclude = {
  consultationType: { select: { name: true } },
  patient: { select: { name: true, email: true } },
} as const;

/** Aviso en la app + un correo con fecha, horario, modalidad y enlace. */
async function deliverReminder(
  appt: ReminderAppointment,
  defaultMeetingUrl: string | null,
): Promise<SingleReminderResult> {
  await notifyAppointmentReminder({
    patientId: appt.patientId,
    consultationName: appt.consultationType.name,
    startTime: appt.startTime,
    appointmentId: appt.id,
  });

  if (!appt.patient.email || !isEmailDeliveryConfigured()) {
    return { ok: true, emailSent: false };
  }

  const msg = appointmentReminderEmail({
    name: appt.patient.name,
    consultationName: appt.consultationType.name,
    startTime: appt.startTime,
    modality: appt.modality,
    meetingUrl: effectiveMeetingUrl(appt, defaultMeetingUrl),
    appointmentsUrl: absoluteUrl("/dashboard/patient/appointments"),
  });
  const sent = await sendEmail({
    to: appt.patient.email,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
  });
  if (!sent.ok) {
    return { ok: false, message: sent.message };
  }
  return { ok: true, emailSent: true };
}

/**
 * Recordatorio automático: toda cita activa que empiece dentro de las próximas
 * 24 h y todavía no lo haya recibido. Pensado para correr cada hora; si corre
 * menos seguido, igual no se saltea ninguna cita.
 */
export async function sendAppointmentReminders(
  now = new Date(),
): Promise<ReminderRunResult> {
  const appointments = await prisma.appointment.findMany({
    where: {
      status: { in: [...ACTIVE_STATUSES] },
      reminderSentAt: null,
      startTime: {
        gte: new Date(now.getTime() + MIN_HOURS_AHEAD * 3600_000),
        lte: new Date(now.getTime() + REMINDER_HOURS_AHEAD * 3600_000),
      },
    },
    include: reminderInclude,
    orderBy: { startTime: "asc" },
  });
  if (appointments.length === 0) return { sent: 0, failed: 0 };

  const defaultMeetingUrl = await getDefaultMeetingUrl();
  let sent = 0;
  let failed = 0;

  for (const appt of appointments) {
    // Se marca antes de enviar: si dos ejecuciones se pisan, solo una lo manda.
    const claimed = await prisma.appointment.updateMany({
      where: { id: appt.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });
    if (claimed.count === 0) continue;

    try {
      const res = await deliverReminder(appt, defaultMeetingUrl);
      if (res.ok) {
        sent++;
        continue;
      }
      console.error("[reminders] correo falló", appt.id, res.message);
    } catch (err) {
      console.error("[reminders]", appt.id, err);
    }
    // Falló: se libera para reintentar en la próxima ejecución.
    await prisma.appointment.update({
      where: { id: appt.id },
      data: { reminderSentAt: null },
    });
    failed++;
  }

  return { sent, failed };
}

/** Próxima consulta activa de un paciente (o null). */
export async function findNextAppointmentForPatient(
  patientId: string,
  now = new Date(),
) {
  return prisma.appointment.findFirst({
    where: {
      patientId,
      status: { in: [...ACTIVE_STATUSES] },
      startTime: { gt: now },
    },
    include: reminderInclude,
    orderBy: { startTime: "asc" },
  });
}

/**
 * Recordatorio manual (botón del perfil del paciente). Si la cita ya está
 * dentro de las 24 h, cuenta como el recordatorio automático para no repetirlo.
 */
export async function sendManualReminder(
  appt: ReminderAppointment,
  now = new Date(),
): Promise<SingleReminderResult> {
  const res = await deliverReminder(appt, await getDefaultMeetingUrl());
  if (
    res.ok &&
    appt.startTime.getTime() - now.getTime() <=
      REMINDER_HOURS_AHEAD * 3600_000
  ) {
    await prisma.appointment.update({
      where: { id: appt.id },
      data: { reminderSentAt: new Date() },
    });
  }
  return res;
}
