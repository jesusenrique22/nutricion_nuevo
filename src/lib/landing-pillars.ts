/**
 * Textos de la sección «Tres pilares, un solo camino» del inicio.
 * Las imágenes de cada pilar siguen en Personalizar → Imágenes → Servicios.
 * Sin I/O: usable en cliente y servidor.
 */

export const LANDING_PILLARS_SLUG = "landing_pillars";

export type PillarKey = "nutrition" | "training" | "anthropometry";

export const PILLAR_KEYS: PillarKey[] = ["nutrition", "training", "anthropometry"];

export type PillarText = {
  title: string;
  teaser: string;
};

export type LandingPillarsData = {
  eyebrow: string;
  title: string;
  subtitle: string;
  pillars: Record<PillarKey, PillarText>;
};

export const DEFAULT_LANDING_PILLARS: LandingPillarsData = {
  eyebrow: "Nuestro enfoque",
  title: "Tres pilares, un solo camino",
  subtitle:
    "Cada servicio integral tiene su propio acompañamiento. Elegí un pilar y descubrí todo lo que incluye.",
  pillars: {
    nutrition: {
      title: "Nutrición consciente",
      teaser: "Plan de alimentación personalizado, sin dietas extremas.",
    },
    training: {
      title: "Entrenamiento a medida",
      teaser: "Rutinas pensadas para tu cuerpo, objetivos y estilo de vida.",
    },
    anthropometry: {
      title: "Mediciones precisas",
      teaser: "Antropometría ISAK y composición corporal con estrategia.",
    },
  },
};

const MAX_LEN = 300;

function str(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  return value.slice(0, MAX_LEN);
}

export function mergeLandingPillars(
  raw: Record<string, unknown> | null | undefined,
): LandingPillarsData {
  if (!raw) return DEFAULT_LANDING_PILLARS;
  const d = DEFAULT_LANDING_PILLARS;
  const rawPillars =
    raw.pillars && typeof raw.pillars === "object"
      ? (raw.pillars as Record<string, unknown>)
      : {};

  const pillars = {} as Record<PillarKey, PillarText>;
  for (const key of PILLAR_KEYS) {
    const row =
      rawPillars[key] && typeof rawPillars[key] === "object"
        ? (rawPillars[key] as Record<string, unknown>)
        : {};
    pillars[key] = {
      title: str(row.title, d.pillars[key].title),
      teaser: str(row.teaser, d.pillars[key].teaser),
    };
  }

  return {
    eyebrow: str(raw.eyebrow, d.eyebrow),
    title: str(raw.title, d.title),
    subtitle: str(raw.subtitle, d.subtitle),
    pillars,
  };
}

/** Si un campo quedó vacío, se usa el texto original (nunca un hueco en la web). */
export function withPillarFallbacks(data: LandingPillarsData): LandingPillarsData {
  const d = DEFAULT_LANDING_PILLARS;
  const pick = (value: string, fallback: string) => value.trim() || fallback;
  const pillars = {} as Record<PillarKey, PillarText>;
  for (const key of PILLAR_KEYS) {
    pillars[key] = {
      title: pick(data.pillars[key].title, d.pillars[key].title),
      teaser: data.pillars[key].teaser.trim(),
    };
  }
  return {
    eyebrow: data.eyebrow.trim(),
    title: pick(data.title, d.title),
    subtitle: data.subtitle.trim(),
    pillars,
  };
}
