import { demoId, type DemoCtx, type DemoPart, type DemoRow } from "./base";

// The demo's production records: places, crops, recipes, seed lots, batches, what
// sits in each tray and hole, the batch diaries and the harvest lots. The other
// parts (monitoring.ts, trade.ts, people.ts) hang their records off the ids and
// codes exported here, so every screen tells the same story.
//
// The story, relative to today: four batches already done (one lost to fungus),
// five growing in the plant factory, three in the seedling chamber, one waiting
// to be sown, and tier R2-T1 being cleaned between batches.

/* ------------------------------------------------------------------ places */

export type DemoLocation = { id: string; parent_id: string | null; level: string; code: string; name: string; capacity: number | null; slot_status: string | null };

export function demoLocations(): DemoLocation[] {
  const out: DemoLocation[] = [];
  let n = 0;
  const add = (parent: DemoLocation | null, level: string, code: string, name: string, capacity: number | null, slot_status: string | null = null) => {
    const row = { id: demoId(60, ++n), parent_id: parent?.id ?? null, level, code, name, capacity, slot_status };
    out.push(row);
    return row;
  };
  const site = add(null, "site", "SARC", "Smart Agriculture Research Center", null);
  const room = add(site, "room", "PF01", "Plant factory", 480);
  for (let r = 1; r <= 2; r++) {
    const rack = add(room, "rack", `R${r}`, `Rack ${r}`, 240);
    for (let t = 1; t <= 3; t++) {
      const tier = add(rack, "tier", `R${r}-T${t}`, `Tier ${t}`, 80);
      for (let g = 1; g <= 4; g++) {
        const gully = add(tier, "gully", `R${r}-T${t}-G${g}`, `Gully ${g}`, 20);
        for (let h = 1; h <= 20; h++) {
          // Tier R2-T1 is being cleaned between batches.
          add(gully, "hole", `${gully.code}-H${String(h).padStart(2, "0")}`, `Hole ${h}`, 1, r === 2 && t === 1 ? "sanitasi" : "available");
        }
      }
    }
  }
  const chamber = add(site, "chamber", "CH1", "Growth chamber FAITHFUL FPG450", 22);
  for (const [s, positions] of [[1, 6], [2, 6], [3, 6], [4, 4]] as const) {
    const shelf = add(chamber, "chamber_shelf", `CH1-S${s}`, `Shelf ${s}`, positions);
    for (let p = 1; p <= positions; p++) add(shelf, "tray_position", `${shelf.code}-P${String(p).padStart(2, "0")}`, `Position ${p}`, 1, "available");
  }
  return out;
}

/* ------------------------------------------------------------ crops, recipes */

export const DEMO_CROPS = [
  { id: demoId(1, 1), name: "Lettuce", variety: "Romaine Rex", cycle_days: 35, germ_rate: 92, notes: "", active: true },
  { id: demoId(1, 2), name: "Lettuce", variety: "Butterhead Bibb", cycle_days: 35, germ_rate: 90, notes: "", active: true },
  { id: demoId(1, 3), name: "Pakcoy", variety: "Nauli F1", cycle_days: 30, germ_rate: 95, notes: "", active: true },
  { id: demoId(1, 4), name: "Water spinach", variety: "Bangkok LP-1", cycle_days: 25, germ_rate: 88, notes: "Fast cycle, good for short gaps between batches.", active: true },
];

/** Recipe n (1-4) grows crop n. Recipe 5 is Romaine's retired first version. */
export const DEMO_RECIPES = [
  { n: 1, crop: 1, code: "RSP-ROM-01", version: 2, status: "active", notes: "Version 2: longer vegetative phase, higher PPFD.", parent: 5 },
  { n: 2, crop: 2, code: "RSP-BUT-01", version: 1, status: "active", notes: "", parent: null },
  { n: 3, crop: 3, code: "RSP-PAK-01", version: 1, status: "active", notes: "", parent: null },
  { n: 4, crop: 4, code: "RSP-KAN-01", version: 1, status: "active", notes: "", parent: null },
  { n: 5, crop: 1, code: "RSP-ROM-01", version: 1, status: "retired", notes: "First trial version.", parent: null },
] as const;

