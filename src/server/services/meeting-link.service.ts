import {
  DEFAULT_MEETING_LINK_SLUG,
  parseMeetingUrl,
} from "@/lib/meeting-link";
import { prisma } from "@/server/db/prisma";

/** Enlace fijo para consultas online (null si no hay). */
export async function getDefaultMeetingUrl(): Promise<string | null> {
  try {
    const row = await prisma.siteContent.findUnique({
      where: { slug: DEFAULT_MEETING_LINK_SLUG },
      select: { data: true },
    });
    const raw = (row?.data as { url?: unknown } | null)?.url;
    const parsed = parseMeetingUrl(raw);
    return parsed.ok ? parsed.url : null;
  } catch (error) {
    console.error("[meeting-link] lectura falló", error);
    return null;
  }
}

export async function saveDefaultMeetingUrl(url: string | null): Promise<void> {
  await prisma.siteContent.upsert({
    where: { slug: DEFAULT_MEETING_LINK_SLUG },
    create: {
      slug: DEFAULT_MEETING_LINK_SLUG,
      title: "Enlace fijo para consultas online",
      data: { url },
    },
    update: { data: { url } },
  });
}
