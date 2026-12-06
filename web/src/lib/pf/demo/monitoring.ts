import type { Alarm, AlarmRule, Asset, Calibration, LatestReading, RecipeTarget, Series, SeriesPoint } from "../monitoring";
import type { MaintenancePlan, WorkOrder } from "../cost";
import { HOUR, MINUTE, demoId, noise, round, type DemoCtx, type DemoPart, type DemoRow } from "./base";
import { DEMO_RECIPES, memberId, recipeId, type DemoCore } from "./core";

// The demo's monitoring records: the devices in the plant factory and the seedling
// chamber, their calibrations, what they read, the alarm rules and alarms, recipe
// targets, and the maintenance plans and work orders.
//
// Readings are not stored: every value comes from curve() below, a port of the old
// SQL seed's pg_temp.curve. A day's swing, a slower drift over nine days, a little
// deterministic noise, and a few excursions that explain the alarms. The latest
// readings, the charts (pf_reading_series) and the alarm values all ask the same
// function, so they always agree.
//
// The story: everything sends except the rack 2 light sensor, which went quiet five
// hours ago, and the spare climate sensor, on the bench. The tank's pH has been
// creeping up all morning and crossed 6.4 fifty minutes ago (open, nobody has looked
// yet). The seedling chamber ran warm three hours ago; a technician acknowledged it.
// The pH probe's calibration is overdue, and so is the work order for it.

const DAY = 24 * HOUR;

/* ----------------------------------------------------------------- devices */

type DeviceSpec = {
  n: number;
  code: string;
  name: string;
  kind: Asset["kind"];
  model: string;
  serial: string;
  place: "PF01" | "CH1";
  metrics: string[];
  interval_s: number;
  status: Asset["status"];
  notes: string;
  /** Days from today it was put in place. */
  installed: number;
  /** How long ago it last sent, in ms; null for a device that sends nothing. */
  quietFor: number | null;
};

const DEVICES: DeviceSpec[] = [
  { n: 1, code: "IK-01", name: "Grow room climate sensor", kind: "iklim", model: "SHT-CO2 v2", serial: "SN-24A0117", place: "PF01", metrics: ["suhu", "rh", "vpd", "co2"], interval_s: 300, status: "aktif", notes: "Canopy height, between rack 1 and rack 2.", installed: -210, quietFor: 0 },
  { n: 2, code: "NT-01", name: "Tank solution sensor", kind: "nutrisi", model: "AquaProbe 4", serial: "SN-24B0342", place: "PF01", metrics: ["ph", "ec", "do", "suhu_larutan"], interval_s: 300, status: "aktif", notes: "Probes hang in the main nutrient tank.", installed: -210, quietFor: 0 },
  { n: 3, code: "IK-02", name: "Seedling chamber microclimate sensor", kind: "iklim", model: "SHT-CO2 v2", serial: "SN-24A0121", place: "CH1", metrics: ["suhu", "rh", "vpd", "co2", "cahaya"], interval_s: 300, status: "aktif", notes: "Shelf 2, rear wall.", installed: -180, quietFor: 0 },
  { n: 4, code: "LX-01", name: "Rack 2 light sensor", kind: "iklim", model: "Lux-200", serial: "SN-23L0058", place: "PF01", metrics: ["cahaya"], interval_s: 300, status: "aktif", notes: "Top tier of rack 2.", installed: -150, quietFor: 5 * HOUR },
  { n: 5, code: "IK-03", name: "Spare climate sensor", kind: "iklim", model: "SHT-CO2 v1", serial: "SN-23A0009", place: "PF01", metrics: ["suhu"], interval_s: 300, status: "perawatan", notes: "Spare unit, on the bench for recalibration.", installed: -300, quietFor: null },
  // A camera whose bridge counts people (pf-presence.sql). Its code is the feed id in lib/pf/cctv.ts.
  { n: 6, code: "CCTV-GROW", name: "Grow room camera", kind: "kamera", model: "Bardi IDR-IPC-PTZ", serial: "", place: "PF01", metrics: ["orang"], interval_s: 60, status: "aktif", notes: "Stream plant_factory on the CCTV bridge", installed: -120, quietFor: 0 },
];

