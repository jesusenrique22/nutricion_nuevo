import type { BusyInterval } from "@/lib/booking-slots";
import {
  CLINIC_TIMEZONE,
  formatClinicTime,
} from "@/lib/clinic-timezone";

const DAYS_AHEAD = 30;

function dayLabel(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function rangeLabel(interval: BusyInterval): string {
  const start = new Date(interval.start);
  const end = new Date(interval.end);
  const sameDay = dayLabel(start) === dayLabel(new Date(end.getTime() - 1));
  if (sameDay) {
    return `${dayLabel(start)} · ${formatClinicTime(start)} a ${formatClinicTime(end)}`;
  }
  return `${dayLabel(start)} ${formatClinicTime(start)} → ${dayLabel(end)} ${formatClinicTime(end)}`;
}

/**
 * Muestra qué horarios está bloqueando el Google Calendar de la nutricionista.
 * Solo fecha y hora: la web no lee de qué se trata cada evento.
 */
export function GoogleBusyPanel({
  connected,
  ok,
  busy,
}: {
  connected: boolean;
  ok: boolean;
  busy: BusyInterval[];
}) {
  if (!connected) return null;

  const sorted = [...busy].sort((a, b) => a.start.localeCompare(b.start));
  const summary = !ok
    ? "No se pudo leer tu Google Calendar ahora · la agenda sigue con las citas y bloqueos de la web"
    : sorted.length === 0
      ? `Sin compromisos en Google que bloqueen turnos en los próximos ${DAYS_AHEAD} días`
      : sorted.length === 1
        ? `1 horario bloqueado por tu Google Calendar en los próximos ${DAYS_AHEAD} días`
        : `${sorted.length} horarios bloqueados por tu Google Calendar en los próximos ${DAYS_AHEAD} días`;

  return (
    <details className="mt-4 rounded-2xl border border-foreground/10 bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 sm:px-5">
        <div>
          <p className="text-sm font-bold">Ocupado en Google Calendar</p>
          <p className={`text-xs ${ok ? "text-foreground/50" : "text-amber-700"}`}>
            {summary}
          </p>
        </div>
        <span className="text-sm text-foreground/40">▼</span>
      </summary>
      <div className="space-y-3 border-t border-foreground/8 px-4 py-4 sm:px-5">
        <p className="text-xs text-foreground/50">
          Lo que tengas agendado en tu Google Calendar (fuera de Anttova) bloquea
          ese horario para reservas. La web solo lee la fecha y la hora, nunca de
          qué se trata. Si movés o borrás el evento en Google, el horario se
          libera solo. Para que un evento no bloquee, marcalo como «Disponible»
          en Google.
        </p>
        {sorted.length > 0 && (
          <ul className="grid gap-1.5 text-sm text-foreground/75 sm:grid-cols-2">
            {sorted.map((interval) => (
              <li
                key={`${interval.start}-${interval.end}`}
                className="rounded-xl bg-muted px-3 py-1.5"
              >
                {rangeLabel(interval)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

export const GOOGLE_BUSY_PANEL_DAYS = DAYS_AHEAD;
