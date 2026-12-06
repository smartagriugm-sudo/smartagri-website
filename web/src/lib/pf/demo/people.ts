import type { Attendance, Contract, LaborEntry, Leave, Person, Shift, WorkArea } from "../people";
import type { Booking, BookingOption, Invitee, Vote } from "../booking";
import type { BatchCost, BatchCostDetail, CostEntry, CostLot, DirectLine, LaborLine, LaborRate, MaterialLine, MonthlyRow, SharedLine } from "../cost";
import { demoId, noise, round, type DemoCtx, type DemoPart } from "./base";
import { DEMO_BATCHES, DEMO_PEOPLE, DEMO_SEED_LOTS, batchId, memberId, personId, stockLotId, type DemoBatchPlan, type DemoCore } from "./core";

// The demo's people, bookings and costs: staff records, contracts, schedules, leave,
// attendance and hours per batch (supabase/pf-hr.sql), the bookings calendar
// (pf-booking.sql), and what each batch cost (pf-cost.sql). The cost functions are
// redone here in plain TypeScript from the same records, so every figure on the cost
// pages can be traced back to a line on another page.
//
// Only type imports from lib/pf: foundation.ts loads the demo, so a runtime import
// back into lib/pf would go round in a circle.

const DAY_MS = 86_400_000;

/* ------------------------------------------------------------------ people */

const DETAILS: Record<number, { email: string; address: string; emergency: string; skills: string; notes: string }> = {
  1: { email: "hendra.saputra@example.com", address: "Jl. Kaliurang km 9, Ngaglik, Sleman", emergency: "Wife, 0812-0000-5001", skills: "Production planning, hydroponic systems, first aid", notes: "Holds the keys to the grow room and the store." },
  2: { email: "sari.wulandari@example.com", address: "Jl. Gejayan 14, Depok, Sleman", emergency: "Mother, 0812-0000-5002", skills: "Sowing, transplanting, nutrient mixing", notes: "" },
  3: { email: "fajar.nugroho@example.com", address: "Jl. Monjali 33, Mlati, Sleman", emergency: "Brother, 0812-0000-5003", skills: "Sensor calibration, data analysis, plant physiology", notes: "Leads the lettuce light trials." },
  4: { email: "nisa.rahmawati@example.com", address: "Jl. Pogung Baru 7, Mlati, Sleman", emergency: "Father, 0812-0000-5004", skills: "Chlorophyll sampling, lab work", notes: "Master's student, thesis on light recipes for butterhead." },
  5: { email: "", address: "Ngemplak, Sleman", emergency: "Wife, 0812-0000-5005", skills: "Harvesting, packing, cleaning", notes: "Paid weekly." },
  6: { email: "maya.anggraini@example.com", address: "Jl. Seturan 21, Depok, Sleman", emergency: "Mother, 0812-0000-5006", skills: "Record keeping, transplanting", notes: "Internship from a vocational school, until the end of the term." },
};

const name = (n: number) => DEMO_PEOPLE.find((p) => p.n === n)!.full_name;

/** Hourly rates per kind of person, as the labor cost uses them now. */
const RATES: Record<string, number> = { karyawan: 30000, peneliti: 40000, mahasiswa: 15000, magang: 12000, harian: 18000 };

/** Leave as stored: [n, person, type, from, to, reason, status, decided days ago, note, asked days ago]. */
const LEAVES = [
  [1, 4, "izin", -1, 1, "Thesis seminar", "disetujui", 3, "Approved", 6],
  [2, 2, "cuti", 6, 8, "Family event in Klaten", "diajukan", null, "", 1],
  [3, 5, "sakit", -9, -8, "Fever", "disetujui", 9, "Get well soon", 9],
  [4, 1, "cuti", -30, -28, "Family wedding in Solo", "disetujui", 40, "", 44],
  [5, 6, "izin", 3, 3, "Campus exam", "ditolak", 1, "Harvest day for B-246. Please ask for another date.", 2],
] as const;

/* ---------------------------------------------------------------- the part */