export const assetId = (n: number) => demoId(31, n);

/** A device's readings fall on its own beat, a few seconds past each interval, as real clocks do. */
const beatOffset = (d: DeviceSpec) => Math.floor(noise(`beat${d.code}`) * Math.min(d.interval_s, 60)) * 1000;

/** The newest reading's time, or null for a device that sends nothing. */
function lastReadingAt(ctx: DemoCtx, d: DeviceSpec): number | null {
  if (d.quietFor === null) return null;
  const step = d.interval_s * 1000;
  const off = beatOffset(d);
  // A minute of slack, as the old seed had, so the newest reading is never in the future.
  const until = ctx.now - d.quietFor - (d.interval_s >= 300 ? MINUTE : 0);
  return Math.floor((until - off) / step) * step + off;
}

/** Every reading time of a device within [from, to]. Readings go back ninety days at most. */
function readingTimes(ctx: DemoCtx, d: DeviceSpec, from: number, to: number): number[] {
  const last = lastReadingAt(ctx, d);
  if (last === null) return [];
  const step = d.interval_s * 1000;
  const off = beatOffset(d);
  const start = Math.max(from, ctx.now - 90 * DAY, ctx.now + d.installed * DAY);
  const end = Math.min(to, last);
  const out: number[] = [];
  for (let t = Math.ceil((start - off) / step) * step + off; t <= end; t += step) out.push(t);
  return out;
}

/* ------------------------------------------------------------ sensor curves */

/** Jakarta wall clock for a moment: hours since midnight, minute of the day, ISO weekday, and the date. */
function jakarta(ms: number) {
  const local = new Date(ms + 7 * HOUR);
  const day = local.getUTCDay();
  return { clock: local.getUTCHours() + local.getUTCMinutes() / 60, minute: local.getUTCHours() * 60 + local.getUTCMinutes(), isoDay: day === 0 ? 7 : day, date: local.toISOString().slice(0, 10) };
}

const DECIMALS: Record<string, number> = { suhu: 2, rh: 1, vpd: 3, co2: 0, cahaya: 0, ph: 3, ec: 3, do: 2, suhu_larutan: 2, orang: 0 };

/** A stretch where a reading leaves its usual curve and moves toward `target`, easing in and out over `ramp`. */
type Excursion = { place: string; metric: string; from: number; to: number; ramp: number; target: (ms: number) => number };

/** The alarm moments, so the excursions that caused them and the alarms themselves agree. */
function alarmTimes(ctx: DemoCtx) {
  const ecOpened = Date.parse(ctx.at(-12, "09:20"));
  const heatOpened = Date.parse(ctx.at(-20, "14:10"));
  return {
    // The dosing pump stopped and the tank ran thin until the concentrate was topped up.
    ec: { opened: ecOpened, ack: ecOpened + 25 * MINUTE, closed: ecOpened + 4 * HOUR },
    // The grow room's air conditioner tripped one afternoon.
    heat: { opened: heatOpened, ack: heatOpened + 10 * MINUTE, closed: heatOpened + 50 * MINUTE },
    // The seedling chamber's cooling is struggling; acknowledged, not yet back in range.
    chamber: { opened: ctx.now - 3 * HOUR, ack: ctx.now - 2 * HOUR },
    // pH crossed 6.4 a little before this, waited out the rule's five minutes, and stays up.
    ph: { opened: ctx.now - 50 * MINUTE },
  };
}

function excursions(ctx: DemoCtx): Excursion[] {
  const a = alarmTimes(ctx);
  return [
    { place: "PF01", metric: "ec", from: a.ec.opened - 30 * MINUTE, to: a.ec.closed + 15 * MINUTE, ramp: 20 * MINUTE, target: () => 0.84 },
    { place: "PF01", metric: "suhu", from: a.heat.opened - 20 * MINUTE, to: a.heat.closed + 10 * MINUTE, ramp: 10 * MINUTE, target: () => 26.7 },
    // Peaked near 27.5 and settling slowly toward 27.3, still above the 27 warning line.
    { place: "CH1", metric: "suhu", from: ctx.now - 3.6 * HOUR, to: Infinity, ramp: 30 * MINUTE, target: (ms) => 27.3 + 0.2 * Math.min(1, (ctx.now - ms) / (3.6 * HOUR)) },
  ];
}

