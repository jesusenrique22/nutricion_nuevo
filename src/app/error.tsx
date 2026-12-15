"use client";

import { useEffect } from "react";
import Link from "next/link";
import { isStaleDeployError } from "@/lib/safe-action";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app]", error);
  }, [error]);

  const stale = isStaleDeployError(error);

  return (
    <div className="flex min-h-[70svh] flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/70">
        Anttova
      </p>
      <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">
        {stale ? "Hay una versión nueva" : "Ocurrió un error"}
      </h1>
      <p className="mt-3 max-w-md text-sm text-foreground/70 sm:text-base">
        {stale
          ? "Actualizamos el sitio mientras tenías esta pestaña abierta. Recargá la página para seguir."
          : "La página no se pudo completar. Recargá la página o volvé al inicio."}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (stale) window.location.reload();
            else reset();
          }}
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          {stale ? "Recargar página" : "Reintentar"}
        </button>
        {!stale && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full border border-primary/20 px-6 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
          >
            Recargar página
          </button>
        )}
        <Link
          href="/"
          className="rounded-full border border-primary/20 px-6 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
        >
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
