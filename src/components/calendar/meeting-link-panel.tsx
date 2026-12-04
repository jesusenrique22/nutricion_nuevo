"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateDefaultMeetingUrl } from "@/server/actions/appointment-reminder.actions";

/** Enlace fijo (sala de Meet/Zoom de siempre) para las consultas online. */
export function MeetingLinkPanel({ initial }: { initial: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(initial ?? "");
  const [value, setValue] = useState(initial ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await updateDefaultMeetingUrl(value);
      setMessage(res.message);
      if (res.ok) {
        setSaved(res.url ?? "");
        setValue(res.url ?? "");
      }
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
          <p className="text-sm font-bold">Enlace de consultas online</p>
          <p className="text-xs text-foreground/50">
            {saved
              ? "Configurado · se envía en los recordatorios de consultas online"
              : "Sin enlace fijo · podés cargarlo en cada cita"}
          </p>
        </div>
        <span className="text-sm text-foreground/40">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 border-t border-foreground/8 px-4 py-4 sm:px-5"
        >
          <label className="block text-xs font-semibold text-foreground/60">
            Enlace fijo (Meet, Zoom…)
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm font-normal outline-none focus:border-primary lg:max-w-lg"
            />
          </label>
          <p className="text-xs text-foreground/50">
            Si usás siempre la misma sala, cargala acá y va sola en el
            recordatorio de cada consulta online. Si una cita tiene su propio
            enlace (lo cargás al abrir la cita en el calendario), se usa ese.
            Dejalo vacío para no usar enlace fijo.
          </p>
          {message && <p className="text-sm text-foreground/70">{message}</p>}
          <button
            type="submit"
            disabled={isPending || value.trim() === saved}
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {isPending ? "Guardando…" : "Guardar enlace"}
          </button>
        </form>
      )}
    </div>
  );
}
