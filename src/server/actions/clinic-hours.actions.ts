"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { isValidHhmm, type ClinicHours } from "@/lib/clinic-hours";
import { formatActionError } from "@/lib/db-errors";
import {
  getClinicHours,
  saveClinicHours,
} from "@/server/services/clinic-hours.service";

export type ClinicHoursActionResult =
  | { ok: true; hours: ClinicHours }
  | { ok: false; message: string };

export async function getClinicHoursAdmin(): Promise<ClinicHours | null> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return null;
  return getClinicHours();
}

export async function updateClinicHours(
  input: unknown,
): Promise<ClinicHoursActionResult> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return { ok: false, message: "No autorizado." };
  }

  const { open, close } = (input ?? {}) as Record<string, unknown>;
  if (!isValidHhmm(open) || !isValidHhmm(close)) {
    return { ok: false, message: "Elegí una hora válida de inicio y de cierre." };
  }
  if (open >= close) {
    return {
      ok: false,
      message: "La hora de cierre tiene que ser posterior a la de inicio.",
    };
  }

  try {
    const hours = { open, close };
    await saveClinicHours(hours);
    revalidatePath("/dashboard/admin/calendar");
    revalidatePath("/dashboard/patient/appointments");
    return { ok: true, hours };
  } catch (err) {
    console.error("[updateClinicHours]", err);
    return {
      ok: false,
      message: formatActionError(err, "No se pudo guardar el horario."),
    };
  }
}
