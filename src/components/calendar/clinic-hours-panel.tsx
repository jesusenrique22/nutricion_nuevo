"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ClinicHours } from "@/lib/clinic-hours";
import { updateClinicHours } from "@/server/actions/clinic-hours.actions";

export function ClinicHoursPanel({ initial }: { initial: ClinicHours }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(initial);
  const [open, setOpen] = useState(initial.open);
  const [close, setClose] = useState(initial.close);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const dirty = open !== saved.open || close !== saved.close;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await updateClinicHours({ open, close });
      if (!res.ok) {
        setMessage(res.message);
        return;
      }
      setSaved(res.hours);
      setMessage("Horario guardado. Los turnos ya se ofrecen con el nuevo horario.");
      router.refresh();
    });
  }

  return (
    <div className="mt-4 rounded-2xl border border-foreground/10 bg-surface">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left sm:px-5"
      >
        <div>
          <p className="text-sm font-bold">Horario de atención</p>
          <p className="text-xs text-foreground/50">
            De {saved.open} a {saved.close} · define desde y hasta qué hora se
            pueden agendar consultas
          </p>
        </div>
        <span className="text-sm text-foreground/40">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 border-t border-foreground/8 px-4 py-4 sm:px-5"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
            <div>
              <label className="text-xs font-semibold text-foreground/60">
                Primer turno desde
              </label>
              <input
                type="time"
                step={900}
                value={open}
                onChange={(e) => setOpen(e.target.value)}
                className="mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground/60">
                Las consultas terminan hasta
              </label>
              <input
                type="time"
                step={900}
                value={close}
                onChange={(e) => setClose(e.target.value)}
                className="mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm outline-none focus:border-primary"
                required
              />
            </div>
          </div>

          <p className="text-xs text-foreground/50">
            El último turno es el que termina a la hora de cierre: con cierre a
            las 19:00, una consulta de 60 min puede empezar hasta las 18:00.
            Vale para todos los días; para no atender algún día u horario usá
            “Días y horarios sin atención”. Las consultas de solo mañana
            mantienen su propia franja.
          </p>

          {message && <p className="text-sm text-foreground/70">{message}</p>}

          <button
            type="submit"
            disabled={isPending || !dirty}
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {isPending ? "Guardando…" : "Guardar horario"}
          </button>
        </form>
      )}
    </div>
  );
}
