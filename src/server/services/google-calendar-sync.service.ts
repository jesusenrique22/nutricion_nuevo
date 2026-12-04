import { resolveCalendarAdminIdForNewAppointment } from "@/lib/calendar-admin-resolve";
import { isAppointmentEligibleForGoogleSync, getCalendarSyncFromDate } from "@/lib/google-calendar/sync-eligibility";
import { modalityLabels, appointmentStatusLabels } from "@/lib/appointment-labels";
import type { CalendarEventInput } from "@/server/services/google-calendar-api";
import { prisma } from "@/server/db/prisma";
import { effectiveMeetingUrl } from "@/lib/meeting-link";
import { getDefaultMeetingUrl } from "@/server/services/meeting-link.service";

async function calendarApi() {
  return import("@/server/services/google-calendar-api");
}

async function createGoogleCalendarEvent(
  adminUserId: string,
  input: CalendarEventInput,
) {
  const api = await calendarApi();
  return api.createGoogleCalendarEvent(adminUserId, input);
}

async function updateGoogleCalendarEvent(
  adminUserId: string,
  eventId: string,
  input: CalendarEventInput,
) {
  const api = await calendarApi();
  return api.updateGoogleCalendarEvent(adminUserId, eventId, input);
}

async function deleteGoogleCalendarEvent(adminUserId: string, eventId: string) {
  const api = await calendarApi();
  return api.deleteGoogleCalendarEvent(adminUserId, eventId);
}

/**
 * Estados que tienen evento en Google. Las citas pendientes también: la agenda
 * no depende del pago, así que una cita ocupa el calendario desde que se crea.
 * Las completadas se conservan como historial; las canceladas se borran.
 */
const SYNCED_STATUSES = new Set(["PENDING", "CONFIRMED", "COMPLETED"]);

function buildEventPayload(appt: {
  status: string;
  flow: string;
  modality: string;
  startTime: Date;
  endTime: Date;
  patient: { name: string; email: string };
  consultationType: { name: string };
}, meetingUrl: string | null) {
  const statusLabel =
    appointmentStatusLabels[appt.status] ?? appt.status;
  const modalityLabel = modalityLabels[appt.modality] ?? appt.modality;
  const flowLabel = appt.flow === "INTAKE" ? "Primera cita" : "Seguimiento";

  const attendees: Array<{ email: string; displayName?: string }> = [
    { email: "ma.lanzahuerta@gmail.com", displayName: "Lic. Ma Antonieta Lanza" },
  ];
  if (appt.patient.email && appt.patient.email.toLowerCase() !== "ma.lanzahuerta@gmail.com") {
    attendees.push({
      email: appt.patient.email,
      displayName: appt.patient.name,
    });
  }

  return {
    summary: `[Anttova] ${appt.consultationType.name} · ${appt.patient.name}`,
    description: [
      `Paciente: ${appt.patient.name}`,
      `Email: ${appt.patient.email}`,
      `Modalidad: ${modalityLabel}`,
      ...(meetingUrl ? [`Enlace de la consulta: ${meetingUrl}`] : []),
      `Estado: ${statusLabel}`,
      "",
      "Creado desde Anttova.",
    ].join("\n"),
    startTime: appt.startTime,
    endTime: appt.endTime,
    attendees,
    isOnline: appt.modality === "ONLINE",
  };
}

async function adminHasGoogleConnection(userId: string): Promise<boolean> {
  const row = await prisma.googleCalendarConnection.findUnique({
    where: { userId },
    select: { id: true },
  });
  return Boolean(row);
}

async function resolveAdminForAppointment(
  appointmentId: string,
  calendarAdminId: string | null,
): Promise<string | null> {
  if (calendarAdminId && (await adminHasGoogleConnection(calendarAdminId))) {
    return calendarAdminId;
  }

  const resolved = await resolveCalendarAdminIdForNewAppointment();
  if (resolved && (await adminHasGoogleConnection(resolved))) {
    if (calendarAdminId !== resolved) {
      await prisma.appointment.update({
        where: { id: appointmentId },
        data: { calendarAdminId: resolved },
      });
    }
    return resolved;
  }

  const fallback = await prisma.user.findFirst({
    where: {
      role: "ADMIN",
      googleCalendarConnection: { isNot: null },
    },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!fallback) return null;

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { calendarAdminId: fallback.id },
  });
  return fallback.id;
}