type Visit = { from: number; to: number; people: number };

/** Late visits, outside working hours: each one is an alarm in the history. */
const lateVisits = (ctx: DemoCtx): Visit[] => [{ from: Date.parse(ctx.at(-9, "19:40")), to: Date.parse(ctx.at(-9, "20:05")), people: 1 }];

/**
 * How many people the grow room camera sees in one minute. Weekdays: two in the
 * morning round, one through late morning, nobody at lunch, two in the afternoon,
 * one to close. Saturday: one person, morning only. Sunday: nobody.
 */
function peopleAt(visits: readonly Visit[], ms: number): number {
  for (const v of visits) if (ms >= v.from && ms < v.to) return v.people;
  const { minute, isoDay, date } = jakarta(ms);
  if (isoDay === 7) return 0;
  const blocks: [number, number, number][] = isoDay === 6 ? [[480, 690, 1]] : [[450, 555, 2], [555, 705, 1], [780, 930, 2], [930, 1000, 1]];
  const shift = Math.round((noise(`shift${date}`) - 0.5) * 30);
  for (const [from, to, people] of blocks) {
    if (minute < from + shift || minute >= to + shift) continue;
    const r = noise(`orang${Math.floor(ms / MINUTE)}`);
    return Math.max(0, people - (r < 0.2 ? 1 : 0) + (r > 0.95 ? 1 : 0));
  }
  return 0;
}

/**
 * One reading: the TypeScript form of the old seed's pg_temp.curve, with noise()
 * in place of hashtext so every load gives the same values.
 */
function makeCurve(ctx: DemoCtx) {
  const events = excursions(ctx);
  const visits = lateVisits(ctx);
  const curve = (place: string, metric: string, ms: number): number => {
    if (metric === "vpd") {
      const t = curve(place, "suhu", ms);
      const h = curve(place, "rh", ms);
      return round(0.6108 * Math.exp((17.27 * t) / (t + 237.3)) * (1 - h / 100), 3);
    }
    if (metric === "orang") return peopleAt(visits, ms);
    const hours = ms / HOUR;
    const { clock } = jakarta(ms);
    const daySwing = Math.sin((2 * Math.PI * (hours + 7 - 8)) / 24);
    const drift = Math.sin((2 * Math.PI * hours) / (24 * 9));
    const n = noise(`${place}${metric}${ms}`) * 2 - 1;
    const lampOn = clock >= 6 && clock < 22;
    let v: number;
    if (place === "CH1") {
      v = metric === "suhu" ? 23.8 + 0.7 * daySwing + 0.3 * drift + 0.08 * n
        : metric === "rh" ? 73 - 2.2 * daySwing + 1.0 * drift + 0.5 * n
        : metric === "co2" ? 790 - 35 * daySwing + 25 * drift + 6 * n
        : metric === "cahaya" ? (lampOn ? 12000 + 300 * drift + 120 * n : 0)
        : 0;
    } else {
      const hoursAgo = (ctx.now - ms) / HOUR;
      v = metric === "suhu" ? 22.4 + 1.5 * daySwing + 0.5 * drift + 0.1 * n
        : metric === "rh" ? 68 - 4.5 * daySwing + 2 * drift + 0.6 * n
        : metric === "co2" ? 820 - 70 * daySwing + 40 * drift + 8 * n
        : metric === "cahaya" ? (lampOn ? 14500 + 400 * drift + 150 * n : 0)
        // The pH creep: nothing until five and a half hours ago, then up 0.42 by now.
        : metric === "ph" ? 6.05 + 0.01 * drift + 0.005 * n + (hoursAgo >= 0 ? 0.42 * Math.max(0, 1 - hoursAgo / 5.5) : 0)
        // A week's sawtooth: the tank is topped up with fresh solution once a week.
        : metric === "ec" ? 1.72 - 0.28 * ((((hours % 168) + 168) % 168) / 168) + 0.015 * n
        : metric === "do" ? 7.8 - 0.45 * daySwing + 0.2 * drift + 0.04 * n
        : metric === "suhu_larutan" ? 21.6 + 0.7 * daySwing + 0.3 * drift + 0.05 * n
        : 0;
    }
    for (const e of events) {
      if (e.place !== place || e.metric !== metric || ms < e.from || ms > e.to) continue;
      const w = Math.min(1, (ms - e.from) / e.ramp, (e.to - ms) / e.ramp);
      v = v * (1 - w) + (e.target(ms) + 0.04 * n) * w;
    }
    return round(v, DECIMALS[metric] ?? 2);
  };
  return curve;
}

