// Field sites: readings an on-site edge PC pushes to /api/edge/ingest, read back for
// /indoor-farming/dashboard/field. Tables and access rules: supabase/edge-sync.sql.
// Unlike the rest of the indoor dashboard (a simulated demo), every number here was
// measured. Row Level Security decides which sites an account sees: lab admins see
// all of them, researchers and partners only the ones a lab admin shared with them.
import { supabase } from "../auth/supabase";

/** Which agrosphere dashboard a site belongs to (edge_site.kind). */
export type SiteKind = "greenhouse" | "open-field";

export type EdgeSite = {
  id: string;
  code: string;
  name: string;
  /** Missing on a database from before open-field sites, where every site is a greenhouse. */
  kind?: SiteKind;
  location: string;
  interval_s: number;
  last_seen_at: string | null;
};

export type EdgeDevice = {
  id: string;
  site_id: string;
  source_id: string;
  name: string;
  kind: string;
  zone: string;
  metrics: string[];
  last_seen_at: string | null;
};

export type EdgeLatest = { device_id: string; metric: string; ts: string; value: number };

export type EdgeActuator = {
  id: string;
  site_id: string;
  name: string;
  kind: string;
  zone: string;
  is_on: boolean | null;
  mode: string;
  online: boolean | null;
  changed_at: string | null;
  updated_at: string;
};

export type EdgePoint = { t: string; v: number; lo: number; hi: number };

export type SiteMember = {
  user_id: string;
  email: string;
  full_name: string;
  lab_role: string;
  status: string;
  added_at: string;
};

/* ------------------------------------------------------------------ metrics */

export type MetricMeta = { label: string; unit: string; decimals: number; color: string };

// A reading's colour marks its family, not the reading itself: heat warm, water and
// air moisture teal, soil earth, the rest the brand's deep teal or grey. Five hues in
// all, from the brand palette plus one warm and one earth tone, so a page of readings
// stays calm. A chart of one reading draws in SERIES_COLOR whatever its family.
const HEAT = "#C2622D";
const WATER = "#0E7C86";
const SOIL = "#8B5E34";
const AIR = "#0B6477";
const QUIET_TONE = "#6B7A7F";

const METRIC_META: Record<string, MetricMeta> = {
  temperature: { label: "Air temperature", unit: "°C", decimals: 1, color: HEAT },
  humidity: { label: "Relative humidity", unit: "%", decimals: 0, color: WATER },
  co2: { label: "CO₂", unit: "ppm", decimals: 0, color: AIR },
  vpd: { label: "VPD", unit: "kPa", decimals: 2, color: AIR },
  battery: { label: "Battery", unit: "V", decimals: 2, color: QUIET_TONE },
  water_temp: { label: "Solution temperature", unit: "°C", decimals: 1, color: HEAT },
  ph: { label: "pH", unit: "", decimals: 2, color: WATER },
  ec: { label: "EC", unit: "mS/cm", decimals: 2, color: WATER },
  do: { label: "Dissolved oxygen", unit: "mg/L", decimals: 1, color: WATER },
  pressure: { label: "Air pressure", unit: "hPa", decimals: 1, color: QUIET_TONE },
  soil_moisture: { label: "Soil moisture", unit: "%", decimals: 0, color: SOIL },
  soil_temp: { label: "Soil temperature", unit: "°C", decimals: 1, color: SOIL },
  rainfall: { label: "Rainfall", unit: "mm", decimals: 1, color: WATER },
  solar_radiation: { label: "Solar radiation", unit: "W/m²", decimals: 0, color: HEAT },
  wind_speed: { label: "Wind speed", unit: "m/s", decimals: 1, color: AIR },
  wind_dir: { label: "Wind direction", unit: "°", decimals: 0, color: QUIET_TONE },
  // Water level recorders (AWLR): the ultrasonic sensor's distance to the water, or the level worked out from it.
  distance: { label: "Distance", unit: "cm", decimals: 1, color: WATER },
  water_level: { label: "Water level", unit: "cm", decimals: 1, color: WATER },
};

/** The line of a chart that shows one reading. */
export const SERIES_COLOR = "#14919B";

/**
 * General reference ranges drawn behind a reading's chart, so a reader can tell a
 * good value from a worrying one. Textbook ranges for leafy crops, not a site's own
 * targets: VPD for active growth, pH of a hydroponic nutrient solution.
 */
