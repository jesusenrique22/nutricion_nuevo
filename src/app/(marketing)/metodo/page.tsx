import type { Metadata } from "next";
import { BrandPillarsShowcase } from "@/components/marketing/brand-pillars-showcase";
import { DEFAULT_LANDING_IMAGES } from "@/lib/landing-images-defaults";
import {
  DEFAULT_LANDING_PILLARS,
  withPillarFallbacks,
} from "@/lib/landing-pillars";
import { DEFAULT_LANDING_VIDEO, parseYouTubeId } from "@/lib/landing-video";
import { getLandingImages } from "@/server/queries/landing.queries";
import { getLandingPillars } from "@/server/queries/landing-pillars.queries";
import { getLandingVideo } from "@/server/queries/landing-video.queries";

/**
 * Enlace para compartir (WhatsApp, Instagram): abre directo en el video del
 * Método ANTTOVA y el botón «Agendar mi llamada», sin pasar por la portada.
 * Muestra la misma sección «Tres pilares» del inicio, con sus mismos textos.
 */
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const [video, pillars] = await Promise.all([
    getLandingVideo().catch(() => DEFAULT_LANDING_VIDEO),
    getLandingPillars().catch(() => DEFAULT_LANDING_PILLARS),
  ]);
  const copy = withPillarFallbacks(pillars);
  const title = "Método ANTTOVA";
  const description =
    copy.subtitle.trim() ||
    "Mirá el video y agendá una llamada para conocer el Método ANTTOVA.";
  const id = video.enabled ? parseYouTubeId(video.youtubeUrl) : null;
  const image = id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : undefined;

  return {
    metadataBase: new URL("https://www.anttova.com"),
    title: `${title} · Anttova`,
    description,
    alternates: { canonical: "/metodo" },
    openGraph: {
      title,
      description,
      url: "/metodo",
      type: "website",
      ...(image ? { images: [{ url: image, width: 1280, height: 720 }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function MetodoPage() {
  const [images, video, pillars] = await Promise.all([
    getLandingImages().catch(() => DEFAULT_LANDING_IMAGES),
    getLandingVideo().catch(() => DEFAULT_LANDING_VIDEO),
    getLandingPillars().catch(() => DEFAULT_LANDING_PILLARS),
  ]);

  return (
    <BrandPillarsShowcase
      services={images.services}
      plans={images.plans}
      video={video}
      texts={pillars}
    />
  );
}
