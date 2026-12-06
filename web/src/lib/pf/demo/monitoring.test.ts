import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { forceErpDemo } from "../demo-mode";
import { fetchPlans, fetchWorkOrders } from "../cost";
import { fetchAlarmHistory, fetchAlarmRules, fetchAssetLocations, fetchAssets, fetchCalibrations, fetchMonitoringSummary, fetchRecipeTargets, fetchSeries, isStale, latestAt, rangeState } from "../monitoring";
import { recipeId } from "./core";

// The demo's monitoring records, read through the real lib/pf functions, the way
// the pages read them.

beforeAll(() => forceErpDemo(true));
afterAll(() => forceErpDemo(null));

const placeId = async (code: string) => (await fetchAssetLocations()).find((l) => l.code === code)!.id;

describe("the demo's devices and readings", () => {
  it("has devices that send, one gone quiet and one on the bench", async () => {
    const assets = await fetchAssets();
    const state = Object.fromEntries(assets.map((a) => [a.code, a.link_state]));
    expect(state["IK-01"]).toBe("online");
    expect(state["NT-01"]).toBe("online");
    expect(state["IK-02"]).toBe("online");
    expect(state["CCTV-GROW"]).toBe("online");
    expect(state["LX-01"]).toBe("terlambat");
    expect(state["IK-03"]).toBe("perawatan");
    for (const a of assets) {
      expect(a.location_code === "PF01" || a.location_code === "CH1").toBe(true);
      expect(a.metrics.length).toBeGreaterThan(0);
    }
    // The pH calibration is overdue, so NT-01 shows a due date in the past.
    const nt = assets.find((a) => a.code === "NT-01")!;
    expect(nt.calibrated).toBe(true);
    expect(nt.next_due! < new Date().toISOString().slice(0, 10)).toBe(true);
  });

  it("has fresh readings at both places, healthy apart from the alarms", async () => {
    const { assets, latest } = await fetchMonitoringSummary();
    const now = new Date();
    for (const metric of ["suhu", "rh", "vpd", "co2", "ec", "do", "suhu_larutan"]) {
      const r = latestAt(latest, "PF01", metric)!;
      expect(r, metric).not.toBeNull();
      expect(isStale(r, assets, now), metric).toBe(false);
    }
    for (const metric of ["suhu", "rh", "vpd", "co2", "cahaya"]) {
      const r = latestAt(latest, "CH1", metric)!;
      expect(r, metric).not.toBeNull();
      expect(isStale(r, assets, now), metric).toBe(false);
    }
    // The rack 2 light sensor's last value is five hours old; the spare sends nothing.
    expect(isStale(latestAt(latest, "PF01", "cahaya")!, assets, now)).toBe(true);
    expect(latest.some((r) => r.asset_code === "IK-03")).toBe(false);
    // Values sit inside the vegetative band, apart from pH, which is why its alarm is open.
    const veg = (await fetchRecipeTargets(recipeId(1))).filter((t) => t.phase === "vegetatif");
    for (const metric of ["suhu", "rh", "vpd", "co2", "ec", "do", "suhu_larutan"]) {
      expect(rangeState(latestAt(latest, "PF01", metric)!.value, veg.find((t) => t.metric === metric)), metric).toBe("ok");
    }
    expect(latestAt(latest, "PF01", "ph")!.value).toBeGreaterThan(6.4);
  });
});

