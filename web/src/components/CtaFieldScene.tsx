import { useEffect, useId, useRef, type RefObject } from "react";
import { motionValue, useInView, useReducedMotion, type MotionValue } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { Ground, mix } from "./academy-scene";
import CtaGreenhouse, { GLASS_D, GLASS_W } from "./CtaGreenhouse";
import { SolarPost } from "./estate-real";
import { Munia, Rotor } from "./field-parts";
import { BirdCam, CropShape, fringe, Grain, Grown, Plot, Pole, Real, RealCloud, RealRiser, RealSun, RealTree, rnd, Tank, Tufts } from "./field-real";
import { Surveyor } from "./land-real";
import { Live, put } from "./research-scene";
import { Door, House, Pane } from "./village-real";
import { Vtol, type Pose } from "./vtol-real";
import { Stream } from "./water-real";

// The closing CTA's farm: a piece of land cut out of the ground, built from the
// realistic parts of the research pages, that plays "sense. analyze. grow." as
// one repeating story.
//   sense    the survey aircraft takes off, flies over the four blocks and maps
//            how the plants are doing, and one block needs help;
//   analyze  that block is outlined and pinned while the dashboard shows it on
//            the wrong side of the line, and the aircraft lands;
//   grow     a command goes out, the right answer is given, and the block
//            recovers. The next round finds another block.
// Every block has its own problem, reading and answer (see NEEDS): dry sand gets
// sprinklers, the hot greenhouse opens its vent and mists, hungry plants are fed
// through their drip lines, and birds on the ripe rice are chased by sound.
// `draw(t)` is a pure function of time that writes SVG attributes directly and
// sets the clocks of the shared parts: no React render per frame, and nothing
// runs while the card is off screen. Example data only.

export type SceneFocus = "research" | "pilot" | "team" | null;

// ---------------------------------------------------------------- timeline

const INTRO = 2.6;
const CYCLE = 14;
const LANDED = 7.4;
const DONE = 5.5;
const PIN = 5.8;
const COMMAND = [6.9, 7.8] as const;
const FLOW = [7.8, 8.6] as const;
const SPRAY = [8.4, 11.3] as const;
const HEALED = 11.3;
const RESET = [13, 13.8] as const;
/** When each word of the tagline is the one being told. */
const WORDS = [[0, 5.2], [5.2, 7.6], [7.6, CYCLE]] as const;
/** Still frame for reduced motion: the sprinklers at work. */
const STILL = INTRO + 9.6;

// ---------------------------------------------------------------- the land

const W = 300;
const D = 300;
const AT: Pt = [306, 126];
const P = (x: number, y: number, z = 0): Pt => at(AT, x, y, z);
const path = (pts: Pt[]) => `M${pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join(" L")}`;
const quad = (x: number, y: number, w: number, d: number, z = 0) => poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)]);

const BW = 130;
const BD = 104;
const BH = 3;
const PIPE_X = 150;
const BLOCKS: Pt[] = [[12, 12], [158, 12], [12, 138], [158, 138]];
const centre = (b: number): Pt => [BLOCKS[b][0] + BW / 2, BLOCKS[b][1] + BD / 2];
/** The block under glass, at the back so that it hides nothing. */
const GLASS = 0;
/** Where the floor of the greenhouse starts. */
const HOUSE_AT = P(BLOCKS[GLASS][0] + (BW - GLASS_W) / 2, BLOCKS[GLASS][1] + (BD - GLASS_D) / 2, BH);
/** Height of the pin above a block: over the ridge of the greenhouse. */
const pinLift = (b: number) => (b === GLASS ? 56 : 6);
/** Which block needs help, round after round. */
const DRY_TURN = [3, 0, 1, 2];
/** The blocks that are fed through drip lines, visited by birds, and watered. */
const HUNGRY = 1;
const BIRDS = 2;
const SAND = 3;
type Sign = "drop" | "heat" | "leaf" | "bird";
/**
 * What can go wrong on each block. `levels` are the bars of all four blocks for
 * that reading, `bad` the bar of the block itself, and `limit` the line between.
 */
const NEEDS: { sign: Sign; title: { en: string; id: string }; levels: number[]; bad: number; limit: number }[] = [
  { sign: "heat", title: { en: "Air temperature", id: "Suhu udara" }, levels: [34, 29, 32, 27], bad: 64, limit: 48 },
  { sign: "leaf", title: { en: "Soil nutrients", id: "Hara tanah" }, levels: [57, 60, 63, 54], bad: 21, limit: 40 },
  { sign: "bird", title: { en: "Bird pests", id: "Hama burung" }, levels: [7, 13, 10, 15], bad: 62, limit: 32 },
  { sign: "drop", title: { en: "Soil moisture", id: "Lengas tanah" }, levels: [58, 63, 55, 60], bad: 20, limit: 38 },
];
const FEED = "#C9F26B";
const RISER: Pt = [65, 51];
/** Four rows of leafy crops; the rice stands closer together. */
const ROWS = [15, 39, 64, 89];
const CROPS: Pt[] = ROWS.flatMap((y) => [16, 48, 81, 114].map((x): Pt => [x, y]));
const RICE: Pt[] = [14, 34, 54, 74, 93].flatMap((y, r) => [10, 27, 45, 63, 81, 99, 118].map((x): Pt => [x + (r % 2 ? 3 : -2), y]));
/** Cells of the map that the survey lays over an open field. */
const CELLS = Array.from({ length: 20 }, (_, i) => ({ x: (i % 5) * 26, y: Math.floor(i / 5) * 26, v: rnd(i * 7 + 3) }));

const PAD: Pt = [34, 276];
const STATION: Pt = [92, 282];
const PUMP: Pt = [148, 276];
const PUMP_TOP = P(PUMP[0], PUMP[1], 34);
const MAST_TOP = P(STATION[0], STATION[1], 60);
const CAM: Pt = [BLOCKS[BIRDS][0] + BW + 3, BLOCKS[BIRDS][1] + 2];
const CAM_TOP = P(CAM[0], CAM[1], 52);

// Survey flight: x, y, height, seconds. Straight up, round over the blocks,
// and straight down again. A block is read as the aircraft passes.
const SURVEY = [
  [...PAD, 6, 0.2], [...PAD, 46, 0.9], [50, 236, 78, 1.5], [77, 180, 80, 2.05], [80, 78, 74, 2.9], [150, 66, 60, 3.6],
  [215, 82, 68, 4.3], [222, 186, 78, 5.05], [148, 262, 78, 5.8], [60, 277, 54, 6.4], [...PAD, 42, 6.7], [...PAD, 6, LANDED],
];
const READ_AT = [2.9, 4.3, 2.05, 5.05];

function flight(c: number): [number, number, number] {
  let i = 0;
  while (i < SURVEY.length - 2 && c > SURVEY[i + 1][3]) i++;
  const [a, b] = [SURVEY[i], SURVEY[i + 1]];
  const span = b[3] - a[3];
  const k = clamp((c - a[3]) / span);
  // Hermite through the way points: smooth turns, no drift while it hovers.
  const hover = (j: number) => j < 2 || j > SURVEY.length - 3;
  const speed = (j: number, axis: number) =>
    j === 0 || j === SURVEY.length - 1 || (hover(j) && axis < 2) ? 0 : (SURVEY[j + 1][axis] - SURVEY[j - 1][axis]) / (SURVEY[j + 1][3] - SURVEY[j - 1][3]);
  const on = (axis: number) =>
    (2 * k ** 3 - 3 * k * k + 1) * a[axis] + (k ** 3 - 2 * k * k + k) * span * speed(i, axis) +
    (3 * k * k - 2 * k ** 3) * b[axis] + (k ** 3 - k * k) * span * speed(i + 1, axis);
  return [on(0), on(1), on(2)];
}

