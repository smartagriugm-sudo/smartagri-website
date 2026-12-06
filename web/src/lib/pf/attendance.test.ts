import { describe, expect, it } from "vitest";
import { buildRecap, dayStatus, detailCsv, distanceM, monthBounds, needsPhoto, parseClockoutRequest, placeOf, recapCsv, shiftMonth } from "./attendance";
import type { Attendance, Leave, WorkArea } from "./people";

// 01:00Z is 08:00 in Jakarta.
const record = (over: Partial<Attendance> = {}): Attendance => ({ id: "a1", person_id: "p1", full_name: "Budi", shift_id: null, work_date: "2026-11-06", clock_in: "2026-11-06T01:00:00Z", clock_out: null, in_accuracy_m: 10, in_within_area: true, out_within_area: null, in_photo_path: null, out_photo_path: null, missed_out: false, source: "ponsel", note: "", photos_removed_at: null, start_at: null, end_at: null, ...over });
const leave = (over: Partial<Leave> = {}): Leave => ({ id: "l1", person_id: "p1", full_name: "Budi", type: "sakit", start_date: "2026-11-06", end_date: "2026-11-06", reason: "", status: "disetujui", decide_note: "", ...over });
const area = (over: Partial<WorkArea> = {}): WorkArea => ({ id: "w1", name: "Plant Factory", lat: -7.768, lng: 110.375, radius_m: 150, active: true, ...over });

describe("where a reading falls", () => {
  it("measures distance on the earth", () => {
    // 0.001 degree of latitude is about 111 m.
    expect(Math.round(distanceM({ lat: -7.768, lng: 110.375 }, { lat: -7.769, lng: 110.375 }))).toBe(111);
  });

  it("is inside within the radius, with the accuracy as slack up to 100 m", () => {
    expect(placeOf({ lat: -7.769, lng: 110.375, accuracy: 10 }, [area()]).kind).toBe("inside");
    // About 222 m away: outside 150 m, inside with 80 m of accuracy, but never more than 100 m of slack.
    expect(placeOf({ lat: -7.77, lng: 110.375, accuracy: 10 }, [area()]).kind).toBe("outside");
    expect(placeOf({ lat: -7.77, lng: 110.375, accuracy: 80 }, [area()]).kind).toBe("inside");
    expect(placeOf({ lat: -7.772, lng: 110.375, accuracy: 900 }, [area()]).kind).toBe("outside");
  });

  it("names the nearest area when outside, and ignores inactive ones", () => {
    const far = area({ id: "w2", name: "Greenhouse", lat: -7.8, lng: 110.4 });
    const place = placeOf({ lat: -7.775, lng: 110.375, accuracy: 5 }, [far, area()]);
    expect(place.kind === "outside" && place.area.name).toBe("Plant Factory");
    expect(placeOf({ lat: -7.768, lng: 110.375, accuracy: 5 }, [area({ active: false })]).kind).toBe("no_area");
  });

  it("asks for a photo unless the reading is inside an area", () => {
    expect(needsPhoto(placeOf(null, [area()]))).toBe(true);
    expect(needsPhoto(placeOf({ lat: -7.768, lng: 110.375, accuracy: 5 }, []))).toBe(true);
    expect(needsPhoto(placeOf({ lat: -7.768, lng: 110.375, accuracy: 5 }, [area()]))).toBe(false);
  });
});

describe("today for one person", () => {
  const today = "2026-11-06";
  const now = new Date("2026-11-06T03:30:00Z");

  it("starts idle", () => {
    expect(dayStatus([], today, now).state).toBe("idle");
  });

  it("is working while today's record is open, and counts the time so far", () => {
    const s = dayStatus([record()], today, now);
    expect(s.state).toBe("working");
    expect(s.minutes).toBe(150);
  });

  it("is done once clocked out, adding up every record of the day", () => {
    const s = dayStatus([record({ clock_out: "2026-11-06T02:00:00Z" }), record({ id: "a2", clock_in: "2026-11-06T02:30:00Z", clock_out: "2026-11-06T03:00:00Z" })], today, now);
    expect(s.state).toBe("done");
    expect(s.minutes).toBe(90);
  });

  it("treats a record left open on an earlier day as missed, not as working now", () => {
    const yesterday = record({ id: "old", work_date: "2026-11-05", clock_in: "2026-11-05T01:00:00Z" });
    const s = dayStatus([yesterday], today, now);
    expect(s.state).toBe("idle");
    expect(s.open).toBeNull();
    expect(s.missed.map((r) => r.id)).toEqual(["old"]);
  });
});

