import {
  CLINIC_HOURS_SLUG,
  DEFAULT_CLINIC_HOURS,
  parseClinicHours,
  type ClinicHours,
} from "@/lib/clinic-hours";
import { prisma } from "@/server/db/prisma";

/** Horario general de atención; si no hay nada guardado, el de por defecto. */
export async function getClinicHours(): Promise<ClinicHours> {
  try {
    const row = await prisma.siteContent.findUnique({
      where: { slug: CLINIC_HOURS_SLUG },
      select: { data: true },
    });
    return row ? parseClinicHours(row.data) : DEFAULT_CLINIC_HOURS;
  } catch (error) {
    console.error("[clinic-hours] lectura falló; usando horario por defecto", error);
    return DEFAULT_CLINIC_HOURS;
  }
}

export async function saveClinicHours(hours: ClinicHours): Promise<void> {
  await prisma.siteContent.upsert({
    where: { slug: CLINIC_HOURS_SLUG },
    create: {
      slug: CLINIC_HOURS_SLUG,
      title: "Horario de atención",
      data: hours,
    },
    update: { data: hours },
  });
}