// Nose and speed along that flight, worked out once. The nose follows the way
// it flies, and while it comes down it turns to where it started.
const STEP = 0.05;
const COURSE = (() => {
  const raw: { heading: number; fast: number }[] = [];
  let heading = -Math.PI / 2;
  for (let s = 0; s <= LANDED + STEP; s += STEP) {
    const [a, b] = [flight(Math.max(0, s - 0.03)), flight(s + 0.03)];
    const [dx, dy] = [(b[0] - a[0]) / 0.06, (b[1] - a[1]) / 0.06];
    const fast = Math.hypot(dx, dy);
    if (fast > 30) {
      const turn = Math.atan2(dy, dx) - heading;
      heading += turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    }
    raw.push({ heading, fast });
  }
  return raw.map((_, i) => {
    const near = raw.slice(Math.max(0, i - 3), i + 4);
    return {
      heading: mix(near.reduce((m, q) => m + q.heading, 0) / near.length, Math.PI * 1.5, ramp(i * STEP, 6.3, 7.2)),
      cruise: ramp(near.reduce((m, q) => m + q.fast, 0) / near.length, 25, 90),
    };
  });
})();
const pose = (u: number): Pose => {
  const s = clamp(u * CYCLE, 0, LANDED);
  const i = Math.min(COURSE.length - 2, Math.floor(s / STEP));
  const f = s / STEP - i;
  return { p: flight(s), heading: mix(COURSE[i].heading, COURSE[i + 1].heading, f), cruise: mix(COURSE[i].cruise, COURSE[i + 1].cruise, f) };
};

// Birds on the ripe rice, in seconds since they came into sight: they circle
// in, sit down to eat, and leave when the speaker calls.
const ARRIVE = 2;
const PERCH: Pt[] = [[28, 34], [64, 54], [98, 34], [46, 74], [100, 74]];
const scared = (k: number) => ARRIVE + SPRAY[0] + 0.15 + k * 0.13;
function bird(s: number, k: number): { p: Pt; air: boolean; flip: boolean; seen: number } {
  const seat = P(BLOCKS[BIRDS][0] + PERCH[k][0], BLOCKS[BIRDS][1] + PERCH[k][1], BH + 20);
  const come = clamp((s - k * 0.14) / 1.6);
  const off = clamp((s - scared(k)) / 1.9);
  const ease = 1 - (1 - come) ** 2;
  const p: Pt = [
    seat[0] - 150 * (1 - ease) - 190 * off ** 1.4,
    seat[1] - 95 * (1 - ease) ** 1.3 + 9 * Math.sin(come * Math.PI * 2) * (1 - come) - 120 * Math.sin(off * Math.PI * 0.5),
  ];
  return { p, air: come < 1 || off > 0, flip: come < 1, seen: ramp(come, 0, 0.25) * (1 - ramp(off, 0.7, 1)) };
}

// ----------------------------------------------------------------- helpers