export function peoplePart(ctx: DemoCtx, core: DemoCore): DemoPart {
  const weekday = (offset: number) => new Date(`${ctx.day(offset)}T00:00:00Z`).getUTCDay();
  /** The nearest day on or before `offset` that is not a Sunday. */
  const workday = (offset: number) => (weekday(offset) === 0 ? offset - 1 : offset);
  /** The nearest day on or after `offset` that is not a Sunday. */
  const workdayAfter = (offset: number) => (weekday(offset) === 0 ? offset + 1 : offset);
  const onLeave = (person: number, offset: number) => LEAVES.some(([, p, , from, to, , status]) => p === person && status === "disetujui" && from <= offset && to >= offset);
  const joined = (person: number) => DEMO_PEOPLE.find((p) => p.n === person)!.joined;

  /* People and their papers. */
  const people = DEMO_PEOPLE.map((p) => {
    const d = DETAILS[p.n];
    return {
      id: personId(p.n),
      profile_id: p.member ? memberId(p.member) : null,
      full_name: p.full_name,
      person_type: p.person_type,
      supervisor_id: p.supervisor ? personId(p.supervisor) : null,
      supervisor_name: p.supervisor ? name(p.supervisor) : null,
      phone: p.phone,
      joined_on: ctx.day(p.joined),
      left_on: null,
      status: "aktif" as const,
      has_account: p.member !== null,
      email: d.email,
      address: d.address,
      emergency_contact: d.emergency,
      skills: d.skills,
      notes: d.notes,
    };
  }) satisfies Person[];

  const contract = (n: number, person: number, type: string, position: string, from: number, to: number | null, rate: number, basis: string, notes = "") => ({
    id: demoId(21, n),
    person_id: personId(person),
    type,
    position,
    start_date: ctx.day(from),
    end_date: to === null ? null : ctx.day(to),
    rate_idr: rate,
    rate_basis: basis,
    notes,
    created_at: ctx.at(from - 3, "10:00"),
  });
  const contracts = [
    contract(1, 1, "tetap", "Production coordinator", -500, null, 5200000, "bulan"),
    contract(7, 2, "kontrak", "Operator", -320, -141, 3200000, "bulan", "First contract."),
    contract(2, 2, "kontrak", "Operator", -140, 20, 3400000, "bulan", "Renewed with a raise. Review before it ends."),
    contract(3, 3, "lainnya", "Researcher", -260, 200, 4000000, "bulan", "Research grant position."),
    contract(4, 4, "magang", "Research assistant", -120, 60, 1000000, "bulan", "Stipend from the research grant."),
    contract(5, 5, "harian", "Harvest worker", -90, null, 120000, "hari"),
    contract(6, 6, "magang", "Operations intern", -45, 45, 800000, "bulan"),
  ] satisfies Contract[];

  const area = { id: demoId(22, 1), name: "SARC plant factory", lat: -7.765, lng: 110.372, radius_m: 150, active: true } satisfies WorkArea;

  const consent = DEMO_PEOPLE.map((p) => ({ person_id: personId(p.n), accepted_at: ctx.at(Math.max(p.joined, -200), "08:30"), withdrawn_at: null }));

  const leaves = LEAVES.map(([n, p, type, from, to, reason, status, decided, note, asked]) => ({
    id: demoId(24, n),
    person_id: personId(p),
    full_name: name(p),
    type,
    start_date: ctx.day(from),
    end_date: ctx.day(to),
    reason,
    status,
    decide_note: note,
    decided_at: decided === null ? null : ctx.at(-decided, "10:00"),
    created_at: ctx.at(-asked, "19:20"),
  })) satisfies (Leave & { created_at: string })[];

  /* Two weeks of shifts back and forward, nobody on Sundays, and who came. */
  const shifts: (Shift & { created_at: string })[] = [];
  const attendance: (Attendance & { created_at: string })[] = [];
  const late = workday(-6);
  const missed = workday(-3);
  const manual = workday(-4);
  const outside = workday(-2);
  let n = 0;
  for (let d = -14; d <= 14; d++) {
    if (weekday(d) === 0) continue;
    for (let p = 1; p <= 6; p++) {
      n++;
      const researcher = p === 3;
      const shift = {
        id: demoId(23, n),
        person_id: personId(p),
        full_name: name(p),
        work_date: ctx.day(d),
        start_at: researcher ? "09:00:00" : "07:00:00",
        end_at: researcher ? "16:00:00" : "15:00:00",
        area_id: area.id,
        area_name: area.name,
        notes: "",
        created_at: ctx.at(Math.min(d, 0) - 7, "16:00"),
      };
      shifts.push(shift);

      if (d > 0 || onLeave(p, d)) continue;
      // Maya has not come in today.
      if (d === 0 && p === 6) continue;
      const jitter = noise(`att-${p}-${d}`);
      let came = researcher ? `08:${String(48 + Math.floor(jitter * 12)).padStart(2, "0")}` : `06:${String(45 + Math.floor(jitter * 15)).padStart(2, "0")}`;
      if (p === 5 && d === late) came = "07:24";
      const went = researcher ? `16:${String(Math.floor(jitter * 20)).padStart(2, "0")}` : `15:${String(2 + Math.floor(jitter * 18)).padStart(2, "0")}`;
      const clockIn = ctx.at(d, came);
      // Today, nobody is in before their clock-in time, and nobody has left before theirs.
      if (Date.parse(clockIn) > ctx.now) continue;
      const isManual = p === 1 && d === manual;
      const isMissed = p === 5 && d === missed;
      const isOutside = p === 6 && d === outside;
      const out = isMissed || Date.parse(ctx.at(d, went)) > ctx.now ? null : ctx.at(d, went);
      attendance.push({
        id: demoId(25, n),
        person_id: personId(p),
        full_name: name(p),
        shift_id: shift.id,
        work_date: ctx.day(d),
        clock_in: clockIn,
        clock_out: out,
        in_accuracy_m: isManual ? null : 6 + Math.round(noise(`acc-${p}-${d}`) * 20),
        in_within_area: isManual ? null : !isOutside,
        out_within_area: isManual || !out ? null : true,
        // No photo paths, so no screen tries to load a picture the demo does not have.
        in_photo_path: null,
        out_photo_path: null,
        missed_out: isMissed,
        source: isManual ? "manual" : "ponsel",
        note: isManual ? "Phone left at home, recorded by the coordinator" : isOutside ? "Clocked in at the bus stop, the gate was still locked" : "",
        photos_removed_at: null,
        start_at: shift.start_at,
        end_at: shift.end_at,
        created_at: clockIn,
      });
    }
  }

  /* Hours on each batch, from the work its diary records. */
  const labor: (LaborEntry & { created_at: string })[] = [];
  let laborN = 0;
  const work = (batch: DemoBatchPlan, person: number, day: number, minutes: number, activity: string) => {
    if (day > 0) return;
    // Someone away, or not yet with the lab, is covered by Sari, or by Hendra on her days off.
    let who = person;
    if (onLeave(who, day) || joined(who) > day) who = onLeave(2, day) ? 1 : 2;
    labor.push({
      id: demoId(26, ++laborN),
      person_id: personId(who),
      full_name: name(who),
      batch_id: batchId(batch.n),
      batch_code: batch.code,
      work_date: ctx.day(day),
      minutes,
      activity,
      created_at: ctx.at(day, "15:30"),
    });
  };
  const mins = (key: string, base: number, spread: number) => base + Math.round((noise(key) * spread) / 5) * 5;
  for (const b of DEMO_BATCHES) {
    if (b.sown === null) continue;
    const k = b.code;
    work(b, 2, b.sown, mins(`${k}-sow`, 30, 20) + Math.round(b.seeds / 8), "Sowing");
    work(b, 4, b.sown + 3, mins(`${k}-germ`, 15, 15), "Germination count");
    for (const o of b.observations ?? []) work(b, 3, o.day, mins(`${k}-obs-${o.day}`, 20, 20), b.status === "gagal" ? "Check the fungus" : "Growth observation");
    if (b.planted) {
      const p = b.planted;
      work(b, 2, p.moved, mins(`${k}-tp`, 45, 30), "Transplant");
      work(b, 6, p.moved, mins(`${k}-tp2`, 30, 20), "Transplant");
      const end = b.finished?.day ?? 1;
      if (p.moved + 10 < end) work(b, 3, p.moved + 10, mins(`${k}-check`, 20, 20), "EC and pH check, topping up");
    }
    if (b.problems) work(b, 3, b.problems.day, mins(`${k}-prob`, 20, 20), "Inspect yellowing leaves");
    const harvestDays = [...new Set((b.harvests ?? []).map((h) => h.day))];
    for (const day of harvestDays) {
      const kg = b.harvests!.filter((h) => h.day === day).reduce((s, h) => s + h.kg, 0);
      work(b, 5, day, 45 + Math.round(kg * 2.5 / 5) * 5, "Harvest and pack");
      work(b, 1, day, mins(`${k}-hv`, 20, 20), "Weigh and record the harvest");
    }
    if (b.status === "gagal" && b.finished) work(b, 2, b.finished.day, 45, "Discard and sanitise trays");
  }

  const rates = [
    { id: demoId(27, 6), person_type: "karyawan", valid_from: ctx.day(-600), hourly_idr: 27500, created_at: ctx.at(-600, "09:00") },
    { id: demoId(27, 1), person_type: "karyawan", valid_from: ctx.day(-180), hourly_idr: RATES.karyawan, created_at: ctx.at(-181, "09:00") },
    { id: demoId(27, 2), person_type: "peneliti", valid_from: ctx.day(-600), hourly_idr: RATES.peneliti, created_at: ctx.at(-600, "09:00") },
    { id: demoId(27, 3), person_type: "mahasiswa", valid_from: ctx.day(-600), hourly_idr: RATES.mahasiswa, created_at: ctx.at(-600, "09:00") },
    { id: demoId(27, 4), person_type: "magang", valid_from: ctx.day(-600), hourly_idr: RATES.magang, created_at: ctx.at(-600, "09:00") },
    { id: demoId(27, 5), person_type: "harian", valid_from: ctx.day(-600), hourly_idr: RATES.harian, created_at: ctx.at(-600, "09:00") },
  ] satisfies (LaborRate & { created_at: string })[];

  return {
    tables: {
      pf_person_overview: people,
      pf_contract: contracts,
      pf_work_area: [area],
      pf_attendance_consent: consent,
      pf_leave_overview: leaves,
      pf_shift_overview: shifts,
      pf_attendance_overview: attendance,
      pf_labor_overview: labor,
      pf_labor_rate: rates,
      ...bookingTables(ctx, workdayAfter),
    },
    rpc: {
      // The demo's visitor is Sari, the operator, so "my attendance" has something to show.
      pf_my_person_id: () => personId(2),
      pf_photos_expired: () => [],
      ...costFunctions(ctx, core, labor, rates),
    },
  };
}

