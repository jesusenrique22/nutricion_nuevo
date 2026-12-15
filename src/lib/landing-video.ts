/**
 * Video de presentación (VSL) del inicio, dentro de «Tres pilares».
 * El video vive en YouTube: la web solo guarda el enlace.
 * Sin I/O: usable en cliente y servidor.
 */

export const LANDING_VIDEO_SLUG = "landing_video";

export type LandingVideoData = {
  /** Mostrar el video en el inicio. */
  enabled: boolean;
  /** Enlace de YouTube tal como lo pega la admin. */
  youtubeUrl: string;
  ctaTitle: string;
  ctaText: string;
  ctaLabel: string;
  /** Destino del botón (Calendly, página interna, WhatsApp…). "" = sin botón. */
  ctaHref: string;
};

export const DEFAULT_LANDING_VIDEO: LandingVideoData = {
  enabled: true,
  youtubeUrl: "https://youtu.be/tl0b4oMbhyA",
  ctaTitle: "¿Querés saber si el Método ANTTOVA es para vos?",
  ctaText:
    "Agendá una llamada de 20 minutos para conversar sobre tus objetivos y conocer cómo sería el acompañamiento.",
  ctaLabel: "Agendar mi llamada",
  ctaHref: "https://calendly.com/ma-lanzahuerta/30min",
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Extrae el ID de un enlace de YouTube (watch, youtu.be, shorts, embed, live). */
export function parseYouTubeId(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (YOUTUBE_ID.test(value)) return value;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  let id: string | null = null;

  if (host === "youtu.be") {
    id = url.pathname.split("/")[1] ?? null;
  } else if (
    host === "youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "music.youtube.com"
  ) {
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else {
      const [, kind, candidate] = url.pathname.split("/");
      if (kind && ["embed", "shorts", "live", "v"].includes(kind)) {
        id = candidate ?? null;
      }
    }
  }

  return id && YOUTUBE_ID.test(id) ? id : null;
}

/**
 * Normaliza el destino del botón. Acepta rutas internas (/llamada, #paquetes)
 * y enlaces http(s); devuelve null si no es válido.
 */
export function normalizeCtaHref(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (value.startsWith("#")) return value;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function str(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

export function mergeLandingVideo(
  raw: Record<string, unknown> | null | undefined,
): LandingVideoData {
  if (!raw) return DEFAULT_LANDING_VIDEO;
  const d = DEFAULT_LANDING_VIDEO;
  return {
    enabled: raw.enabled !== false,
    youtubeUrl: str(raw.youtubeUrl, d.youtubeUrl).trim(),
    ctaTitle: str(raw.ctaTitle, d.ctaTitle),
    ctaText: str(raw.ctaText, d.ctaText),
    ctaLabel: str(raw.ctaLabel, d.ctaLabel),
    // Vacío = enlace por defecto (Calendly), para que el botón nunca quede muerto.
    ctaHref: str(raw.ctaHref, d.ctaHref).trim() || d.ctaHref,
  };
}

export function landingVideoToRecord(
  data: LandingVideoData,
): Record<string, unknown> {
  return { ...data };
}
