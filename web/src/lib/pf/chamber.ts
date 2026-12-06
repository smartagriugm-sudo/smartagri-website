import type { ChamberReading, SeedChamberProvider } from "plant-factory-3d";
import type { Lang } from "../i18n-core";

// Growth chamber CH1 (FAITHFUL FPG450), where every batch spends its germination
// phase before moving to the plant factory. The model in the plant-factory-3d
// package is the source of truth for layout; what this file shares with it is
// the tray position id, CH<chamber>-S<shelf>-P<position>.
//
// The tray count per shelf is estimated from photos, so nothing but SHELVES may
// assume it, and the tables do not lock it in. The climate shows only what the
// sensors report: a value no sensor sends stays unknown.

export const CHAMBER_CODE = "CH1";

/** S1 is the top shelf, S4 the flat floor of the interior. Positions run left to right, then front to back. */
export const SHELVES = [
  { shelf: 1, positions: 6, label: "Shelf 1 (top)" },
  { shelf: 2, positions: 6, label: "Shelf 2 (middle)" },
  { shelf: 3, positions: 6, label: "Shelf 3 (lower)" },
  { shelf: 4, positions: 4, label: "Shelf 4 (bottom)" },
] as const;

const SHELF_WHERE_ID: Record<number, string> = { 1: "atas", 2: "tengah", 3: "bawah", 4: "dasar" };

export const shelfLabel = (shelf: number, lang: Lang = "en") =>
  lang === "id" ? `Rak ${shelf} (${SHELF_WHERE_ID[shelf] ?? ""})` : (SHELVES.find((s) => s.shelf === shelf)?.label ?? `Shelf ${shelf}`);

export const CHAMBER_LAMPS = SHELVES.map((s) => ({ id: `LAMP-${CHAMBER_CODE}-L${s.shelf}`, shelf: s.shelf as number }));

export type SlotState = "kosong" | "disemai" | "berkecambah" | "siap_pindah" | "masalah";

/**
 * Handed to the 3D engine as its slotStates: `color` tints the tray label,
 * `plant` sets seedling height, `plugs` shows the growing media, `lid` covers a
 * freshly sown tray with an upturned one.
 */
export const SLOT_STATES: Record<SlotState, { label: string; color: number; plant: number; plugs: boolean; lid: boolean }> = {
  disemai: { label: "Just sown", color: 0xc9a26a, plant: 0, plugs: true, lid: true },
  berkecambah: { label: "Germinated", color: 0xa5d66b, plant: 0.6, plugs: true, lid: false },
  siap_pindah: { label: "Ready to transplant", color: 0x2f9e57, plant: 1.05, plugs: true, lid: false },
  masalah: { label: "Problem", color: 0xd9433b, plant: 0.5, plugs: true, lid: false },
  kosong: { label: "Empty", color: 0x8d9398, plant: 0, plugs: false, lid: false },
};

export const SLOT_STATE_KEYS = Object.keys(SLOT_STATES) as SlotState[];

const SLOT_STATE_ID: Record<SlotState, string> = { disemai: "Baru disemai", berkecambah: "Berkecambah", siap_pindah: "Siap pindah tanam", masalah: "Bermasalah", kosong: "Kosong" };

export const slotStateLabel = (s: SlotState, lang: Lang = "en") => (lang === "id" ? SLOT_STATE_ID[s] : SLOT_STATES[s].label);

/** SLOT_STATES with labels in the chosen language, for the 3D engine. */
export const slotStatesIn = (lang: Lang = "en"): typeof SLOT_STATES =>
  lang === "id" ? (Object.fromEntries(SLOT_STATE_KEYS.map((k) => [k, { ...SLOT_STATES[k], label: SLOT_STATE_ID[k] }])) as typeof SLOT_STATES) : SLOT_STATES;

export const slotColor = (s: SlotState) => `#${SLOT_STATES[s].color.toString(16).padStart(6, "0")}`;

export type Slot = {
  id: string;
  shelf: number;
  position: number;
  row: number;
  column: number;
  state: SlotState;
  trayColor: string;
  batch: string | null;
  crop: string;
  sownOn: string;
  seedCount: number;
  /** Seedlings still in the tray; the engine shows germinated / seedCount of them. */
  germinated: number;
  /** Seedlings already transplanted out of a partly emptied tray. */
  moved: number;
  transplantOn: string;
  note: string;
  /** Under maintenance or retired, so nothing can be sown here. */
  offline: boolean;
};

export function slotId(shelf: number, position: number) {
  return `${CHAMBER_CODE}-S${shelf}-P${String(position).padStart(2, "0")}`;
}

const TRAY_COLORS = ["hijau", "merah", "hijau", "biru", "hijau", "ungu"];

/** Days from sowing to the planned move, matching the Pindah tanam phase of the lifecycle. */
export const DAYS_TO_TRANSPLANT = 10;

export function emptySlot(slot: Slot): Slot {
  return { ...slot, state: "kosong", batch: null, crop: "", sownOn: "", seedCount: 0, germinated: 0, moved: 0, transplantOn: "", note: "" };
}

