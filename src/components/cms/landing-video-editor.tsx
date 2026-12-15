"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  LANDING_VIDEO_SLUG,
  landingVideoToRecord,
  normalizeCtaHref,
  parseYouTubeId,
  type LandingVideoData,
} from "@/lib/landing-video";
import { updateSiteContent } from "@/server/actions/cms.actions";
import { safeAction } from "@/lib/safe-action";

const inputClass =
  "mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm outline-none focus:border-primary";

export function LandingVideoEditor({
  initial,
  onLiveChange,
}: {
  initial: LandingVideoData;
  onLiveChange?: (data: LandingVideoData) => void;
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setData(initial);
  }, [initial]);

  function update(patch: Partial<LandingVideoData>) {
    const next = { ...data, ...patch };
    setData(next);
    setMessage(null);
    onLiveChange?.(next);
  }

  const videoId = parseYouTubeId(data.youtubeUrl);
  const urlInvalid = data.youtubeUrl.trim() !== "" && !videoId;
  const hrefInvalid =
    data.ctaHref.trim() !== "" && !normalizeCtaHref(data.ctaHref);

  function save() {
    if (urlInvalid) {
      setMessage("El enlace del video no parece de YouTube. Revisalo.");
      return;
    }
    if (hrefInvalid) {
      setMessage(
        "El enlace del botón no es válido. Usá una dirección https://… o una ruta como /llamada.",
      );
      return;
    }
    const href = normalizeCtaHref(data.ctaHref) ?? "";
    const toSave = { ...data, ctaHref: href };
    startTransition(async () => {
      const res = await safeAction(() => updateSiteContent({
        slug: LANDING_VIDEO_SLUG,
        title: "Video del inicio",
        data: landingVideoToRecord(toSave),
      }));
      setMessage(res.ok ? "Video actualizado." : res.message);
      if (res.ok) {
        setData(toSave);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-foreground/10 bg-white p-5">
      <div>
        <h3 className="text-lg font-bold">Video del inicio</h3>
        <p className="mt-1 text-sm text-foreground/60">
          Se muestra en «Tres pilares, un solo camino», entre el título y las
          pestañas. Subí el video a YouTube como <strong>No listado</strong>{" "}
          (no «Privado») y pegá acá el enlace.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={data.enabled}
          onChange={(e) => update({ enabled: e.target.checked })}
          className="h-4 w-4 accent-primary"
        />
        Mostrar el video en el inicio
      </label>

      <div>
        <label className="text-sm font-semibold" htmlFor="landing-video-url">
          Enlace de YouTube
        </label>
        <input
          id="landing-video-url"
          type="url"
          inputMode="url"
          value={data.youtubeUrl}
          onChange={(e) => update({ youtubeUrl: e.target.value })}
          placeholder="https://youtu.be/…"
          className={inputClass}
        />
        {urlInvalid && (
          <p className="mt-1 text-xs text-red-600">
            No reconozco este enlace como un video de YouTube.
          </p>
        )}
        {!data.youtubeUrl.trim() && (
          <p className="mt-1 text-xs text-foreground/50">
            Sin enlace, la sección se ve como siempre, sin video.
          </p>
        )}
        {videoId && (
          <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-foreground/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt="Portada del video"
              className="aspect-video w-full object-cover"
            />
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-foreground/10 pt-4">
        <p className="text-sm font-semibold">Invitación debajo del video</p>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="landing-video-title">
            Título
          </label>
          <input
            id="landing-video-title"
            value={data.ctaTitle}
            onChange={(e) => update({ ctaTitle: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="landing-video-text">
            Texto
          </label>
          <textarea
            id="landing-video-text"
            rows={3}
            value={data.ctaText}
            onChange={(e) => update({ ctaText: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="landing-video-label">
            Texto del botón
          </label>
          <input
            id="landing-video-label"
            value={data.ctaLabel}
            onChange={(e) => update({ ctaLabel: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-foreground/60" htmlFor="landing-video-href">
            A dónde lleva el botón
          </label>
          <input
            id="landing-video-href"
            value={data.ctaHref}
            onChange={(e) => update({ ctaHref: e.target.value })}
            placeholder="https://calendly.com/… o /llamada"
            className={inputClass}
          />
          {hrefInvalid ? (
            <p className="mt-1 text-xs text-red-600">
              Usá una dirección https://… o una ruta del sitio como /llamada.
            </p>
          ) : (
            <p className="mt-1 text-xs text-foreground/50">
              Por ejemplo, tu enlace de Calendly o de WhatsApp. Si lo dejás
              vacío, se usa tu Calendly de la llamada. Se abre en otra pestaña.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {isPending ? "Guardando…" : "Guardar"}
        </button>
        {message && <p className="text-sm text-foreground/70">{message}</p>}
      </div>
    </div>
  );
}