/* ---------------------------------------------------------------- bookings */

type BookingPlan = {
  n: number;
  title: string;
  kind: Booking["kind"];
  space: Booking["space"];
  place_note?: string;
  host: number | null;
  guest_org?: string;
  guest_count?: number;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  video_link?: string;
  description?: string;
  allow_maybe?: boolean;
  /** Days from today it was made, and by which person (their account). */
  created: number;
  by: number;
  /** [option n, day, start, end]; a future day on a Sunday moves to Monday. */
  options: [number, number, string | null, string | null][];
  chosen?: number;
  cancel?: string;
  invitees?: number[];
  /** [option n, person, answer]. */
  votes?: [number, number, Vote["answer"]][];
};

const BOOKINGS: BookingPlan[] = [
  {
    n: 1, title: "Plant factory tour for a senior high school", kind: "kunjungan", space: "plant_factory", place_note: "Meet at the lobby, shoe covers at the door", host: 1,
    guest_org: "SMA Taruna Mandiri, Sleman", guest_count: 35, contact_name: "Ibu Endang Sulastri", contact_phone: "0812-0000-4001", contact_email: "endang.sulastri@example.com",
    description: "A tour of the plant factory and a short talk on hydroponics. Groups of ten inside the growing room.", created: -9, by: 1,
    options: [[1, 2, "09:00", "11:00"]], chosen: 1, invitees: [2],
  },
  {
    n: 2, title: "Hydroponics training for a farmers' group", kind: "pelatihan", space: "lab", host: 3,
    guest_org: "Kelompok Tani Sido Makmur", guest_count: 20, contact_name: "Pak Joko Susilo", contact_phone: "0812-0000-4002",
    description: "Nutrient mixing, EC and pH checks, and transplanting. Bring notebooks.", created: -12, by: 3,
    options: [[2, 5, "08:00", "12:00"]], chosen: 2,
  },
  {
    n: 3, title: "Lettuce light trial: leaf sampling", kind: "penelitian", space: "growth_chamber", host: 4,
    description: "Leaf samples from shelves 1 and 2 for chlorophyll.", created: -4, by: 4,
    options: [[3, 2, "13:00", "15:00"]], chosen: 3,
  },
  {
    n: 4, title: "Supply planning with PT Sayur Nusantara Lestari", kind: "rapat", space: "ruang_rapat", host: 1,
    guest_org: "PT Sayur Nusantara Lestari", guest_count: 3, contact_name: "Pak Hadi Gunawan", contact_email: "hadi.gunawan@example.com", video_link: "https://meet.google.com/xqp-rvtk-mna",
    description: "Supply plan for next quarter: weekly volumes of romaine and pakcoy.", created: -3, by: 1,
    options: [[4, 3, "10:00", "11:00"], [5, 3, "13:00", "14:00"], [6, 4, "10:00", "11:00"]], invitees: [1, 2, 3],
    votes: [[4, 1, "ya"], [5, 1, "ya"], [6, 1, "tidak"], [4, 2, "mungkin"], [5, 2, "ya"], [6, 2, "ya"], [4, 3, "tidak"], [5, 3, "ya"], [6, 3, "mungkin"]],
  },
  {
    n: 5, title: "Campus tour for new students", kind: "kunjungan", space: "plant_factory", host: 3,
    guest_org: "Faculty of Agriculture", guest_count: 25, created: -2, by: 3,
    options: [[7, 2, "10:00", "11:00"], [8, 8, "09:00", "10:00"], [9, 8, "13:00", "14:00"]], invitees: [1, 4, 6],
    votes: [[7, 4, "ya"], [8, 4, "ya"], [9, 4, "tidak"], [7, 6, "tidak"], [8, 6, "mungkin"], [9, 6, "ya"]],
  },
  {
    n: 6, title: "Visit from the district agriculture office", kind: "kunjungan", space: "plant_factory", host: 1,
    guest_org: "District agriculture and food office", guest_count: 6, description: "Extension officers learning about soilless growing.", created: -20, by: 1,
    options: [[10, -6, "09:00", "11:00"]], chosen: 10,
  },
  {
    n: 7, title: "Drone mapping workshop", kind: "pelatihan", space: "lapangan", host: 3, guest_count: 15, allow_maybe: false,
    description: "Flight planning and orthomosaics over the experimental plots.", created: -7, by: 3,
    options: [[11, 9, null, null]], cancel: "Rain forecast all week",
  },
  {
    n: 8, title: "Monthly production review", kind: "rapat", space: "ruang_rapat", host: 1,
    description: "Harvest figures, cost per kg, and next month's sowing plan.", created: -5, by: 1,
    options: [[12, 1, "14:00", "15:00"]], chosen: 12, invitees: [2, 3, 4],
  },
];

