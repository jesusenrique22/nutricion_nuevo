"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { redeemResourceAccessCode } from "@/server/actions/resource-code.actions";

/** Canje de un código de acceso a un recurso (exclusivo o no). */
export function RedeemAccessCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<{ id: string; title: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setError(null);
    setUnlocked(null);
    startTransition(async () => {
      const res = await redeemResourceAccessCode(code);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setCode("");
      setUnlocked({ id: res.resourceId, title: res.resourceTitle });
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-primary/15 bg-white p-5">
      <h2 className="text-sm font-bold">¿Tenés un código?</h2>
      <p className="mt-1 text-sm text-foreground/55">
        Si la Lic. te dio un código de acceso, ingresalo para desbloquear el
        material.
      </p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="access-code" className="sr-only">
          Código de acceso
        </label>
        <input
          id="access-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Ej.: ANT-7KQ2MX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          className="w-full rounded-xl border border-foreground/15 px-3 py-2.5 font-mono text-sm tracking-wider outline-none focus:border-primary sm:max-w-xs"
        />
        <button
          type="submit"
          disabled={isPending || !code.trim()}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {isPending ? "Verificando…" : "Canjear"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      {unlocked && (
        <p role="status" className="mt-2 text-sm text-green-700">
          ¡Listo! Ya tenés acceso a «{unlocked.title}».{" "}
          <Link
            href={`/dashboard/patient/library/${unlocked.id}`}
            className="font-semibold underline"
          >
            Abrir
          </Link>
        </p>
      )}
    </section>
  );
}
