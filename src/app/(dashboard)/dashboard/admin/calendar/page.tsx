import { AdminCalendarWorkspace } from "@/components/calendar/admin-calendar-workspace";
import { ScheduleBlocksPanel } from "@/components/calendar/schedule-blocks-panel";
import { ClinicHoursPanel } from "@/components/calendar/clinic-hours-panel";
import { DEFAULT_CLINIC_HOURS } from "@/lib/clinic-hours";
import { getClinicHoursAdmin } from "@/server/actions/clinic-hours.actions";
import { MeetingLinkPanel } from "@/components/calendar/meeting-link-panel";
import { getDefaultMeetingUrlAdmin } from "@/server/actions/appointment-reminder.actions";
import {
  GoogleBusyPanel,
  GOOGLE_BUSY_PANEL_DAYS,
} from "@/components/calendar/google-busy-panel";
import { getGoogleBusyIntervals } from "@/server/services/google-busy.service";
import { GoogleCalendarConnect } from "@/components/calendar/google-calendar-connect";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/config";
import { auth } from "@/lib/auth";
import { getAllAppointments } from "@/server/actions/booking.queries";
import { getInternalEvents } from "@/server/actions/internal-event.actions";
import { getPatientsList } from "@/server/actions/patient.queries";
import { getBlockedDays, getRecurringBlockedWeekdays, getScheduleBlocks } from "@/server/actions/schedule-block.actions";
import {
  getCalendarAdminStatus,
  getGoogleCalendarConnectionSummary,
} from "@/server/services/google-calendar-oauth";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ appointmentId?: string }>;
}) {
  const { appointmentId: initialAppointmentId } = await searchParams;
  const session = await auth();
  const adminUserId = session?.user?.id;

  // Redondeado a la hora para aprovechar la memoria corta de la consulta.
  const busyFrom = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000);

  const [
    appointments,
    connection,
    adminStatus,
    scheduleBlocks,
    blockedDays,
    recurringWeekdays,
    internalEvents,
    patients,
    clinicHours,
    defaultMeetingUrl,
    googleBusy,
  ] = await Promise.all([
    getAllAppointments(),
    adminUserId
      ? getGoogleCalendarConnectionSummary(adminUserId)
      : Promise.resolve(null),
    adminUserId
      ? getCalendarAdminStatus(adminUserId)
      : Promise.resolve({ isDefaultCalendarAdmin: false }),
    getScheduleBlocks(),
    getBlockedDays(),
    getRecurringBlockedWeekdays(),
    getInternalEvents(),
    getPatientsList(),
    getClinicHoursAdmin(),
    getDefaultMeetingUrlAdmin(),
    getGoogleBusyIntervals(
      busyFrom,
      new Date(busyFrom.getTime() + GOOGLE_BUSY_PANEL_DAYS * 86_400_000),
    ),
  ]);

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-accent">
            anttova · admin
          </p>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Calendario de citas
          </h1>
        </div>
        <p className="max-w-md text-xs text-foreground/55 sm:text-right">
          Mini calendario + agenda sincronizados. Toca una cita para gestionarla.
        </p>
      </div>

      <GoogleCalendarConnect
        configured={isGoogleCalendarConfigured()}
        connection={connection}
        isDefaultCalendarAdmin={adminStatus.isDefaultCalendarAdmin}
      />

      <GoogleBusyPanel
        connected={Boolean(connection && !connection.invalidatedAt)}
        ok={googleBusy.ok}
        busy={googleBusy.busy}
      />

      <ClinicHoursPanel initial={clinicHours ?? DEFAULT_CLINIC_HOURS} />

      <MeetingLinkPanel initial={defaultMeetingUrl} />

      <ScheduleBlocksPanel
        blockedDays={blockedDays}
        recurringWeekdays={recurringWeekdays}
        blocks={scheduleBlocks}
      />

      <AdminCalendarWorkspace
        appointments={appointments}
        internalEvents={internalEvents}
        patients={patients}
        initialAppointmentId={initialAppointmentId ?? null}
      />
    </div>
  );
}
