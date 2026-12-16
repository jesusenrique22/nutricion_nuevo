"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_LANDING_PILLARS,
  LANDING_PILLARS_SLUG,
  PILLAR_KEYS,
  type LandingPillarsData,
  type PillarKey,
  type PillarText,
} from "@/lib/landing-pillars";
import { updateSiteContent } from "@/server/actions/cms.actions";
import { safeAction } from "@/lib/safe-action";

const inputClass =
  "mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm outline-none focus:border-primary";

export function LandingPillarsEditor({
  initial,
  onLiveChange,
}: {
  initial: LandingPillarsData;
  onLiveChange?: (data: LandingPillarsData) => void;
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setData(initial);
  }, [initial]);

  function update(next: LandingPillarsData) {
    setData(next);
    setMessage(null);
    onLiveChange?.(next);
  }

  function updatePillar(key: PillarKey, patch: Partial<PillarText>) {
    update({
      ...data,
      pillars: { ...data.pillars, [key]: { ...data.pillars[key], ...patch } },
    });
  }

  function save() {
    startTransition(async () => {
      const res = await safeAction(() => updateSiteContent({
        slug: LANDING_PILLARS_SLUG,
        title: "Tres pilares",
        data: { ...data },
      }));
      setMessage(res.ok ? "Textos de los pilares actualizados." : res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-foreground/10 bg-white p-5">
      <div>
        <h3 className="text-lg font-bold">Textos de «Tres pilares»</h3>
        <p className="mt-1 text-sm text-foreground/60">
          El título de la sección y lo que dice cada pestaña. Las imágenes de
          «¿Qué incluye?» se cambian en Imágenes → Tres pilares (¿Qué incluye?). Si dejás un
          título vacío, se usa el original.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="pillars-eyebrow">
            Texto chico de arriba
          </label>
          <input
            id="pillars-eyebrow"
            value={data.eyebrow}
            onChange={(e) => update({ ...data, eyebrow: e.target.value })}
            placeholder={DEFAULT_LANDING_PILLARS.eyebrow}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="pillars-title">
            Título
          </label>
          <input
            id="pillars-title"
            value={data.title}
            onChange={(e) => update({ ...data, title: e.target.value })}
            placeholder={DEFAULT_LANDING_PILLARS.title}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="pillars-subtitle">
            Bajada
          </label>
          <textarea
            id="pillars-subtitle"
            rows={2}
            value={data.subtitle}
            onChange={(e) => update({ ...data, subtitle: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid gap-3 border-t border-foreground/10 pt-4 md:grid-cols-3">
        {PILLAR_KEYS.map((key, i) => (
          <div key={key} className="space-y-2 rounded-xl bg-muted/40 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary/60">
              Pilar 0{i + 1}
            </p>
            <div>
              <label className="text-xs font-semibold text-foreground/60" htmlFor={`pillar-${key}-title`}>
                Título
              </label>
              <input
                id={`pillar-${key}-title`}
                value={data.pillars[key].title}
                onChange={(e) => updatePillar(key, { title: e.target.value })}
                placeholder={DEFAULT_LANDING_PILLARS.pillars[key].title}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground/60" htmlFor={`pillar-${key}-teaser`}>
                Descripción corta
              </label>
              <textarea
                id={`pillar-${key}-teaser`}
                rows={3}
                value={data.pillars[key].teaser}
                onChange={(e) => updatePillar(key, { teaser: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {isPending ? "Guardando…" : "Guardar textos"}
        </button>
        <button
          type="button"
          onClick={() => update(DEFAULT_LANDING_PILLARS)}
          className="text-sm font-semibold text-foreground/55 hover:text-primary"
        >
          Volver a los textos originales
        </button>
        {message && <p className="text-sm text-foreground/70">{message}</p>}
      </div>
    </div>
  );
}