const n = (v: number) => v.toFixed(2);
/** 0 to 1 with a springy landing, `dt` seconds after it is let go. */
const settle = (dt: number) => (dt <= 0 ? 0 : 1 - Math.exp(-5.5 * dt) * Math.cos(8.5 * dt));
/** A damped bounce around 0. */
const bounce = (dt: number) => (dt <= 0 ? 0 : Math.sin(dt * 7.5) * Math.exp(-dt * 2.8));
/** Between two `#rrggbb` colours. */
const tint = (a: string, b: string, k: number) => {
  const part = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(mix(part(a, i), part(b, i), clamp(k))).toString(16).padStart(2, "0")).join("")}`;
};

type Curve = readonly [Pt, Pt, Pt, Pt];
const bezier = (p: Curve, k: number): Pt => {
  const m = 1 - k;
  const f = (i: 0 | 1) => m ** 3 * p[0][i] + 3 * m * m * k * p[1][i] + 3 * m * k * k * p[2][i] + k ** 3 * p[3][i];
  return [f(0), f(1)];
};
const curve = (p: Curve) => `M${n(p[0][0])} ${n(p[0][1])} C${p.slice(1).map(([x, y]) => `${n(x)} ${n(y)}`).join(" ")}`;

/** The first `k` of a polyline, and the point where it ends. */
function partial(pts: Pt[], k: number): { d: string; end: Pt } {
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = lengths.reduce((a, b) => a + b, 0) * clamp(k);
  const done: Pt[] = [pts[0]];
  for (let i = 0; i < lengths.length; i++) {
    const f = Math.min(1, left / lengths[i]);
    done.push([mix(pts[i][0], pts[i + 1][0], f), mix(pts[i][1], pts[i + 1][1], f)]);
    left -= lengths[i];
    if (left <= 0) break;
  }
  return { d: path(done), end: done[done.length - 1] };
}
/** The pipe from the pump to block `b`. */
const pipeTo = (b: number): Pt[] => {
  const y = centre(b)[1];
  return [P(PIPE_X, 264, 3), P(PIPE_X, y, 3), P(BLOCKS[b][0] + (b % 2 ? 0 : BW), y, 3)];
};

/** How badly block `b` needs help: this round's recovers, the next one's sets in. */
function dryness(b: number, round: number, c: number) {
  if (DRY_TURN[round % 4] === b) return 1 - ramp(c, SPRAY[0] + 0.5, HEALED);
  if (DRY_TURN[(round + 1) % 4] === b) return ramp(c, 12.6, 13.9);
  return 0;
}

// -------------------------------------------------------------- the drawing

const PANEL = { x: 366, y: 12, w: 226, h: 128 };
/** Rail with the four readings, at the left of the panel. */
const RAIL = { x: PANEL.x + 20, y: PANEL.y + 22, gap: 28 };
const BAR = { x: PANEL.x + 56, w: 24, gap: 42, base: PANEL.y + 112 };
/** Clocks and amounts that the shared parts read; `draw` sets them. */
const makeClocks = () => ({
  /** 0 to 1 over one round, 0 to 1 every 24 seconds, and seconds of the birds. */
  beat: motionValue(0), flow: motionValue(0), birds: motionValue(99),
  mist: motionValue(0), vent: motionValue(0), fan: motionValue(0), water: motionValue(0), step: motionValue(0),
});
type Clocks = ReturnType<typeof makeClocks>;

function createScene(svg: SVGSVGElement, clocks: Clocks) {
  const all = (name: string) => Array.from(svg.querySelectorAll<SVGElement>(`[data-s="${name}"]`));
  const set = (el: SVGElement, attrs: Record<string, string | number>) => {
    for (const k in attrs) {
      const v = attrs[k];
      const s = typeof v === "number" ? n(v) : v;
      // Most of the farm stands still most of the time.
      if (el.getAttribute(k) !== s) el.setAttribute(k, s);
    }
  };
  const move = (el: SVGElement, x: number, y: number, rest = "") => set(el, { transform: `translate(${n(x)} ${n(y)})${rest}` });
  const names = [
    "farm", "ripple", "flow", "pin", "pin-ok", "pump-lamp", "call", "link", "air", "scan", "uplink", "worker", "heat", "damp", "drips",
    "feed-lid", "tab", "panel", "panel-frame", "glow", "limit", "pill", "check", "sun",
  ] as const;
  const one = Object.fromEntries(names.map((k) => [k, all(k)[0]])) as Record<(typeof names)[number], SVGElement>;
  const el = {
    blocks: all("block"), edges: all("edge"), maps: all("map"), plants: all("plant"), props: all("prop"), rings: all("ring"), probes: all("probe"),
    clouds: all("cloud"), shades: all("cloud-shade"), beads: all("bead"), packets: all("packet"), uppackets: all("uppacket"), command: all("command"),
    bars: all("bar"), words: all("word"), marks: all("mark"), pinSigns: all("pin-sign"), tabs: all("tab-sign"), titles: all("title"),
    shimmer: all("shimmer"), sounds: all("sound"), spots: all("spot"),
  };
  const cells = el.maps.map((m) => Array.from(m.querySelectorAll<SVGElement>("rect")));
  // Where every plant stands, and its healthy and its suffering drawing.
  const plants = el.plants.map((g, i) => {
    const b = Number(g.dataset.block);
    const [x, y] = [Number(g.dataset.x), Number(g.dataset.y)];
    return { g, i, b, x, y, at: P(x, y, BH), size: Number(g.dataset.size), well: g.querySelector<SVGElement>('[data-s="well"]'), ill: g.querySelector<SVGElement>('[data-s="ill"]') };
  });

  /** `boost` is when the visitor last asked for a growth wave (scene time). */
  return (t: number, px: number, py: number, boost: number) => {
    const live = Math.max(0, t - INTRO);
    const round = Math.floor(live / CYCLE);
    const c = live % CYCLE;
    const dry = DRY_TURN[round % 4];
    const reset = 1 - ramp(c, ...RESET);
    const need = NEEDS[dry];
    const following = DRY_TURN[(round + 1) % 4];
    const on = live > 0 ? 1 : 0;
    const [fx, fy, fz] = flight(on * c);
    const farm: Pt = [px * 7, py * 5];

    // The answer of this round, and the clocks of the parts that show it.
    const answer = on * ramp(c, SPRAY[0], SPRAY[0] + 0.5) * (1 - ramp(c, SPRAY[1] - 0.5, SPRAY[1]));
    clocks.mist.set(dry === GLASS ? answer : 0);
    clocks.water.set(dry === SAND ? answer : 0);
    clocks.vent.set(dry === GLASS ? on * ramp(c, 7.9, 8.8) * (1 - ramp(c, 12, 13)) : 0);
    // Whole turns, so the fan does not jump when its round is over.
    clocks.fan.set(t * 110 + (dry === GLASS ? on * 2880 * ramp(c, 7.8, 12.6) : 0));
    clocks.birds.set(!on ? 99 : dry === BIRDS ? c + ARRIVE : following === BIRDS && c > CYCLE - ARRIVE ? c - CYCLE + ARRIVE : 99);
    // Field worker: a few steps along the edge, then a look at the tablet.
    const lap = (t / 7) % 2;
    const go = lap < 1 ? ramp(lap, 0.5, 1) : 1 - ramp(lap - 1, 0.5, 1);
    clocks.step.set(Math.sin(go * 58 * 0.33) * clamp(Math.min(go, 1 - go) * 12));
    clocks.beat.set((on * c) / CYCLE);
    clocks.flow.set((t / 24) % 1);

    // The land comes up, then everything on it drops into place.
    const up = settle(t * 0.9);
    move(one.farm, farm[0], farm[1] + (1 - up) * 70);
    set(one.farm, { opacity: ramp(t, 0, 0.5) });

    // A wave through the plants: when a block has recovered, or on request.
    const asked = t - boost < 2;
    const age = asked ? t - boost : c - HEALED;
    const from = asked ? PUMP : centre(dry);
    const reach = age * 190;
    const waveOn = age > 0 && age < 1.9 ? 1 - ramp(age, 0.9, 1.9) : 0;
    const [wx, wy] = P(from[0], from[1], BH);
    set(one.ripple, { cx: wx, cy: wy, rx: Math.max(0, reach * 1.225), ry: Math.max(0, reach * 0.65), opacity: waveOn * 0.55 });

    const alert = on * ramp(c, DONE, DONE + 0.3) * (1 - ramp(c, HEALED - 0.3, HEALED));
    BLOCKS.forEach((_, b) => {
      const landed = settle(t - 0.45 - b * 0.13);
      move(el.blocks[b], 0, -(1 - landed) * 80);
      set(el.blocks[b], { opacity: ramp(t, 0.4 + b * 0.13, 0.65 + b * 0.13) });
      set(el.edges[b], { opacity: b === dry ? alert * (0.75 + 0.25 * Math.sin(t * 5)) : 0 });
      // The map appears under the aircraft, cell by cell, and fades once it is read.
      const gone = 1 - ramp(c, b === dry ? 6.9 : 5.7, b === dry ? 7.6 : 6.3);
      const thirst = dryness(b, round, c);
      cells[b]?.forEach((cell, i) => {
        const q = CELLS[i];
        const late = (b === HUNGRY || b === SAND ? q.y / 78 : 1 - q.y / 78) * 0.5;
        const ill = thirst * (b === BIRDS ? (q.v > 0.45 ? 1 : 0) : 1);
        set(cell, { opacity: on * 0.55 * gone * ramp(c, READ_AT[b] - 0.3 + late, READ_AT[b] - 0.1 + late), fill: ill > 0.5 ? (q.v > 0.6 ? "#F0906A" : DRY) : q.v > 0.5 ? MINT : "#14919B" });
      });
    });

    // Plants: the near ones recover first, and the wave makes them stretch.
    const cheering = waveOn > 0 || (age > 0 && age < 3.5);
    plants.forEach(({ g, i, b, x, y, at: [sx, sy], size, well, ill }) => {
      const born = settle((t - 1 - b * 0.13 - (x + y) * 0.0015) * 1.1);
      const cheer = cheering ? bounce(age - Math.hypot(x - from[0], y - from[1]) / 190) : 0;
      const s = size * born;
      set(g, { transform: `translate(${sx} ${sy}) scale(${n((i % 3 === 1 ? -s : s) * (1 - cheer * 0.06))} ${n(s * (1 + cheer * 0.22))})` });
      if (!well || !ill) return;
      const thirst = dryness(b, round, c - (b === dry ? (Math.hypot(x - centre(b)[0], y - centre(b)[1]) / 80 - 0.5) * 0.7 : 0));
      const k = ramp(thirst, 0.1, 0.9);
      // One of the two is always solid, so a plant never turns see-through.
      set(well, { opacity: clamp(2 - 2 * k) });
      set(ill, { opacity: clamp(2 * k) });
    });

    // Heat under the glass: a warm glow, and air shimmering off the ridge.
    const heat = dryness(GLASS, round, c);
    set(one.heat, { opacity: heat * (0.85 + 0.15 * Math.sin(t * 2.6)) });
    el.shimmer.forEach((s, i) => {
      const k = (t / 2.2 + i * 0.37) % 1;
      const [sx, sy] = P(BLOCKS[GLASS][0] + 22 + i * 21.5, BLOCKS[GLASS][1] + BD / 2, BH + 54);
      move(s, sx + 2.5 * Math.sin(t * 3 + i * 2), sy - k * 24);
      set(s, { opacity: heat * 0.7 * Math.sin(Math.PI * k) });
    });

    // Pump house, station, tanks, pad and trees drop in one after another.
    el.props.forEach((p, i) => {
      const dt = t - 1.15 - i * 0.1;
      move(p, 0, -(1 - settle(dt)) * 46);
      set(p, { opacity: ramp(dt, 0, 0.15) });
    });
    el.rings.forEach((ring, i) => {
      const k = (t / 2.8 + i / 2) % 1;
      set(ring, { rx: mix(3, 27, k), ry: mix(2, 15, k), opacity: (1 - k) * 0.8 * ramp(t, 2, 2.4) });
    });
    el.probes.forEach((p, i) => set(p, { r: 2.6 + 1.4 * Math.max(0, Math.sin(t * 3 - i * 0.9)) ** 4 }));
    el.shades.forEach((cl, i) => set(cl, { cx: ((t * (i ? 12 : 17) + i * 330 + 120) % 800) - 110 }));
    el.clouds.forEach((cl, i) => move(cl, (i ? 236 : 132) + 9 * Math.sin(t * 0.16 + i * 2) + px * (5 + i * 3), (i ? 34 : 92) + 2 * Math.sin(t * 0.5 + i) + py * 4 - (1 - settle(t - 0.5 - i * 0.2)) * 26, ` scale(${i ? 1.05 : 1.35})`));
    el.clouds.forEach((cl, i) => set(cl, { opacity: ramp(t, 0.5 + i * 0.2, 1.1 + i * 0.2) }));

    // Command to the pump, and water down the pipe to the block.
    const pumping = on && dry !== BIRDS ? ramp(c, FLOW[0], FLOW[0] + 0.3) * (1 - ramp(c, SPRAY[1] - 0.3, SPRAY[1] + 0.2)) : 0;
    const pipe = pipeTo(dry);
    const filled = (c - FLOW[0]) / (FLOW[1] - FLOW[0]);
    set(one.flow, { stroke: dry === HUNGRY ? FEED : "#3FD6E0", d: partial(pipe, filled).d, opacity: pumping });
    el.beads.forEach((bead, i) => {
      const k = (t * 0.9 + i / el.beads.length) % 1;
      const [cx, cy] = partial(pipe, k).end;
      set(bead, { cx, cy, opacity: k < filled ? pumping : 0 });
    });
    set(one["pump-lamp"], { fill: tint("#FF9B6A", GREEN, pumping), r: 1.8 + pumping * (0.5 + 0.3 * Math.sin(t * 9)) });
    set(one["feed-lid"], { fill: tint("#7FA83A", FEED, dry === HUNGRY ? pumping : 0) });
    const hit = c - COMMAND[1];
    const [callX, callY] = dry === BIRDS ? P(...CAM) : P(...PUMP);
    set(one.call, { cx: callX, cy: callY, rx: 8 + clamp(hit / 0.8) * 34, ry: 5 + clamp(hit / 0.8) * 19, opacity: on && hit > 0 && hit < 0.8 ? 1 - hit / 0.8 : 0 });

    // Wet sand under the sprinkler, and damp spots that grow at every dripper.
    const soaked = (b: number) => (b === dry ? on * ramp(c, SPRAY[0] + 0.1, SPRAY[1]) * (1 - ramp(c, 12, 13.6)) : 0);
    set(one.damp, { opacity: soaked(SAND) * 0.5 });
    const fed = soaked(HUNGRY);
    el.spots.forEach((s, i) => {
      const k = clamp(fed * 1.5 - (i % 4) * 0.14);
      set(s, { rx: 3 + 9 * k, ry: 2.6 + 7.5 * k, opacity: k * 0.55 });
    });
    set(one.drips, { opacity: dry === HUNGRY ? answer : 0, "stroke-dashoffset": -t * 20 });

    // The speaker calls: rings of sound leave the post.
    const loud = dry === BIRDS ? on * ramp(c, SPRAY[0] - 0.2, SPRAY[0]) * (1 - ramp(c, 10.2, 10.7)) : 0;
    el.sounds.forEach((s, i) => {
      const k = (t * 1.1 + i / el.sounds.length) % 1;
      set(s, { rx: mix(7, 78, k), ry: mix(5, 50, k), opacity: loud * (1 - k) * 0.9 });
    });

    // Pin: drops on the block, and turns into a tick once it is well.
    const pinned = on && c > PIN ? 1 - ramp(c, 12.7, 13) : 0;
    const [pinX, pinY] = P(...centre(dry), BH + pinLift(dry));
    const bob = 2.5 * Math.sin(t * 2.2);
    const press = 1 + 0.14 * bounce(c - HEALED);
    move(one.pin, pinX, pinY - (1 - settle(c - PIN)) * 60 - bob, ` scale(${n(mix(0.5, 0.82, pinned) * press * (1 - 0.25 * answer))})`);
    const ok = ramp(c, HEALED - 0.05, HEALED + 0.2);
    set(one.pin, { opacity: pinned * ramp(c, PIN, PIN + 0.15), color: tint(DRY, MINT, ok) });
    el.pinSigns.forEach((s, b) => set(s, { opacity: b === dry ? 1 - ok : 0 }));
    set(one["pin-ok"], { opacity: ok });

    // Aircraft: the shared drawing flies it, here only its light and its place.
    const air = ramp(fz, 14, 60);
    const arrive = settle(t - 1.5);
    move(one.air, farm[0] + px * 5 * air, farm[1] + 1.5 * air * Math.sin(t * 2.3) - (1 - arrive) * 120);
    set(one.air, { opacity: ramp(t, 1.5, 1.8) });
    const droneX = P(fx, fy, fz)[0] + farm[0];
    const droneY = P(fx, fy, fz)[1] + farm[1];
    const scan = on * ramp(c, 1.5, 1.9) * (1 - ramp(c, 5.2, 5.6));
    set(one.scan, { opacity: scan });
    if (scan > 0) {
      // A fan of light across the flight line, and the strip that it reads.
      const { heading } = pose(c / CYCLE);
      const [ax, ay] = [Math.cos(heading), Math.sin(heading)];
      const spot = (along: number, across: number) => P(fx + ax * along - ay * across, fy + ay * along + ax * across, BH);
      const [fan, strip] = Array.from(one.scan.children) as SVGElement[];
      set(fan, { points: poly([P(fx, fy, fz - 3), spot(0, -54), spot(0, 54)]) });
      set(strip, { points: poly([spot(7, -54), spot(7, 54), spot(-16, 54), spot(-16, -54)]) });
    }

    const [hx, hy] = P(228 + go * 58, 284);
    move(one.worker, hx, hy, " scale(0.66)");
    set(one.worker, { opacity: ramp(t, 2, 2.4) });

    // Dashboard, floating nearest to the viewer.
    const shown = settle(t - 1.3);
    const done = on && c > DONE ? Math.exp(-(c - DONE) * 1.8) : 0;
    const healed = on && c > HEALED ? Math.exp(-(c - HEALED) * 1.8) : 0;
    const swell = 1 + 0.035 * (done + healed);
    const panel: Pt = [px * 20, py * 14 - 4 * Math.sin(t * 1.05) + (1 - shown) * 40];
    const mid: Pt = [PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h / 2];
    move(one.panel, mid[0] + panel[0], mid[1] + panel[1], ` scale(${n(swell * mix(0.8, 1, shown))}) translate(${-mid[0]} ${-mid[1]})`);
    set(one.panel, { opacity: ramp(t, 1.3, 1.6) });
    set(one["panel-frame"], { "stroke-opacity": 0.25 + 0.75 * Math.max(done, healed) });
    set(one.glow, { opacity: 0.55 + 0.1 * Math.sin(t * 1.3) + 0.35 * healed });
    el.bars.forEach((bar, b) => {
      const thirst = b === dry ? dryness(b, round, c) : 0;
      const read = live > 0 ? settle(c - READ_AT[b] - 0.35) * reset : 0;
      const h = Math.max(3, mix(need.levels[b], need.bad, thirst) * read + (b === dry ? 4 * bounce(c - HEALED) : 0));
      set(bar, { y: BAR.base - h, height: h, fill: tint(MINT, DRY, thirst) });
    });
    const checked = ramp(c, HEALED, HEALED + 0.3) * reset * (live > 0 ? 1 : 0);
    const alarm = live > 0 ? ramp(c, DONE, DONE + 0.3) * (1 - ramp(c, HEALED - 0.2, HEALED)) : 0;
    // Between two rounds the panel turns to the next reading.
    const turn = live > 0 ? ramp(c, 13.3, 13.9) : 0;
    const slot = DRY_TURN.indexOf(dry);
    move(one.tab, RAIL.x, RAIL.y + RAIL.gap * mix(slot, (slot + 1) % 4, turn));
    el.tabs.forEach((s, b) => set(s, { opacity: 0.5 + 0.5 * (b === dry ? 1 - turn : b === following ? turn : 0) }));
    el.titles.forEach((s, b) => {
      const on = b === dry ? 1 - ramp(turn, 0, 0.45) : b === following ? ramp(turn, 0.55, 1) : 0;
      set(s, { opacity: on, transform: `translate(0 ${n(b === following ? (1 - on) * 7 : (on - 1) * 7)})` });
    });
    set(one.limit, { transform: `translate(0 ${n(-mix(need.limit, NEEDS[following].limit, turn))})`, "stroke-dashoffset": -t * 6, "stroke-opacity": 0.45 + 0.55 * alarm });
    set(one.pill, {
      fill: alarm > checked ? DRY : MINT,
      "fill-opacity": Math.max(0.22, checked, alarm * (0.65 + 0.35 * Math.sin(t * 6))),
    });
    set(one.check, { opacity: checked, "stroke-dashoffset": 1 - ramp(c, HEALED + 0.1, HEALED + 0.5) });

    // Readings travel up; the decision travels back down.
    const start: Pt = [MAST_TOP[0] + farm[0], MAST_TOP[1] + farm[1]];
    const link: Curve = [start, [start[0] + 6, 110], [280 + panel[0], 62 + panel[1]], [PANEL.x + 2 + panel[0], 66 + panel[1]]];
    const linked = ramp(t, 2, INTRO);
    set(one.link, { d: curve(link), "stroke-dashoffset": -t * 14, opacity: linked * 0.5 });
    el.packets.forEach((p, i) => {
      const k = (t / 2.6 + i / el.packets.length) % 1;
      const [cx, cy] = bezier(link, k);
      set(p, { cx, cy, opacity: Math.min(1, Math.sin(Math.PI * k) * 2) * linked });
    });
    const uplink: Curve = [[droneX, droneY - 8], [droneX, droneY - 40], [PANEL.x + 40 + panel[0], 190], [PANEL.x + 60 + panel[0], PANEL.y + PANEL.h + panel[1]]];
    set(one.uplink, { d: curve(uplink), "stroke-dashoffset": -t * 24, opacity: scan * 0.5 });
    el.uppackets.forEach((p, i) => {
      const k = (t / 0.95 + i / el.uppackets.length) % 1;
      const [cx, cy] = bezier(uplink, k);
      set(p, { cx, cy, opacity: Math.min(1, Math.sin(Math.PI * k) * 2) * scan });
    });
    const order: Curve = [
      [PANEL.x + 30 + panel[0], PANEL.y + PANEL.h + panel[1]], [390, 250], [220, 150],
      dry === BIRDS ? [CAM_TOP[0] + farm[0], CAM_TOP[1] + farm[1]] : [PUMP_TOP[0] + farm[0], PUMP_TOP[1] + farm[1]],
    ];
    el.command.forEach((p, i) => {
      const k = live > 0 ? ramp(c, COMMAND[0] + i * 0.022, COMMAND[1] + i * 0.022) : 0;
      const [cx, cy] = bezier(order, k);
      set(p, { cx, cy, opacity: k > 0 && k < 1 ? 1 - i / el.command.length : 0 });
    });

    // Sun, and the word of the tagline being told.
    move(one.sun, 88 + px * 3, 66 + py * 3 - (settle(t - 0.2) - 1) * 26, ` scale(${n(1.75 + 0.05 * Math.sin(t * 1.6))})`);
    set(one.sun, { opacity: ramp(t, 0.2, 0.9) });
    el.words.forEach((w, i) => {
      const [a, z] = WORDS[i];
      const on = live > 0 ? ramp(c, a - 0.01, a + 0.3) * (1 - ramp(c, z - 0.15, z)) : 0;
      set(w, { opacity: ramp(t, 1.8 + i * 0.15, 2.2 + i * 0.15) * mix(0.38, 1, on), transform: `translate(${n(on * 6)} 0)` });
      set(el.marks[i], { transform: `scale(1 ${n(on)})` });
    });
  };
}

// ------------------------------------------------------------- still pieces

/** Weathered bunds around the beds, and what lies on the ground in them. */
const GRASS = ["#55753A", "#8FB05E", "#A9C474", "#47642F"];
const BEDS: Record<number, { soil: string; grain: string[]; ridge: string; rows: number[] }> = {
  [HUNGRY]: { soil: "#7A5638", grain: ["#5C3F28", "#9B7650", "#4B3320"], ridge: "#674730", rows: ROWS },
  [BIRDS]: { soil: "#6B5A35", grain: ["#54452A", "#8D7A4B", "#7C6A3E"], ridge: "#5C4D2D", rows: [14, 34, 54, 74, 93] },
  [SAND]: { soil: "#DFC690", grain: ["#C4A56A", "#F3E5BE", "#B08F57"], ridge: "#CFB379", rows: ROWS },
};
/** Crops that lack water, and crops that lack nutrients. */
const ILL: Record<number, { tones: [string, string, string, string, string]; shape: string }> = {
  [HUNGRY]: { tones: ["#9AA13E", "#F0EE9C", "#7F8A35", "#CDCE6B", "#8C9440"], shape: "scale(0.8 0.78)" },
  [SAND]: { tones: ["#8A6F33", "#E6CF8C", "#6F5527", "#C4A253", "#8A6F33"], shape: "scale(1.04 0.62)" },
};

function Land({ uid, clocks }: { uid: string; clocks: Clocks }) {
  return (
    <>
      <defs>{[HUNGRY, SAND].map((b) => [0, 1].map((v) => <g key={`${b}${v}`} id={`ill${b}${v}${uid}`}><g transform={ILL[b].shape}><CropShape v={v} tones={ILL[b].tones} /></g></g>))}</defs>
      <Plot o={AT} w={W} d={D} h={30} top="#6F8F4A" tones={GRASS} />
      <Ground o={AT}>
        {/* Worn path along the yard. */}
        <path d="M6 268 Q80 262 150 264 T296 270" stroke="#A98A5B" strokeWidth={13} strokeLinecap="round" fill="none" /><path d="M6 265 Q80 259 150 261 T296 267 M6 272 Q80 266 150 268 T296 274" stroke="#8A6C43" strokeOpacity={0.7} strokeWidth={1.8} strokeDasharray="14 3 6 4" fill="none" />
        <Grain x={4} y={256} w={290} d={22} n={44} tones={["#7A5F39", "#CDB485"]} seed={21} />
      </Ground>
      <Stream c={clocks.flow} o={AT} x0={0} x1={W} y0={122} y1={133} dep={4} end={13} n={12} speed={7} />
      <Box at={AT} x={PIPE_X - 8} y={116} w={16} d={23} h={2.5} top="#CDD5CF" left="#AEBAB4" right="#7F8F89" />
      {BLOCKS.map((_, b) => <path key={b} d={path(pipeTo(b))} fill="none" stroke="#2E3A33" strokeOpacity={0.45} strokeWidth={4.6} strokeLinejoin="round" transform="translate(1 1.6)" />)}
      {BLOCKS.map((_, b) => <path key={b} d={path(pipeTo(b))} fill="none" stroke="#8CA19C" strokeWidth={3.8} strokeLinejoin="round" />)}
      {BLOCKS.map((_, b) => <path key={b} d={path(pipeTo(b))} fill="none" stroke="#EAF2F0" strokeWidth={2} strokeLinejoin="round" transform="translate(-0.4 -0.5)" />)}
      <path data-s="flow" fill="none" strokeWidth={2.8} strokeLinejoin="round" strokeLinecap="round" opacity={0} />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} data-s="bead" r={1.7} fill="#FFFFFF" opacity={0} />)}
      <Tufts o={AT} spots={fringe(W, D, 56, 31).filter(([, y]) => y < 114 || y > 140)} />
      <Tufts o={AT} spots={Array.from({ length: 16 }, (_, i): Pt => [150 + (rnd(i) - 0.5) * 9, 14 + i * 15]).filter(([, y]) => y < 112 || (y > 142 && y < 240))} />
      {/* The soil probes of the station, seen in the cut. */}
      <path d={path([P(STATION[0], D, 0), P(STATION[0], D, -26)])} stroke="#EAF2F0" strokeWidth={1.8} />
      {[-7, -16, -25].map((z) => { const [cx, cy] = P(STATION[0], D, z); return <circle key={z} data-s="probe" cx={cx} cy={cy} r={2.6} fill={MINT} stroke="#FFFFFF" strokeWidth={0.8} />; })}
    </>
  );
}

/** The ground of an open field: a low bund, furrows, and the map the survey lays over it. */
function Bed({ b }: { b: number }) {
  const [x, y] = BLOCKS[b];
  const { soil, grain, ridge, rows } = BEDS[b];
  return (
    <>
      <Box at={AT} x={x} y={y} w={BW} d={BD} h={BH} top="#8A6B45" left="#6B4F32" right="#553D26" />
      <Ground o={P(x, y, BH)}>
        <rect x={3} y={3} width={BW - 6} height={BD - 6} rx={2} fill={soil} />
        <path d={rows.map((v) => `M5 ${v} H${BW - 5}`).join("")} stroke={ridge} strokeWidth={b === BIRDS ? 5 : 8} strokeLinecap="round" />
        <Grain x={4} y={4} w={BW - 8} d={BD - 8} n={90} tones={grain} seed={b + 4} />
        {b === SAND && <rect data-s="damp" x={3} y={3} width={BW - 6} height={BD - 6} rx={2} fill="#6E5330" opacity={0} />}
        {b === HUNGRY && <>
          {CROPS.map(([u, v]) => <ellipse key={`${u}${v}`} data-s="spot" cx={u} cy={v} fill="#2F1E10" opacity={0} />)}
          <path d={ROWS.map((v) => `M4 ${v + 5} H${BW - 4}`).join("")} stroke="#1C2426" strokeWidth={1.7} />
          <path data-s="drips" d={ROWS.map((v) => `M4 ${v + 5} H${BW - 4}`).join("")} stroke={FEED} strokeWidth={1.5} strokeDasharray="5 7" strokeLinecap="round" opacity={0} />
        </>}
        <path d={`M3 ${BD - 3} V3 H${BW - 3}`} stroke="#2A1C0E" strokeOpacity={0.45} strokeWidth={1.6} fill="none" />
      </Ground>
    </>
  );
}

function Crops({ b, rows, uid }: { b: number; rows: number[]; uid: string }) {
  const [x, y] = BLOCKS[b];
  return (
    <>
      {(b === BIRDS ? RICE : CROPS).map(([u, v], i) => rows.includes(v) && (
        <g key={`${u}${v}`} data-s="plant" data-block={b} data-x={x + u} data-y={y + v} data-size={b === BIRDS ? 1.02 : 1.16} transform={`translate(${P(x + u, y + v, BH).join(" ")})`}>
          {b === BIRDS ? <Grown kind="rice" p={[0, 0]} i={i} /> : (
            <>
              <g data-s="ill"><use href={`#ill${b}${i % 2}${uid}`} /></g>
              <g data-s="well" opacity={0}><Grown kind="crop" p={[0, 0]} i={i * 2 + (i % 4)} /></g>
            </>
          )}
        </g>
      ))}
    </>
  );
}