export const METRIC_BAND: Record<string, { low: number; high: number }> = {
  vpd: { low: 0.8, high: 1.2 },
  ph: { low: 5.5, high: 6.5 },
};

/**
 * A numbered copy of a known reading, as when one device carries two sensors of a kind
 * ("distance_1", "distance_2" on the AWLR Sewon): the known name and its number.
 */
export function numberedMetric(metric: string): { base: string; n: string } | null {
  const m = /^(.+)_(\d+)$/.exec(metric);
  return m && METRIC_META[m[1]] ? { base: m[1], n: m[2] } : null;
}

/** The reading a metric key stands for, so "distance_2" shares the unit and band of "distance". */
export function baseMetric(metric: string): string {
  return METRIC_META[metric] ? metric : numberedMetric(metric)?.base ?? metric;
}

export function metricMeta(metric: string): MetricMeta {
  const known = METRIC_META[metric];
  if (known) return known;
  const numbered = numberedMetric(metric);
  if (numbered) {
    const meta = METRIC_META[numbered.base];
    return { ...meta, label: `${meta.label} ${numbered.n}` };
  }
  return { label: metric.replace(/_/g, " "), unit: "", decimals: 2, color: "#0B6477" };
}

export function formatMetric(metric: string, value: number | null | undefined, withUnit = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  const m = metricMeta(metric);
  const text = value.toFixed(m.decimals);
  return withUnit && m.unit ? `${text} ${m.unit}` : text;
}

export const KIND_LABEL: Record<string, string> = {
  engrow: "Climate sensor (Engrow)",
  nutrigrow: "Nutrient controller (Nutrigrow)",
  aws: "Weather station (AWS)",
  other: "Device",
};

export const MODE_LABEL: Record<string, string> = { auto: "Automatic", manual: "Manual", pause: "Paused" };

/* ------------------------------------------------------------------ freshness */

/** A site counts as offline after three missed pushes. */
export function siteOnline(site: Pick<EdgeSite, "last_seen_at" | "interval_s">, now = Date.now()): boolean {
  if (!site.last_seen_at) return false;
  return now - new Date(site.last_seen_at).getTime() <= Math.max(site.interval_s, 10) * 3 * 1000;
}

/** Readings arrive as closed 10-minute averages, pushed once per window, so the newest one is
    normally 12 to 22 minutes old. A device is stale after 45 minutes without one. */
export const DEVICE_STALE_MS = 45 * 60_000;

export function deviceFresh(lastSeen: string | null, now = Date.now()): boolean {
  return !!lastSeen && now - new Date(lastSeen).getTime() <= DEVICE_STALE_MS;
}

export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/* ------------------------------------------------------------------ ranges */

export type RangeKey = "24h" | "7d" | "30d";
export const RANGES: { key: RangeKey; label: string; hours: number }[] = [
  { key: "24h", label: "24 hours", hours: 24 },
  { key: "7d", label: "7 days", hours: 24 * 7 },
  { key: "30d", label: "30 days", hours: 24 * 30 },
];
export const SERIES_POINTS = 300;

/** Bucket size edge_series() uses for a span: never finer than the 10-minute averages. */
export function stepMinutesFor(hours: number, points = SERIES_POINTS): number {
  return Math.max(600, Math.ceil((hours * 3600) / Math.min(Math.max(points, 10), 1000))) / 60;
}

/* ------------------------------------------------------------------ data access */

type Result<T> = { data: T; error: string | null };

const fail = <T,>(data: T, error: string): Result<T> => ({ data, error });

export async function loadSites(): Promise<Result<EdgeSite[]>> {
  if (!supabase) return fail([], "Sign-in is not configured on this deployment.");
  const cols = "id,code,name,location,interval_s,last_seen_at";
  const first = await supabase.from("edge_site").select(`${cols},kind`).order("name");
  // A database from before open-field sites has no kind column yet: read without it.
  const res = first.error && /kind/.test(first.error.message) ? await supabase.from("edge_site").select(cols).order("name") : first;
  return { data: (res.data as EdgeSite[] | null) ?? [], error: res.error?.message ?? null };
}

export type SiteSnapshot = { devices: EdgeDevice[]; latest: EdgeLatest[]; actuators: EdgeActuator[] };

