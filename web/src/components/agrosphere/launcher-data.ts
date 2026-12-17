import { useCallback, useEffect, useState } from "react";
import { baseMetric, loadSites, loadSnapshot, metricMeta, numberedMetric, siteOnline, type EdgeSite } from "../../lib/edge/field";
import { fetchBatches } from "../../lib/pf/batch";
import { fetchMonitoringIfInstalled } from "../../lib/pf/monitoring";
import type { AgroAccess } from "../../lib/agrosphere";
import type { Bi, Lang } from "../../lib/i18n";

// The live figures on the launcher's cards, read with the signed-in account's own
// token: a dashboard the account was not given returns nothing here either.

export type Reading = { metric: string; label: string; unit: string; value: number; decimals: number };
export type SiteLive = { site: EdgeSite; online: boolean; readings: Reading[]; sensors: number };
export type PlantFactoryLive = { growing: number; plants: number; alarms: number | null };
export type LauncherData = {
  sites: SiteLive[];
  plantFactory: PlantFactoryLive | null;
  loadedAt: number | null;
  sample: boolean;
};

// The readings a grower looks at first, in this order; the card shows up to three.
const FIRST_METRICS = ["temperature", "humidity", "vpd", "ec", "ph", "co2", "water_temp"];
// On an open field the soil and the weather come first.
const FIRST_METRICS_OPEN_FIELD = ["water_level", "distance", "soil_moisture", "temperature", "humidity", "rainfall", "soil_temp", "wind_speed"];
// Never a headline: the device's own state, not the field's.
const NOT_HEADLINE = new Set(["battery"]);
// Card labels are short so three fit side by side on a phone.
const SHORT_LABEL: Record<string, Bi> = {
  temperature: { en: "Air temp", id: "Suhu udara" },
  humidity: { en: "Humidity", id: "Kelembapan" },
  vpd: { en: "VPD", id: "VPD" },
  ec: { en: "EC", id: "EC" },
  ph: { en: "pH", id: "pH" },
  co2: { en: "CO₂", id: "CO₂" },
  water_temp: { en: "Water temp", id: "Suhu air" },
  soil_moisture: { en: "Soil moisture", id: "Lengas tanah" },
  soil_temp: { en: "Soil temp", id: "Suhu tanah" },
  rainfall: { en: "Rainfall", id: "Hujan" },
  wind_speed: { en: "Wind", id: "Angin" },
  distance: { en: "Distance", id: "Jarak" },
  water_level: { en: "Water level", id: "Muka air" },
};

/** A reading's card label in the given language (the edge library's own label otherwise). */
export function readingLabel(r: Pick<Reading, "metric" | "label">, lang: Lang): string {
  const numbered = numberedMetric(r.metric);
  // "distance_2" reads "Jarak 2": the short label of its kind with the number.
  if (numbered && SHORT_LABEL[numbered.base]) return `${SHORT_LABEL[numbered.base][lang]} ${numbered.n}`;
  return SHORT_LABEL[r.metric]?.[lang] ?? r.label;
}
const REFRESH_MS = 120_000; // edge PCs send 10-minute averages; two minutes shows them soon after

async function siteLive(site: EdgeSite): Promise<SiteLive> {
  const snap = await loadSnapshot(site.id);
  // One figure per metric: the first device that reports it, as the site's own overview
  // picks it, so the card and the overview agree. A mean would mix two instruments, such
  // as the AWLR Sewon's two recorders that both send "distance_1".
  const byMetric = new Map<string, number>();
  for (const device of snap.data.devices) {
    for (const r of snap.data.latest) {
      if (r.device_id !== device.id || byMetric.has(r.metric) || !Number.isFinite(r.value)) continue;
      byMetric.set(r.metric, r.value);
    }
  }
  const order = site.kind === "open-field" ? FIRST_METRICS_OPEN_FIELD : FIRST_METRICS;
  // The usual readings first, then whatever else the site measures (a water level
  // recorder's distance, a sensor added later), so a card is never left with one figure.
  // A numbered reading ("distance_1") takes the place of its kind in that order.
  const rank = (m: string) => {
    const i = order.indexOf(baseMetric(m));
    return i < 0 ? order.length : i;
  };
  const readings = [...byMetric.keys()]
    .filter((m) => !NOT_HEADLINE.has(baseMetric(m)))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .slice(0, 3)
    .map((metric) => {
      const meta = metricMeta(metric);
      return {
        metric,
        label: readingLabel({ metric, label: meta.label }, "en"),
        unit: meta.unit,
        decimals: meta.decimals,
        value: byMetric.get(metric)!,
      };
    });
  return { site, online: siteOnline(site), readings, sensors: snap.data.devices.length };
}

