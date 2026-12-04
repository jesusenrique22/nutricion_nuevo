import {
  CLINIC_TIMEZONE,
  formatClinicDateTimeLong,
  formatClinicTime,
} from "@/lib/clinic-timezone";

const brand = "Anttova";

export function passwordResetEmail(resetUrl: string) {
  const subject = `${brand} — Restablecer contraseña`;
  const text = `Recibimos una solicitud para restablecer tu contraseña.\n\nAbre este enlace (válido 1 hora):\n${resetUrl}\n\nSi no lo pediste, ignora este mensaje.`;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">Anttova</p>
      <h1 style="font-size:22px;font-weight:600">Restablecer contraseña</h1>
      <p>Hacé clic en el botón para elegir una nueva contraseña. El enlace expira en <strong>1 hora</strong>.</p>
      <p style="margin:28px 0">
        <a href="${resetUrl}" style="background:#5a1728;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">
          Restablecer contraseña
        </a>
      </p>
      <p style="font-size:13px;color:#666">Si el botón no funciona, copiá este enlace:<br/><a href="${resetUrl}">${resetUrl}</a></p>
      <p style="font-size:12px;color:#999;margin-top:32px">Si no solicitaste esto, podés ignorar el correo.</p>
    </div>
  `;
  return { subject, text, html };
}

export function passwordResetCodeEmail(code: string) {
  const subject = `${brand} — Tu código para restablecer contraseña`;
  const text = `Recibimos una solicitud para restablecer tu contraseña.\n\nTu código es:\n\n${code}\n\nIngresalo en la página de recuperación. Válido por 15 minutos.\n\nSi no lo pediste, podés ignorar este mensaje.`;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">${brand}</p>
      <h1 style="font-size:22px;font-weight:600">Restablecer contraseña</h1>
      <p>Recibimos una solicitud para cambiar la contraseña de tu cuenta. Ingresá el siguiente código en la página de recuperación:</p>
      <div style="margin:28px 0;text-align:center">
        <div style="display:inline-block;background:#f5f0f1;border:2px solid #5a1728;border-radius:16px;padding:20px 36px">
          <span style="font-size:40px;font-weight:800;letter-spacing:0.25em;color:#5a1728;font-family:monospace">${code}</span>
        </div>
      </div>
      <p style="font-size:13px;color:#666">Este código es válido por <strong>15 minutos</strong>. No lo compartas con nadie.</p>
      <p style="font-size:12px;color:#999;margin-top:32px">Si no solicitaste esto, podés ignorar el correo. Tu contraseña no cambiará.</p>
    </div>
  `;
  return { subject, text, html };
}

export function verifyEmailMessage(verifyUrl: string, name: string) {
  const subject = `${brand} — Confirmá tu cuenta`;
  const text = `Hola ${name},\n\nGracias por registrarte en Anttova. Confirmá tu email:\n${verifyUrl}\n\nEl enlace expira en 24 horas.`;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">Anttova</p>
      <h1 style="font-size:22px;font-weight:600">Confirmá tu cuenta</h1>
      <p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>Gracias por registrarte. Confirmá tu email para acceder a citas, formularios y tu panel personal.</p>
      <p style="margin:28px 0">
        <a href="${verifyUrl}" style="background:#5a1728;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">
          Verificar email
        </a>
      </p>
      <p style="font-size:13px;color:#666">Si el botón no funciona, copiá este enlace:<br/><a href="${verifyUrl}">${verifyUrl}</a></p>
      <p style="font-size:12px;color:#999;margin-top:32px">El enlace expira en 24 horas.</p>
    </div>
  `;
  return { subject, text, html };
}

const fmtAppointmentDate = formatClinicDateTimeLong;

/** Fecha larga sin hora: "martes 8 de diciembre de 2026". */
function fmtClinicDateOnly(date: Date): string {
  const text = date.toLocaleDateString("es", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Recordatorio de consulta: fecha, horario, modalidad y, si es online, el
 * enlace de acceso. Lo usan el envío automático (24 h antes) y el botón
 * manual del perfil del paciente.
 */
export function appointmentReminderEmail(params: {
  name: string;
  consultationName: string;
  startTime: Date;
  modality: string;
  /** Enlace de la videollamada; solo aplica a consultas online. */
  meetingUrl: string | null;
  appointmentsUrl: string;
}) {
  const isOnline = params.modality === "ONLINE";
  const date = fmtClinicDateOnly(params.startTime);
  const time = `${formatClinicTime(params.startTime)} h (hora Argentina)`;
  const modality = isOnline ? "Online" : "Presencial";
  const meetingUrl = isOnline ? params.meetingUrl : null;

  const subject = `${brand} — Recordatorio: ${params.consultationName} el ${date}`;

  const accessText = meetingUrl
    ? `Enlace para ingresar: ${meetingUrl}`
    : isOnline
      ? "El enlace para ingresar te lo enviaremos antes de la consulta."
      : "";
  const text = [
    `Hola ${params.name},`,
    "",
    `Te recordamos tu próxima consulta: ${params.consultationName}.`,
    "",
    `Fecha: ${date}`,
    `Horario: ${time}`,
    `Modalidad: ${modality}`,
    accessText,
    "",
    `Ver tus citas: ${params.appointmentsUrl}`,
    "Si necesitás cambiar el horario, podés reagendar desde tu panel.",
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");

  const row = (label: string, value: string) =>
    `<p style="margin:4px 0"><strong>${label}:</strong> ${escapeHtml(value)}</p>`;

  const accessHtml = meetingUrl
    ? `<p style="margin:28px 0 8px">
        <a href="${escapeHtml(meetingUrl)}" style="background:#5a1728;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">
          Ingresar a la consulta
        </a>
      </p>
      <p style="font-size:12px;color:#888;word-break:break-all">Si el botón no funciona, copiá este enlace: ${escapeHtml(meetingUrl)}</p>`
    : isOnline
      ? `<p style="color:#555">El enlace para ingresar te lo enviaremos antes de la consulta.</p>`
      : "";

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">${brand}</p>
      <h1 style="font-size:22px;font-weight:600;color:#5a1728">Recordatorio de tu consulta</h1>
      <p>Hola <strong>${escapeHtml(params.name)}</strong>,</p>
      <p>Te recordamos tu próxima consulta de <strong>${escapeHtml(params.consultationName)}</strong>:</p>
      <div style="background:#f9f5f6;border-left:4px solid #5a1728;padding:16px;margin:20px 0;border-radius:4px">
        ${row("Fecha", date)}
        ${row("Horario", time)}
        ${row("Modalidad", modality)}
        ${row("Profesional", "Lic. Ma Antonieta Lanza")}
      </div>
      ${accessHtml}
      <p style="margin:28px 0">
        <a href="${params.appointmentsUrl}" style="color:#5a1728;font-weight:600">Ver mis citas</a>
      </p>
      <p style="font-size:12px;color:#999;margin-top:32px">Si necesitás cambiar el horario, podés reagendar desde tu panel.</p>
    </div>
  `;
  return { subject, text, html };
}

