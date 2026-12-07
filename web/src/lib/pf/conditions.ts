import { METRICS, formatValue, latestAt, metricInfo, metricLabel, metricsAt, rangeState, type Asset, type LatestReading, type PlaceCode, type RangeState, type RecipeTarget, type SeriesPoint } from "./monitoring";
import type { Lang } from "../i18n-core";

// What the front page reads about the air and the water at one facility. The
// microclimate and nutrient parameters a place is meant to measure always come first,
// empty until a device reports them; anything else its devices send (a camera's
// people count) follows. A place with no device says the sensors are not connected yet.

export type ConditionRow = {
  metric: string;
  label: string;
  unit: string;
  /** Null while no device reports it. */
  value: number | null;
  /** A device at this place is registered to send this metric. */
  reported: boolean;
  band: Pick<RecipeTarget, "low" | "high"> | null;
};

/** `noSensors`: no device at this place yet, so every value is empty. */
export type Conditions = { rows: ConditionRow[]; noSensors: boolean };

/** What each place is meant to measure, shown empty until its sensors arrive. */
const EXPECTED: Record<PlaceCode, readonly string[]> = {
  PF01: ["suhu", "rh", "vpd", "co2", "ph", "ec", "do", "suhu_larutan"],
  CH1: ["suhu", "rh", "vpd", "co2", "cahaya"],
};

export function conditionsAt(place: PlaceCode, assets: readonly Asset[], latest: readonly LatestReading[], targetOf: (metric: string) => Pick<RecipeTarget, "low" | "high"> | null = () => null, lang: Lang = "en"): Conditions {
  const sent = metricsAt(assets, place);
  const row = (metric: string): ConditionRow => {
    const info = metricInfo(metric);
    const reported = sent.includes(metric);
    const value = reported ? (latestAt(latest, place, metric)?.value ?? null) : null;
    return { metric, label: lang === "id" ? metricLabel(metric, lang) : info.label, unit: info.unit, value, reported, band: targetOf(metric) };
  };
  const expected = METRICS.map((m) => m.key as string).filter((k) => EXPECTED[place].includes(k));
  const extra = sent.filter((k) => !EXPECTED[place].includes(k));
  return { noSensors: sent.length === 0, rows: [...expected, ...extra].map(row) };
}

/** Minutes between points for a span, so a chart holds about the same number of them. */
export const stepFor = (hours: number) => (hours <= 6 ? 5 : hours <= 24 ? 15 : hours <= 168 ? 60 : 240);

export function summarize(points: readonly Pick<SeriesPoint, "v">[]) {
  if (points.length === 0) return null;
  const values = points.map((p) => p.v);
  return { min: Math.min(...values), max: Math.max(...values), avg: values.reduce((a, b) => a + b, 0) / values.length };
}

export const STATE_WORD: Record<RangeState, string> = { ok: "OK", rendah: "Low", tinggi: "High" };
const STATE_WORD_ID: Record<RangeState, string> = { ok: "OK", rendah: "Rendah", tinggi: "Tinggi" };

export const stateWord = (state: RangeState, lang: Lang = "en") => (lang === "id" ? STATE_WORD_ID : STATE_WORD)[state];

export const rowState = (row: ConditionRow) => (row.value === null ? null : rangeState(row.value, row.band));

export const rowValue = (row: ConditionRow, lang: Lang = "en") => (row.value === null ? "-" : formatValue(row.metric, row.value, lang));

/* ------------------------------------------------------------ colour and groups */

/**
 * One colour per parameter, the same on every chart, so a line keeps its identity when
 * it moves between a single chart and a combined one. Four hues, checked for colour
 * blindness with the dataviz validator: warm for temperature, blue for water in the air
 * and oxygen in the water, the brand's teal for VPD and EC, magenta for the chemistry
 * of CO2 and pH. Each group uses every hue once, so its lines stay distinct.
 */
const METRIC_COLORS: Record<string, string> = {
  suhu: "#D9541E",
  rh: "#1E73D8",
  vpd: "#0E9B7A",
  co2: "#B5309A",
  cahaya: "#A67C00",
  suhu_larutan: "#D9541E",
  ph: "#B5309A",
  ec: "#0E9B7A",
  do: "#1E73D8",
  orang: "#0B6477",
};

export const metricColor = (metric: string) => METRIC_COLORS[metric] ?? "#14919B";

export type ChartGroup = { key: string; label: string; metrics: readonly string[] };

export const CHART_GROUPS: readonly ChartGroup[] = [
  { key: "iklim", label: "Microclimate", metrics: ["suhu", "rh", "vpd", "co2"] },
  { key: "nutrisi", label: "Nutrients", metrics: ["suhu_larutan", "ph", "ec", "do"] },
];

const CHART_GROUP_ID: Record<string, string> = { iklim: "Iklim mikro", nutrisi: "Nutrisi" };

