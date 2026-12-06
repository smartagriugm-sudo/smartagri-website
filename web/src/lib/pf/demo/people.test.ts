import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { forceErpDemo } from "../demo-mode";
import { buildRoster, fetchAllContracts, fetchAttendance, fetchBatchLabor, fetchConsent, fetchContracts, fetchLeaves, fetchMyPersonId, fetchPeople, fetchPersonLabor, fetchPersonRecords, fetchShifts, fetchWorkAreas, contractEndingSoon, sweepExpiredPhotos, workedMinutes } from "../people";
import { bestOptions, bookingStage, fetchBooking, fetchBookings, tally } from "../booking";
import { batchTotal, fetchBatchCostDetail, fetchBatchCosts, fetchCostEntries, fetchCostLots, fetchLaborRates, fetchMonthly, monthlyTable, perKg } from "../cost";
import { demoCtx } from "./base";
import { batchId, personId } from "./core";

// The demo's people, bookings and costs, read through the real lib/pf functions, the
// way the pages read them.

const ctx = demoCtx();
const EM_DASH = String.fromCharCode(0x2014);

beforeAll(() => forceErpDemo(true));
afterAll(() => forceErpDemo(null));

describe("demo people", () => {
  it("lists the staff, with their accounts and supervisors", async () => {
    const people = await fetchPeople();
    expect(people).toHaveLength(6);
    expect(people.map((p) => p.full_name)).toEqual([...people.map((p) => p.full_name)].sort());
    const sari = people.find((p) => p.id === personId(2))!;
    expect(sari.has_account).toBe(true);
    expect(sari.supervisor_name).toBe("Hendra Saputra");
    expect(people.find((p) => p.id === personId(5))!.has_account).toBe(false);
    expect(await fetchMyPersonId()).toBe(personId(2));
  });

  it("has contracts, one of them ending soon", async () => {
    const all = await fetchAllContracts();
    expect(all.length).toBeGreaterThanOrEqual(6);
    expect(all.filter((c) => contractEndingSoon(c, ctx.today, 30))).toHaveLength(1);
    const sari = await fetchContracts(personId(2));
    expect(sari).toHaveLength(2);
    expect(sari[0].start_date > sari[1].start_date).toBe(true);
    expect(typeof sari[0].rate_idr).toBe("number");
  });

  it("has a work area and consent for everyone", async () => {
    const areas = await fetchWorkAreas();
    expect(areas).toHaveLength(1);
    for (let n = 1; n <= 6; n++) expect(await fetchConsent(personId(n))).not.toBeNull();
  });

  it("schedules two weeks each way, never on a Sunday", async () => {
    const shifts = await fetchShifts();
    expect(shifts.length).toBeGreaterThan(100);
    expect(shifts.some((s) => new Date(`${s.work_date}T00:00:00Z`).getUTCDay() === 0)).toBe(false);
    expect(shifts.some((s) => s.work_date > ctx.today)).toBe(true);
    expect(shifts[0].work_date >= shifts[shifts.length - 1].work_date).toBe(true);
  });

  it("records attendance with its exceptions", async () => {
    const [attendance, shifts, leaves] = await Promise.all([fetchAttendance(), fetchShifts(), fetchLeaves()]);
    expect(attendance.length).toBeGreaterThan(40);
    expect(attendance.filter((a) => a.source === "manual")).toHaveLength(1);
    expect(attendance.filter((a) => a.missed_out)).toHaveLength(1);
    expect(attendance.filter((a) => a.in_within_area === false)).toHaveLength(1);
    expect(attendance.every((a) => a.in_photo_path === null && a.out_photo_path === null)).toBe(true);
    expect(attendance.every((a) => Date.parse(a.clock_in) <= ctx.now)).toBe(true);
    // Every record belongs to a shift on its own day, and nobody is on approved leave that day.
    for (const a of attendance) {
      const shift = shifts.find((s) => s.id === a.shift_id)!;
      expect(shift.work_date).toBe(a.work_date);
      expect(leaves.some((l) => l.person_id === a.person_id && l.status === "disetujui" && l.start_date <= a.work_date && l.end_date >= a.work_date)).toBe(false);
      if (a.clock_out) expect(workedMinutes(a)).toBeGreaterThan(300);
    }
    // Nisa is on leave and Maya has not come in.
    expect(attendance.some((a) => a.work_date === ctx.today && (a.person_id === personId(4) || a.person_id === personId(6)))).toBe(false);
    expect(leaves.some((l) => l.person_id === personId(4) && l.status === "disetujui" && l.start_date <= ctx.today && l.end_date >= ctx.today)).toBe(true);
    const sunday = new Date(`${ctx.today}T00:00:00Z`).getUTCDay() === 0;
    if (!sunday) {
      const roster = buildRoster(ctx.today, ctx.today, new Date(ctx.now), shifts, attendance, leaves);
      expect(roster.find((r) => r.personId === personId(4))!.state).toBe("izin");
      expect(["belum_datang", "tidak_hadir"]).toContain(roster.find((r) => r.personId === personId(6))!.state);
    }
    expect(await sweepExpiredPhotos()).toBe(0);
  });

  it("logs hours per batch and per person", async () => {
    const batch = await fetchBatchLabor(batchId(1));
    expect(batch.length).toBeGreaterThan(3);
    expect(batch.every((e) => e.batch_code === "B-241" && e.minutes > 0)).toBe(true);
    const rudi = await fetchPersonLabor(personId(5));
    expect(rudi.length).toBeGreaterThan(0);
    expect(rudi.every((e) => e.person_id === personId(5) && e.activity === "Harvest and pack")).toBe(true);
    const records = await fetchPersonRecords(personId(2));
    expect(records.shifts.length).toBeGreaterThan(20);
    expect(records.attendance.length).toBeGreaterThan(5);
    expect(records.leaves.length).toBe(1);
    expect(records.shifts.every((s) => s.person_id === personId(2))).toBe(true);
  });
});

