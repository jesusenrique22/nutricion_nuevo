"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { formatClinicDateTimeLong } from "@/lib/clinic-timezone";
import { formatActionError } from "@/lib/db-errors";
import { isEmailDeliveryConfigured } from "@/lib/email";
import { parseMeetingUrl } from "@/lib/meeting-link";
import { prisma } from "@/server/db/prisma";
import {
  getDefaultMeetingUrl,
  saveDefaultMeetingUrl,
} from "@/server/services/meeting-link.service";
import {
  findNextAppointmentForPatient,
  sendManualReminder,
} from "@/server/services/reminder.service";

export type ReminderActionResult =
  | { ok: true; message: string; url?: string | null }
  | { ok: false; message: string };

async function isAdmin(): Promise<boolean> {
  const session = await auth();
  return session?.user?.role === "ADMIN";
}

/** Botón «Enviar recordatorio de próxima consulta» del perfil del paciente. */
export async function sendNextAppointmentReminder(
  patientId: string,
): Promise<ReminderActionResult> {
  try {
    if (!(await isAdmin())) return { ok: false, message: "No autorizado." };
    if (typeof patientId !== "string" || !patientId) {
      return { ok: false, message: "Paciente inválido." };
    }

    const appt = await findNextAppointmentForPatient(patientId);
    if (!appt) {
      return {
        ok: false,
        message: "Este paciente no tiene consultas próximas agendadas.",
      };
    }
    if (!isEmailDeliveryConfigured()) {
      return {
        ok: false,
        message: "El envío de correos no está configurado en el servidor.",
      };
    }

    const res = await sendManualReminder(appt);
    if (!res.ok) {
      return {
        ok: false,
        message: `No se pudo enviar el correo: ${res.message}`,
      };
    }
    return {
      ok: true,
      message: `Recordatorio enviado a ${appt.patient.email}: ${appt.consultationType.name}, ${formatClinicDateTimeLong(appt.startTime)}.`,
    };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

/** Guarda (o quita) el enlace de la videollamada de una cita. */
export async function updateAppointmentMeetingUrl(input: {
  appointmentId: string;
  meetingUrl: string;
}): Promise<ReminderActionResult> {
  try {
    if (!(await isAdmin())) return { ok: false, message: "No autorizado." };

    const parsed = parseMeetingUrl(input.meetingUrl);
    if (!parsed.ok) return parsed;

    const appt = await prisma.appointment.findUnique({
      where: { id: input.appointmentId },
      select: { id: true, patientId: true },
    });
    if (!appt) return { ok: false, message: "Cita no encontrada." };

    await prisma.appointment.update({
      where: { id: appt.id },
      data: { meetingUrl: parsed.url },
    });

    // El evento de Google lleva el enlace en la descripción.
    const { refreshAppointmentGoogleCalendar } = await import(
      "@/server/services/google-calendar-sync.service"
    );
    await refreshAppointmentGoogleCalendar(appt.id);

    revalidatePath("/dashboard/admin/calendar");
    revalidatePath(`/dashboard/admin/patients/${appt.patientId}`);
    revalidatePath("/dashboard/patient/appointments");
    return {
      ok: true,
      message: parsed.url ? "Enlace guardado." : "Enlace quitado.",
      url: parsed.url,
    };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}

export async function getDefaultMeetingUrlAdmin(): Promise<string | null> {
  if (!(await isAdmin())) return null;
  return getDefaultMeetingUrl();
}

/** Enlace fijo que se usa en las consultas online sin enlace propio. */
export async function updateDefaultMeetingUrl(
  raw: string,
): Promise<ReminderActionResult & { url?: string | null }> {
  try {
    if (!(await isAdmin())) return { ok: false, message: "No autorizado." };
    const parsed = parseMeetingUrl(raw);
    if (!parsed.ok) return parsed;
    await saveDefaultMeetingUrl(parsed.url);
    revalidatePath("/dashboard/admin/calendar");
    revalidatePath("/dashboard/patient/appointments");
    return {
      ok: true,
      url: parsed.url,
      message: parsed.url ? "Enlace fijo guardado." : "Enlace fijo quitado.",
    };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}
