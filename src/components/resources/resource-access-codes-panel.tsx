"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import {
  createResourceAccessCode,
  deleteResourceAccessCode,
  listResourceAccessCodes,
  setResourceAccessCodeActive,
  type AccessCodeDTO,
} from "@/server/actions/resource-code.actions";

const inputClass =
  "mt-1 w-full rounded-xl border border-foreground/15 px-3 py-2 text-sm outline-none focus:border-primary";

const dateFmt = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});

function codeStatus(c: AccessCodeDTO): { label: string; tone: string } {
  if (!c.active) return { label: "Pausado", tone: "bg-muted text-foreground/60" };
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) {
    return { label: "Vencido", tone: "bg-red-50 text-red-700" };
  }
  if (c.maxUses !== null && c.usedCount >= c.maxUses) {
    return { label: "Agotado", tone: "bg-amber-50 text-amber-800" };
  }
  return { label: "Activo", tone: "bg-green-50 text-green-700" };
}

export function ResourceAccessCodesPanel({
  resourceId,
  resourceTitle,
  isPublished,
}: {
  resourceId: string;
  resourceTitle: string;
  isPublished: boolean;
}) {
  const [codes, setCodes] = useState<AccessCodeDTO[] | null>(null);
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [openUsers, setOpenUsers] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const load = useCallback(() => {
    listResourceAccessCodes(resourceId).then(setCodes);
  }, [resourceId]);

  useEffect(() => {
    load();
  }, [load]);

  function create(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await createResourceAccessCode({
        resourceId,
        code: code.trim(),
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        expiresOn: expiresOn || null,
      });
      if (!res.ok) {
        setMessage(res.message);
        return;
      }
      setCode("");
      setMaxUses("");
      setExpiresOn("");
      load();
    });
  }

  function toggle(c: AccessCodeDTO) {
    startTransition(async () => {
      const res = await setResourceAccessCodeActive(c.id, !c.active);
      if (!res.ok) setMessage(res.message);
      load();
    });
  }

  function remove(c: AccessCodeDTO) {
    if (
      !window.confirm(
        `¿Borrar el código ${c.code}? Quienes ya lo canjearon conservan el acceso.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteResourceAccessCode(c.id);
      if (!res.ok) setMessage(res.message);
      load();
    });
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setMessage("No se pudo copiar. Seleccioná el código y copialo a mano.");
    }
  }

  return (
    <div className="mt-3 w-full space-y-4 rounded-xl border border-primary/15 bg-muted/30 p-4">
      <div>
        <p className="text-sm font-bold">Códigos de acceso · {resourceTitle}</p>
        <p className="mt-1 text-xs text-foreground/55">
          Quien tenga cuenta lo canjea en Recursos → «¿Tenés un código?» y el
          recurso le queda en su biblioteca, sin pagar.
        </p>
        {!isPublished && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            El recurso no está publicado: los códigos no funcionan hasta que lo
            publiques.
          </p>
        )}
      </div>

      <form onSubmit={create} className="grid gap-3 sm:grid-cols-4 sm:items-end">
        <label className="block text-xs font-semibold text-foreground/60 sm:col-span-2">
          Código (opcional)
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Vacío = se genera uno"
            maxLength={32}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-semibold text-foreground/60">
          Tope de usos
          <input
            type="number"
            min={1}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            placeholder="Sin tope"
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-semibold text-foreground/60">
          Vence el
          <input
            type="date"
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
            className={inputClass}
          />
        </label>
        <div className="sm:col-span-4">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {isPending ? "Guardando…" : "Crear código"}
          </button>
        </div>
      </form>

      {message && <p className="text-sm text-red-600">{message}</p>}

      {codes === null ? (
        <p className="text-xs text-foreground/50">Cargando códigos…</p>
      ) : codes.length === 0 ? (
        <p className="text-xs text-foreground/50">Todavía no hay códigos.</p>
      ) : (
        <ul className="space-y-2">
          {codes.map((c) => {
            const status = codeStatus(c);
            return (
              <li
                key={c.id}
                className="rounded-lg border border-foreground/10 bg-white px-3 py-2 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-muted px-2 py-0.5 font-mono font-bold tracking-wider">
                      {c.code}
                    </code>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status.tone}`}
                    >
                      {status.label}
                    </span>
                    <span className="text-xs text-foreground/55">
                      {c.usedCount}
                      {c.maxUses !== null ? ` / ${c.maxUses}` : ""} uso
                      {c.usedCount === 1 && c.maxUses === null ? "" : "s"}
                      {c.expiresAt
                        ? ` · vence ${dateFmt.format(new Date(c.expiresAt))}`
                        : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => copy(c.code)}
                      className="text-primary"
                    >
                      {copied === c.code ? "¡Copiado!" : "Copiar"}
                    </button>
                    {c.redeemedBy.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenUsers(openUsers === c.id ? null : c.id)
                        }
                        className="text-foreground/70"
                      >
                        {openUsers === c.id ? "Ocultar quiénes" : "Ver quiénes"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => toggle(c)}
                      className="text-foreground/70"
                    >
                      {c.active ? "Pausar" : "Reactivar"}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => remove(c)}
                      className="text-red-600"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
                {openUsers === c.id && (
                  <ul className="mt-2 space-y-1 border-t border-foreground/10 pt-2 text-xs text-foreground/65">
                    {c.redeemedBy.map((u) => (
                      <li key={`${u.email}-${u.at}`}>
                        {u.name} · {u.email} ·{" "}
                        {dateFmt.format(new Date(u.at))}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