function Blocks({ uid, clocks }: { uid: string; clocks: Clocks }) {
  return (
    <>
      {BLOCKS.map(([x, y], b) => (
        <g key={b} data-s="block">
          {b === GLASS ? (
            <>
              <CtaGreenhouse o={HOUSE_AT} c={clocks.flow} uid={uid} mist={clocks.mist} vent={clocks.vent} fan={clocks.fan} />
              <ellipse data-s="heat" cx={P(...centre(GLASS))[0]} cy={P(...centre(GLASS), BH + 18)[1]} rx={88} ry={48} fill={`url(#heat${uid})`} opacity={0} />
              {[0, 1, 2, 3, 4].map((i) => <path key={i} data-s="shimmer" d="M0 0 C-5 -5 5 -9 0 -14 C-5 -19 5 -23 0 -28" fill="none" stroke="#FFD9B0" strokeWidth={1.7} strokeLinecap="round" opacity={0} />)}
              <g data-s="map" />
            </>
          ) : (
            <>
              <Bed b={b} />
              <g data-s="map"><Ground o={P(x, y, BH)}>{CELLS.map((q) => <rect key={`${q.x}${q.y}`} x={q.x + 0.6} y={q.y + 0.6} width={24.8} height={24.8} rx={1.5} opacity={0} />)}</Ground></g>
              {b === SAND ? (
                <>
                  <Crops b={b} uid={uid} rows={ROWS.slice(0, 2)} />
                  <RealRiser o={P(x, y, BH)} x={RISER[0]} y={RISER[1]} />
                  <Crops b={b} uid={uid} rows={ROWS.slice(2)} />
                  {/* Two nozzles: one throws far, one wets the plants close by. */}
                  <Rotor c={clocks.flow} o={P(x, y, BH)} x={RISER[0]} y={RISER[1]} r={50} turns={16} on={() => clocks.water.get()} />
                  <Rotor c={clocks.flow} o={P(x, y, BH)} x={RISER[0]} y={RISER[1]} r={31} turns={13} on={() => clocks.water.get()} />
                </>
              ) : <Crops b={b} uid={uid} rows={BEDS[b].rows} />}
            </>
          )}
          <polygon data-s="edge" points={quad(x - 2, y - 2, BW + 4, BD + 4, BH)} fill={DRY} fillOpacity={0.1} stroke="#FFDF94" strokeWidth={2.2} strokeLinejoin="round" opacity={0} />
          {/* Speaker post at the corner of the rice, before the blocks in front of it. */}
          {b === BIRDS && <g transform={put(P(...CAM))}>
            <Pole h={46} w={2.4} />
            <g transform="translate(0 -52) scale(0.5)"><BirdCam lens={null} turn={(shape) => shape} /></g>
            {[0, 1, 2].map((i) => <ellipse key={i} data-s="sound" cy={-44} fill="none" stroke="#FFE3A3" strokeWidth={1.8} opacity={0} />)}
          </g>}
        </g>
      ))}
    </>
  );
}