function bookingTables(ctx: DemoCtx, workdayAfter: (offset: number) => number) {
  const options: BookingOption[] = [];
  const votes: (Vote & { booking_id: string; updated_at: string })[] = [];
  const invitees: Invitee[] = [];
  const bookings = BOOKINGS.map((p) => {
    const id = demoId(40, p.n);
    const mine = p.options.map(([o, day, start, end]) => ({
      id: demoId(41, o),
      booking_id: id,
      day: ctx.day(day < 0 ? day : workdayAfter(day)),
      start_at: start ? `${start}:00` : null,
      end_at: end ? `${end}:00` : null,
    }));
    options.push(...mine);
    for (const person of p.invitees ?? []) invitees.push({ booking_id: id, person_id: personId(person), full_name: name(person) });
    for (const [o, person, answer] of p.votes ?? []) {
      votes.push({ option_id: demoId(41, o), person_id: personId(person), full_name: name(person), answer, booking_id: id, updated_at: ctx.at(p.created + 1, "20:10") });
    }
    const chosen = p.chosen ? (mine.find((o) => o.id === demoId(41, p.chosen!)) ?? null) : null;
    const days = mine.map((o) => o.day).sort();
    const status: Booking["status"] = p.cancel ? "batal" : chosen ? "terjadwal" : "mencari";
    return {
      id,
      title: p.title,
      kind: p.kind,
      space: p.space,
      place_note: p.place_note ?? "",
      host_id: p.host ? personId(p.host) : null,
      host_name: p.host ? name(p.host) : null,
      guest_org: p.guest_org ?? "",
      guest_count: p.guest_count ?? null,
      contact_name: p.contact_name ?? "",
      contact_phone: p.contact_phone ?? "",
      contact_email: p.contact_email ?? "",
      video_link: p.video_link ?? "",
      description: p.description ?? "",
      allow_maybe: p.allow_maybe ?? true,
      status,
      chosen_option: chosen?.id ?? null,
      chosen_day: chosen?.day ?? null,
      chosen_start: chosen?.start_at ?? null,
      chosen_end: chosen?.end_at ?? null,
      cancel_note: p.cancel ?? "",
      created_by: memberId(DEMO_PEOPLE.find((x) => x.n === p.by)?.member ?? 1),
      created_at: ctx.at(p.created, "10:15"),
      option_count: mine.length,
      voter_count: new Set((p.votes ?? []).map((v) => v[1])).size,
      first_day: days[0] ?? null,
      last_day: days[days.length - 1] ?? null,
    };
  }) satisfies Booking[];

  return {
    pf_booking_overview: bookings,
    pf_booking_option: options,
    pf_booking_vote_overview: votes satisfies Vote[],
    pf_booking_invitee_overview: invitees,
  };
}