describe("asking for a missed clock-out", () => {
  const clockIn = "2026-11-05T01:00:00Z"; // 08:00 in Jakarta
  const now = new Date("2026-11-06T03:00:00Z");

  it("reads the time in Jakarta", () => {
    expect(parseClockoutRequest("2026-11-05", "16:30", clockIn, now)).toEqual({ error: null, iso: "2026-11-05T16:30:00+07:00" });
  });

  it("refuses times before clocking in, in the future, or a day later", () => {
    expect(parseClockoutRequest("2026-11-05", "07:59", clockIn, now).error).toMatch(/after you clocked in/);
    expect(parseClockoutRequest("2026-11-06", "11:00", clockIn, now).error).toMatch(/future/);
    expect(parseClockoutRequest("2026-11-06", "08:30", clockIn, new Date("2026-11-07T00:00:00Z")).error).toMatch(/24 hours/);
    expect(parseClockoutRequest("2026-11-05", "", clockIn, now, "id").error).toBe("Isi tanggal dan jam pulang.");
  });
});

describe("the monthly recap", () => {
  it("finds a month's bounds", () => {
    expect(monthBounds("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthBounds("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  const people = [
    { id: "p1", full_name: "Budi", status: "aktif" as const },
    { id: "p2", full_name: "Ani", status: "aktif" as const },
    { id: "p3", full_name: "Citra", status: "nonaktif" as const },
  ];

  it("counts days, hours, open records and leave per person", () => {
    const records = [
      record({ clock_out: "2026-11-06T09:00:00Z" }),
      record({ id: "a2", clock_in: "2026-11-06T10:00:00Z", clock_out: "2026-11-06T11:00:00Z" }),
      record({ id: "a3", work_date: "2026-11-09", clock_in: "2026-11-09T01:00:00Z", missed_out: true, in_within_area: false }),
      record({ id: "a4", work_date: "2026-10-31" }),
    ];
    const rows = buildRecap(people, records, [leave({ person_id: "p2", full_name: "Ani", type: "cuti", start_date: "2026-10-30", end_date: "2026-11-02" })], "2026-11-01", "2026-11-30");
    expect(rows.map((r) => r.name)).toEqual(["Ani", "Budi"]);
    const budi = rows.find((r) => r.personId === "p1")!;
    expect(budi.days).toBe(2);
    expect(budi.minutes).toBe(9 * 60);
    expect(budi.open).toBe(1);
    expect(budi.flagged).toBe(1);
    const ani = rows.find((r) => r.personId === "p2")!;
    expect(ani.days).toBe(0);
    expect(ani.leave).toEqual({ izin: 0, sakit: 0, cuti: 2 });
  });

  it("includes an inactive person who has records, and leaves out unapproved leave", () => {
    const rows = buildRecap(people, [record({ person_id: "p3", full_name: "Citra" })], [leave({ status: "diajukan" })], "2026-11-01", "2026-11-30");
    expect(rows.map((r) => r.name)).toEqual(["Ani", "Budi", "Citra"]);
    expect(rows.find((r) => r.personId === "p1")!.leave.sakit).toBe(0);
  });

  it("writes a summary CSV that Excel in Indonesia opens", () => {
    const rows = buildRecap(people.slice(0, 1), [record({ clock_out: "2026-11-06T09:30:00Z" })], [], "2026-11-01", "2026-11-30");
    const lines = recapCsv(rows, "id").split("\r\n");
    expect(lines[0]).toBe("Nama;Hari hadir;Total jam;Hari izin;Hari sakit;Hari cuti;Belum absen pulang;Dicatat manual;Perlu dicek");
    expect(lines[1]).toBe("Budi;1;8,50;0;0;0;0;0;0");
  });

  it("writes every record in the detail CSV, quoting what needs it", () => {
    const text = detailCsv([record({ clock_out: "2026-11-06T09:00:00Z", note: 'Rapat; "lapangan"' }), record({ id: "a2", work_date: "2026-11-05", clock_in: "2026-11-05T02:00:00Z", missed_out: true })], "id");
    const lines = text.split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("2026-11-05;Budi;09:00;lupa absen pulang;;di area;;");
    expect(lines[2]).toBe('2026-11-06;Budi;08:00;16:00;8,00;di area;tidak diketahui;"Rapat; ""lapangan"""');
  });

  it("says a clock-out time HR staff set was set by them, not that its place is unknown", () => {
    const line = detailCsv([record({ clock_out: "2026-11-06T09:45:00Z", note: "Jam pulang diajukan" })], "id").split("\r\n")[1];
    expect(line).toBe("2026-11-06;Budi;08:00;16:45;8,75;di area;diisi Staf SDM;Jam pulang diajukan");
  });
});
