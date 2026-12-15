import { cache } from "react";
import {
  DEFAULT_LANDING_PILLARS,
  LANDING_PILLARS_SLUG,
  mergeLandingPillars,
  type LandingPillarsData,
} from "@/lib/landing-pillars";
import { getSiteContentBySlug } from "@/server/actions/cms.actions";

export const getLandingPillars = cache(async (): Promise<LandingPillarsData> => {
  try {
    const row = await getSiteContentBySlug(LANDING_PILLARS_SLUG);
    return mergeLandingPillars(
      row?.data as Record<string, unknown> | null | undefined,
    );
  } catch (error) {
    console.error("[cms] getLandingPillars falló; usando defaults", error);
    return DEFAULT_LANDING_PILLARS;
  }
});
