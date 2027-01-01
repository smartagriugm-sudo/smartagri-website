// Pure aggregation for the inventory statistics page. No React, no I/O, so the
// calculations can be unit-tested in isolation. Everything is derived from the
// real `instruments` + `usage_logs` rows; nothing is fabricated. Metrics that
// need a field the data does not carry yet (e.g. due dates) report `hasData:
// false` so the UI can show an honest empty state instead of a made-up number.

import type { Instrument, UsageLog } from "./inventory";
import { localeOf, type Lang } from "./i18n-core";

export type Delta = {
  current: number;
  previous: number;
  /** percent change vs previous period; null when previous is 0 (i.e. "new") */
  pct: number | null;
  dir: "up" | "down" | "flat";
};
export type NamedCount = { label: string; value: number; slug?: string };
/** One calendar month: `value` is every entry, split into loans and inspections. */
export type MonthPoint = {
  key: string;
  label: string;
  year: string;
  value: number;
  borrow: number;
  check: number;
};
/** Loans of one borrowable instrument, one cell per month of `byMonth`. */
export type UseRow = { label: string; code: string; slug: string; total: number; cells: number[] };
export type DurationBin = { label: string; value: number };
/** The last 12 months, oldest first, for the small charts on the headline figures. */
export type Trend = { entries: number[]; instruments: number[]; people: number[] };
export type ActivityEvent = {
  at: string;
  type: "borrow" | "return" | "check";
  person: string;
  instrument: string;
  slug: string;
};
export type OutRow = {
  instrument: string;
  slug: string;
  borrower: string;
  checkoutAt: string;
  due: string | null;
  overdueDays: number | null;
};
export type StatusRow = {
  label: string;
  value: number;
  pct: number;
  tone: string;
  available: boolean;
};

export type InventoryStats = {
  totalEntries: Delta;
  instrumentsUsed: Delta;
  peopleInvolved: Delta;
  currentlyOut: number;
  trend: Trend;
  byMonth: MonthPoint[];
  useByMonth: UseRow[];
  durations: DurationBin[];
  utilization: { used: number; total: number; pct: number };
  avgDurationDays: number | null;
  onTime: { total: number; onTime: number; pct: number | null; hasData: boolean };
  currentlyOutRows: OutRow[];
  overdueCount: number;
  recentActivity: ActivityEvent[];
  statusBreakdown: StatusRow[];
  byLab: NamedCount[];
  byCategory: NamedCount[];
  topPeople: NamedCount[];
};

const DAY = 86_400_000;
const norm = (s: string | null | undefined) => (s ?? "").trim().replace(/\s+/g, " ");
const ms = (iso: string) => new Date(iso).getTime();
const monthKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthOf = (iso: string | null): string | null => {
  if (!iso) return null;
  const t = ms(iso);
  return isNaN(t) ? null : monthKey(new Date(t));
};
const monthLabel = (key: string, lang: Lang) => {
  const [y, m] = key.split("-");
  return new Date(+y!, +m! - 1, 1).toLocaleDateString(localeOf(lang), { month: "short" });
};
/** Every month from `from` to `to`, so a quiet month shows as an empty one. */
function monthsBetween(from: string, to: string): string[] {
  const [y, m] = from.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < 600; i++) {
    const key = monthKey(new Date(y!, m! - 1 + i, 1));
    if (key > to) break;
    out.push(key);
  }
  return out;
}
const pct = (x: number, total: number) => (total > 0 ? Math.round((x / total) * 100) : 0);
const distinct = <T>(arr: T[], f: (t: T) => string | null | undefined) =>
  new Set(arr.map(f).filter(Boolean)).size;

function makeDelta(current: number, previous: number): Delta {
  return {
    current,
    previous,
    pct: previous > 0 ? ((current - previous) / previous) * 100 : current > 0 ? null : 0,
    dir: current > previous ? "up" : current < previous ? "down" : "flat",
  };
}

/** A borrow log is anything that is not an inspection check (null = legacy borrow). */
export const isBorrow = (l: UsageLog) => l.log_type !== "check";

