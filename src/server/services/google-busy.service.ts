import type { BusyInterval } from "@/lib/booking-slots";
import {
  googleEventsToBusy,
  overlapsBusy,
  type GoogleBusyEvent,
} from "@/lib/google-busy";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/config";
import { isPrismaInternalEventReady, prisma } from "@/server/db/prisma";

/**
 * Horarios ocupados en el Google Calendar de la nutricionista (eventos ajenos
 * a la web). No se guarda nada: se consulta a Google y se recuerda unos
 * segundos para no repetir la llamada en cada pantalla.
 */

const CACHE_TTL_MS = 60_000;
const GOOGLE_TIMEOUT_MS = 6_000;

type Fetcher = (
  adminUserId: string,
  timeMin: Date,
  timeMax: Date,
) => Promise<GoogleBusyEvent[]>;

let fetcher: Fetcher = async (adminUserId, timeMin, timeMax) => {
  const api = await import("@/server/services/google-calendar-api");
  return api.listGoogleBusyEvents(adminUserId, timeMin, timeMax);
};

/** Solo para pruebas: reemplaza la llamada real a Google. */
export function setGoogleBusyFetcherForTests(next: Fetcher | null) {
  fetcher = next ?? fetcher;
  cache.clear();
}

const cache = new Map<string, { at: number; busy: BusyInterval[] }>();

export interface GoogleBusyResult {
  busy: BusyInterval[];
  /** false = no se pudo consultar a Google; la agenda sigue con datos propios. */
  ok: boolean;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Google Calendar no respondió a tiempo")),
      ms,
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/** Ids de los eventos que creó la web: ya cuentan como citas, no se duplican. */
async function ownEventIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const [appointments, internalEvents] = await Promise.all([
    prisma.appointment.findMany({
      where: { googleEventId: { in: ids } },
      select: { googleEventId: true },
    }),
    isPrismaInternalEventReady()
      ? prisma.internalEvent.findMany({
          where: { googleEventId: { in: ids } },
          select: { googleEventId: true },
        })
      : Promise.resolve([]),
  ]);
  return new Set(
    [...appointments, ...internalEvents]
      .map((row) => row.googleEventId)
      .filter((id): id is string => Boolean(id)),
  );
}

export async function getGoogleBusyIntervals(
  rangeStart: Date,
  rangeEnd: Date,
  options: { fresh?: boolean } = {},
): Promise<GoogleBusyResult> {
  if (!isGoogleCalendarConfigured()) return { busy: [], ok: true };

  const key = `${rangeStart.toISOString()}|${rangeEnd.toISOString()}`;
  if (!options.fresh) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return { busy: hit.busy, ok: true };
    }
  }

  try {
    const connections = await prisma.googleCalendarConnection.findMany({
      where: { invalidatedAt: null },
      select: { userId: true },
    });
    if (connections.length === 0) return { busy: [], ok: true };

    const events = (
      await withTimeout(
        Promise.all(
          connections.map((c) => fetcher(c.userId, rangeStart, rangeEnd)),
        ),
        GOOGLE_TIMEOUT_MS,
      )
    ).flat();

    const own = await ownEventIds(
      events.map((e) => e.id).filter((id): id is string => Boolean(id)),
    );
    const busy = googleEventsToBusy(events, own);
    cache.set(key, { at: Date.now(), busy });
    return { busy, ok: true };
  } catch (err) {
    // Si Google falla, la agenda no se cae: sigue con citas y bloqueos propios.
    console.error("[google-busy] no se pudo leer el calendario", err);
    return { busy: [], ok: false };
  }
}

/**
 * Control al confirmar una reserva: consulta a Google en el momento (sin
 * memoria) para no reservar encima de algo recién agendado.
 */
export async function isBusyInGoogleCalendar(
  startTime: Date,
  endTime: Date,
): Promise<boolean> {
  const { busy } = await getGoogleBusyIntervals(startTime, endTime, {
    fresh: true,
  });
  return overlapsBusy(busy, startTime, endTime);
}
