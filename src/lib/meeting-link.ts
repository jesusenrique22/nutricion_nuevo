/**
 * Enlace de acceso a consultas online. Cada cita puede tener el suyo; si no,
 * se usa el enlace fijo configurado (una sala de Meet/Zoom de siempre).
 * Sin I/O: usable en cliente y servidor.
 */

export const DEFAULT_MEETING_LINK_SLUG = "online-meeting-link";

/** Normaliza y valida un enlace http(s). "" = sin enlace. */
export function parseMeetingUrl(
  raw: unknown,
): { ok: true; url: string | null } | { ok: false; message: string } {
  if (raw == null) return { ok: true, url: null };
  if (typeof raw !== "string") {
    return { ok: false, message: "Enlace inválido." };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: null };
  if (trimmed.length > 500) {
    return { ok: false, message: "El enlace es demasiado largo." };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return { ok: false, message: "El enlace debe empezar con https://" };
    }
    if (!url.hostname.includes(".")) {
      return { ok: false, message: "Revisá el enlace: no parece una dirección web." };
    }
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, message: "Revisá el enlace: no parece una dirección web." };
  }
}

/** Enlace que corresponde a una cita: el propio, o el fijo si es online. */
export function effectiveMeetingUrl(
  appointment: { modality: string; meetingUrl: string | null },
  defaultUrl: string | null,
): string | null {
  if (appointment.modality !== "ONLINE") return null;
  return appointment.meetingUrl?.trim() || defaultUrl?.trim() || null;
}