/* --------------------------------------------------------------- the series */

/** pf_reading_series: five-minute steps up to 48 hours back, hourly summaries up to ninety days. */
function readingSeries(ctx: DemoCtx, core: DemoCore, curve: ReturnType<typeof makeCurve>, args: Record<string, unknown>): Series {
  const place = core.locations.find((l) => l.id === args.place)?.code ?? "";
  const metric = String(args.metric_key ?? "");
  const asked = args.hours == null ? null : Number(args.hours);
  const span = Math.min(Math.max(asked ?? 24, 1), 2160) * HOUR;
  const fine = asked !== null && asked <= 48;
  const stepMinutes = fine ? 5 : 60;
  const bin = stepMinutes * MINUTE;
  const start = ctx.now - span;
  const bins = new Map<number, number[]>();
  for (const d of DEVICES.filter((x) => x.place === place && x.metrics.includes(metric))) {
    // Hourly summaries count only hours that begin inside the span, as `h.hour >= now() - span` does.
    for (const t of readingTimes(ctx, d, fine ? start : Math.ceil(start / HOUR) * HOUR, ctx.now)) {
      const key = Math.floor(t / bin) * bin;
      const list = bins.get(key) ?? [];
      list.push(curve(place, metric, t));
      bins.set(key, list);
    }
  }
  const points: SeriesPoint[] = [...bins.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, values]) => ({
      t: new Date(t).toISOString(),
      v: round(values.reduce((s, x) => s + x, 0) / values.length, 3),
      lo: round(Math.min(...values), 3),
      hi: round(Math.max(...values), 3),
    }));
  return { stepMinutes, points };
}

/* ------------------------------------------------------------ recipe targets */

type Band = [low: number, target: number, high: number];

/** What each phase aims for. Germination is plain water, so no solution targets; seedlings get half strength. */
function phaseTargets(phase: string, crop: number): Record<string, Band> {
  const climate: Record<string, Record<string, Band>> = {
    germinasi: { suhu: [22, 24, 26], rh: [65, 80, 90], vpd: [0.3, 0.6, 1.0], co2: [600, 800, 1000] },
    bibit: { suhu: [21, 23.5, 26], rh: [65, 72, 80], vpd: [0.5, 0.8, 1.1], co2: [700, 800, 1000] },
    vegetatif: { suhu: [20, 22.5, 25], rh: [60, 68, 76], vpd: [0.5, 0.95, 1.3], co2: [700, 850, 1000] },
    pra_panen: { suhu: [19.5, 22, 25], rh: [60, 68, 76], vpd: [0.5, 1.0, 1.3], co2: [700, 800, 1000] },
  };
  // Lettuce, pakcoy and water spinach want a little different strength while growing.
  const grow: Record<number, Band> = { 1: [1.3, 1.6, 1.9], 2: [1.3, 1.6, 1.9], 3: [1.4, 1.7, 2.0], 4: [1.2, 1.5, 1.8] };
  const [low, target, high] = grow[crop];
  const tank: Record<string, Band> = { do: [6.5, 7.5, 9], suhu_larutan: [19, 21.5, 24] };
  const solution: Record<string, Record<string, Band>> = {
    germinasi: {},
    bibit: { ph: [5.8, 6.0, 6.3], ec: [0.8, 1.1, 1.4], ...tank },
    vegetatif: { ph: [5.8, 6.1, 6.4], ec: grow[crop], ...tank },
    // A little leaner before harvest.
    pra_panen: { ph: [5.8, 6.1, 6.4], ec: [round(low - 0.1), round(target - 0.2), round(high - 0.1)], ...tank },
  };
  return { ...climate[phase], ...solution[phase] };
}

