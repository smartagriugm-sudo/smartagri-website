import type { Lang } from "../i18n-core";
import { addDays } from "./facility";
import { ErpDataError, check, db, unwrap } from "./foundation";
import { LEAVE_TYPES, optionLabel, outSetByStaff, timeOfDay, workedMinutes, type Attendance, type Fix, type Leave, type LeaveType, type Person, type WorkArea } from "./people";

// Attendance with flexible hours (supabase/pf-attendance-flex.sql): no start time and
// nobody is late, only a clock-in and a clock-out each day. The phone's location is
// checked against the work areas; a photo is asked for only away from them or without
// a location. A missed clock-out is asked for by the person and decided by HR staff.

/* ------------------------------------------------------------------ location */

/** Metres between two points on the earth, the same formula as pf_distance_m. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export type Place =
  | { kind: "inside"; area: WorkArea; distance: number }
  | { kind: "outside"; area: WorkArea; distance: number }
  | { kind: "no_area" }
  | { kind: "no_fix" };

/**
 * Where a reading falls, judged as pf_within_area does: inside when the distance is
 * within the radius plus the reading's accuracy, up to 100 m. The server judges again;
 * this only decides whether to ask for a photo before sending.
 */
export function placeOf(fix: Fix, areas: readonly WorkArea[]): Place {
  if (!fix) return { kind: "no_fix" };
  const active = areas.filter((a) => a.active);
  if (active.length === 0) return { kind: "no_area" };
  const slack = Math.min(Math.max(fix.accuracy, 0), 100);
  const measured = active.map((area) => ({ area, distance: distanceM(fix, area) })).sort((x, y) => x.distance - y.distance);
  const hit = measured.find((m) => m.distance <= m.area.radius_m + slack);
  if (hit) return { kind: "inside", area: hit.area, distance: Math.round(hit.distance) };
  return { kind: "outside", area: measured[0].area, distance: Math.round(measured[0].distance) };
}

// Every clock-in and clock-out takes a selfie: a phone's location can be faked, so being
// inside the work area no longer stands in for one (security-hardening.sql).
export const needsPhoto = (_place: Place) => true;

export type LocateFail = "denied" | "unavailable" | "timeout" | "unsupported";
export type Located = { fix: NonNullable<Fix>; fail: null } | { fix: null; fail: LocateFail };

/** The phone's position once, with the reason when there is none, so the page can say it plainly. */
export function locate(timeoutMs = 12_000): Promise<Located> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve({ fix: null, fail: "unsupported" });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ fix: { lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)), accuracy: Math.round(p.coords.accuracy) }, fail: null }),
      (e) => resolve({ fix: null, fail: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

export type GeoPermission = "granted" | "denied" | "prompt" | "unknown";

/** What the browser will do when asked for the location, where it can tell. */
export async function geoPermission(): Promise<GeoPermission> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions) return "unknown";
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    return status.state as GeoPermission;
  } catch {
    return "unknown";
  }
}

export function locateFailText(fail: LocateFail, lang: Lang = "en") {
  const id = lang === "id";
  switch (fail) {
    case "denied":
      return id
        ? "Izin lokasi ditolak untuk situs ini. Anda tetap bisa absen dengan foto. Untuk absen satu ketukan, izinkan lokasi di pengaturan situs pada browser, lalu muat ulang halaman."
        : "Location is blocked for this site. You can still clock in with a photo. For one-tap clock-in, allow location in the browser's site settings, then reload the page.";
    case "timeout":
      return id ? "Ponsel tidak memberi lokasi dalam waktu yang cukup. Anda tetap bisa absen dengan foto, atau coba lagi di tempat terbuka." : "The phone did not give a location in time. You can still clock in with a photo, or try again in the open.";
    case "unsupported":
      return id ? "Browser ini tidak bisa memberi lokasi. Anda tetap bisa absen dengan foto." : "This browser cannot give a location. You can still clock in with a photo.";
    default:
      return id ? "Lokasi tidak tersedia. Pastikan GPS/lokasi ponsel menyala. Anda tetap bisa absen dengan foto." : "The location is not available. Check that the phone's location is on. You can still clock in with a photo.";
  }
}

/* ---------------------------------------------------------------- clocking */

/** The server asked for a photo, because the location did not show the work site. */
export class PhotoRequiredError extends ErpDataError {}

type RpcError = { code?: string; message: string; hint?: string | null } | null;

function throwFrom(error: RpcError) {
  if (!error) return;
  if (error.hint === "photo_required") throw new PhotoRequiredError(error.message);
  check({ error });
}

export async function clockInOut(direction: "in" | "out", fix: Fix, photo: string | null, note = "") {
  const { error } = await db().rpc(direction === "in" ? "pf_clock_in" : "pf_clock_out", { at_lat: fix?.lat ?? null, at_lng: fix?.lng ?? null, accuracy: fix?.accuracy ?? null, photo: photo ?? "", new_note: note });
  throwFrom(error as RpcError);
}