/** Pedido de reseña que envía la nutricionista desde la ficha del paciente. */
export function reviewRequestEmail(params: { name: string; reviewUrl: string }) {
  const subject = `${brand} — ¿Nos dejás tu opinión?`;
  const text = [
    `Hola ${params.name},`,
    "",
    "Gracias por confiar en Anttova. Tu opinión nos ayuda a mejorar y a que otras personas nos conozcan.",
    "¿Nos dejás una reseña? Te lleva menos de un minuto:",
    "",
    params.reviewUrl,
    "",
    "Lic. Ma Antonieta Lanza",
  ].join("\n");

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">${brand}</p>
      <h1 style="font-size:22px;font-weight:600;color:#5a1728">¿Nos dejás tu opinión?</h1>
      <p>Hola <strong>${escapeHtml(params.name)}</strong>,</p>
      <p>Gracias por confiar en Anttova. Tu opinión nos ayuda a mejorar y a que otras personas nos conozcan.</p>
      <p>¿Nos dejás una reseña? Te lleva menos de un minuto.</p>
      <p style="margin:28px 0 8px">
        <a href="${escapeHtml(params.reviewUrl)}" style="background:#5a1728;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">
          Dejar mi reseña
        </a>
      </p>
      <p style="font-size:12px;color:#888;word-break:break-all">Si el botón no funciona, copiá este enlace: ${escapeHtml(params.reviewUrl)}</p>
      <p style="margin-top:28px;color:#555">Lic. Ma Antonieta Lanza</p>
    </div>
  `;
  return { subject, text, html };
}

export function appointmentRescheduledEmail(params: {
  name: string;
  consultationName: string;
  newStartTime: Date;
  appointmentsUrl: string;
}) {
  const when = fmtAppointmentDate(params.newStartTime);
  const subject = `${brand} — Cita reagendada`;
  const text = `Hola ${params.name},\n\nTu cita de ${params.consultationName} fue reagendada para:\n${when}\n\nVer tus citas: ${params.appointmentsUrl}`;
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a1a">
      <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#888">${brand}</p>
      <h1 style="font-size:22px;font-weight:600">Cita reagendada</h1>
      <p>Hola <strong>${escapeHtml(params.name)}</strong>,</p>
      <p>Tu cita de <strong>${escapeHtml(params.consultationName)}</strong> quedó programada para:</p>
      <p style="font-size:16px;font-weight:600;color:#5a1728">${escapeHtml(when)}</p>
      <p style="margin:28px 0">
        <a href="${params.appointmentsUrl}" style="background:#5a1728;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">
          Ver mis citas
        </a>
      </p>
    </div>
  `;
  return { subject, text, html };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const VERIFY_TOKEN_PREFIX = "verify:";
export const RESET_TOKEN_PREFIX = "reset:";

export function verifyIdentifier(email: string) {
  return `${VERIFY_TOKEN_PREFIX}${email}`;
}

export function resetIdentifier(email: string) {
  return `${RESET_TOKEN_PREFIX}${email}`;
}