export async function loadSnapshot(siteId: string): Promise<Result<SiteSnapshot>> {
  const empty: SiteSnapshot = { devices: [], latest: [], actuators: [] };
  if (!supabase) return fail(empty, "Sign-in is not configured on this deployment.");
  const [d, l, a] = await Promise.all([
    supabase.from("edge_device").select("id,site_id,source_id,name,kind,zone,metrics,last_seen_at").eq("site_id", siteId).order("zone").order("name"),
    supabase.from("edge_latest").select("device_id,metric,ts,value").eq("site_id", siteId),
    supabase.from("edge_actuator").select("id,site_id,name,kind,zone,is_on,mode,online,changed_at,updated_at").eq("site_id", siteId).order("zone").order("name"),
  ]);
  const error = d.error?.message ?? l.error?.message ?? a.error?.message ?? null;
  return {
    data: {
      devices: (d.data as EdgeDevice[] | null) ?? [],
      latest: ((l.data as EdgeLatest[] | null) ?? []).map((r) => ({ ...r, value: Number(r.value) })),
      actuators: (a.data as EdgeActuator[] | null) ?? [],
    },
    error,
  };
}

export async function loadSeries(deviceId: string, metric: string, hours: number, now = Date.now()): Promise<Result<EdgePoint[]>> {
  if (!supabase) return fail([], "Sign-in is not configured on this deployment.");
  const { data, error } = await supabase.rpc("edge_series", {
    device: deviceId,
    metric_key: metric,
    from_ts: new Date(now - hours * 3_600_000).toISOString(),
    to_ts: new Date(now).toISOString(),
    points: SERIES_POINTS,
  });
  const rows = (data as { ts: string; value: number; min_value: number; max_value: number }[] | null) ?? [];
  return {
    data: rows.map((r) => ({ t: r.ts, v: Number(r.value), lo: Number(r.min_value), hi: Number(r.max_value) })),
    error: error?.message ?? null,
  };
}

/** Rows per request: the API's default cap, so no page is cut short silently. */
const READINGS_PAGE = 1000;

export type ReadingRow = { device_id: string; metric: string; ts: string; value: number };

/**
 * Every stored reading of a site between two moments (`to` excluded), oldest first,
 * fetched a page at a time. `deviceId` limits it to one device. Stops with the error
 * "too-many" past `max` rows instead of filling the browser's memory.
 */
export async function loadReadings(
  siteId: string,
  fromIso: string,
  toIso: string,
  opts: { deviceId?: string; max: number; onProgress?: (rows: number) => void },
): Promise<Result<ReadingRow[]>> {
  if (!supabase) return fail([], "Sign-in is not configured on this deployment.");
  const out: ReadingRow[] = [];
  for (let start = 0; ; start += READINGS_PAGE) {
    let q = supabase.from("edge_reading").select("device_id,metric,ts,value").eq("site_id", siteId).gte("ts", fromIso).lt("ts", toIso);
    if (opts.deviceId) q = q.eq("device_id", opts.deviceId);
    const { data, error } = await q.order("ts").order("device_id").order("metric").range(start, start + READINGS_PAGE - 1);
    if (error) return fail([], error.message);
    const rows = (data as ReadingRow[] | null) ?? [];
    out.push(...rows);
    if (out.length > opts.max) return fail([], "too-many");
    opts.onProgress?.(out.length);
    if (rows.length < READINGS_PAGE) return { data: out, error: null };
  }
}

/* ------------------------------------------------------------------ admin */

export async function saveSite(site: { id: string | null; code: string; name: string; location: string; interval_s: number; kind: SiteKind }): Promise<Result<string | null>> {
  if (!supabase) return fail(null, "Sign-in is not configured on this deployment.");
  const { data, error } = await supabase.rpc("edge_admin_save_site", {
    site: site.id,
    site_code: site.code,
    site_name: site.name,
    site_location: site.location,
    push_interval: site.interval_s,
    site_kind: site.kind,
  });
  return { data: (data as string | null) ?? null, error: error?.message ?? null };
}

export async function issueToken(siteId: string): Promise<Result<string | null>> {
  if (!supabase) return fail(null, "Sign-in is not configured on this deployment.");
  const { data, error } = await supabase.rpc("edge_admin_issue_token", { site: siteId });
  return { data: (data as string | null) ?? null, error: error?.message ?? null };
}