/** Today at a glance for one person: what the big button should do, and what is left open. */
export function dayStatus(records: readonly Attendance[], today: string, now = new Date()) {
  const open = records.find((r) => !r.clock_out && !r.missed_out && r.work_date === today) ?? null;
  // Left open on an earlier day, whether or not the server has marked it yet.
  const missed = records.filter((r) => !r.clock_out && (r.missed_out || r.work_date < today)).sort((a, b) => b.clock_in.localeCompare(a.clock_in));
  const todays = records.filter((r) => r.work_date === today).sort((a, b) => a.clock_in.localeCompare(b.clock_in));
  const minutes = todays.reduce((sum, r) => sum + (r.clock_out ? workedMinutes(r) ?? 0 : r === open ? Math.max(0, Math.round((now.getTime() - new Date(r.clock_in).getTime()) / 60_000)) : 0), 0);
  const state: "idle" | "working" | "done" = open ? "working" : todays.some((r) => r.clock_out) ? "done" : "idle";
  return { state, open, missed, todays, minutes };
}

/* ---------------------------------------------------- missed clock-out requests */

export type RequestStatus = "diajukan" | "disetujui" | "ditolak" | "batal";
export type ClockoutRequest = { id: string; attendance_id: string; person_id: string; full_name: string; requested_out: string; reason: string; status: RequestStatus; decide_note: string; clock_in: string; work_date: string; created_at: string };

export async function fetchClockoutRequests(person?: string): Promise<ClockoutRequest[]> {
  let q = db().from("pf_clockout_request_overview").select("*");
  if (person) q = q.eq("person_id", person);
  return unwrap(await q.order("created_at", { ascending: false }).limit(300)) as ClockoutRequest[];
}

export async function submitClockoutRequest(attendance: string, went: string, why: string) {
  check(await db().rpc("pf_clockout_request_submit", { attendance, went, why }));
}

export async function cancelClockoutRequest(request: string) {
  check(await db().rpc("pf_clockout_request_cancel", { request }));
}

export async function decideClockoutRequest(request: string, approve: boolean, note: string) {
  check(await db().rpc("pf_clockout_request_decide", { request, approve, note }));
}

/** A requested clock-out from a date and a time box, in Jakarta time, checked as the server will. */
export function parseClockoutRequest(date: string, time: string, clockIn: string, now: Date, lang: Lang = "en") {
  const id = lang === "id";
  if (!date || !/^\d{2}:\d{2}$/.test(time)) return { error: id ? "Isi tanggal dan jam pulang." : "Fill in the date and time you left." } as const;
  const iso = `${date}T${time}:00+07:00`;
  const at = new Date(iso).getTime();
  const came = new Date(clockIn).getTime();
  if (!Number.isFinite(at)) return { error: id ? "Jam pulang tidak valid." : "That time is not valid." } as const;
  if (at <= came) return { error: id ? `Jam pulang harus setelah jam masuk (${timeOfDay(clockIn)}).` : `The time you left must be after you clocked in (${timeOfDay(clockIn)}).` } as const;
  if (at > now.getTime()) return { error: id ? "Jam pulang tidak boleh di masa depan." : "The time you left cannot be in the future." } as const;
  if (at - came > 24 * 3_600_000) return { error: id ? "Jam pulang harus dalam 24 jam setelah absen masuk." : "The time you left must be within 24 hours of clocking in." } as const;
  return { error: null, iso } as const;
}

/* ------------------------------------------------------------------- recap */