export function computeInventoryStats(
  instruments: Instrument[],
  allLogs: UsageLog[],
  now: Date,
  lang: Lang = "en",
  /** Only count entries from the last n calendar months (this one included). */
  months: number | null = null,
): InventoryStats {
  const id = lang === "id";
  // Bookings that have not started and cancelled ones are plans, not use.
  const from = months ? monthKey(new Date(now.getFullYear(), now.getMonth() - months + 1, 1)) : null;
  const logs = allLogs.filter(
    (l) =>
      l.status !== "booked" &&
      l.status !== "cancelled" &&
      (!from || (monthOf(l.checkout_at) ?? "") >= from),
  );
  const byId = new Map(instruments.map((i) => [i.id, i]));
  const nameOf = (inst: string) => byId.get(inst)?.name ?? (id ? "Instrumen tidak dikenal" : "Unknown instrument");
  const slugOf = (id: string) => byId.get(id)?.slug ?? "";
  const borrow = logs.filter(isBorrow);
  const checks = logs.filter((l) => l.log_type === "check");

  // ---- period deltas (this calendar month vs last) ----
  const curKey = monthKey(now);
  const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const inMonth = (arr: UsageLog[], key: string) =>
    arr.filter((l) => monthOf(l.checkout_at) === key);
  const curLogs = inMonth(logs, curKey);
  const prevLogs = inMonth(logs, prevKey);

  const totalEntries = makeDelta(curLogs.length, prevLogs.length);
  const instrumentsUsed = makeDelta(
    distinct(curLogs, (l) => l.instrument_id),
    distinct(prevLogs, (l) => l.instrument_id),
  );
  const peopleInvolved = makeDelta(
    distinct(curLogs, (l) => norm(l.borrower_name)),
    distinct(prevLogs, (l) => norm(l.borrower_name)),
  );

  const last12 = monthsBetween(monthKey(new Date(now.getFullYear(), now.getMonth() - 11, 1)), curKey);
  const perMonth = last12.map((k) => inMonth(logs, k));
  const trend: Trend = {
    entries: perMonth.map((m) => m.length),
    instruments: perMonth.map((m) => distinct(m, (l) => l.instrument_id)),
    people: perMonth.map((m) => distinct(m, (l) => norm(l.borrower_name))),
  };

  // ---- monthly time series, loans and inspections apart ----
  const mMap = new Map<string, { borrow: number; check: number }>();
  for (const l of logs) {
    const k = monthOf(l.checkout_at);
    if (!k) continue;
    const m = mMap.get(k) ?? { borrow: 0, check: 0 };
    m[isBorrow(l) ? "borrow" : "check"] += 1;
    mMap.set(k, m);
  }
  const logged = [...mMap.keys()].sort();
  const monthKeys = logged.length
    ? monthsBetween(from ?? logged[0]!, [curKey, logged[logged.length - 1]!].sort()[1]!)
    : [];
  const byMonth: MonthPoint[] = monthKeys.map((key) => {
    const m = mMap.get(key) ?? { borrow: 0, check: 0 };
    return { key, label: monthLabel(key, lang), year: key.slice(0, 4), value: m.borrow + m.check, ...m };
  });

  // ---- utilisation over borrowable (portable) instruments ----
  const portable = instruments.filter((i) => i.kind !== "installed");
  const borrowedIds = new Set(borrow.map((l) => l.instrument_id));
  const usedPortable = portable.filter((i) => borrowedIds.has(i.id)).length;
  const utilization = {
    used: usedPortable,
    total: portable.length,
    pct: pct(usedPortable, portable.length),
  };

  // ---- average loan duration (returned borrows) ----
  const durations = borrow
    .filter((l) => l.returned_at && l.checkout_at)
    .map((l) => (ms(l.returned_at!) - ms(l.checkout_at)) / DAY)
    .filter((d) => d >= 0 && d < 400);
  const avgDurationDays = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : null;

  const bins: [string, number][] = [
    [id ? "Hari yang sama" : "Same day", 1],
    [id ? "1 hari" : "1 day", 2],
    [id ? "2–3 hari" : "2–3 days", 4],
    [id ? "4–7 hari" : "4–7 days", 8],
    [id ? "8–14 hari" : "8–14 days", 15],
    [id ? "15+ hari" : "15+ days", Infinity],
  ];
  const durationBins: DurationBin[] = bins.map(([label, below], i) => ({
    label,
    value: durations.filter((d) => d < below && d >= (i ? bins[i - 1]![1] : 0)).length,
  }));

  // ---- on-time return (needs a due date; empty when none present) ----
  const withDue = borrow.filter((l) => l.expected_return && l.returned_at);
  const onTimeCount = withDue.filter(
    (l) => ms(l.returned_at!) <= ms(l.expected_return!),
  ).length;
  const onTime = {
    total: withDue.length,
    onTime: onTimeCount,
    pct: withDue.length ? Math.round((onTimeCount / withDue.length) * 100) : null,
    hasData: withDue.length > 0,
  };

  // ---- currently out + overdue ----
  const ongoing = borrow.filter((l) => l.status === "ongoing");
  const currentlyOutRows: OutRow[] = ongoing
    .map((l) => {
      const dueMs = l.expected_return ? ms(l.expected_return) : null;
      const overdue =
        dueMs != null ? Math.floor((now.getTime() - dueMs) / DAY) : null;
      return {
        instrument: nameOf(l.instrument_id),
        slug: slugOf(l.instrument_id),
        borrower: l.borrower_name,
        checkoutAt: l.checkout_at,
        due: l.expected_return,
        overdueDays: overdue != null && overdue > 0 ? overdue : null,
      };
    })
    .sort((a, b) => (b.overdueDays ?? 0) - (a.overdueDays ?? 0));
  const overdueCount = currentlyOutRows.filter((r) => r.overdueDays).length;
  const currentlyOut = ongoing.length;

  // ---- recent activity feed ----
  const events: ActivityEvent[] = [];
  for (const l of borrow) {
    if (l.checkout_at)
      events.push({
        at: l.checkout_at,
        type: "borrow",
        person: l.borrower_name,
        instrument: nameOf(l.instrument_id),
        slug: slugOf(l.instrument_id),
      });
    if (l.returned_at)
      events.push({
        at: l.returned_at,
        type: "return",
        person: l.borrower_name,
        instrument: nameOf(l.instrument_id),
        slug: slugOf(l.instrument_id),
      });
  }
  for (const l of checks) {
    if (l.checkout_at)
      events.push({
        at: l.checkout_at,
        type: "check",
        person: l.borrower_name,
        instrument: nameOf(l.instrument_id),
        slug: slugOf(l.instrument_id),
      });
  }
  const recentActivity = events
    .sort((a, b) => ms(b.at) - ms(a.at))
    .slice(0, 10);

  // ---- loan status breakdown ----
  const returned = borrow.filter((l) => l.status === "returned").length;
  const outNotOverdue = Math.max(0, currentlyOut - overdueCount);
  const brokenAssets = instruments.filter((i) => i.status === "broken").length;
  const loanTotal = returned + currentlyOut;
  const statusBreakdown: StatusRow[] = [
    { label: id ? "Dikembalikan" : "Returned", value: returned, pct: pct(returned, loanTotal), tone: "#0B6477", available: true },
    { label: id ? "Sedang dipinjam" : "Currently out", value: outNotOverdue, pct: pct(outNotOverdue, loanTotal), tone: "#45DFB1", available: true },
    { label: id ? "Terlambat" : "Overdue", value: overdueCount, pct: pct(overdueCount, loanTotal), tone: "#F59E0B", available: onTime.hasData || overdueCount > 0 },
    { label: id ? "Rusak / hilang" : "Damaged / lost", value: brokenAssets, pct: 0, tone: "#E5484D", available: false },
  ];

  // ---- loans of every borrowable instrument, month by month ----
  const col = new Map(monthKeys.map((k, i) => [k, i]));
  const useRows = new Map<string, UseRow>(
    portable.map((i) => [
      i.id,
      { label: i.name, code: i.code, slug: i.slug, total: 0, cells: monthKeys.map(() => 0) },
    ]),
  );
  for (const l of borrow) {
    const row = useRows.get(l.instrument_id);
    const c = col.get(monthOf(l.checkout_at) ?? "");
    if (!row || c == null) continue;
    row.cells[c]! += 1;
    row.total += 1;
  }
  const useByMonth = [...useRows.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  // ---- activity by lab / category / person ----
  const tally = (f: (l: UsageLog) => string | null | undefined): NamedCount[] => {
    const m = new Map<string, number>();
    for (const l of logs) {
      const k = f(l);
      if (!k) continue;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  };
  const byLab = tally((l) => byId.get(l.instrument_id)?.lab || (id ? "Tidak diketahui" : "Unknown"));
  const byCategory = tally((l) => byId.get(l.instrument_id)?.category || (id ? "Tanpa kategori" : "Uncategorized"));
  const topPeople = tally((l) => norm(l.borrower_name)).slice(0, 10);

  return {
    totalEntries,
    instrumentsUsed,
    peopleInvolved,
    currentlyOut,
    trend,
    byMonth,
    useByMonth,
    durations: durationBins,
    utilization,
    avgDurationDays,
    onTime,
    currentlyOutRows,
    overdueCount,
    recentActivity,
    statusBreakdown,
    byLab,
    byCategory,
    topPeople,
  };
}

/** "just now" / "3 hours ago" / "2 days ago" / a date for anything older. */
export function relativeTime(iso: string, now: Date, lang: Lang = "en"): string {
  const id = lang === "id";
  const diff = now.getTime() - ms(iso);
  if (isNaN(diff)) return "";
  if (diff < 0) return id ? "baru saja" : "just now";
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return id ? "baru saja" : "just now";
  if (mins < 60) return id ? `${mins} menit lalu` : `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return id ? `${hrs} jam lalu` : `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return id ? `${days} hari lalu` : `${days} day${days > 1 ? "s" : ""} ago`;
  return new Date(ms(iso)).toLocaleDateString(localeOf(lang), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
