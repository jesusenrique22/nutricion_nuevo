"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { formatActionError } from "@/lib/db-errors";
import { prisma } from "@/server/db/prisma";
import { requestPatientReview } from "@/server/services/review-request.service";

async function isAdmin(): Promise<boolean> {
  const session = await auth();
  return session?.user?.role === "ADMIN";
}

export interface PatientReviewStatus {
  /** Última vez que se le pidió la reseña (ISO) o null. */
  requestedAt: string | null;
  /** Reseñas que ya dejó, de la más nueva a la más vieja. */
  reviews: { status: "PENDING" | "PUBLISHED" | "REJECTED"; createdAt: string }[];
}

/** Estado de reseñas del paciente para su ficha (solo admin). */
export async function getPatientReviewStatusAdmin(
  patientId: string,
): Promise<PatientReviewStatus | null> {
  if (!(await isAdmin())) return null;
  const [user, reviews] = await Promise.all([
    prisma.user.findUnique({
      where: { id: patientId },
      select: { reviewRequestedAt: true },
    }),
    prisma.review.findMany({
      where: { userId: patientId },
      orderBy: { createdAt: "desc" },
      select: { status: true, createdAt: true },
    }),
  ]);
  if (!user) return null;
  return {
    requestedAt: user.reviewRequestedAt?.toISOString() ?? null,
    reviews: reviews.map((r) => ({
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** Botón «Solicitar reseña» de la ficha del paciente. */
export async function sendReviewRequest(
  patientId: string,
): Promise<
  | { ok: true; message: string; requestedAt: string }
  | { ok: false; message: string }
> {
  try {
    if (!(await isAdmin())) return { ok: false, message: "No autorizado." };
    if (typeof patientId !== "string" || !patientId) {
      return { ok: false, message: "Paciente inválido." };
    }

    const res = await requestPatientReview(patientId);
    if (!res.ok) return res;

    revalidatePath(`/dashboard/admin/patients/${patientId}`);
    revalidatePath("/dashboard/patient/reviews");
    return {
      ok: true,
      message: `Pedido de reseña enviado a ${res.email}.`,
      requestedAt: res.requestedAt.toISOString(),
    };
  } catch (err) {
    return { ok: false, message: formatActionError(err) };
  }
}
