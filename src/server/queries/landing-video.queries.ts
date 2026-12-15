import { cache } from "react";
import {
  DEFAULT_LANDING_VIDEO,
  LANDING_VIDEO_SLUG,
  mergeLandingVideo,
  type LandingVideoData,
} from "@/lib/landing-video";
import { getSiteContentBySlug } from "@/server/actions/cms.actions";

export const getLandingVideo = cache(async (): Promise<LandingVideoData> => {
  try {
    const row = await getSiteContentBySlug(LANDING_VIDEO_SLUG);
    return mergeLandingVideo(
      row?.data as Record<string, unknown> | null | undefined,
    );
  } catch (error) {
    console.error("[cms] getLandingVideo falló; usando defaults", error);
    return DEFAULT_LANDING_VIDEO;
  }
});
