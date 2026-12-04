/**
 * Horario general de atención (consultas no matutinas), configurable por la
 * nutricionista desde el calendario del admin. Se guarda en SiteContent.
 * Sin I/O: usable en cliente y servidor.
 */

export const CLINIC_HOURS_SLUG = "clinic-hours";

export type ClinicHours = {
  /** HH:mm — primer turno posible. */
  open: string;
  /** HH:mm — hora a la que debe terminar el último turno. */
  close: string;
};

export const DEFAULT_CLINIC_HOURS: ClinicHours = {
  open: "08:00",
  close: "19:00",
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidHhmm(value: unknown): value is string {
  return typeof value === "string" && HHMM.test(value);
}

/** Lee el JSON guardado; ante cualquier dato raro vuelve al horario por defecto. */
export function parseClinicHours(data: unknown): ClinicHours {
  if (!data || typeof data !== "object") return DEFAULT_CLINIC_HOURS;
  const { open, close } = data as Record<string, unknown>;
  if (!isValidHhmm(open) || !isValidHhmm(close) || open >= close) {
    return DEFAULT_CLINIC_HOURS;
  }
  return { open, close };
}