describe("demo bookings", () => {
  it("has polls, confirmed bookings, a past one and a cancelled one", async () => {
    const bookings = await fetchBookings();
    expect(bookings.length).toBeGreaterThanOrEqual(7);
    const stages = new Set(bookings.map((b) => bookingStage(b, ctx.today)));
    expect([...stages].sort()).toEqual(["booked", "cancelled", "done", "finding"]);
    for (const b of bookings) {
      expect(`${b.title} ${b.guest_org} ${b.contact_name} ${b.description}`).not.toMatch(/dummy|DMY|DMO/i);
      if (b.status === "terjadwal") expect(b.chosen_day).not.toBeNull();
    }
  });

  it("gives one poll's options, votes and invitees", async () => {
    const poll = (await fetchBookings()).find((b) => b.option_count === 3 && b.voter_count === 3)!;
    const detail = await fetchBooking(poll.id);
    expect(detail.booking?.id).toBe(poll.id);
    expect(detail.options).toHaveLength(3);
    expect(detail.invitees).toHaveLength(3);
    expect(detail.votes).toHaveLength(9);
    expect(bestOptions(tally(detail.options, detail.votes)).size).toBe(1);
    expect(detail.options.some((o) => new Date(`${o.day}T00:00:00Z`).getUTCDay() === 0)).toBe(false);
  });
});

describe("demo costs", () => {
  it("costs each batch that started, with plausible cost per kg", async () => {
    const costs = await fetchBatchCosts();
    expect(costs).toHaveLength(11);
    expect(costs.every((c) => c.unpriced_lots === 0 && c.unrated_minutes === 0)).toBe(true);
    for (const c of costs.filter((x) => x.status === "selesai")) {
      const kg = perKg(batchTotal(c), c.harvested_kg)!;
      const price = c.crop_name === "Pakcoy" ? 32000 : 48000;
      expect(kg).toBeGreaterThan(price * 0.5);
      expect(kg).toBeLessThan(price);
    }
    const failed = costs.find((c) => c.status === "gagal")!;
    expect(failed.harvested_kg).toBe(0);
    expect(batchTotal(failed)).toBeGreaterThan(0);
  });

  it("adds up a batch's figure from its lines", async () => {
    const costs = await fetchBatchCosts();
    for (const c of costs) {
      const d = await fetchBatchCostDetail(c.id);
      const add = (rows: { amount: number | null }[]) => Math.round(rows.reduce((s, r) => s + (r.amount ?? 0), 0));
      expect(add(d.materials)).toBe(Math.round(c.material));
      expect(add(d.labor)).toBe(Math.round(c.labor));
      expect(add(d.direct)).toBe(Math.round(c.direct));
      expect(add(d.shared)).toBe(Math.round(c.shared));
      expect(d.labor.reduce((s, l) => s + l.minutes, 0)).toBe(c.minutes);
    }
    const first = await fetchBatchCostDetail(batchId(1));
    expect(first.materials.length).toBeGreaterThanOrEqual(5);
    expect(first.direct).toHaveLength(1);
    expect(first.shared.length).toBeGreaterThan(0);
  });

  it("shares each room's bill out in full", async () => {
    const [entries, costs] = await Promise.all([fetchCostEntries(), fetchBatchCosts()]);
    const details = await Promise.all(costs.map((c) => fetchBatchCostDetail(c.id)));
    expect(entries.some((e) => e.voided_at)).toBe(true);
    expect(entries.some((e) => e.category === "perawatan" && e.amount === 450000)).toBe(true);
    for (const e of entries.filter((x) => x.area && !x.voided_at && (x.all_days ?? 0) > 0)) {
      const shares = details.flatMap((d) => d.shared.filter((s) => s.entry_id === e.id));
      expect(shares.reduce((s, x) => s + x.batch_days, 0)).toBe(e.all_days);
      expect(Math.abs(shares.reduce((s, x) => s + x.amount, 0) - e.amount)).toBeLessThan(1);
    }
  });

  it("lists lots, rates and months", async () => {
    const lots = await fetchCostLots();
    expect(lots).toHaveLength(10);
    expect(lots.every((l) => l.unit_cost !== null)).toBe(true);
    const rates = await fetchLaborRates();
    expect(rates.length).toBeGreaterThanOrEqual(5);
    expect(rates[0].valid_from >= rates[rates.length - 1].valid_from).toBe(true);
    const months = monthlyTable(await fetchMonthly(12));
    expect(months.length).toBeGreaterThanOrEqual(2);
    expect(months.some((m) => m.revenue > 0)).toBe(true);
    expect(months.every((m) => m.cost >= 0)).toBe(true);
  });

  it("uses no em dash anywhere", async () => {
    const text = JSON.stringify([await fetchPeople(), await fetchBookings(), await fetchCostEntries(), await fetchBatchCosts(), await fetchAttendance(), await fetchLeaves()]);
    expect(text.includes(EM_DASH)).toBe(false);
  });
});