describe("the demo's alarms", () => {
  it("has an open pH warning nobody has handled and an acknowledged chamber warning", async () => {
    const { alarms, latest } = await fetchMonitoringSummary();
    expect(alarms.every((a) => a.open)).toBe(true);
    const ph = alarms.find((a) => a.metric === "ph")!;
    expect(ph.ack_at).toBeNull();
    expect(ph.value).toBeGreaterThan(ph.warn_high!);
    expect(ph.value).toBe(latestAt(latest, "PF01", "ph")!.value);
    const chamber = alarms.find((a) => a.metric === "suhu" && a.location_code === "CH1")!;
    expect(chamber.ack_by).not.toBeNull();
    expect(chamber.value).toBeGreaterThan(chamber.warn_high!);
    // Newest first, as the page asks.
    expect(alarms[0].id).toBe(ph.id);
  });

  it("keeps closed alarms as history, and rules for each", async () => {
    const history = await fetchAlarmHistory();
    expect(history.length).toBeGreaterThanOrEqual(3);
    expect(history.every((a) => !a.open && a.closed_at)).toBe(true);
    const rules = await fetchAlarmRules();
    expect(rules.find((r) => r.metric === "ph")!.warn_high).toBe(6.4);
    expect(rules.find((r) => r.metric === "orang")!.off_hours_only).toBe(true);
    for (const a of history) expect(rules.some((r) => r.id === a.rule_id)).toBe(true);
  });
});

describe("the demo's series", () => {
  it("draws the last day in five-minute steps, ending now, with the pH climb", async () => {
    const series = await fetchSeries(await placeId("PF01"), "ph", 24);
    expect(series.stepMinutes).toBe(5);
    expect(series.points.length).toBeGreaterThan(250);
    const last = series.points[series.points.length - 1];
    expect(Date.now() - Date.parse(last.t)).toBeLessThan(15 * 60_000);
    expect(last.v).toBeGreaterThan(6.4);
    expect(series.points[0].v).toBeLessThan(6.2);
    for (const p of series.points) expect(p.lo <= p.v && p.v <= p.hi).toBe(true);
  });

  it("answers the seedling chamber and long spans in hourly summaries", async () => {
    const ch1 = await placeId("CH1");
    for (const metric of ["suhu", "rh", "vpd", "co2", "cahaya"]) expect((await fetchSeries(ch1, metric, 24)).points.length, metric).toBeGreaterThan(250);
    const month = await fetchSeries(await placeId("PF01"), "ec", 24 * 90);
    expect(month.stepMinutes).toBe(60);
    expect(month.points.length).toBeGreaterThan(2000);
    // The dosing pump stoppage twelve days ago shows in the hourly lows.
    expect(Math.min(...month.points.map((p) => p.lo))).toBeLessThan(0.9);
  });

  it("counts people for the grow room camera", async () => {
    const series = await fetchSeries(await placeId("PF01"), "orang", 24 * 7);
    expect(series.points.some((p) => p.hi >= 1)).toBe(true);
    expect(series.points.every((p) => Number.isInteger(p.hi))).toBe(true);
  });
});

describe("the demo's calibrations, targets and maintenance", () => {
  it("lists calibrations per device and targets per recipe", async () => {
    const nt = (await fetchAssets()).find((a) => a.code === "NT-01")!;
    const cals = await fetchCalibrations(nt.id);
    expect(cals.map((c) => c.metric)).toContain("ph");
    for (let n = 1; n <= 4; n++) {
      const targets = await fetchRecipeTargets(recipeId(n));
      expect(new Set(targets.map((t) => t.phase))).toEqual(new Set(["germinasi", "bibit", "vegetatif", "pra_panen"]));
      for (const t of targets) expect(t.low! <= t.target! && t.target! <= t.high!).toBe(true);
    }
  });

  it("has an overdue plan with an open order, and a finished repair with its cost", async () => {
    const plans = await fetchPlans();
    const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
    const overdue = plans.filter((p) => p.next_due < today);
    expect(overdue).toHaveLength(1);
    expect(overdue[0].open_order_id).not.toBeNull();
    const orders = await fetchWorkOrders();
    expect(orders.find((w) => w.id === overdue[0].open_order_id)!.status).toBe("terbuka");
    const repair = orders.find((w) => w.kind === "perbaikan")!;
    expect(repair.status).toBe("selesai");
    expect(repair.cost_idr).toBe(450000);
    expect(new Set(orders.map((w) => w.wo_no)).size).toBe(orders.length);
  });
});