function Flock({ c }: { c: MotionValue<number> }) {
  return (
    <>
      {PERCH.map((_, k) => (
        <Live key={k} c={c} f={(s) => { const q = bird(s, k); return { transform: put(q.p, 0.62, q.air ? 0 : -18 * Math.max(0, Math.sin(s * 5 + k * 2)), q.flip), opacity: Math.round(q.seen * 100) / 100 }; }}>
          <Munia c={c} beat={(s) => (bird(s, k).air && s < 90 ? 11 * Math.sin(s * 26 + k * 2) : null)} />
        </Live>
      ))}
    </>
  );
}

/** What stands on the strip in front, from the back forward. */
function Yard() {
  const [sx, sy] = P(...STATION);
  const lamp = P(162, 289, 12);
  const [feedX, feedY] = P(206, 285);
  return (
    <>
      <g data-s="prop">
        <Ground o={P(PAD[0], PAD[1])}>
          <rect x={-23} y={-21} width={46} height={42} rx={4} fill="#26352F" fillOpacity={0.4} transform="translate(1.5 2)" /><rect x={-23} y={-21} width={46} height={42} rx={4} fill="#C3CCC6" /><Grain x={-21} y={-19} w={42} d={38} n={40} tones={["#A5B1AB", "#E3E8E4"]} seed={9} />
          <circle r={16} fill="none" stroke="#F8FBFA" strokeWidth={2} /><path d="M-6 -8 V8 M6 -8 V8 M-6 0 H6" stroke="#14919B" strokeWidth={2.6} strokeLinecap="round" />
        </Ground>
        {[[-20, -18], [20, -18], [-20, 18], [20, 18]].map(([a, b]) => { const [cx, cy] = P(PAD[0] + a, PAD[1] + b, 1); return <circle key={`${a}${b}`} cx={cx} cy={cy} r={1.2} fill={GREEN} />; })}
      </g>
      <g data-s="prop">
        {[0, 1].map((i) => <ellipse key={i} data-s="ring" cx={sx} cy={sy} rx={3} ry={2} fill="none" stroke={GREEN} strokeWidth={1.4} opacity={0} />)}
        <SolarPost p={[sx, sy]} h={54} s={1.05} />
      </g>
      <g data-s="prop">
        <ellipse data-s="call" fill="none" stroke={GREEN} strokeWidth={2} opacity={0} />
        <House o={AT} x={130} y={264} w={38} d={25} h={19} rise={11} over={3} roof={["#2E9BA1", "#0B4F5C"]} metal>
          <Door o={AT} x={135} y={289} w={9} h={14} tone="#14707C" /><Pane o={AT} x={149} y={289} z={7} w={9} h={7} />
          <circle data-s="pump-lamp" cx={lamp[0]} cy={lamp[1]} r={1.8} fill="#FF9B6A" />
        </House>
      </g>
      <g data-s="prop"><Tank p={P(192, 272)} r={12} h={25} /></g>
      <g data-s="prop">
        <Tank p={[feedX, feedY]} r={7} h={14} /><ellipse data-s="feed-lid" cx={feedX} cy={feedY - 14} rx={6} ry={2.7} fill="#7FA83A" />
        <path d={`M${feedX - 7} ${feedY - 8} A7 3.150 0 0 0 ${feedX + 7} ${feedY - 8}`} stroke={FEED} strokeWidth={2} fill="none" />
      </g>
      <g data-s="prop"><RealTree at={P(292, 262)} s={0.82} /></g>
    </>
  );
}