/** Phases per recipe: [phase, days, photoperiod h, PPFD]. */
const PHASES: Record<number, [string, number, number, number][]> = {
  1: [["germinasi", 3, 0, 0], ["bibit", 11, 16, 150], ["vegetatif", 18, 16, 250], ["pra_panen", 3, 14, 220]],
  2: [["germinasi", 3, 0, 0], ["bibit", 11, 16, 150], ["vegetatif", 18, 16, 240], ["pra_panen", 3, 14, 220]],
  3: [["germinasi", 3, 0, 0], ["bibit", 9, 16, 160], ["vegetatif", 15, 16, 260], ["pra_panen", 3, 14, 230]],
  4: [["germinasi", 2, 0, 0], ["bibit", 8, 16, 160], ["vegetatif", 13, 16, 270], ["pra_panen", 2, 14, 240]],
  5: [["germinasi", 3, 0, 0], ["bibit", 11, 16, 150], ["vegetatif", 15, 16, 230], ["pra_panen", 3, 14, 220]],
};

export const recipeId = (n: number) => demoId(2, n);
export const cropId = (n: number) => demoId(1, n);
export const cycleDays = (recipe: number) => PHASES[recipe].reduce((s, p) => s + p[1], 0);

/* ----------------------------------------------------------------- partners */

/** Customers and suppliers. Fictional; trade.ts builds their orders and purchases. */
export const DEMO_PARTNERS = [
  { n: 1, name: "Resto Hijau Kaliurang", kind: "pelanggan", contact_name: "Rina Pratiwi", phone: "0812-0000-1001", email: "rina@example.com", address: "Jl. Kaliurang km 7, Sleman", tax_id: "" },
  { n: 2, name: "Pasar Segar Yogyakarta", kind: "pelanggan", contact_name: "Bagus Santoso", phone: "0812-0000-1002", email: "bagus@example.com", address: "Jl. Magelang km 4, Sleman", tax_id: "01.234.567.8-542.000" },
  { n: 3, name: "Katering Sehat Nusantara", kind: "pelanggan", contact_name: "Dewi Lestari", phone: "0812-0000-1003", email: "dewi@example.com", address: "Jl. Godean km 3, Sleman", tax_id: "" },
  { n: 4, name: "Toko Sayur Depok", kind: "pelanggan", contact_name: "Agus Wijaya", phone: "0812-0000-1004", email: "agus@example.com", address: "Depok, Sleman", tax_id: "" },
  { n: 5, name: "Benih Unggul Lembang", kind: "pemasok", contact_name: "Sinta Maharani", phone: "0812-0000-2001", email: "sinta@example.com", address: "Lembang, Bandung Barat", tax_id: "02.345.678.9-421.000" },
  { n: 6, name: "Hidroponik Supply Jogja", kind: "pemasok", contact_name: "Yoga Prasetyo", phone: "0812-0000-2002", email: "yoga@example.com", address: "Bantul, Yogyakarta", tax_id: "" },
  { n: 7, name: "Kemasan Prima", kind: "keduanya", contact_name: "Lina Kusuma", phone: "0812-0000-2003", email: "lina@example.com", address: "Klaten, Jawa Tengah", tax_id: "" },
] as const;

export const partnerId = (n: number) => demoId(6, n);

/* -------------------------------------------------------------- the people */

/**
 * Lab accounts (profiles), for the role page, the audit log and the people who
 * have an account. people.ts builds the staff records (pf_person) from DEMO_PEOPLE.
 */
export const DEMO_MEMBERS = [
  { n: 1, full_name: "Hendra Saputra", preferred_name: "Hendra", lab_role: "staf", roles: ["manajer_produksi", "operator"] },
  { n: 2, full_name: "Sari Wulandari", preferred_name: "Sari", lab_role: "staf", roles: ["operator"] },
  { n: 3, full_name: "Fajar Nugroho", preferred_name: "Fajar", lab_role: "peneliti", roles: ["peneliti", "teknisi"] },
  { n: 4, full_name: "Nisa Rahmawati", preferred_name: "Nisa", lab_role: "mahasiswa", roles: ["peneliti"] },
  { n: 7, full_name: "Dr. Ratna Kusumawati", preferred_name: "Bu Ratna", lab_role: "dosen", roles: ["pimpinan"] },
  { n: 8, full_name: "Wahyu Prabowo", preferred_name: "Wahyu", lab_role: "staf", roles: ["admin", "staf_sdm", "staf_penjualan"] },
] as const;