/** The first and last date of a month written YYYY-MM. */
export function monthBounds(month: string) {
  const from = `${month}-01`;
  const next = new Date(`${from}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from, to: addDays(next.toISOString().slice(0, 10), -1) };
}

export function shiftMonth(month: string, n: number) {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

export async function fetchAttendanceRange(from: string, to: string): Promise<Attendance[]> {
  const rows = unwrap(await db().from("pf_attendance_overview").select("*").gte("work_date", from).lte("work_date", to).order("clock_in").limit(5000)) as Attendance[];
  return rows.map((a) => ({ ...a, in_accuracy_m: a.in_accuracy_m === null ? null : Number(a.in_accuracy_m) }));
}

export async function fetchLeavesRange(from: string, to: string): Promise<Leave[]> {
  return unwrap(await db().from("pf_leave_overview").select("*").eq("status", "disetujui").lte("start_date", to).gte("end_date", from).limit(1000)) as Leave[];
}

export type RecapRow = {
  personId: string;
  name: string;
  /** Distinct days with at least one clock-in. */
  days: number;
  /** Worked minutes over records with both times. */
  minutes: number;
  /** Records still without a clock-out time: missed, or still in today. */
  open: number;
  manual: number;
  /** Records with something for a person to check, such as outside the area. */
  flagged: number;
  leave: Record<LeaveType, number>;
};

const flaggedRecord = (a: Attendance) => a.in_within_area === false || a.out_within_area === false || (a.source === "ponsel" && a.in_within_area === null);

/** One row per active person, plus anyone else with a record in the range. */
export function buildRecap(people: readonly Pick<Person, "id" | "full_name" | "status">[], records: readonly Attendance[], leaves: readonly Leave[], from: string, to: string): RecapRow[] {
  const inRange = records.filter((r) => r.work_date >= from && r.work_date <= to);
  const rows = new Map<string, RecapRow>();
  const row = (personId: string, name: string) => {
    let r = rows.get(personId);
    if (!r) {
      r = { personId, name, days: 0, minutes: 0, open: 0, manual: 0, flagged: 0, leave: { izin: 0, sakit: 0, cuti: 0 } };
      rows.set(personId, r);
    }
    return r;
  };
  for (const p of people) if (p.status === "aktif") row(p.id, p.full_name);
  const days = new Map<string, Set<string>>();
  for (const a of inRange) {
    const r = row(a.person_id, a.full_name);
    const seen = days.get(a.person_id) ?? new Set<string>();
    seen.add(a.work_date);
    days.set(a.person_id, seen);
    const worked = workedMinutes(a);
    if (worked === null) r.open++;
    else r.minutes += worked;
    if (a.source === "manual") r.manual++;
    if (flaggedRecord(a)) r.flagged++;
  }
  for (const [person, seen] of days) rows.get(person)!.days = seen.size;
  for (const l of leaves) {
    if (l.status !== "disetujui") continue;
    const start = l.start_date > from ? l.start_date : from;
    const end = l.end_date < to ? l.end_date : to;
    if (end < start) continue;
    const r = row(l.person_id, l.full_name);
    let n = 0;
    for (let d = start; d <= end; d = addDays(d, 1)) n++;
    r.leave[l.type] += n;
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const csvCell = (value: string | number | null) => {
  const text = value === null ? "" : String(value);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const csv = (lines: (string | number | null)[][]) => lines.map((line) => line.map(csvCell).join(";")).join("\r\n");
const hours = (minutes: number) => (minutes / 60).toFixed(2).replace(".", ",");

/** The month's summary, one person per line. Semicolons and decimal commas, as Excel in Indonesia expects. */
export function recapCsv(rows: readonly RecapRow[], lang: Lang = "en") {
  const id = lang === "id";
  const leaveHead = LEAVE_TYPES.map((t) => (id ? `Hari ${t.labelId.toLowerCase()}` : `${t.label} days`));
  const head = id ? ["Nama", "Hari hadir", "Total jam", ...leaveHead, "Belum absen pulang", "Dicatat manual", "Perlu dicek"] : ["Name", "Days present", "Total hours", ...leaveHead, "Without clock-out", "Recorded by hand", "To check"];
  return csv([head, ...rows.map((r) => [r.name, r.days, hours(r.minutes), ...LEAVE_TYPES.map((t) => r.leave[t.key]), r.open, r.manual, r.flagged])]);
}

const placeWord = (within: boolean | null, source: Attendance["source"], lang: Lang) => {
  const id = lang === "id";
  if (source === "manual") return id ? "manual" : "by hand";
  if (within === true) return id ? "di area" : "in area";
  if (within === false) return id ? "di luar area" : "outside area";
  return id ? "tidak diketahui" : "unknown";
};

/** Every record in the range, one per line, for checking a day. */
export function detailCsv(records: readonly Attendance[], lang: Lang = "en") {
  const id = lang === "id";
  const head = id ? ["Tanggal", "Nama", "Masuk", "Pulang", "Jam kerja", "Lokasi masuk", "Lokasi pulang", "Catatan"] : ["Date", "Name", "In", "Out", "Hours", "Location in", "Location out", "Note"];
  const sorted = [...records].sort((a, b) => a.work_date.localeCompare(b.work_date) || a.full_name.localeCompare(b.full_name) || a.clock_in.localeCompare(b.clock_in));
  return csv([
    head,
    ...sorted.map((a) => {
      const worked = workedMinutes(a);
      const out = a.clock_out ? timeOfDay(a.clock_out) : a.missed_out ? (id ? "lupa absen pulang" : "missed") : "";
      return [a.work_date, a.full_name, timeOfDay(a.clock_in), out, worked === null ? "" : hours(worked), placeWord(a.in_within_area, a.source, lang), !a.clock_out ? "" : outSetByStaff(a) ? (id ? "diisi Staf SDM" : "set by HR staff") : placeWord(a.out_within_area, a.source, lang), a.note];
    }),
  ]);
}

export const leaveSummary = (r: RecapRow, lang: Lang = "en") =>
  LEAVE_TYPES.filter((t) => r.leave[t.key] > 0)
    .map((t) => `${optionLabel(t, lang)} ${r.leave[t.key]}`)
    .join(", ");

/** Saves text as a file from the browser, with a byte-order mark so Excel reads the letters right. */
export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