/** Crea o actualiza el evento en Google Calendar para una cita. */
export async function syncAppointmentToGoogleCalendar(
  appointmentId: string,
): Promise<boolean> {
  try {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: true,
        consultationType: true,
      },
    });
    // Toda cita activa va a Google, esté o no pagada (no las canceladas).
    if (!appt || !SYNCED_STATUSES.has(appt.status)) return false;

    if (!isAppointmentEligibleForGoogleSync(appt.startTime)) {
      return false;
    }

    const adminUserId = await resolveAdminForAppointment(
      appointmentId,
      appt.calendarAdminId,
    );
    if (!adminUserId) {
      console.warn(
        "[google-calendar/sync] sin admin con calendario conectado",
        appointmentId,
      );
      return false;
    }

    const payload = buildEventPayload(
      appt,
      effectiveMeetingUrl(appt, await getDefaultMeetingUrl()),
    );

    if (appt.googleEventId) {
      try {
        await updateGoogleCalendarEvent(adminUserId, appt.googleEventId, payload);
        return true;
      } catch (err) {
        // El evento ya no existe en ese calendario (borrado a mano, cuenta
        // reconectada o admin distinto): se crea uno nuevo abajo.
        const status = (err as { code?: number }).code;
        if (status !== 404 && status !== 410) throw err;
        console.warn(
          "[google-calendar/sync] evento no encontrado, se recrea",
          appointmentId,
          appt.googleEventId,
        );
      }
    }

    const eventId = await createGoogleCalendarEvent(adminUserId, payload);
    if (!eventId) {
      console.warn(
        "[google-calendar/sync] Google no devolvió eventId",
        appointmentId,
        adminUserId,
      );
      return false;
    }

    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { googleEventId: eventId, calendarAdminId: adminUserId },
    });
    return true;
  } catch (err) {
    console.error("[google-calendar/sync]", appointmentId, err);
    return false;
  }
}

/** Sincroniza citas desde hoy en adelante que aún no tienen evento en Google. */
export async function syncUnsyncedAppointmentsForAdmin(
  adminUserId: string,
): Promise<{
  synced: number;
  failed: number;
  alreadySynced: number;
  skippedPast: number;
}> {
  const hasConnection = await adminHasGoogleConnection(adminUserId);
  if (!hasConnection) {
    return { synced: 0, failed: 0, alreadySynced: 0, skippedPast: 0 };
  }

  const since = getCalendarSyncFromDate();

  const skippedPast = await prisma.appointment.count({
    where: {
      status: { not: "CANCELLED" },
      googleEventId: null,
      startTime: { lt: since },
    },
  });

  const alreadySynced = await prisma.appointment.count({
    where: {
      status: { in: ["PENDING", "CONFIRMED"] },
      googleEventId: { not: null },
      startTime: { gte: since },
    },
  });

  const appointments = await prisma.appointment.findMany({
    where: {
      status: { in: ["PENDING", "CONFIRMED"] },
      googleEventId: null,
      startTime: { gte: since },
    },
    select: { id: true, startTime: true },
    orderBy: { startTime: "asc" },
  });

  let synced = 0;
  let failed = 0;

  for (const appt of appointments) {
    // Doble filtro por día local (por si el clock/TZ del filtro Prisma difiere).
    if (!isAppointmentEligibleForGoogleSync(appt.startTime)) {
      continue;
    }

    const ok = await syncAppointmentToGoogleCalendar(appt.id);
    if (ok) synced++;
    else failed++;
  }

  return { synced, failed, alreadySynced, skippedPast };
}

/** Elimina el evento de Google al cancelar. */
export async function removeAppointmentFromGoogleCalendar(
  appointmentId: string,
): Promise<void> {
  try {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { googleEventId: true, calendarAdminId: true },
    });
    if (!appt?.googleEventId || !appt.calendarAdminId) return;

    await deleteGoogleCalendarEvent(appt.calendarAdminId, appt.googleEventId);
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { googleEventId: null },
    });
  } catch (err) {
    console.error("[google-calendar/sync delete]", err);
  }
}

/** Refresca título/descripción si cambia el estado (confirmada, completada, etc.). */
export async function refreshAppointmentGoogleCalendar(
  appointmentId: string,
): Promise<void> {
  try {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { patient: true, consultationType: true },
    });
    if (!appt) return;

    if (!SYNCED_STATUSES.has(appt.status)) {
      await removeAppointmentFromGoogleCalendar(appointmentId);
      return;
    }

    await syncAppointmentToGoogleCalendar(appointmentId);
  } catch (err) {
    console.error("[google-calendar/sync refresh]", err);
  }
}