/* ------------------------------------------------------------------- costs */

/** Lots and what they cost: seed lots priced by hand, the rest through the purchase order. */
const LOTS = [
  ...DEMO_SEED_LOTS.map((l) => ({ n: l.n as number, lot_no: l.lot_no as string, item: ["Romaine lettuce seed", "Butterhead lettuce seed", "Pakcoy seed", "Water spinach seed"][l.n - 1], unit: "biji", received: l.received as number, price: l.price as number, from_po: false })),
  { n: 5, lot_no: "ABA-2609-114", item: "AB mix nutrient A", unit: "liter", received: -75, price: 65000, from_po: true },
  { n: 6, lot_no: "ABB-2609-114", item: "AB mix nutrient B", unit: "liter", received: -75, price: 65000, from_po: true },
  { n: 7, lot_no: "RW25-0918", item: "Rockwool cube 2.5 cm", unit: "pcs", received: -75, price: 450, from_po: true },
  { n: 8, lot_no: "NP5-0918", item: "Netpot 5 cm", unit: "pcs", received: -75, price: 900, from_po: true },
  { n: 9, lot_no: "CS250-2610-07", item: "Clamshell pack 250 g", unit: "pcs", received: -60, price: 1750, from_po: false },
  { n: 10, lot_no: "HS8-2610", item: "Silicone hose 8 mm", unit: "meter", received: -60, price: 12000, from_po: false },
];

/** Nutrient per plant for each part (A and B), litres of concentrate, by recipe. Lettuce grows longer and drinks more. */
const NUTRIENT_PER_PLANT: Record<number, number> = { 1: 0.015, 2: 0.015, 3: 0.012, 4: 0.01, 5: 0.015 };
/** Lettuce goes out in 250 g clamshells; pakcoy and water spinach go out loose by the kilo. */
const CLAMSHELLS_PER_KG: Record<number, number> = { 1: 4, 2: 4, 3: 0, 4: 0, 5: 4 };

