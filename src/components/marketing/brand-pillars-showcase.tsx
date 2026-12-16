"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { useState } from "react";
import { Reveal, RevealScale, StaggerReveal, StaggerRevealItem } from "@/components/motion/reveal";
import { LandingVideo } from "@/components/marketing/landing-video";
import { DEFAULT_LANDING_IMAGES } from "@/lib/landing-images-defaults";
import type { LandingVideoData } from "@/lib/landing-video";
import {
  DEFAULT_LANDING_PILLARS,
  withPillarFallbacks,
  type LandingPillarsData,
} from "@/lib/landing-pillars";
import { shouldUnoptimizeImage } from "@/lib/media-url";
import type { LandingImagesData } from "@/types/landing-images";

const PILLAR_SLOTS = [
  { key: "nutrition" as const, label: "01" },
  { key: "training" as const, label: "02" },
  { key: "anthropometry" as const, label: "03" },
] as const;

const DETAIL_SIZE = { width: 2831, height: 1435 } as const;

const panelMotion = {
  initial: { opacity: 0, y: 28, scale: 0.97, filter: "blur(6px)" },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
  },
  exit: {
    opacity: 0,
    y: -18,
    scale: 0.98,
    filter: "blur(4px)",
    transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] as const },
  },
};

export function BrandPillarsShowcase({
  services,
  video,
  texts,
}: {
  services?: LandingImagesData["services"];
  plans?: LandingImagesData["plans"];
  /** Video de presentación entre el título y las pestañas de los pilares. */
  video?: LandingVideoData;
  /** Textos editables desde Personalizar → Tres pilares. */
  texts?: LandingPillarsData;
}) {
  const copy = withPillarFallbacks(texts ?? DEFAULT_LANDING_PILLARS);
  const PILLARS = PILLAR_SLOTS.map((slot) => ({
    ...slot,
    title: copy.pillars[slot.key].title,
    teaser: copy.pillars[slot.key].teaser,
    imageAlt: `${copy.pillars[slot.key].title} — qué incluye`,
  }));
  const serviceImages = services ?? DEFAULT_LANDING_IMAGES.services;
  const [active, setActive] = useState<(typeof PILLAR_SLOTS)[number]["key"]>(
    "nutrition",
  );

  const current = PILLARS.find((p) => p.key === active)!;
  const detailSrc = serviceImages[current.key];
  // Alto/ancho de cada imagen, medido al cargar. Las cuadradas o verticales
  // se muestran más angostas en computadora para que entren en la pantalla.
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const ratio =
    ratios[detailSrc] ??
    (detailSrc.startsWith("/brand/") ? DETAIL_SIZE.height / DETAIL_SIZE.width : 1);
  const detailWidthClass = ratio > 0.75 ? "sm:max-w-2xl" : "sm:max-w-4xl";

  return (
    <section
      id="metodo"
      className="lobby-panel relative scroll-mt-20 overflow-hidden bg-muted/40 px-6 py-16 sm:min-h-[100svh] sm:py-20">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-1/4 h-72 w-72 rounded-full bg-accent-soft/45 blur-3xl"
        animate={{ scale: [1, 1.08, 1], opacity: [0.45, 0.65, 0.45] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
        animate={{ x: [0, 20, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="relative mx-auto flex max-w-5xl flex-col justify-center">
        <Reveal>
          {copy.eyebrow && (
            <p className="text-center text-xs font-semibold uppercase tracking-[0.28em] text-foreground/60">
              {copy.eyebrow}
            </p>
          )}
          <h2 className="mt-2 text-center text-2xl font-bold sm:text-3xl">
            {copy.title}
          </h2>
          {copy.subtitle && (
            <p className="mx-auto mt-4 max-w-2xl text-center text-sm text-foreground/65 sm:text-base">
              {copy.subtitle}
            </p>
          )}
        </Reveal>

        {video && <LandingVideo data={video} />}

        <StaggerReveal
          role="tablist"
          aria-label="Pilares de servicio"
          className="mt-6 grid grid-cols-3 gap-2 sm:mt-12 sm:flex sm:flex-row sm:justify-center sm:gap-3"
        >
          {PILLARS.map((pillar) => {
            const selected = pillar.key === active;
            return (
              <StaggerRevealItem key={pillar.key} className="flex min-w-0 sm:flex-1 sm:max-w-[16rem]">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(pillar.key)}
                  className={`flex w-full flex-col rounded-xl border px-2.5 py-2.5 text-left transition sm:flex-1 sm:rounded-2xl sm:px-4 sm:py-4 ${
                    selected
                      ? "border-primary bg-primary text-primary-foreground ring-1 ring-primary/20"
                      : "border-foreground/10 bg-surface text-foreground hover:border-primary/20 hover:bg-surface/90"
                  }`}
                >
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.2em] ${
                    selected ? "text-primary-foreground/70" : "text-primary/50"
                  }`}
                >
                  {pillar.label}
                </span>
                <span className="mt-1 break-words text-xs font-bold leading-tight sm:text-sm">
                  {pillar.title}
                </span>
                {pillar.teaser && (
                  <span
                    className={`mt-1.5 hidden text-xs leading-snug sm:block ${
                      selected
                        ? "text-primary-foreground/80"
                        : "text-foreground/55"
                    }`}
                  >
                    {pillar.teaser}
                  </span>
                )}
                </button>
              </StaggerRevealItem>
            );
          })}
        </StaggerReveal>

        <RevealScale
          delay={0.15}
          className={`relative mx-auto mt-4 w-full transition-[max-width] duration-300 sm:mt-10 ${detailWidthClass}`}
        >
          <motion.div
            aria-hidden
            className="pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-accent-soft/30 via-transparent to-primary/10"
            layoutId="pillar-glow"
            transition={{ type: "spring", stiffness: 200, damping: 28 }}
          />

          <div className="relative overflow-hidden rounded-3xl bg-surface ring-1 ring-primary/12">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                {...panelMotion}
                className="relative bg-[#f8ecef]"
              >
                <Image
                  src={detailSrc}
                  alt={current.imageAlt}
                  width={DETAIL_SIZE.width}
                  height={DETAIL_SIZE.height}
                  className="h-auto w-full"
                  sizes="(max-width: 640px) 100vw, 896px"
                  priority={false}
                  loading="lazy"
                  unoptimized={shouldUnoptimizeImage(detailSrc)}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (!img.naturalWidth) return;
                    const r = img.naturalHeight / img.naturalWidth;
                    setRatios((prev) =>
                      prev[detailSrc] === r ? prev : { ...prev, [detailSrc]: r },
                    );
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </RevealScale>
      </div>
    </section>
  );
}
