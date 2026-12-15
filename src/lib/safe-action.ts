/**
 * Llamadas a Server Actions desde el cliente sin tirar abajo la página.
 *
 * Si la acción lanza (sin red, o la pestaña quedó abierta de una versión
 * anterior del sitio y el servidor ya no reconoce la acción), devolvemos
 * `{ ok: false, message }` para que el editor lo muestre como un aviso,
 * en lugar de caer en la pantalla «Ocurrió un error».
 */

export type ActionFailure = { ok: false; message: string };

export const STALE_VERSION_MESSAGE =
  "Se publicó una versión nueva del sitio mientras tenías esta pestaña abierta. Recargá la página (F5) y volvé a guardar.";

/** Errores típicos de una pestaña vieja tras un deploy. */
export function isStaleDeployError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === "string"
        ? error
        : "";
  return /Failed to find Server Action|Server Action .* was not found|ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|unexpected response was received from the server/i.test(
    msg,
  );
}

export function actionErrorMessage(error: unknown): string {
  if (isStaleDeployError(error)) return STALE_VERSION_MESSAGE;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "Sin conexión a internet. Revisá la conexión y volvé a intentar.";
  }
  return "No se pudo guardar. Recargá la página y volvé a intentar.";
}

export async function safeAction<T>(
  fn: () => Promise<T>,
): Promise<T | ActionFailure> {
  try {
    return await fn();
  } catch (error) {
    console.error("[action]", error);
    return { ok: false, message: actionErrorMessage(error) };
  }
}