/** Harvest sent to customers, as [harvest lot, kg, price per kg]: the deliveries trade.ts records. */
const DELIVERED: [number, number, number][] = [[1, 14, 48000], [2, 5.2, 30000], [1, 5.4, 48000], [3, 16.8, 32000], [4, 6, 52000]];
/** Invoices issued, as [day, subtotal before tax], matching trade.ts. */
const INVOICES: [number, number][] = [[-35, 828000], [-35, 259200], [-24, 537600], [-4, 312000]];

/**
 * A room's monthly bills by category: [category, label, IDR per slot-day, least per month].
 * Each bill follows how full the room was, so a quiet month does not land on one batch.
 * The rooms are on campus, so there is no rent.
 */
const BILLS: Record<"plant_factory" | "persemaian", [string, string, number, number][]> = {
  plant_factory: [["listrik", "Electricity", 40, 60000], ["air", "Water", 4, 8000], ["penyusutan", "Rack and lamp depreciation", 11, 20000]],
  persemaian: [["listrik", "Electricity", 380, 15000], ["air", "Water", 40, 2000], ["penyusutan", "Chamber depreciation", 180, 8000]],
};

/** Stock taken out for a batch (batch 0: for something else). Days are offsets from today. */
type Move = { batch: number; lot: number; qty: number; day: number };
/** A tray or hole a batch held, from the day it was placed to the day it was emptied (null: still there). */
type Slot = { batch: number; kind: "tray" | "hole"; from: number; to: number | null };
type Entry = { id: string; category: string; description: string; amount: number; batch: number | null; area: "plant_factory" | "persemaian" | null; from: number; to: number; voided_at: string | null; void_note: string; created_at: string };