async function plantFactoryLive(): Promise<PlantFactoryLive | null> {
  try {
    const [batches, monitoring] = await Promise.all([fetchBatches(), fetchMonitoringIfInstalled().catch(() => null)]);
    const growing = batches.filter((b) => b.status === "berjalan");
    return {
      growing: growing.length,
      plants: growing.reduce((sum, b) => sum + (b.plants_now || b.trays_now || 0), 0),
      alarms: monitoring ? monitoring.alarms.length : null,
    };
  } catch {
    return null;
  }
}

// Development without Supabase settings: a clearly labelled sample, so the cards can
// be seen at full density. Never shown on a deployment with settings.
function sampleData(): LauncherData {
  const now = new Date().toISOString();
  // The open-field sample is offline, so both states of a site card can be seen.
  const threeHoursAgo = new Date(Date.now() - 3 * 3_600_000).toISOString();
  return {
    sample: true,
    loadedAt: Date.now(),
    plantFactory: { growing: 3, plants: 412, alarms: 1 },
    sites: [
      {
        site: { id: "sample", code: "sgh-grabag", name: "SGH Grabag", location: "Grabag, Magelang", interval_s: 600, last_seen_at: now },
        online: true,
        sensors: 3,
        readings: [
          { metric: "temperature", label: "Air temp", unit: "°C", decimals: 1, value: 27.4 },
          { metric: "humidity", label: "Humidity", unit: "%", decimals: 0, value: 78 },
          { metric: "vpd", label: "VPD", unit: "kPa", decimals: 2, value: 0.81 },
        ],
      },
      {
        site: { id: "sample-of", code: "awlr-sample", name: "Sample open field", kind: "open-field", location: "Sample site", interval_s: 600, last_seen_at: threeHoursAgo },
        online: false,
        sensors: 2,
        readings: [
          { metric: "distance_1", label: "Distance 1", unit: "cm", decimals: 1, value: 76.1 },
          { metric: "distance_2", label: "Distance 2", unit: "cm", decimals: 1, value: 31.4 },
          { metric: "temperature", label: "Air temp", unit: "°C", decimals: 1, value: 31.2 },
        ],
      },
    ],
  };
}

export function useLauncherData(access: AgroAccess): { data: LauncherData | null; refreshing: boolean; refresh: () => void } {
  const [data, setData] = useState<LauncherData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  const wantsSites =
    access.state === "ready" && access.entries.some((e) => e.app === "greenhouse" || e.app === "open-field");
  const wantsPf = access.state === "ready" && access.entries.some((e) => e.app === "plant-factory");

  useEffect(() => {
    if (access.state === "open") {
      setData(import.meta.env.DEV ? sampleData() : { sites: [], plantFactory: null, loadedAt: Date.now(), sample: false });
      return;
    }
    if (access.state !== "ready") return;
    let active = true;
    setRefreshing(true);
    void (async () => {
      const [sites, pf] = await Promise.all([
        wantsSites ? loadSites().then((r) => Promise.all(r.data.map(siteLive))) : Promise.resolve([]),
        wantsPf ? plantFactoryLive() : Promise.resolve(null),
      ]);
      if (!active) return;
      setData({ sites, plantFactory: pf, loadedAt: Date.now(), sample: false });
      setRefreshing(false);
    })();
    return () => {
      active = false;
    };
  }, [access.state, wantsSites, wantsPf, tick]);

  useEffect(() => {
    if (access.state !== "ready") return;
    const t = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(t);
  }, [access.state, refresh]);

  return { data, refreshing, refresh };
}
