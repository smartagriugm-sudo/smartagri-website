import { describe, expect, it } from "vitest";
import { exportFileName, readingsCsv, wibDayRange, wibStamp, wibToday } from "./export";
import type { EdgeDevice } from "./field";

const dev = (id: string, source_id: string, name: string, metrics: string[], zone = "Petak A"): EdgeDevice => ({
  id, site_id: "s", source_id, name, kind: "other", zone, metrics, last_seen_at: null,
});

const DEVICES = [dev("d1", "soil-1", "Sensor tanah 1", ["soil_moisture", "soil_temp"]), dev("d2", "aws-1", "Stasiun; cuaca", ["temperature"], "Luar")];
const READINGS = [
  { device_id: "d2", metric: "temperature", ts: "2026-12-15T03:10:00+00:00", value: 29.25 },
  { device_id: "d1", metric: "soil_temp", ts: "2026-12-15T03:10:00+00:00", value: 26.1 },
  { device_id: "d1", metric: "soil_moisture", ts: "2026-12-15T03:00:00+00:00", value: 41.333333 },
  { device_id: "d1", metric: "soil_temp", ts: "2026-12-15T03:00:00+00:00", value: 26 },
];
const label = (m: string) => ({ soil_moisture: "Kelembapan tanah", soil_temp: "Suhu tanah", temperature: "Suhu udara" })[m] ?? m;

describe("readings export", () => {
  it("writes one row per device and time, one column per value, in WIB", () => {
    const lines = readingsCsv(DEVICES, READINGS, { lang: "id", label }).split("\r\n");
    expect(lines[0]).toBe("Waktu (WIB);Waktu (UTC);Perangkat;source_id;Zona;Kelembapan tanah (%);Suhu tanah (°C);Suhu udara (°C)");
    expect(lines[1]).toBe("2026-12-15 10:00;2026-12-15T03:00:00Z;Sensor tanah 1;soil-1;Petak A;41,3333;26;");
    expect(lines[2]).toBe("2026-12-15 10:10;2026-12-15T03:10:00Z;Sensor tanah 1;soil-1;Petak A;;26,1;");
    // A name holding the separator is quoted.
    expect(lines[3]).toBe('2026-12-15 10:10;2026-12-15T03:10:00Z;"Stasiun; cuaca";aws-1;Luar;;;29,25');
    expect(lines).toHaveLength(4);
  });

  it("uses commas and decimal points in English", () => {
    const lines = readingsCsv(DEVICES, READINGS, { lang: "en", label }).split("\r\n");
    expect(lines[0].startsWith("Time (WIB),Time (UTC),Device,source_id,Zone,")).toBe(true);
    expect(lines[1]).toBe("2026-12-15 10:00,2026-12-15T03:00:00Z,Sensor tanah 1,soil-1,Petak A,41.3333,26,");
  });

  it("keeps a value the device no longer lists", () => {
    const head = readingsCsv([dev("d1", "soil-1", "S", [])], [{ device_id: "d1", metric: "rainfall", ts: "2026-12-15T03:00:00Z", value: 1.2 }], { lang: "en", label }).split("\r\n")[0];
    expect(head.endsWith(",rainfall (mm)")).toBe(true);
  });

  it("turns Jakarta dates into a span of whole days", () => {
    expect(wibDayRange("2026-12-08", "2026-12-15")).toEqual({ from: "2026-12-07T17:00:00.000Z", to: "2026-12-15T17:00:00.000Z" });
    expect(wibDayRange("2026-12-15", "2026-12-15")).toEqual({ from: "2026-12-14T17:00:00.000Z", to: "2026-12-15T17:00:00.000Z" });
    expect(wibDayRange("2026-12-16", "2026-12-15")).toBeNull();
    expect(wibDayRange("2025-01-01", "2026-12-15")).toBeNull();
    expect(wibDayRange("", "2026-12-15")).toBeNull();
  });

  it("names the file after the site and the days it covers", () => {
    const r = wibDayRange("2026-12-08", "2026-12-15")!;
    expect(exportFileName("sgh-lab", r.from, r.to)).toBe("sgh-lab_2026-12-08_2026-12-15.csv");
    expect(wibStamp("2026-12-15T17:30:00Z")).toBe("2026-12-16 00:30");
    expect(wibToday(Date.parse("2026-12-15T18:00:00Z"))).toBe("2026-12-16");
  });
});