export const memberId = (n: number) => demoId(50, n);

/** Staff records. `member` links to an account in DEMO_MEMBERS, where they have one. */
export const DEMO_PEOPLE = [
  { n: 1, full_name: "Hendra Saputra", person_type: "karyawan", phone: "0812-0000-3001", joined: -500, supervisor: null, member: 1 },
  { n: 2, full_name: "Sari Wulandari", person_type: "karyawan", phone: "0812-0000-3002", joined: -320, supervisor: 1, member: 2 },
  { n: 3, full_name: "Fajar Nugroho", person_type: "peneliti", phone: "0812-0000-3003", joined: -260, supervisor: null, member: 3 },
  { n: 4, full_name: "Nisa Rahmawati", person_type: "mahasiswa", phone: "0812-0000-3004", joined: -120, supervisor: 1, member: 4 },
  { n: 5, full_name: "Rudi Hartono", person_type: "harian", phone: "0812-0000-3005", joined: -90, supervisor: 1, member: null },
  { n: 6, full_name: "Maya Anggraini", person_type: "magang", phone: "0812-0000-3006", joined: -45, supervisor: 1, member: null },
] as const;

export const personId = (n: number) => demoId(20, n);

/* --------------------------------------------------------------- seed lots */

/** Seed lots are stock lots of seed items; trade.ts lists them with the rest of the stock. */
export const DEMO_SEED_LOTS = [
  { n: 1, item: 1, crop: 1, lot_no: "LR-2606-118", supplier: 5, received: -100, expiry: 240, qty: 5000, price: 95 },
  { n: 2, item: 2, crop: 2, lot_no: "LB-2606-042", supplier: 5, received: -100, expiry: 240, qty: 4000, price: 110 },
  { n: 3, item: 3, crop: 3, lot_no: "PK-2607-207", supplier: 5, received: -90, expiry: 9, qty: 4000, price: 60 },
  { n: 4, item: 4, crop: 4, lot_no: "KK-2607-015", supplier: 5, received: -90, expiry: 300, qty: 3000, price: 40 },
] as const;

export const stockLotId = (n: number) => demoId(5, n);
export const itemId = (n: number) => demoId(4, n);

/* ----------------------------------------------------------------- batches */

type Planting = { rack: number; tier: number; plants: number; trays: string[]; moved: number };
type OpenTrays = { codes: string[]; state: "disemai" | "berkecambah" | "siap_pindah" | "masalah"; sprouted: number; note?: string };

export type DemoBatchPlan = {
  n: number;
  code: string;
  recipe: number;
  lot: number;
  /** Days from today; null while not sown. */
  sown: number | null;
  seeds: number;
  status: "direncanakan" | "berjalan" | "selesai" | "gagal";
  notes: string;
  planted?: Planting;
  trays?: OpenTrays[];
  /** Holes marked as a problem, with the note. */
  problems?: { holes: string[]; note: string; day: number };
  harvests?: { lot: number; day: number; kg: number; remaining: number; grade: "A" | "B" | "Afkir"; keeps: number }[];
  finished?: { day: number; note: string };
  observations?: { day: number; place: string; note: string }[];
  germination?: { day: number; qty: number };
};

const trayCodes = (shelf: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `CH1-S${shelf}-P${String(from + i).padStart(2, "0")}`);