export async function loadAccess(siteId: string): Promise<Result<SiteMember[]>> {
  if (!supabase) return fail([], "Sign-in is not configured on this deployment.");
  const { data, error } = await supabase.rpc("edge_admin_site_access", { site: siteId });
  return { data: (data as SiteMember[] | null) ?? [], error: error?.message ?? null };
}

export async function addMember(siteId: string, email: string): Promise<Result<null>> {
  if (!supabase) return fail(null, "Sign-in is not configured on this deployment.");
  const { error } = await supabase.rpc("edge_admin_add_member", { site: siteId, member_email: email });
  return { data: null, error: error?.message ?? null };
}

export async function removeMember(siteId: string, userId: string): Promise<Result<null>> {
  if (!supabase) return fail(null, "Sign-in is not configured on this deployment.");
  const { error } = await supabase.rpc("edge_admin_remove_member", { site: siteId, member: userId });
  return { data: null, error: error?.message ?? null };
}

/** Site codes: lower case letters, digits and dashes, as edge_site checks. */
export function validSiteCode(code: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,39}$/.test(code.trim().toLowerCase());
}

/* ------------------------------------------------------------------ summaries */

/** Latest value per device and metric, keyed `${device_id}:${metric}`. */
export function latestByKey(latest: EdgeLatest[]): Map<string, { value: number; ts: string }> {
  const m = new Map<string, { value: number; ts: string }>();
  for (const l of latest) m.set(`${l.device_id}:${l.metric}`, { value: l.value, ts: l.ts });
  return m;
}

/** Order in which the greenhouse overview shows its headline readings. */
export const HEADLINE_METRICS = ["temperature", "humidity", "vpd", "co2", "water_temp", "ph", "ec", "do", "wind_speed", "pressure"];

export type Headline = { device: EdgeDevice; metric: string; value: number; ts: string };

/**
 * One reading per headline metric, from the first reporting device that measures it,
 * so a site with two climate sensors shows one air temperature, not two.
 */
export function headlineReadings(snap: SiteSnapshot, limit = 8): Headline[] {
  const latest = latestByKey(snap.latest);
  const out: Headline[] = [];
  // The usual readings first, then anything else the site measures (an open field's
  // soil, a water level recorder's distance), but never a device's own battery.
  const listed = new Set(snap.devices.flatMap((d) => d.metrics));
  const others = [...listed].filter((m) => !HEADLINE_METRICS.includes(m) && baseMetric(m) !== "battery").sort();
  for (const metric of [...HEADLINE_METRICS, ...others]) {
    for (const device of snap.devices) {
      if (!device.metrics.includes(metric)) continue;
      const v = latest.get(`${device.id}:${metric}`);
      if (!v) continue;
      out.push({ device, metric, value: v.value, ts: v.ts });
      break;
    }
    if (out.length >= limit) break;
  }
  return out;
}

export type SiteSummary = {
  devices: number;
  reporting: number;
  silent: EdgeDevice[];
  actuators: number;
  on: number;
  relaysOffline: EdgeActuator[];
  notAutomatic: EdgeActuator[];
  newest: string | null;
};

/** Counts for the overview tiles and the "needs attention" list. */
export function summarize(snap: SiteSnapshot, now = Date.now()): SiteSummary {
  const silent = snap.devices.filter((d) => !deviceFresh(d.last_seen_at, now));
  let newest: string | null = null;
  for (const l of snap.latest) if (!newest || l.ts > newest) newest = l.ts;
  return {
    devices: snap.devices.length,
    reporting: snap.devices.length - silent.length,
    silent,
    actuators: snap.actuators.length,
    on: snap.actuators.filter((a) => a.is_on).length,
    relaysOffline: snap.actuators.filter((a) => a.online === false),
    notAutomatic: snap.actuators.filter((a) => a.mode !== "auto"),
    newest,
  };
}

/** Latest, lowest, highest and mean of a series' averages, or null when it is empty. */
export function seriesStats(points: EdgePoint[]): { last: number; min: number; max: number; mean: number } | null {
  if (points.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const p of points) {
    min = Math.min(min, p.v);
    max = Math.max(max, p.v);
    sum += p.v;
  }
  return { last: points[points.length - 1].v, min, max, mean: sum / points.length };
}
