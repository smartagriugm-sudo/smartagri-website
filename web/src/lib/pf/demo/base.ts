// Shared pieces of the demo Plant Factory's made-up records (lib/pf/demo/).
//
// The demo never reads or writes the database: every screen asks the demo client
// (client.ts), which answers from rows built here. The rows follow the shape of the
// pf_* tables and views exactly, so the pages cannot tell the difference. Dates are
// relative to the day the page is opened, so the demo never goes stale.

/** One table or view: a list of rows, as PostgREST would return them. */
export type DemoRow = Record<string, unknown>;
export type DemoTables = Record<string, DemoRow[]>;
/** A database function the demo can answer, from its arguments. */
export type DemoRpc = (args: Record<string, unknown>) => unknown;

/** What one part of the demo (production, monitoring, trade, people) adds. */
export type DemoPart = { tables: DemoTables; rpc?: Record<string, DemoRpc> };

const DAY_MS = 86_400_000;
const WIB_MS = 7 * 3_600_000;

/** "Now" for the demo and helpers that place records around it, in Jakarta time (UTC+7, no DST). */
export type DemoCtx = {
  now: number;
  /** Today in Jakarta, YYYY-MM-DD. */
  today: string;
  /** The date `offset` days from today (negative is the past), YYYY-MM-DD. */
  day: (offset: number) => string;
  /** A moment on that day at a Jakarta clock time such as "08:30", as an ISO timestamp. */
  at: (offset: number, clock: string) => string;
  /** A moment `ms` before now, as an ISO timestamp. */
  ago: (ms: number) => string;
  /** The first day of the month `monthsBack` months before this one, YYYY-MM-DD. */
  monthStart: (monthsBack: number) => string;
};

export function demoCtx(now = Date.now()): DemoCtx {
  const today = new Date(now + WIB_MS).toISOString().slice(0, 10);
  const base = Date.parse(`${today}T00:00:00Z`);
  const day = (offset: number) => new Date(base + offset * DAY_MS).toISOString().slice(0, 10);
  return {
    now,
    today,
    day,
    at: (offset, clock) => new Date(Date.parse(`${day(offset)}T${clock}:00+07:00`)).toISOString(),
    ago: (ms) => new Date(now - ms).toISOString(),
    monthStart: (monthsBack) => {
      const [y, m] = today.split("-").map(Number);
      const d = new Date(Date.UTC(y, m - 1 - monthsBack, 1));
      return d.toISOString().slice(0, 10);
    },
  };
}

export const HOUR = 3_600_000;
export const MINUTE = 60_000;

/**
 * A stable id for a demo row: `d0000000-0000-4000-8000-` then a four digit domain
 * and an eight digit number. Same scheme as the old SQL seed, so a row is easy to
 * recognise as made up.
 */
export function demoId(domain: number, n: number): string {
  return `d0000000-0000-4000-8000-${String(domain).padStart(4, "0")}${String(n).padStart(8, "0")}`;
}

/** Small deterministic hash in [0, 1), so made-up variation is the same on every load. */
export function noise(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

export const round = (n: number, places = 2) => Number(n.toFixed(places));