export const DEMO_BATCHES: DemoBatchPlan[] = [
  { n: 1, code: "B-241", recipe: 1, lot: 1, sown: -72, seeds: 120, status: "selesai", notes: "", planted: { rack: 1, tier: 1, plants: 80, trays: trayCodes(1, 1, 5), moved: -58 }, harvests: [{ lot: 1, day: -37, kg: 19.4, remaining: 0, grade: "A", keeps: 7 }, { lot: 2, day: -37, kg: 5.2, remaining: 0, grade: "B", keeps: 5 }], finished: { day: -36, note: "Harvest done" } },
  { n: 2, code: "B-242", recipe: 3, lot: 3, sown: -55, seeds: 96, status: "selesai", notes: "", planted: { rack: 1, tier: 2, plants: 80, trays: trayCodes(2, 1, 4), moved: -43 }, harvests: [{ lot: 3, day: -25, kg: 16.8, remaining: 0, grade: "A", keeps: 6 }], finished: { day: -24, note: "Harvest done" } },
  { n: 3, code: "B-243", recipe: 2, lot: 2, sown: -44, seeds: 48, status: "gagal", notes: "Lost to fungus during germination.", trays: [{ codes: trayCodes(3, 1, 2), state: "masalah", sprouted: 3 }], observations: [{ day: -39, place: "CH1-S3-P01", note: "Fungus on the media" }], finished: { day: -37, note: "Discarded, tray sanitised" } },
  { n: 4, code: "B-244", recipe: 2, lot: 2, sown: -40, seeds: 96, status: "selesai", notes: "", planted: { rack: 2, tier: 3, plants: 80, trays: trayCodes(3, 3, 6), moved: -26 }, harvests: [{ lot: 4, day: -5, kg: 21.5, remaining: 11.5, grade: "A", keeps: 6 }, { lot: 5, day: -5, kg: 4.1, remaining: 4.1, grade: "B", keeps: 5 }], finished: { day: -4, note: "Harvest done" } },
  { n: 5, code: "B-245", recipe: 1, lot: 1, sown: -33, seeds: 96, status: "berjalan", notes: "", planted: { rack: 1, tier: 1, plants: 78, trays: trayCodes(1, 1, 4), moved: -19 }, problems: { holes: ["R1-T1-G3-H16", "R1-T1-G4-H06"], note: "Yellowing leaves, being watched", day: -2 } },
  { n: 6, code: "B-246", recipe: 4, lot: 4, sown: -28, seeds: 48, status: "berjalan", notes: "", planted: { rack: 2, tier: 2, plants: 40, trays: trayCodes(4, 1, 2), moved: -18 } },
  { n: 7, code: "B-247", recipe: 2, lot: 2, sown: -22, seeds: 96, status: "berjalan", notes: "", planted: { rack: 1, tier: 2, plants: 77, trays: trayCodes(2, 1, 4), moved: -8 }, observations: [{ day: -3, place: "R1-T2", note: "Even growth, 11 cm tall" }] },
  { n: 8, code: "B-248", recipe: 3, lot: 3, sown: -17, seeds: 96, status: "berjalan", notes: "", planted: { rack: 1, tier: 3, plants: 75, trays: trayCodes(3, 1, 4), moved: -5 } },
  { n: 9, code: "B-249", recipe: 3, lot: 3, sown: -12, seeds: 96, status: "berjalan", notes: "", trays: [{ codes: trayCodes(1, 1, 4), state: "siap_pindah", sprouted: 22 }], germination: { day: -9, qty: 88 } },
  { n: 10, code: "B-250", recipe: 1, lot: 1, sown: -6, seeds: 144, status: "berjalan", notes: "", trays: [{ codes: trayCodes(2, 1, 5), state: "berkecambah", sprouted: 21 }, { codes: trayCodes(2, 6, 6), state: "masalah", sprouted: 12, note: "Uneven sprouting" }], germination: { day: -3, qty: 117 } },
  { n: 11, code: "B-251", recipe: 2, lot: 2, sown: -2, seeds: 96, status: "berjalan", notes: "", trays: [{ codes: trayCodes(3, 1, 4), state: "disemai", sprouted: 0 }] },
  { n: 12, code: "B-252", recipe: 4, lot: 4, sown: null, seeds: 0, status: "direncanakan", notes: "Next in line for tier R2-T1 once it is clean." },
];

export const batchId = (n: number) => demoId(7, n);
export const harvestLotId = (n: number) => demoId(9, n);
export const harvestLotCode = (n: number) => `H-${String(300 + n)}`;
export const batchCode = (n: number) => DEMO_BATCHES.find((b) => b.n === n)!.code;

/* ------------------------------------------------------------ building rows */

type SlotRow = { id: string; batch_id: string; location_id: string; kind: "tray" | "hole"; qty: number; germinated: number; moved: number; state: string; note: string; placed_at: string; removed_at: string | null; source_slot_id: string | null };

