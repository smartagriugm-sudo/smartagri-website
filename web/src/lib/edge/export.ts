// Downloading a site's stored readings as a CSV file (Trends section of the field
// dashboard). edge_reading is readable by every account that may read the site
// (supabase/edge-sync.sql), so this needs no extra database function: the browser
// pages through the rows and builds the file itself.
import { metricMeta, type EdgeDevice, type ReadingRow } from "./field";

/** One stored value, as edge_reading holds it. */
export type EdgeReading = ReadingRow;

/** Readings in one file at most. 30 days of 10-minute values for 10 devices with
 *  8 values each is about 35,000, so this only stops a mistaken year-long pull of a
 *  busy site, which a browser tab would struggle to hold. */
export const EXPORT_MAX_ROWS = 300_000;

/** Longest span a custom range may cover. Readings are kept for 400 days. */
export const EXPORT_MAX_DAYS = 366;

const WIB_MS = 7 * 3_600_000;

/** A stored moment as Jakarta time (WIB, no daylight saving): "2026-12-15 10:20". */
export function wibStamp(iso: string): string {
  return new Date(Date.parse(iso) + WIB_MS).toISOString().slice(0, 16).replace("T", " ");
}

/** Today's date in Jakarta: "2026-12-15". */
export function wibToday(now = Date.now()): string {
  return new Date(now + WIB_MS).toISOString().slice(0, 10);
}

/** The moments a pair of Jakarta calendar dates covers: from the start of `from` to
 *  the end of `to`. Null when a date is missing or malformed, the order is wrong, or
 *  the span is longer than EXPORT_MAX_DAYS. */
export function wibDayRange(from: string, to: string): { from: string; to: string } | null {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(from) || !day.test(to)) return null;
  const start = Date.parse(`${from}T00:00:00+07:00`);
  const end = Date.parse(`${to}T00:00:00+07:00`) + 86_400_000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  if ((end - start) / 86_400_000 > EXPORT_MAX_DAYS) return null;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

export type CsvStyle = {
  /** Column separator. */
  sep: ";" | ",";
  /** Decimal mark in numbers. */
  decimal: "," | ".";
};

/** Excel set to Indonesian reads semicolons and decimal commas; English Excel,
 *  Python and R read commas and decimal points. */
export const csvStyleFor = (lang: "en" | "id"): CsvStyle => (lang === "id" ? { sep: ";", decimal: "," } : { sep: ",", decimal: "." });

const cell = (value: string, sep: string) => (value.includes(sep) || /["\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** A stored value with at most four decimals and no trailing zeros. */
function number(value: number, decimal: string): string {
  if (!Number.isFinite(value)) return "";
  const text = String(Number(value.toFixed(4)));
  return decimal === "," ? text.replace(".", ",") : text;
}

export type ReadingsRow = { device: string; ts: string; values: Map<string, number> };

/**
 * The readings as a table: one row per device and moment, one column per measured
 * value, oldest first. A value the device did not send at that moment is absent.
 * The Data section shows it; readingsCsv writes it to a file.
 */
export function readingsTable(devices: readonly EdgeDevice[], readings: readonly EdgeReading[]): { metrics: string[]; rows: ReadingsRow[] } {

  // Columns in the order the devices list their values, then any stored value a
  // device no longer lists (a sensor removed later still has its history).
  const metrics: string[] = [];
  const seen = new Set<string>();
  const add = (m: string) => {
    if (!seen.has(m)) {
      seen.add(m);
      metrics.push(m);
    }
  };
  const present = new Set(readings.map((r) => r.metric));
  for (const d of devices) for (const m of d.metrics) if (present.has(m)) add(m);
  for (const r of readings) add(r.metric);

  const rows = new Map<string, ReadingsRow>();
  for (const r of readings) {
    const key = `${r.device_id}|${r.ts}`;
    let row = rows.get(key);
    if (!row) {
      row = { device: r.device_id, ts: r.ts, values: new Map() };
      rows.set(key, row);
    }
    row.values.set(r.metric, Number(r.value));
  }
  const order = (d: string) => {
    const i = devices.findIndex((x) => x.id === d);
    return i === -1 ? devices.length : i;
  };
  const sorted = [...rows.values()].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts) || order(a.device) - order(b.device));
  return { metrics, rows: sorted };
}

/** readingsTable as a CSV file's text. */
export function readingsCsv(
  devices: readonly EdgeDevice[],
  readings: readonly EdgeReading[],
  opts: { lang: "en" | "id"; label: (metric: string) => string },
): string {
  const { sep, decimal } = csvStyleFor(opts.lang);
  const id = opts.lang === "id";
  const byId = new Map(devices.map((d) => [d.id, d]));
  const { metrics, rows: sorted } = readingsTable(devices, readings);

  const head = [
    id ? "Waktu (WIB)" : "Time (WIB)",
    id ? "Waktu (UTC)" : "Time (UTC)",
    id ? "Perangkat" : "Device",
    "source_id",
    id ? "Zona" : "Zone",
    ...metrics.map((m) => {
      const unit = metricMeta(m).unit;
      return unit ? `${opts.label(m)} (${unit})` : opts.label(m);
    }),
  ];
  const lines = sorted.map((row) => {
    const d = byId.get(row.device);
    return [
      wibStamp(row.ts),
      new Date(row.ts).toISOString().replace(".000Z", "Z"),
      d?.name || d?.source_id || row.device,
      d?.source_id ?? "",
      d?.zone ?? "",
      ...metrics.map((m) => (row.values.has(m) ? number(row.values.get(m)!, decimal) : "")),
    ];
  });
  return [head, ...lines].map((line) => line.map((v) => cell(v, sep)).join(sep)).join("\r\n");
}

/** A file name that says which site and period it holds: "sgh-lab_2026-12-08_2026-12-15.csv". */
export function exportFileName(siteCode: string, fromIso: string, toIso: string): string {
  const safe = siteCode.replace(/[^A-Za-z0-9_-]/g, "-") || "site";
  // The end of a custom range is midnight after its last day; name the last day.
  return `${safe}_${wibStamp(fromIso).slice(0, 10)}_${wibStamp(new Date(Date.parse(toIso) - 1).toISOString()).slice(0, 10)}.csv`;
}

/** Saves text as a file from the browser, with a byte-order mark so Excel reads the letters right. */
export function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