/* ------------------------------------------------------------------- the part */

export function monitoringPart(ctx: DemoCtx, core: DemoCore): DemoPart {
  const curve = makeCurve(ctx);
  const place = (code: string) => core.locations.find((l) => l.code === code)!;
  const iso = (ms: number) => new Date(ms).toISOString();

  /* Calibrations. The pH probe's is overdue: its plan has the open work order below. */
  const calibrations = [
    { id: demoId(34, 5), asset_id: assetId(2), metric: "ph", calibrated_at: ctx.at(-190, "10:15"), offset_value: -0.04, slope: 1.02, next_due: ctx.day(-95), notes: "Two-point, buffers 4.01 and 7.00.", by_id: memberId(3) },
    { id: demoId(34, 1), asset_id: assetId(1), metric: "suhu", calibrated_at: ctx.at(-60, "10:00"), offset_value: 0.1, slope: 1, next_due: ctx.day(120), notes: "Against the reference thermometer.", by_id: memberId(3) },
    { id: demoId(34, 2), asset_id: assetId(2), metric: "ph", calibrated_at: ctx.at(-100, "09:30"), offset_value: -0.02, slope: 1.01, next_due: ctx.day(-5), notes: "Two-point, buffers 4.01 and 7.00.", by_id: memberId(3) },
    { id: demoId(34, 3), asset_id: assetId(2), metric: "ec", calibrated_at: ctx.at(-40, "09:45"), offset_value: 0, slope: 1, next_due: ctx.day(50), notes: "1.413 mS/cm standard solution.", by_id: memberId(3) },
    { id: demoId(34, 4), asset_id: assetId(3), metric: "suhu", calibrated_at: ctx.at(-30, "11:00"), offset_value: 0.05, slope: 1, next_due: ctx.day(150), notes: "", by_id: memberId(3) },
  ] satisfies (Calibration & { by_id: string })[];

  /* The newest reading of each device and metric. */
  const latest = DEVICES.flatMap((d) => {
    const ts = lastReadingAt(ctx, d);
    if (ts === null || d.status === "pensiun") return [];
    return d.metrics.map((metric) => ({ asset_id: assetId(d.n), asset_code: d.code, metric, location_id: place(d.place).id, location_code: d.place, ts: iso(ts), value: curve(d.place, metric, ts) }));
  }) satisfies LatestReading[];

  const assets = DEVICES.map((d) => {
    const last = lastReadingAt(ctx, d);
    const linkState: Asset["link_state"] =
      d.status !== "aktif" ? d.status : last === null ? "belum_mengirim" : ctx.now - last > d.interval_s * 3 * 1000 ? "terlambat" : "online";
    // The newest calibration of each metric decides; the earliest of their due dates shows.
    const newest = new Map<string, (typeof calibrations)[number]>();
    for (const c of calibrations.filter((c) => c.asset_id === assetId(d.n))) {
      const seen = newest.get(c.metric);
      if (!seen || c.calibrated_at > seen.calibrated_at) newest.set(c.metric, c);
    }
    const due = [...newest.values()].map((c) => c.next_due).sort()[0] ?? null;
    return {
      id: assetId(d.n),
      code: d.code,
      name: d.name,
      kind: d.kind,
      model: d.model,
      serial: d.serial,
      location_id: place(d.place).id,
      location_code: d.place,
      location_name: place(d.place).name,
      metrics: d.metrics,
      interval_s: d.interval_s,
      status: d.status,
      last_seen_at: last === null ? null : iso(last),
      notes: d.notes,
      created_at: ctx.at(d.installed, "10:00"),
      link_state: linkState,
      next_due: due,
      calibrated: newest.size > 0,
    };
  }) satisfies (Asset & { created_at: string })[];

  /* Alarm rules. The camera's speaks only outside working hours, Monday to Saturday. */
  const ruleBase = { active: true, off_hours_only: false, work_start: "07:00:00", work_end: "17:00:00", work_days: [1, 2, 3, 4, 5] };
  const pf01 = place("PF01").id;
  const ch1 = place("CH1").id;
  const rules = [
    { ...ruleBase, id: demoId(32, 1), location_id: pf01, metric: "ph", warn_low: 5.8, warn_high: 6.4, crit_low: 5.5, crit_high: 6.8, delay_s: 300, created_at: ctx.at(-200, "10:00") },
    { ...ruleBase, id: demoId(32, 2), location_id: pf01, metric: "suhu", warn_low: 18, warn_high: 26, crit_low: 15, crit_high: 30, delay_s: 600, created_at: ctx.at(-200, "10:05") },
    { ...ruleBase, id: demoId(32, 3), location_id: pf01, metric: "ec", warn_low: 1.2, warn_high: 1.9, crit_low: 0.9, crit_high: 2.2, delay_s: 600, created_at: ctx.at(-200, "10:10") },
    { ...ruleBase, id: demoId(32, 4), location_id: ch1, metric: "suhu", warn_low: 20, warn_high: 27, crit_low: 18, crit_high: 30, delay_s: 600, created_at: ctx.at(-175, "09:00") },
    { ...ruleBase, id: demoId(32, 5), location_id: ch1, metric: "rh", warn_low: 55, warn_high: 85, crit_low: 45, crit_high: 92, delay_s: 900, created_at: ctx.at(-175, "09:05") },
    { ...ruleBase, id: demoId(32, 6), location_id: pf01, metric: "do", warn_low: 6, warn_high: null, crit_low: 5, crit_high: null, delay_s: 900, created_at: ctx.at(-150, "14:00") },
    { ...ruleBase, id: demoId(32, 7), location_id: pf01, metric: "orang", warn_low: null, warn_high: 0, crit_low: null, crit_high: null, delay_s: 120, off_hours_only: true, work_days: [1, 2, 3, 4, 5, 6], created_at: ctx.at(-118, "16:00") },
  ] satisfies (AlarmRule & { created_at: string })[];

  /* Alarms. An alarm's value is what the device last sent while it was open. */
  const t = alarmTimes(ctx);
  const nowValue = (device: number, metric: string) => latest.find((r) => r.asset_id === assetId(device) && r.metric === metric)!.value;
  const visit = lateVisits(ctx)[0];
  const alarm = (n: number, rule: number, device: number, level: Alarm["level"], value: number, opened: number, ack: [member: number, at: number] | null, closed: number | null) => {
    const r = rules.find((x) => x.id === demoId(32, rule))!;
    const d = DEVICES.find((x) => x.n === device)!;
    return {
      id: demoId(33, n),
      rule_id: r.id,
      asset_id: assetId(device),
      asset_code: d.code,
      location_code: d.place,
      metric: r.metric,
      level,
      value,
      opened_at: iso(opened),
      ack_by: ack ? memberId(ack[0]) : null,
      ack_at: ack ? iso(ack[1]) : null,
      closed_at: closed === null ? null : iso(closed),
      open: closed === null,
      warn_low: r.warn_low,
      warn_high: r.warn_high,
      crit_low: r.crit_low,
      crit_high: r.crit_high,
    };
  };
  const alarms = [
    alarm(1, 1, 2, "peringatan", nowValue(2, "ph"), t.ph.opened, null, null),
    alarm(2, 4, 3, "peringatan", nowValue(3, "suhu"), t.chamber.opened, [3, t.chamber.ack], null),
    alarm(3, 3, 2, "kritis", 0.86, t.ec.opened, [1, t.ec.ack], t.ec.closed),
    alarm(4, 2, 1, "peringatan", 26.6, t.heat.opened, [1, t.heat.ack], t.heat.closed),
    alarm(5, 7, 6, "peringatan", visit.people, visit.from + 2 * MINUTE, [1, visit.from + 9 * MINUTE], visit.to),
  ] satisfies Alarm[];

  /* Recipe targets, by recipe and phase; the retired first Romaine version keeps its own. */
  let targetN = 0;
  const targets = DEMO_RECIPES.flatMap((r) =>
    ["germinasi", "bibit", "vegetatif", "pra_panen"].flatMap((phase) =>
      Object.entries(phaseTargets(phase, r.crop)).map(([metric, [low, target, high]]) => ({ id: demoId(38, ++targetN), recipe_id: recipeId(r.n), phase, metric, low, target, high })),
    ),
  ) satisfies RecipeTarget[];

  /* Maintenance: one overdue plan with an open order, one due within the week, one far off. */
  const device = (n: number | null) => {
    const d = n === null ? null : DEVICES.find((x) => x.n === n)!;
    return { asset_id: d ? assetId(d.n) : null, asset_code: d?.code ?? null, asset_name: d?.name ?? null };
  };
  const plans = [
    { id: demoId(29, 1), title: "Calibrate the pH and EC probes", ...device(2), every_days: 30, last_done: ctx.day(-38), next_due: ctx.day(-8), notes: "Buffers 4.01 and 7.00, EC standard 1.413. Rinse the probes in clean water first.", active: true, open_order_id: demoId(30, 1) },
    { id: demoId(29, 2), title: "Clean the main pump filter", ...device(null), every_days: 14, last_done: ctx.day(-9), next_due: ctx.day(5), notes: "Switch the pump off at the panel before opening the housing.", active: true, open_order_id: null },
    { id: demoId(29, 3), title: "Check the seedling chamber LED panels", ...device(null), every_days: 90, last_done: ctx.day(-20), next_due: ctx.day(70), notes: "Look for dead strips and wipe the diffusers.", active: true, open_order_id: null },
  ] satisfies MaintenancePlan[];

  // Numbered in the order they were made, the way pf_next_doc_no counts them within a year.
  const woNo = (offset: number, n: number) => `WO-${ctx.day(offset).slice(0, 4)}-${String(n).padStart(4, "0")}`;
  const orders = [
    { id: demoId(30, 3), wo_no: woNo(-40, 11), plan_id: demoId(29, 1), ...device(2), title: "Calibrate the pH and EC probes", kind: "terjadwal", due_on: ctx.day(-38), status: "selesai", done_on: ctx.day(-38), done_note: "Both probes within tolerance after calibration.", cost_idr: 0, created_at: ctx.at(-40, "08:00") },
    // The repair behind cost entry demoId(28, 102) on the Costs page.
    { id: demoId(30, 2), wo_no: woNo(-18, 13), plan_id: null, ...device(null), title: "Replace the pump on rack 1", kind: "perbaikan", due_on: ctx.day(-18), status: "selesai", done_on: ctx.day(-18), done_note: "The old pump leaked at the seal, replaced with a new one.", cost_idr: 450000, created_at: ctx.at(-18, "07:40") },
    { id: demoId(30, 4), wo_no: woNo(-10, 15), plan_id: demoId(29, 2), ...device(null), title: "Clean the main pump filter", kind: "terjadwal", due_on: ctx.day(-10), status: "selesai", done_on: ctx.day(-9), done_note: "Filter rinsed, flow back to normal.", cost_idr: 0, created_at: ctx.at(-10, "07:00") },
    { id: demoId(30, 1), wo_no: woNo(-8, 16), plan_id: demoId(29, 1), ...device(2), title: "Calibrate the pH and EC probes", kind: "terjadwal", due_on: ctx.day(-8), status: "terbuka", done_on: null, done_note: "", cost_idr: 0, created_at: ctx.at(-8, "07:00") },
  ] satisfies (WorkOrder & { created_at: string })[];

  const rows = (list: object[]) => list as DemoRow[];
  return {
    tables: {
      pf_asset_overview: rows(assets),
      pf_reading_latest_view: rows(latest),
      pf_calibration: rows(calibrations),
      pf_alarm_rule: rows(rules),
      pf_alarm_overview: rows(alarms),
      pf_recipe_target: rows(targets),
      pf_maintenance_plan_overview: rows(plans),
      pf_work_order_overview: rows(orders),
    },
    rpc: {
      pf_reading_series: (args) => readingSeries(ctx, core, curve, args),
    },
  };
}