export const chartGroupLabel = (g: ChartGroup, lang: Lang = "en") => (lang === "id" ? (CHART_GROUP_ID[g.key] ?? g.label) : g.label);

/** The groups a place can draw: at least two of their parameters must be there. */
export const groupsAt = (metrics: readonly string[]) => CHART_GROUPS.filter((g) => g.metrics.filter((m) => metrics.includes(m)).length >= 2);

/**
 * The working range of each parameter. On a combined chart each line has its own axis,
 * fitted to the data, and an axis never gets narrower than a quarter of this range: a
 * steady reading should look steady, not like a swing that fills the chart.
 */
export const METRIC_SCALE: Record<string, readonly [number, number]> = {
  suhu: [18, 28],
  rh: [50, 90],
  vpd: [0.2, 1.6],
  co2: [500, 1200],
  suhu_larutan: [17, 27],
  ph: [5, 7],
  ec: [0.8, 2.2],
  do: [5, 10],
  orang: [0, 4],
};

const MIN_SPAN_SHARE = 0.25;
const TICK_COUNT = 5;
const TICK_STEPS = [1, 2, 2.5, 3, 4, 5, 6, 8, 10, 20];

/**
 * Five round values covering the readings. Always five, so every axis on a chart shares
 * the same gridlines. The steps are even and the top value is at or above the highest reading.
 */
export function axisTicks(metric: string, values: readonly number[]): { ticks: number[]; decimals: number } {
  const [low, high] = METRIC_SCALE[metric] ?? [0, 0];
  const minSpan = (high - low) * MIN_SPAN_SHARE;
  const min = values.length ? Math.min(...values) : low;
  const max = values.length ? Math.max(...values) : high;
  const spare = Math.max(minSpan - (max - min), 0) / 2;
  const bottom = min - spare;
  const top = max + spare;
  const raw = (top - bottom || 1) / (TICK_COUNT - 1);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const m of TICK_STEPS) {
    const step = m * magnitude;
    const start = Math.floor(bottom / step + 1e-9) * step;
    if (start + step * (TICK_COUNT - 1) >= top - 1e-9) {
      const decimals = Math.max(0, (Number(step.toFixed(6)).toString().split(".")[1] ?? "").length);
      return { ticks: Array.from({ length: TICK_COUNT }, (_, i) => Number((start + step * i).toFixed(decimals))), decimals };
    }
  }
  return { ticks: Array.from({ length: TICK_COUNT }, (_, i) => bottom + raw * i), decimals: 2 };
}

/** Several series on one time axis. A silence longer than a few steps stays a gap in every line. */
export function mergeSeries(series: readonly { key: string; points: readonly Pick<SeriesPoint, "t" | "v">[] }[], stepMinutes: number) {
  const byTime = new Map<number, { t: number; [key: string]: number | null }>();
  for (const { key, points } of series) {
    for (const p of points) {
      const t = new Date(p.t).getTime();
      const row = byTime.get(t) ?? { t };
      row[key] = p.v;
      byTime.set(t, row);
    }
  }
  const sorted = [...byTime.values()].sort((a, b) => a.t - b.t);
  const gap = stepMinutes * 60_000 * 2.5;
  const rows: typeof sorted = [];
  sorted.forEach((row, i) => {
    if (i > 0 && row.t - sorted[i - 1].t > gap) rows.push({ t: sorted[i - 1].t + stepMinutes * 60_000 });
    rows.push(row);
  });
  return rows;
}

/* ------------------------------------------------------------- a chosen range */

/** How far back sensor summaries go, the same limit as pf_reading_series. */
export const MAX_RANGE_DAYS = 90;

/** Reads the two date fields. Returns the range in milliseconds, or what is wrong with it. */
export function parseCustomRange(fromText: string, toText: string, now: number, lang: Lang = "en"): { from: number; to: number } | { error: string } {
  const id = lang === "id";
  const from = new Date(fromText).getTime();
  const to = new Date(toText).getTime();
  if (!fromText || !toText || Number.isNaN(from) || Number.isNaN(to)) return { error: id ? "Isi kedua tanggal dan jam." : "Fill in both dates and times." };
  if (from >= to) return { error: id ? "Waktu mulai harus sebelum waktu selesai." : "The start time must be before the end time." };
  if (from > now) return { error: id ? "Waktu mulai tidak boleh di masa depan." : "The start time cannot be in the future." };
  if (from < now - MAX_RANGE_DAYS * 86_400_000) return { error: id ? `Data tersedia hingga ${MAX_RANGE_DAYS} hari ke belakang.` : `Data available up to ${MAX_RANGE_DAYS} days back.` };
  return { from, to: Math.min(to, now) };
}

/** A moment as a datetime-local field wants it, in the viewer's own clock. */
export function toDateTimeLocal(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