export type DemoCore = {
  locations: DemoLocation[];
  locationId: (code: string) => string;
  /** pf_batch_overview rows. */
  batches: DemoRow[];
  /** pf_harvest_lot rows, with batch_id. */
  harvestLots: DemoRow[];
  /** pf_seed_lot_overview rows: qty_on_hand is what is left after the batches sown from them. */
  seedLots: DemoRow[];
};

/** The production part: the tables and views that lib/pf/batch.ts and foundation.ts read. */
export function corePart(ctx: DemoCtx): DemoPart & { core: DemoCore } {
  const locations = demoLocations();
  const byCode = new Map(locations.map((l) => [l.code, l]));
  const locationId = (code: string) => byCode.get(code)!.id;
  const codeOf = new Map(locations.map((l) => [l.id, l.code]));

  const slots: SlotRow[] = [];
  const events: DemoRow[] = [];
  const harvests: (DemoRow & { batch_id: string })[] = [];
  let slotN = 0;
  let eventN = 1000;
  const event = (batch: string, type: string, day: number, qty: number | null, place: string | null, note: string, by = memberId(1)) =>
    events.push({ id: ++eventN, batch_id: batch, type, at: ctx.at(day, "09:00"), qty, location_code: place, note, by_id: by });

  const seedUse = new Map<number, number>();
  for (const b of DEMO_BATCHES) {
    const id = batchId(b.n);
    event(id, "dibuat", b.sown ?? 0, null, null, "");
    if (b.sown === null) continue;
    seedUse.set(b.lot, (seedUse.get(b.lot) ?? 0) + b.seeds);
    event(id, "semai", b.sown, b.seeds, null, "", memberId(2));
    if (b.planted) {
      const { rack, tier, plants, trays, moved } = b.planted;
      const perTray = 24;
      let left = plants;
      const trayIds: string[] = [];
      for (const code of trays) {
        const taken = Math.min(perTray, left);
        const trayId = demoId(8, ++slotN);
        trayIds.push(trayId);
        slots.push({ id: trayId, batch_id: id, location_id: locationId(code), kind: "tray", qty: perTray, germinated: perTray - taken, moved: taken, state: "siap_pindah", note: "", placed_at: ctx.at(b.sown, "08:00"), removed_at: ctx.at(moved, "08:30"), source_slot_id: null });
        left -= taken;
      }
      const tierCode = `R${rack}-T${tier}`;
      const holes = locations.filter((l) => l.level === "hole" && l.code.startsWith(`${tierCode}-`)).sort((x, y) => x.code.localeCompare(y.code)).slice(0, plants);
      const done = b.finished ? ctx.at(b.finished.day, "15:00") : null;
      holes.forEach((h, i) => {
        const problem = b.problems?.holes.includes(h.code);
        slots.push({ id: demoId(8, ++slotN), batch_id: id, location_id: h.id, kind: "hole", qty: 1, germinated: 0, moved: 0, state: problem ? "masalah" : "tumbuh", note: problem ? b.problems!.note : "", placed_at: ctx.at(moved, "09:00"), removed_at: done, source_slot_id: trayIds[Math.floor(i / perTray) % trayIds.length] });
      });
      event(id, "germinasi", b.sown + 3, plants, null, "", memberId(2));
      event(id, "pindah_tanam", moved, holes.length, tierCode, "", memberId(2));
    }
    for (const group of b.trays ?? []) {
      for (const code of group.codes) {
        const done = b.finished ? ctx.at(b.finished.day, "15:00") : null;
        slots.push({ id: demoId(8, ++slotN), batch_id: id, location_id: locationId(code), kind: "tray", qty: 24, germinated: group.sprouted, moved: 0, state: group.state, note: group.note ?? "", placed_at: ctx.at(b.sown, "08:00"), removed_at: done, source_slot_id: null });
      }
    }
    if (b.germination) event(id, "germinasi", b.germination.day, b.germination.qty, null, "", memberId(2));
    for (const o of b.observations ?? []) event(id, b.status === "gagal" ? "masalah" : "pengamatan", o.day, null, o.place, o.note, memberId(3));
    if (b.problems) event(id, "masalah", b.problems.day, b.problems.holes.length, `R${b.planted!.rack}-T${b.planted!.tier}`, "Yellowing leaves in two holes", memberId(2));
    for (const h of b.harvests ?? []) {
      harvests.push({ id: harvestLotId(h.lot), lot_code: harvestLotCode(h.lot), batch_id: id, harvested_at: ctx.day(h.day), fresh_kg: h.kg, remaining_kg: h.remaining, grade: h.grade, best_before: ctx.day(h.day + h.keeps), notes: "" });
      event(id, "panen", h.day, h.kg, null, `Lot ${harvestLotCode(h.lot)}`, memberId(1));
    }
    if (b.finished) event(id, b.status === "gagal" ? "gagal" : "selesai", b.finished.day, null, null, b.finished.note, memberId(1));
  }

  const crops = DEMO_CROPS.map((c) => ({ ...c }));
  const recipes = DEMO_RECIPES.map((r) => ({
    id: recipeId(r.n),
    crop_id: cropId(r.crop),
    code: r.code,
    version: r.version,
    parent_version_id: r.parent ? recipeId(r.parent) : null,
    status: r.status,
    notes: r.notes,
    created_at: ctx.at(r.n === 5 ? -220 : r.n === 1 ? -95 : -180, "10:00"),
    activated_at: r.status === "active" ? ctx.at(r.n === 1 ? -90 : -175, "10:00") : ctx.at(-210, "10:00"),
  }));
  let phaseN = 0;
  const phases = DEMO_RECIPES.flatMap((r) => PHASES[r.n].map(([phase, days, photo, ppfd], i) => ({ id: demoId(3, ++phaseN), recipe_id: recipeId(r.n), phase, seq: i + 1, duration_days: days, photoperiod_h: photo, ppfd_umol: ppfd })));

  const seedLots = DEMO_SEED_LOTS.map((l) => {
    const crop = DEMO_CROPS[l.crop - 1];
    return {
      id: stockLotId(l.n),
      lot_no: l.lot_no,
      supplier: DEMO_PARTNERS[l.supplier - 1].name,
      qty_on_hand: l.qty - (seedUse.get(l.n) ?? 0),
      received_at: ctx.day(l.received),
      expiry_date: ctx.day(l.expiry),
      notes: "",
      unit: "biji",
      crop_id: crop.id,
      crop_name: crop.name,
      crop_variety: crop.variety,
    };
  });

  const batches = DEMO_BATCHES.map((b) => {
    const id = batchId(b.n);
    const mine = slots.filter((s) => s.batch_id === id);
    const trays = mine.filter((s) => s.kind === "tray");
    const holes = mine.filter((s) => s.kind === "hole");
    const recipe = DEMO_RECIPES.find((r) => r.n === b.recipe)!;
    const crop = DEMO_CROPS[recipe.crop - 1];
    const lot = DEMO_SEED_LOTS[b.lot - 1];
    return {
      id,
      code: b.code,
      status: b.status,
      sown_at: b.sown === null ? null : ctx.day(b.sown),
      notes: b.notes,
      created_at: ctx.at(b.sown ?? 0, "08:00"),
      finished_at: b.finished ? ctx.at(b.finished.day, "15:00") : null,
      recipe_id: recipeId(b.recipe),
      recipe_code: recipe.code,
      recipe_version: recipe.version,
      crop_id: crop.id,
      crop_name: crop.name,
      crop_variety: crop.variety,
      seed_lot_id: stockLotId(b.lot),
      seed_lot_no: lot.lot_no,
      seeds: trays.reduce((n, s) => n + s.qty, 0),
      germinated: trays.reduce((n, s) => n + s.germinated + s.moved, 0),
      trays_now: trays.filter((s) => !s.removed_at).length,
      plants_now: holes.filter((s) => !s.removed_at).length,
      transplanted_at: holes.length ? holes.map((s) => s.placed_at).sort()[0] : null,
      harvested_kg: harvests.filter((h) => h.batch_id === id).reduce((n, h) => n + (h.fresh_kg as number), 0),
      cycle_days: cycleDays(b.recipe),
    };
  });

  const slotById = new Map(slots.map((s) => [s.id, s]));
  const slotOpen = slots
    .filter((s) => !s.removed_at)
    .map((s) => {
      const source = s.source_slot_id ? slotById.get(s.source_slot_id) : undefined;
      return {
        id: s.id,
        batch_id: s.batch_id,
        batch_code: batches.find((b) => b.id === s.batch_id)!.code,
        location_id: s.location_id,
        location_code: codeOf.get(s.location_id)!,
        kind: s.kind,
        qty: s.qty,
        germinated: s.germinated,
        moved: s.moved,
        state: s.state,
        note: s.note,
        placed_at: s.placed_at,
        source_code: source ? codeOf.get(source.location_id)! : null,
      };
    });

  const roles = DEMO_MEMBERS.flatMap((m) => m.roles.map((role) => ({ profile_id: memberId(m.n), role })));
  const members = DEMO_MEMBERS.map((m) => ({ id: memberId(m.n), full_name: m.full_name, preferred_name: m.preferred_name, lab_role: m.lab_role, avatar_url: null }));

  const audit = auditRows(ctx, batches, harvests);

  return {
    core: { locations, locationId, batches, harvestLots: harvests, seedLots },
    tables: {
      pf_location: locations,
      pf_crop: crops,
      pf_recipe: recipes,
      pf_recipe_phase: phases,
      pf_batch_overview: batches,
      pf_slot_open: slotOpen,
      pf_batch_event: events,
      pf_harvest_lot: harvests,
      pf_seed_lot_overview: seedLots,
      pf_user_role: roles,
      pf_audit_log: audit,
    },
    rpc: {
      lab_directory: () => members,
    },
  };
}