function costFunctions(ctx: DemoCtx, core: DemoCore, labor: LaborEntry[], rates: LaborRate[]) {
  const offsetOf = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${ctx.today}T00:00:00Z`)) / DAY_MS);
  const lotOf = (n: number) => LOTS.find((l) => l.n === n)!;

  /* Where each batch sat, and what it took from the store. */
  const slots: Slot[] = [];
  const moves: Move[] = [];
  for (const b of DEMO_BATCHES) {
    if (b.sown === null) continue;
    moves.push({ batch: b.n, lot: b.lot, qty: b.seeds, day: b.sown }, { batch: b.n, lot: 7, qty: b.seeds, day: b.sown });
    if (b.planted) {
      const p = b.planted;
      for (let i = 0; i < p.trays.length; i++) slots.push({ batch: b.n, kind: "tray", from: b.sown, to: p.moved });
      for (let i = 0; i < p.plants; i++) slots.push({ batch: b.n, kind: "hole", from: p.moved, to: b.finished?.day ?? null });
      const litres = round(p.plants * NUTRIENT_PER_PLANT[b.recipe], 3);
      moves.push({ batch: b.n, lot: 8, qty: p.plants, day: p.moved }, { batch: b.n, lot: 5, qty: litres, day: p.moved }, { batch: b.n, lot: 6, qty: litres, day: p.moved });
    }
    for (const g of b.trays ?? []) for (let i = 0; i < g.codes.length; i++) slots.push({ batch: b.n, kind: "tray", from: b.sown, to: b.finished?.day ?? null });
    for (const h of b.harvests ?? []) {
      const packs = Math.ceil(h.kg * CLAMSHELLS_PER_KG[b.recipe]);
      if (packs > 0) moves.push({ batch: b.n, lot: 9, qty: packs, day: h.day });
    }
  }
  /** Used outside any batch: three metres of hose replaced on rack 2. */
  const otherUse: Move[] = [{ batch: 0, lot: 10, qty: 3, day: -6 }];

  /** Slot-days inside [from, to], not counting the day a slot is emptied. The rule of pf_slot_days. */
  const slotDays = (batch: number | null, kind: "tray" | "hole", from: number, to: number) =>
    slots.filter((s) => s.kind === kind && (batch === null || s.batch === batch)).reduce((sum, s) => sum + Math.max(0, Math.min(s.to ?? 1, to + 1) - Math.max(s.from, from)), 0);
  const kindOf = (area: string) => (area === "persemaian" ? "tray" : "hole");

  /* Running costs: the last two whole months of each bill, per room. */
  const entries: Entry[] = [];
  let entryN = 0;
  for (let back = 0; back <= 1; back++) {
    const from = offsetOf(ctx.monthStart(back + 1));
    const to = offsetOf(ctx.monthStart(back)) - 1;
    for (const area of ["plant_factory", "persemaian"] as const) {
      const days = slotDays(null, kindOf(area), from, to);
      for (const [category, label, perDay, least] of BILLS[area]) {
        const wobble = 0.94 + noise(`${area}-${category}-${back}`) * 0.12;
        const amount = Math.round((Math.max(perDay * days, least) * wobble) / 100) * 100;
        entries.push({ id: demoId(28, ++entryN), category, description: `${label}, ${area === "plant_factory" ? "plant factory" : "seedling chamber"}`, amount, batch: null, area, from, to, voided_at: null, void_note: "", created_at: ctx.at(to + 3, "11:00") });
      }
    }
  }
  // Entered twice by mistake and voided: money records are kept, never deleted.
  const twice = entries[0];
  entries.push({ ...twice, id: demoId(28, 99), created_at: ctx.at(twice.to + 3, "11:05"), voided_at: ctx.at(twice.to + 4, "09:00"), void_note: "Entered twice" });
  entries.push(
    { id: demoId(28, 100), category: "bahan_lain", description: "Biological fungicide", amount: 85000, batch: 1, area: null, from: -50, to: -50, voided_at: null, void_note: "", created_at: ctx.at(-50, "14:00") },
    { id: demoId(28, 101), category: "tenaga_lain", description: "Harvest contract", amount: 150000, batch: 4, area: null, from: -5, to: -5, voided_at: null, void_note: "", created_at: ctx.at(-5, "16:00") },
    // The pump repair (monitoring.ts, work order demoId(30, 2)), named after its work
    // order and charged to the day it was done, so it falls on the batches in the racks then.
    { id: demoId(28, 102), category: "perawatan", description: `WO-${ctx.day(-18).slice(0, 4)}-0013 · Replace the pump on rack 1`, amount: 450000, batch: null, area: "plant_factory", from: -18, to: -18, voided_at: null, void_note: "", created_at: ctx.at(-18, "16:30") },
  );

  /* The reading functions of pf-cost.sql, over these records. */
  const rateFor = (type: string, day: string) => rates.filter((r) => r.person_type === type && r.valid_from <= day).sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]?.hourly_idr ?? null;
  const typeOf = (person: string) => DEMO_PEOPLE.find((p) => personId(p.n) === person)!.person_type as string;

  const materials = (batch: number): MaterialLine[] => {
    const byLot = new Map<number, number>();
    for (const m of moves.filter((x) => x.batch === batch)) byLot.set(m.lot, (byLot.get(m.lot) ?? 0) + m.qty);
    return [...byLot.entries()]
      .map(([lot, qty]) => {
        const l = lotOf(lot);
        return { item_name: l.item, unit: l.unit, lot_id: stockLotId(lot), lot_no: l.lot_no, qty: round(qty, 3), unit_cost: l.price, from_po: l.from_po, amount: round(qty * l.price) };
      })
      .sort((a, b) => a.item_name.localeCompare(b.item_name) || a.lot_no.localeCompare(b.lot_no));
  };

  const laborLines = (batch: number): LaborLine[] => {
    const groups = new Map<string, LaborLine>();
    for (const e of labor.filter((x) => x.batch_id === batchId(batch))) {
      const type = typeOf(e.person_id);
      const rate = rateFor(type, e.work_date);
      const key = `${type}|${rate}`;
      const g = groups.get(key) ?? { person_type: type, minutes: 0, hourly_idr: rate, amount: 0 };
      g.minutes += e.minutes;
      groups.set(key, g);
    }
    return [...groups.values()].map((g) => ({ ...g, amount: g.hourly_idr === null ? null : round((g.minutes * g.hourly_idr) / 60) })).sort((a, b) => a.person_type.localeCompare(b.person_type));
  };

  const direct = (batch: number): DirectLine[] =>
    entries.filter((e) => e.batch === batch && !e.voided_at).sort((a, b) => b.from - a.from).map((e) => ({ id: e.id, category: e.category, description: e.description, amount: e.amount, spent_on: ctx.day(e.from) }));

  const shared = (batch: number): SharedLine[] =>
    entries
      .filter((e) => e.area && !e.voided_at)
      .map((e) => {
        const kind = kindOf(e.area!);
        const mine = slotDays(batch, kind, e.from, e.to);
        const everyone = slotDays(null, kind, e.from, e.to);
        return { entry_id: e.id, category: e.category, description: e.description, area: e.area!, period_start: ctx.day(e.from), period_end: ctx.day(e.to), total: e.amount, batch_days: mine, all_days: everyone, amount: everyone ? round((e.amount * mine) / everyone) : 0 };
      })
      .filter((s) => s.batch_days > 0)
      .sort((a, b) => b.period_start.localeCompare(a.period_start) || a.category.localeCompare(b.category));

  const total = <T>(rows: readonly T[], f: (r: T) => number | null) => round(rows.reduce((s, r) => s + (f(r) ?? 0), 0));

  const batchCosts = DEMO_BATCHES.filter((b) => b.status !== "direncanakan")
    .map((b) => {
      const row = core.batches.find((x) => x.id === batchId(b.n))!;
      const m = materials(b.n);
      const l = laborLines(b.n);
      const lots = new Set((b.harvests ?? []).map((h) => h.lot));
      const sold = DELIVERED.filter(([lot]) => lots.has(lot));
      return {
        id: batchId(b.n),
        code: b.code,
        status: b.status,
        crop_name: row.crop_name as string,
        crop_variety: row.crop_variety as string,
        sown_at: row.sown_at as string | null,
        finished_at: row.finished_at as string | null,
        harvested_kg: round(row.harvested_kg as number),
        sellable_kg: total((b.harvests ?? []).filter((h) => h.grade !== "Afkir"), (h) => h.kg),
        material: total(m, (x) => x.amount),
        unpriced_lots: m.filter((x) => x.unit_cost === null).length,
        labor: total(l, (x) => x.amount),
        minutes: l.reduce((s, x) => s + x.minutes, 0),
        unrated_minutes: l.filter((x) => x.hourly_idr === null).reduce((s, x) => s + x.minutes, 0),
        direct: total(direct(b.n), (x) => x.amount),
        shared: total(shared(b.n), (x) => x.amount),
        revenue: total(sold, ([, kg, price]) => kg * price),
        sold_kg: total(sold, ([, kg]) => kg),
      };
    })
    .sort((a, b) => (b.sown_at ?? "").localeCompare(a.sown_at ?? "") || b.code.localeCompare(a.code)) satisfies BatchCost[];

  const costEntries = entries
    .map((e) => ({
      id: e.id,
      category: e.category,
      description: e.description,
      amount: e.amount,
      batch_id: e.batch ? batchId(e.batch) : null,
      batch_code: e.batch ? DEMO_BATCHES.find((b) => b.n === e.batch)!.code : null,
      area: e.area,
      period_start: ctx.day(e.from),
      period_end: ctx.day(e.to),
      voided_at: e.voided_at,
      void_note: e.void_note,
      created_at: e.created_at,
      all_days: e.area ? slotDays(null, kindOf(e.area), e.from, e.to) : null,
    }))
    .sort((a, b) => b.period_start.localeCompare(a.period_start) || b.created_at.localeCompare(a.created_at)) satisfies CostEntry[];

  const costLots = LOTS.map((l) => ({
    id: stockLotId(l.n),
    lot_no: l.lot_no,
    received_at: ctx.day(l.received),
    item_name: l.item,
    unit: l.unit,
    unit_cost: l.price,
    from_po: l.from_po,
    used_in_batches: round(moves.filter((m) => m.lot === l.n).reduce((s, m) => s + m.qty, 0), 3),
  })).sort((a, b) => a.unit_cost - b.unit_cost || a.item_name.localeCompare(b.item_name) || a.lot_no.localeCompare(b.lot_no)) satisfies CostLot[];

  /** Money by month and kind; a bill counts in the month its period starts. */
  const monthly = (months: number): MonthlyRow[] => {
    const span = Math.min(Math.max(Math.trunc(months) || 12, 1), 36);
    const since = ctx.monthStart(span - 1);
    const sums = new Map<string, number>();
    const add = (date: string, category: string, amount: number | null) => {
      if (amount === null || date < since) return;
      const key = `${date.slice(0, 7)}-01|${category}`;
      sums.set(key, (sums.get(key) ?? 0) + amount);
    };
    for (const m of [...moves, ...otherUse]) add(ctx.day(m.day), "bahan", m.qty * lotOf(m.lot).price);
    for (const e of labor) {
      const rate = rateFor(typeOf(e.person_id), e.work_date);
      add(e.work_date, "tenaga", rate === null ? null : (e.minutes * rate) / 60);
    }
    for (const e of entries) if (!e.voided_at) add(ctx.day(e.from), e.category, e.amount);
    for (const [day, subtotal] of INVOICES) add(ctx.day(day), "pendapatan", subtotal);
    return [...sums.entries()]
      .map(([key, amount]) => {
        const [month, category] = key.split("|");
        return { month, category, amount: round(amount) };
      })
      .sort((a, b) => b.month.localeCompare(a.month) || a.category.localeCompare(b.category));
  };

  return {
    pf_batch_costs: () => batchCosts,
    pf_batch_cost_detail: (args: Record<string, unknown>): BatchCostDetail => {
      const b = DEMO_BATCHES.find((x) => batchId(x.n) === args.target);
      if (!b) return { materials: [], labor: [], direct: [], shared: [] };
      return { materials: materials(b.n), labor: laborLines(b.n), direct: direct(b.n), shared: shared(b.n) };
    },
    pf_cost_entries: () => costEntries,
    pf_cost_lots: () => costLots,
    pf_cost_monthly: (args: Record<string, unknown>) => monthly(Number(args.months ?? 12)),
  };
}
