// Plant factory PF01: the hole addressing plus placeholder operating data.
//
// The building, racks and equipment live in the plant-factory-3d package; its
// model is the source of truth for layout, so no dimensions are kept here.
// What this file shares with the model is the hole id, R<rack>-T<tier>-G<gully>-H<hole>,
// the key that links ERP records to what is on screen.
//
// What grows in the holes comes from the records (store.ts), never from here.
//
// A batch germinates in the growth chamber first (chamber.ts), so only batches
// past transplanting appear in these holes.

import type { Lang } from "../i18n-core";

/* ------------------------------------------------------------------ holes */

export const FACILITY_CODE = "PF01";

export const RACK_SPEC = { count: 2, tiers: 3, gullies: 4, holes: 20 } as const;

export const HOLES_PER_RACK = RACK_SPEC.tiers * RACK_SPEC.gullies * RACK_SPEC.holes;
export const HOLES_TOTAL = HOLES_PER_RACK * RACK_SPEC.count;

export type HoleState = "kosong" | "semai" | "vegetatif" | "siap_panen" | "masalah" | "sanitasi";

/**
 * Handed to the 3D engine as its holeStates: `color` tints the ring around a
 * hole and `plant` scales the plant, 0 meaning none. The first five match the
 * package's defaults; sanitasi is ours, for a tier between batches.
 */
export const HOLE_STATES: Record<HoleState, { label: string; color: number; plant: number }> = {
  semai: { label: "Seedlings", color: 0xa5d66b, plant: 0.35 },
  vegetatif: { label: "Vegetative", color: 0x3fa652, plant: 0.75 },
  siap_panen: { label: "Ready to harvest", color: 0xe0a526, plant: 1.05 },
  masalah: { label: "Problem", color: 0xd9433b, plant: 0.55 },
  kosong: { label: "Empty", color: 0x8d9398, plant: 0 },
  sanitasi: { label: "Sanitation", color: 0x7fb7e8, plant: 0 },
};

export const HOLE_STATE_KEYS = Object.keys(HOLE_STATES) as HoleState[];

const HOLE_STATE_LABEL_ID: Record<HoleState, string> = {
  semai: "Bibit",
  vegetatif: "Vegetatif",
  siap_panen: "Siap panen",
  masalah: "Bermasalah",
  kosong: "Kosong",
  sanitasi: "Sanitasi",
};

/** A hole state's label in the reader's language; English is the `label` above. */
export const holeStateLabel = (s: HoleState, lang: Lang = "en") => (lang === "id" ? HOLE_STATE_LABEL_ID[s] : HOLE_STATES[s].label);

export const stateColor = (s: HoleState) => `#${HOLE_STATES[s].color.toString(16).padStart(6, "0")}`;

export const isPlanted = (s: HoleState) => HOLE_STATES[s].plant > 0;

const dayMs = 86_400_000;

export function addDays(date: string, n: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * dayMs).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs);
}

export type Batch = {
  code: string;
  crop: string;
  recipe: string;
  sownAt: string;
  /** Days since sowing, as of the store's "today". */
  age: number;
  cycle: number;
  /** Null until the first seedlings leave the chamber. */
  transplantedAt: string | null;
  /** The day of the recipe the seedlings are due to move. */
  transplantDay: number;
  /** The recipe and its phase today, for reading sensors against its targets. */
  recipeId?: string;
  phaseKey?: string | null;
  /** The day of the recipe the first phase ends and germination shows. */
  germinationDay: number;
  /** The record's id, once the batch comes from the database. */
  id?: string;
  /** Counts of trays already emptied, so germination stays known after they are gone. */
  archived: { seeds: number; germinated: number };
};

export type Hole = {
  id: string;
  rack: number;
  tier: number;
  gully: number;
  hole: number;
  state: HoleState;
  batch: string | null;
  /** The chamber tray this seedling came from, once the batch moved through the ERP. */
  sourceSlot: string | null;
  note: string;
  /** Under maintenance or retired, so it takes no plant whatever it looks like. */
  offline: boolean;
};

export function holeId(rack: number, tier: number, gully: number, hole: number) {
  return `R${rack}-T${tier}-G${gully}-H${String(hole).padStart(2, "0")}`;
}

/** Every hole, empty, before records are laid over them. */
export function blankHoles(): Hole[] {
  const out: Hole[] = [];
  for (let rack = 1; rack <= RACK_SPEC.count; rack++) {
    for (let tier = 1; tier <= RACK_SPEC.tiers; tier++) {
      for (let gully = 1; gully <= RACK_SPEC.gullies; gully++) {
        for (let hole = 1; hole <= RACK_SPEC.holes; hole++) {
          out.push({ id: holeId(rack, tier, gully, hole), rack, tier, gully, hole, state: "kosong", batch: null, sourceSlot: null, note: "", offline: false });
        }
      }
    }
  }
  return out;
}

export function countByState(holes: Iterable<Hole>): Record<HoleState, number> {
  const c: Record<HoleState, number> = { kosong: 0, semai: 0, vegetatif: 0, siap_panen: 0, masalah: 0, sanitasi: 0 };
  for (const h of holes) c[h.state]++;
  return c;
}

/* ------------------------------------------------------------- readings */

export type Reading = { label: string; value: string; unit: string; ok: boolean };