/** Every tray position, empty, before records are laid over them. */
export function blankSlots(): Slot[] {
  return SHELVES.flatMap(({ shelf, positions }) =>
    Array.from({ length: positions }, (_, i): Slot => {
      const position = i + 1;
      return {
        id: slotId(shelf, position),
        shelf,
        position,
        row: Math.ceil(position / 2),
        column: ((position - 1) % 2) + 1,
        state: "kosong",
        trayColor: TRAY_COLORS[i],
        batch: null,
        crop: "",
        sownOn: "",
        seedCount: 0,
        germinated: 0,
        moved: 0,
        transplantOn: "",
        note: "",
        offline: false,
      };
    }),
  );
}

/* --------------------------------------------------------------- climate */

/** Limits of the device according to the FPG450 brochure; a test keeps them equal to the model's manifest. */
export const CHAMBER_LIMITS = {
  tempLampOn: [10, 65],
  tempLampOff: [5, 65],
  humidity: [40, 95],
  lux: [0, 30000],
  loadPerShelfKg: 15,
} as const;

/** What the microclimate sensors report, or the reference they are read against. */
export type Climate = { temp: number; rh: number; co2: number; lux: number };

/** Vapour pressure deficit in kPa, from air temperature and relative humidity. */
export const vpdOf = (temp: number, rh: number) => 0.6108 * Math.exp((17.27 * temp) / (temp + 237.3)) * (1 - rh / 100);

/* -------------------------------------------------------------- provider */

/**
 * The cache the chamber engine reads from, in the same shape as PfProvider.
 * The ERP only monitors: nothing here reaches the device. The climate holds what
 * the sensors last reported; `liveKeys` says which values that is, and the rest
 * are unknown and shown as such. The lamps are not connected yet, so their map
 * only lights the model and is never shown as a status.
 */
export class ChamberProvider implements SeedChamberProvider {
  slots = new Map<string, Slot>(blankSlots().map((s) => [s.id, s]));
  lamps = new Map<string, boolean>(CHAMBER_LAMPS.map((l) => [l.id, true]));
  reference: Climate = { temp: 24, rh: 72, co2: 800, lux: 12000 };
  /** The latest readings. Only the keys in liveKeys mean anything. */
  climate: Climate = { temp: 0, rh: 0, co2: 0, lux: 0 };
  /** True once a sensor reports here. */
  liveClimate = false;
  /** Which of the climate's values come from a sensor; the others are unknown. */
  liveKeys = new Set<keyof Climate>();
  /** Language of the labels on the model's screen. */
  lang: Lang = "en";

  getSlot(id: string) {
    return this.slots.get(id);
  }

  lampsOn() {
    return CHAMBER_LAMPS.filter((l) => this.lamps.get(l.id)).length;
  }

  /** What the light should read with the current lamps: each of the four boards gives a quarter. */
  referenceLux() {
    return (this.reference.lux * this.lampsOn()) / CHAMBER_LAMPS.length;
  }

  vpd() {
    return vpdOf(this.climate.temp, this.climate.rh);
  }

  referenceVpd() {
    return vpdOf(this.reference.temp, this.reference.rh);
  }

  /** A reported value, or null while no sensor sends it. */
  known(key: keyof Climate): number | null {
    return this.liveKeys.has(key) ? this.climate[key] : null;
  }

  /** The latest readings, metric by metric; a metric no sensor sends becomes unknown. */
  setLiveClimate(readings: { [K in keyof Climate]: number | null }) {
    const known = Object.entries(readings).filter(([, v]) => v !== null) as [keyof Climate, number][];
    this.liveClimate = known.length > 0;
    this.liveKeys = new Set(known.map(([key]) => key));
    for (const [key, value] of known) this.climate[key] = value;
  }

  /** Drives the screen on the 3D model; the engine shows the first three, or "no data" when there are none. */
  readings(): Record<string, ChamberReading> {
    const id = this.lang === "id";
    const all: [keyof Climate, string, ChamberReading][] = [
      ["temp", "suhu", { label: id ? "Suhu" : "Temperature", value: this.climate.temp, unit: "°C", d: 1 }],
      ["rh", "rh", { label: id ? "Kelembapan" : "Humidity", value: this.climate.rh, unit: "% RH", d: 0 }],
      ["lux", "lux", { label: id ? "Cahaya" : "Light", value: this.climate.lux, unit: "lux", d: 0 }],
    ];
    return Object.fromEntries(all.filter(([key]) => this.liveKeys.has(key)).map(([, name, reading]) => [name, reading]));
  }

  /** Whether the climate is near the reference, within the device's own fluctuation. */
  climateSettled() {
    return (
      Math.abs(this.climate.temp - this.reference.temp) <= 1 &&
      Math.abs(this.climate.rh - this.reference.rh) <= 5 &&
      Math.abs(this.climate.lux - this.referenceLux()) <= Math.max(200, this.referenceLux() * 0.1)
    );
  }
}