/** The four things being watched, drawn around (0, 0) at about 18 units. */
function SignArt({ sign }: { sign: Sign }) {
  if (sign === "drop") return <path d="M0 -10 C6 -2 9 2 9 6.5 A9 9 0 0 1 -9 6.5 C-9 2 -6 -2 0 -10 Z" transform="translate(0 -1.5)" fill="currentColor" />;
  if (sign === "heat")
    return (
      <>
        <path d="M-3.5 3 V-8 A3.5 3.5 0 0 1 3.5 -8 V3 A6 6 0 1 1 -3.5 3 Z" fill="currentColor" />
        <path d="M7.5 -9 H11 M7.5 -4.5 H11 M7.5 0 H11" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </>
    );
  if (sign === "leaf")
    return (
      <>
        <path d="M0 11 V-3" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M0 5 C-10 5 -11 -2 -11 -6 C-3 -6 0 -2 0 5 Z M0 -1 C0 -8 4 -11 11 -11 C11 -4 8 -1 0 -1 Z" fill="currentColor" />
      </>
    );
  return <path d="M-12 -3.5 L-8 -5 A4.6 4.6 0 0 1 -0.5 -5.5 C4 -3 8 0 12 5 L5.5 5.2 C3 9 -2 9.5 -5 7 C-8.5 4.5 -9 0 -8.5 -2.5 Z M-3 8 V12 M1 8 V12" fill="currentColor" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" />;
}

