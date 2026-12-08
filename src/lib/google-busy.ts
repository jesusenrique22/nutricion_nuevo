import type { BusyInterval } from "@/lib/booking-slots";
import { clinicDateAtMinutes } from "@/lib/clinic-timezone";

/**
 * Lo único que se le pide a Google de cada evento: cuándo ocupa y si cuenta
 * como ocupado. Nunca título, descripción ni invitados.
 */
export interface GoogleBusyEvent {
  id?: string | null;
  status?: string | null;
  /** "transparent" = el evento está marcado como «Disponible». */
  transparency?: string | null;
  eventType?: string | null;
  start?: { dateTime?: string | null; date?: string | null } | null;
  end?: { dateTime?: string | null; date?: string | null } | null;
  /** Solo la respuesta de la dueña del calendario (para saber si lo rechazó). */
  attendees?: Array<{
    self?: boolean | null;
    responseStatus?: string | null;
  }> | null;
}

/** Tipos de evento de Google que no ocupan agenda. */
const NON_BLOCKING_EVENT_TYPES = new Set(["workingLocation", "birthday"]);

function boundary(
  point: GoogleBusyEvent["start"],
): Date | null {
  if (!point) return null;
  if (point.dateTime) {
    const d = new Date(point.dateTime);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // Evento de día completo: va de medianoche a medianoche en hora de la clínica.
  if (point.date && /^\d{4}-\d{2}-\d{2}$/.test(point.date)) {
    return clinicDateAtMinutes(point.date, 0);
  }
  return null;
}

/**
 * Convierte eventos de Google Calendar en intervalos ocupados.
 * Se descartan: los cancelados, los marcados «Disponible», los que la dueña
 * rechazó y los que creó la propia web (ya cuentan como citas o eventos).
 */
export function googleEventsToBusy(
  events: GoogleBusyEvent[],
  ownEventIds: ReadonlySet<string> = new Set(),
): BusyInterval[] {
  const busy: BusyInterval[] = [];
  for (const event of events) {
    if (event.status === "cancelled") continue;
    if (event.transparency === "transparent") continue;
    if (event.eventType && NON_BLOCKING_EVENT_TYPES.has(event.eventType)) continue;
    if (event.id && ownEventIds.has(event.id)) continue;
    const declined = event.attendees?.some(
      (a) => a.self && a.responseStatus === "declined",
    );
    if (declined) continue;

    const start = boundary(event.start);
    const end = boundary(event.end);
    if (!start || !end || end <= start) continue;
    busy.push({ start: start.toISOString(), end: end.toISOString() });
  }
  return busy;
}

/** ¿Algún intervalo ocupado pisa [start, end)? */
export function overlapsBusy(
  busy: BusyInterval[],
  start: Date,
  end: Date,
): boolean {
  const s = start.getTime();
  const e = end.getTime();
  return busy.some(
    (b) => new Date(b.start).getTime() < e && new Date(b.end).getTime() > s,
  );
}
