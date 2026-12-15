"use client";

import Link from "next/link";
import { useState } from "react";
import { Reveal } from "@/components/motion/reveal";
import {
  isExternalHref,
  normalizeCtaHref,
  parseYouTubeId,
  type LandingVideoData,
} from "@/lib/landing-video";

/**
 * Video de YouTube con carga diferida: hasta que la persona toca play solo se
 * descarga la portada, así el inicio no carga el reproductor completo.
 */
function YouTubeFacade({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const [lowRes, setLowRes] = useState(false);
  // Portada 1280×720; si el video no la tiene, la de 480×360.
  const coverSrc = lowRes
    ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
    : `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;

  if (playing) {
    return (
      <iframe
        src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 h-full w-full border-0"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Reproducir video: ${title}`}
      className="group absolute inset-0 h-full w-full cursor-pointer"
    >
      {/* Portada remota de YouTube: <img> evita configurar hosts en next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverSrc}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={(e) => {
          // Si el video no tiene portada HD, YouTube devuelve un gris de 120 px.
          if (e.currentTarget.naturalWidth <= 120 && !lowRes) setLowRes(true);
        }}
        onError={() => setLowRes(true)}
        className="h-full w-full object-cover"
      />
      <span className="absolute inset-0 bg-black/5 transition group-hover:bg-transparent" />
      <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-white/30 transition group-hover:scale-105 sm:h-20 sm:w-20">
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8"
        >
          <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
        </svg>
      </span>
    </button>
  );
}

export function LandingVideo({ data }: { data: LandingVideoData }) {
  const id = data.enabled ? parseYouTubeId(data.youtubeUrl) : null;
  if (!id) return null;

  const href = normalizeCtaHref(data.ctaHref);
  const label = data.ctaLabel.trim() || "Agendar mi llamada";
  const title = data.ctaTitle.trim();
  const text = data.ctaText.trim();
  const buttonClass =
    "mt-5 inline-flex items-center justify-center rounded-full bg-primary px-7 py-3 text-sm font-semibold text-primary-foreground shadow-md transition hover:bg-primary/90 sm:text-base";

  return (
    <div id="video" className="mt-6 scroll-mt-24 sm:mt-12">
      <Reveal>
        <div className="relative mx-auto aspect-video w-full overflow-hidden rounded-3xl bg-black shadow-xl ring-1 ring-primary/15">
          <YouTubeFacade id={id} title="Método ANTTOVA" />
        </div>
      </Reveal>

      {/* Se muestra siempre; sin enlace cargado el botón todavía no lleva a ningún lado. */}
      <Reveal>
        <div className="mx-auto mt-8 max-w-2xl text-center">
          {title && (
            <h3 className="text-xl font-bold sm:text-2xl">{title}</h3>
          )}
          {text && (
            <p className="mt-2 text-sm text-foreground/65 sm:text-base">
              {text}
            </p>
          )}
          {!href ? (
            <button type="button" className={buttonClass}>
              {label}
            </button>
          ) : isExternalHref(href) ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass}
            >
              {label}
            </a>
          ) : (
            <Link href={href} className={buttonClass}>
              {label}
            </Link>
          )}
        </div>
      </Reveal>
    </div>
  );
}