export default function CtaFieldScene({
  focus,
  mx,
  my,
  boostRef,
}: {
  focus: SceneFocus;
  mx: MotionValue<number>;
  my: MotionValue<number>;
  /** Set to true to send a growth wave through the field. */
  boostRef: RefObject<boolean>;
}) {
  const t = useT();
  const ref = useRef<SVGSVGElement>(null);
  const clock = useRef(0);
  const boost = useRef(-100);
  const inView = useInView(ref, { amount: 0.25 });
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const store = useRef<Clocks>(null);
  const clocks = (store.current ??= makeClocks());
  const craft = Vtol({ clock: clocks.beat, o: AT, pose, spin: (u) => Math.min(u * CYCLE, LANDED + 0.3) * 37, size: 0.86 });

  useEffect(() => {
    if (!ref.current) return;
    const draw = createScene(ref.current, clocks);
    if (reduced) {
      draw(STILL, 0, 0, -100);
      return;
    }
    draw(clock.current, mx.get(), my.get(), boost.current);
    if (!inView) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // Capped so a background tab resumes where it stopped.
      clock.current += Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (boostRef.current) {
        boostRef.current = false;
        if (clock.current > INTRO && clock.current - boost.current > 2) boost.current = clock.current;
      }
      draw(clock.current, mx.get(), my.get(), boost.current);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, mx, my, boostRef, clocks]);

  // Swaying plants run in CSS: they stop too while the scene is off screen.
  useEffect(() => { ref.current?.toggleAttribute("data-away", !inView); }, [inView]);

  // Hovering a way to work with us keeps its part of the scene lit.
  const part = (name: Exclude<SceneFocus, null>) => ({
    style: { opacity: focus !== null && focus !== name ? 0.32 : 1, transition: "opacity 0.4s ease" },
  });

  return (
    <svg
      ref={ref}
      viewBox="0 0 612 490"
      className="h-auto w-full overflow-visible"
      style={body}
      role="img"
      aria-label={t({
        en: "A farm with open fields and a greenhouse, where a survey aircraft and sensors watch soil moisture, air temperature, nutrients and birds, and each problem found is answered with watering, misting, feeding or sound",
        id: "Lahan terbuka dan greenhouse tempat drone survei dan sensor memantau lengas tanah, suhu udara, hara, dan hama burung, lalu setiap masalah dijawab dengan penyiraman, pengabutan, pemupukan, atau suara",
      })}
    >
      <Real uid={uid}>
      <defs>
        <radialGradient id="cta-glow"><stop offset="0" stopColor={MINT} stopOpacity="0.32" /><stop offset="1" stopColor={MINT} stopOpacity="0" /></radialGradient>
        <radialGradient id={`heat${uid}`}><stop offset="0" stopColor="#FF8A4A" stopOpacity="0.6" /><stop offset="1" stopColor="#FFB05A" stopOpacity="0" /></radialGradient>
        <clipPath id="cta-land"><polygon points={quad(0, 0, W, D)} /></clipPath>
      </defs>

      <g data-s="sun" opacity={0}><RealSun /></g>
      {[0, 1].map((i) => <g key={i} data-s="cloud" opacity={0}><RealCloud /></g>)}

      {/* The farm: land, blocks, water and the yard in front. */}
      <g {...part("pilot")}>
        <g data-s="farm" opacity={0}>
          <Land uid={uid} clocks={clocks} />
          <g data-s="prop"><RealTree at={P(150, 4)} s={0.8} /></g>
          <Blocks uid={uid} clocks={clocks} />
          <g clipPath="url(#cta-land)">
            <ellipse data-s="cloud-shade" cx={-110} cy={220} rx={78} ry={32} fill="#03191E" fillOpacity={0.15} />
            <ellipse data-s="cloud-shade" cx={-110} cy={320} rx={60} ry={25} fill="#03191E" fillOpacity={0.15} />
            <ellipse data-s="ripple" fill={GREEN} fillOpacity={0.08} stroke={GREEN} strokeWidth={2} opacity={0} />
          </g>
          <Flock c={clocks.birds} />
          <Yard />
          <g data-s="pin" opacity={0} color={DRY}>
            <ellipse rx={11} ry={6} fill={INK} fillOpacity={0.35} stroke="#FFFFFF" strokeWidth={1.2} />
            <path d="M0 0 C-5 -19 -21 -27 -21 -45 A21 21 0 1 1 21 -45 C21 -27 5 -19 0 0 Z" fill="currentColor" />
            <path d="M0 0 C5 -19 21 -27 21 -45 A21 21 0 0 0 6 -65 C20 -51 14 -29 0 0 Z" fill={INK} fillOpacity={0.13} />
            <g transform="translate(0 -45)" color={INK}>
              {NEEDS.map(({ sign }) => <g key={sign} data-s="pin-sign" opacity={0}><SignArt sign={sign} /></g>)}
            </g>
            <path data-s="pin-ok" d="M-9 -45 L-2.5 -38.5 L9.5 -52" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
          </g>
        </g>
      </g>

      {/* The team at work: field worker, drone and its survey light. */}
      <g {...part("team")}>
        <g data-s="worker" opacity={0}><Surveyor c={clocks.flow} swing={() => clocks.step.get()} /></g>
        <g data-s="scan" opacity={0}>
          <polygon fill="#D6FFF0" fillOpacity={0.16} />
          <polygon fill="#D6FFF0" fillOpacity={0.3} />
        </g>
        <path data-s="uplink" fill="none" stroke="#9FF6F1" strokeWidth={1.4} strokeDasharray="2 6" strokeLinecap="round" opacity={0} />
        {[0, 1, 2].map((i) => <circle key={i} data-s="uppacket" r={3} fill="#FFFFFF" stroke="#0AD1C8" strokeWidth={1.6} opacity={0} />)}
        <g data-s="air" opacity={0}>{craft.shade}{craft.craft}</g>
      </g>

      {/* Dashboard: the reading of this round, one bar per block against its limit. */}
      <g {...part("research")}>
        <path data-s="link" fill="none" stroke="#C9FFEA" strokeWidth={1.4} strokeDasharray="2 6" strokeLinecap="round" opacity={0} />
        {[0, 1, 2].map((i) => <circle key={i} data-s="packet" r={3.2} fill="#FFFFFF" stroke={MINT} strokeWidth={1.7} opacity={0} />)}
        <g data-s="panel" opacity={0}>
          <circle data-s="glow" cx={PANEL.x + PANEL.w / 2} cy={PANEL.y + PANEL.h / 2} r={140} fill="url(#cta-glow)" />
          <rect x={PANEL.x} y={PANEL.y + 6} width={PANEL.w} height={PANEL.h} rx={16} fill="#021A20" fillOpacity={0.4} />
          <rect data-s="panel-frame" x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} rx={16} fill="#0C4A57" stroke={MINT} strokeOpacity={0.25} strokeWidth={1.4} />
          <path d={`M${PANEL.x + 40} ${PANEL.y + 1} V${PANEL.y + PANEL.h - 1}`} stroke="#FFFFFF" strokeOpacity={0.12} />
          <rect data-s="tab" x={-14} y={-12.5} width={28} height={25} rx={8} fill={MINT} fillOpacity={0.24} />
          {DRY_TURN.map((_, b) => (
            <g key={b} transform={`translate(${RAIL.x} ${RAIL.y + RAIL.gap * DRY_TURN.indexOf(b)}) scale(0.66)`} color="#D6FFF0">
              <g data-s="tab-sign"><SignArt sign={NEEDS[b].sign} /></g>
            </g>
          ))}
          {NEEDS.map(({ sign, title }) => (
            <text key={sign} data-s="title" x={PANEL.x + 51} y={PANEL.y + 29} fontSize={15} fontWeight={500} fill="#FFFFFF" opacity={0}>{t(title)}</text>
          ))}
          <rect data-s="pill" x={PANEL.x + PANEL.w - 42} y={PANEL.y + 15} width={29} height={18} rx={9} fill={MINT} fillOpacity={0.22} />
          <path
            data-s="check" d={`M${PANEL.x + PANEL.w - 32.5} ${PANEL.y + 24} l3.5 3.5 l6.5 -7`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1}
            fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity={0}
          />
          {BLOCKS.map((_, b) => (
            <g key={b}>
              <rect x={BAR.x + b * BAR.gap} y={BAR.base - 68} width={BAR.w} height={68} rx={5} fill="#FFFFFF" fillOpacity={0.06} />
              <rect data-s="bar" x={BAR.x + b * BAR.gap} y={BAR.base - 3} width={BAR.w} height={3} rx={5} fill={MINT} />
            </g>
          ))}
          <path data-s="limit" d={`M${PANEL.x + 48} ${BAR.base} H${PANEL.x + PANEL.w - 14}`} stroke="#FFFFFF" strokeWidth={1.4} strokeDasharray="4 4" />
        </g>
        {Array.from({ length: 12 }, (_, i) => <circle key={i} data-s="command" r={5.5 - i * 0.38} fill={i ? GREEN : "#FFFFFF"} opacity={0} />)}
      </g>

      {/* The tagline, one word per part of the story. */}
      <g aria-hidden="true" fontSize={21} fontWeight={600} letterSpacing="-0.02em">
        {["sense.", "analyze.", "grow."].map((w, i) => (
          <g key={w} transform={`translate(14 ${412 + i * 29})`}>
            <path data-s="mark" d="M0 -16 V3" stroke={MINT} strokeWidth={2.6} strokeLinecap="round" transform="scale(1 0)" />
            <text data-s="word" x={8} fill="#FFFFFF" opacity={0}>{w}</text>
          </g>
        ))}
      </g>
      </Real>
    </svg>
  );
}