/** A believable trail of recent changes for the audit page. */
function auditRows(ctx: DemoCtx, batches: DemoRow[], harvests: DemoRow[]): DemoRow[] {
  const rows: DemoRow[] = [];
  let n = 5000;
  const add = (hoursAgo: number, actor: number, table: string, row: string, action: "INSERT" | "UPDATE" | "DELETE", old: DemoRow | null, next: DemoRow | null) =>
    rows.push({ id: ++n, at: ctx.ago(hoursAgo * 3_600_000), actor_id: memberId(actor), table_name: table, row_id: row, action, old_data: old, new_data: next });
  const batch = (code: string) => batches.find((b) => b.code === code) as { id: string };
  const recent = harvests.filter((h) => h.batch_id === batch("B-244").id);
  add(130, 1, "pf_batch", batch("B-244").id, "UPDATE", { code: "B-244", status: "berjalan" }, { code: "B-244", status: "selesai" });
  for (const h of recent) add(122, 1, "pf_harvest_lot", h.id as string, "INSERT", null, { lot_code: h.lot_code, fresh_kg: h.fresh_kg, grade: h.grade });
  add(100, 8, "pf_tax_rate", demoId(17, 1), "UPDATE", { name: "PPN 11%", active: true }, { name: "PPN 11%", active: true, percent: 11 });
  add(70, 1, "pf_batch", batch("B-251").id, "INSERT", null, { code: "B-251", status: "berjalan" });
  add(52, 3, "pf_asset", demoId(31, 5), "UPDATE", { code: "IK-03", status: "aktif" }, { code: "IK-03", status: "perawatan" });
  add(48, 2, "pf_batch", batch("B-245").id, "UPDATE", { code: "B-245", notes: "" }, { code: "B-245", notes: "Two holes yellowing, watching" });
  add(30, 8, "pf_user_role", memberId(4), "INSERT", null, { profile_id: memberId(4), role: "peneliti" });
  add(26, 1, "pf_recipe", recipeId(1), "UPDATE", { code: "RSP-ROM-01", notes: "" }, { code: "RSP-ROM-01", notes: "Version 2: longer vegetative phase, higher PPFD." });
  add(20, 8, "pf_partner", partnerId(4), "UPDATE", { name: "Toko Sayur Depok", phone: "0812-0000-1040" }, { name: "Toko Sayur Depok", phone: "0812-0000-1004" });
  add(5, 1, "pf_batch", batch("B-252").id, "INSERT", null, { code: "B-252", status: "direncanakan" });
  return rows.reverse();
}
