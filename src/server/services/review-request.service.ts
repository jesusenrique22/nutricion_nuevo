import { absoluteUrl, isEmailDeliveryConfigured, sendEmail } from "@/lib/email";
import { reviewRequestEmail } from "@/lib/email-messages";
import { prisma } from "@/server/db/prisma";
import { createNotification } from "@/server/services/notification.service";

/** Adonde lleva el correo: el formulario de reseñas del panel del paciente. */
export const REVIEW_REQUEST_PATH = "/dashboard/patient/reviews";

export type ReviewRequestResult =
  | { ok: true; email: string; requestedAt: Date }
  | { ok: false; message: string };

/**
 * Pide una reseña a un paciente: le manda el correo con el enlace directo, le
 * deja el aviso en su panel y lo habilita a reseñar (aunque no tenga citas
 * completadas en la web). Si el correo falla no se marca nada.
 */
export async function requestPatientReview(
  patientId: string,
  now = new Date(),
): Promise<ReviewRequestResult> {
  const patient = await prisma.user.findUnique({
    where: { id: patientId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!patient || patient.role !== "PATIENT") {
    return { ok: false, message: "Paciente no encontrado." };
  }
  if (!isEmailDeliveryConfigured()) {
    return {
      ok: false,
      message: "El envío de correos no está configurado en el servidor.",
    };
  }

  const msg = reviewRequestEmail({
    name: patient.name,
    reviewUrl: absoluteUrl(REVIEW_REQUEST_PATH),
  });
  const sent = await sendEmail({
    to: patient.email,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
  });
  if (!sent.ok) {
    return { ok: false, message: sent.message };
  }

  await prisma.user.update({
    where: { id: patient.id },
    data: { reviewRequestedAt: now },
  });

  try {
    await createNotification({
      recipientId: patient.id,
      type: "REVIEW_REQUESTED",
      title: "¿Nos dejás tu reseña?",
      body: "Tu opinión nos ayuda a mejorar. Te lleva menos de un minuto.",
      payload: { deepLink: REVIEW_REQUEST_PATH },
    });
  } catch {
    // El aviso en el panel es complementario: el correo ya salió.
  }

  return { ok: true, email: patient.email, requestedAt: now };
}
