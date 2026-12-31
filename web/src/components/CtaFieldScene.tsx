import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useInView, useMotionValue, useReducedMotion, type MotionValue } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import Greenhouse from "./AcademyGreenhouse";
import { Box, clamp, Drone, DRY, GREEN, INK, iso, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";

// The closing CTA's farm: a piece of land cut out of the ground, drawn like the
// academy scenes, that plays "sense. analyze. grow." as one repeating story.
//   sense    the drone takes off and surveys four blocks; each shows its
//            condition once the drone has passed, and one needs help;
//   analyze  that block is lifted out and pinned while the dashboard shows
//            it on the wrong side of the line, and the drone lands;
//   grow     a command goes out, the right answer is given, and the block
//            recovers. The next round finds another block.
// Every block has its own problem, reading and answer (see NEEDS): a dry field
// gets sprinklers, the hot greenhouse gets mist, a hungry field is fed through
// its drip lines, and a field with pests is sprayed by the drone.
// `draw(t)` is a pure function of time that writes SVG attributes directly:
// no React render per frame, and nothing runs while the card is off screen.
// Example data only.

export type SceneFocus = "research" | "pilot" | "team" | null;

// ---------------------------------------------------------------- timeline

const INTRO = 2.6;
const CYCLE = 14;
const LANDED = 6.2;
const DONE = 5.3;
const PIN = 5.7;
const COMMAND = [6.7, 7.7] as const;
const FLOW = [7.7, 8.5] as const;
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
const P = (x: number, y: number, z = 0): Pt => {
  const [sx, sy] = iso(x, y, z);
  return [r1(AT[0] + sx), r1(AT[1] + sy)];
};
const path = (pts: Pt[]) => `M${pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join(" L")}`;
const quad = (x: number, y: number, w: number, d: number, z = 0) => poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)]);

const BW = 130;
const BD = 104;
const BH = 7;
const PIPE_X = 150;
const BLOCKS: Pt[] = [[12, 12], [158, 12], [12, 138], [158, 138]];
const centre = (b: number): Pt => [BLOCKS[b][0] + BW / 2, BLOCKS[b][1] + BD / 2];
/** The block under glass, at the back so that it hides nothing. */
const GLASS = 0;
const GLASS_SCALE = 0.7;
/** Height of the pin above a block: over the ridge of the greenhouse. */
const pinLift = (b: number) => (b === GLASS ? 48 : 0);
/** Which block needs help, round after round. */
const DRY_TURN = [3, 0, 1, 2];
/** The blocks that are fed through drip lines and sprayed by the drone. */
const HUNGRY = 1;
const PEST = 2;
type Sign = "drop" | "heat" | "leaf" | "bug";
/**
 * What can go wrong on each block. `levels` are the bars of all four blocks for
 * that reading, `bad` the bar of the block itself, and `limit` the line between.
 */
const NEEDS: {
  sign: Sign; title: { en: string; id: string }; levels: number[]; bad: number; limit: number;
  /** Colours of the ground, the leaves and the soaked soil; how far plants droop. */
  ground: string; leaf: string; soak: string; droop: number; small: number;
}[] = [
  { sign: "heat", title: { en: "Air temperature", id: "Suhu udara" }, levels: [34, 29, 32, 27], bad: 64, limit: 48, ground: "#D9814A", leaf: "#DDBF62", soak: "#0B6D86", droop: 0, small: 1 },
  { sign: "leaf", title: { en: "Soil nutrients", id: "Hara tanah" }, levels: [57, 60, 63, 54], bad: 21, limit: 40, ground: "#A79A4A", leaf: "#E6E88A", soak: "#6FA83A", droop: 2, small: 0.58 },
  { sign: "bug", title: { en: "Crop health", id: "Kondisi tanaman" }, levels: [62, 55, 59, 64], bad: 23, limit: 42, ground: "#A8743F", leaf: "#C79A5B", soak: "#0B6D86", droop: 8, small: 0.8 },
  { sign: "drop", title: { en: "Soil moisture", id: "Lengas tanah" }, levels: [58, 63, 55, 60], bad: 20, limit: 38, ground: "#C4933C", leaf: "#DDBF62", soak: "#0B6D86", droop: 13, small: 0.66 },
];
const FEED = "#C9F26B";
const RISERS: Pt[] = [[34, 52], [96, 52]];
const PLANTS: Pt[] = [14, 39, 64, 89].flatMap((y) => [16, 49, 82, 115].map((x): Pt => [x, y]));

const PAD: Pt = [34, 274];
const STATION: Pt = [96, 278];
const PUMP: Pt = [150, 275];
const PUMP_TOP = P(PUMP[0], PUMP[1], 34);
const MAST_TOP = P(STATION[0], STATION[1], 56);

// Survey flight: x, y, height, seconds. A block is read as the drone passes.
const SURVEY = [
  [PAD[0], PAD[1], 13, 0.2], [PAD[0], PAD[1], 62, 1], [...centre(2), 86, 1.8], [...centre(0), 86, 2.7],
  [...centre(1), 86, 3.6], [...centre(3), 86, 4.5], [PAD[0], PAD[1], 62, 5.5], [PAD[0], PAD[1], 13, LANDED],
];
const READ_AT = [2.7, 3.6, 1.8, 4.5];
// Second flight, only for the block with pests: low passes along its rows.
const SPOT = [
  [PAD[0], PAD[1], 13, 7.6], [PAD[0], PAD[1], 56, 8.1], [30, 220, 58, 8.6], [122, 215, 58, 9.4],
  [122, 165, 58, 10], [32, 165, 58, 10.8], [PAD[0], PAD[1], 58, 11.7], [PAD[0], PAD[1], 13, 12.5],
];

function flight(c: number, spot: boolean): [number, number, number] {
  const FLIGHT = spot && c > LANDED ? SPOT : SURVEY;
  let i = 0;
  while (i < FLIGHT.length - 2 && c > FLIGHT[i + 1][3]) i++;
  const [a, b] = [FLIGHT[i], FLIGHT[i + 1]];
  const span = b[3] - a[3];
  const k = clamp((c - a[3]) / span);
  // Hermite through the way points: smooth turns, at rest at both ends.
  const speed = (j: number, axis: number) =>
    j === 0 || j === FLIGHT.length - 1 ? 0 : (FLIGHT[j + 1][axis] - FLIGHT[j - 1][axis]) / (FLIGHT[j + 1][3] - FLIGHT[j - 1][3]);
  const at = (axis: number) =>
    (2 * k ** 3 - 3 * k * k + 1) * a[axis] + (k ** 3 - 2 * k * k + k) * span * speed(i, axis) +
    (3 * k * k - 2 * k ** 3) * b[axis] + (k ** 3 - k * k) * span * speed(i + 1, axis);
  return [at(0), at(1), at(2)];
}

// ----------------------------------------------------------------- helpers

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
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

const FOOT = [iso(-36, -36), iso(36, -36), iso(36, 36), iso(-36, 36)];
const PANEL = { x: 366, y: 12, w: 226, h: 128 };
/** Rail with the four readings, at the left of the panel. */
const RAIL = { x: PANEL.x + 20, y: PANEL.y + 22, gap: 28 };
const BAR = { x: PANEL.x + 56, w: 24, gap: 42, base: PANEL.y + 112 };
const STREAKS = 64;

function createScene(svg: SVGSVGElement, mist: MotionValue<number>) {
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
    "farm", "slab", "blocks", "strip", "sky", "ripple", "flow", "spray", "pin", "pin-ok", "pump-lamp", "pump-ring",
    "link", "drone", "drone-shadow", "scan", "sweep", "uplink", "worker", "legs", "house", "heat", "feed", "tab", "panel", "panel-frame", "glow", "limit", "pill", "check", "sun", "rays",
  ] as const;
  const one = Object.fromEntries(names.map((k) => [k, all(k)[0]])) as Record<(typeof names)[number], SVGElement>;
  const el = {
    blocks: all("block"), shadows: all("block-shadow"), tops: all("block-top"), wet: all("wet"), plants: all("plant"),
    props: all("prop"), rings: all("ring"), probes: all("probe"), clouds: all("cloud"), waves: all("canal"), beads: all("bead"),
    streaks: all("streak"), mists: all("mist"), packets: all("packet"), uppackets: all("uppacket"), command: all("command"),
    bars: all("bar"), words: all("word"), marks: all("mark"),
    pinSigns: all("pin-sign"), tabs: all("tab-sign"), titles: all("title"), shimmer: all("shimmer"), drips: all("drip"), sparks: all("spark"), pests: all("pest"),
  };

  /** `boost` is when the visitor last asked for a growth wave (scene time). */
  return (t: number, px: number, py: number, boost: number) => {
    const live = Math.max(0, t - INTRO);
    const round = Math.floor(live / CYCLE);
    const c = live % CYCLE;
    const dry = DRY_TURN[round % 4];
    const reset = 1 - ramp(c, ...RESET);
    const need = NEEDS[dry];
    const following = DRY_TURN[(round + 1) % 4];
    const [fx, fy, fz] = flight(live > 0 ? c : 0, dry === PEST);
    const farm: Pt = [px * 7, py * 5];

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
    set(one.ripple, { cx: wx, cy: wy, rx: Math.max(0, reach * 1.225), ry: Math.max(0, reach * 0.65), opacity: waveOn * 0.8 });

    BLOCKS.forEach(([bx, by], b) => {
      const landed = settle(t - 0.45 - b * 0.13);
      const lift = b === dry && live > 0 ? settle(c - DONE - 0.15) * (1 - ramp(c, 7.5, 8)) : 0;
      const thump = 4 * bounce(c - READ_AT[b]) * (live > 0 ? 1 : 0);
      move(el.blocks[b], 0, -(1 - landed) * 80 - lift * 18 + thump * 0.5);
      set(el.blocks[b], { opacity: ramp(t, 0.4 + b * 0.13, 0.65 + b * 0.13) });
      set(el.shadows[b], { opacity: 0.2 * landed + 0.35 * lift });

      const thirst = dryness(b, round, c);
      const read = live > 0 ? ramp(c, READ_AT[b] - 0.15, READ_AT[b] + 0.3) * reset : 0;
      set(el.tops[b], {
        fill: tint("#1D7F74", tint("#25A184", NEEDS[b].ground, thirst), read),
        stroke: thirst > 0.4 && read > 0.5 ? "#FFE2A0" : "#B8F2DC",
        "stroke-opacity": mix(0.35, 0.95, read * Math.max(thirst, bounce(c - READ_AT[b]))),
      });
      const soaking = b === dry && b !== PEST ? ramp(c, SPRAY[0] + 0.2, 10) * (1 - ramp(c, 11.6, 13)) : 0;
      set(el.wet[b], { opacity: soaking * 0.45 });
      set(el.blocks[b], { color: tint("#5FDC9B", NEEDS[b].leaf, thirst * 0.95) });

      if (b === GLASS) {
        const [hx, hy] = P(bx, by, BH);
        move(one.house, hx, hy, ` scale(1 ${n(settle((t - 1) * 1.1))}) translate(${-hx} ${-hy})`);
        // Heat under the glass: a warm glow, and air shimmering off the ridge.
        set(one.heat, { opacity: thirst * (0.85 + 0.15 * Math.sin(t * 2.6)) });
        el.shimmer.forEach((s, i) => {
          const k = (t / 1.9 + i * 0.37) % 1;
          const [sx, sy] = P(bx + 22 + i * 21.5, by + BD / 2, BH + 50);
          move(s, sx + 2.5 * Math.sin(t * 3 + i * 2), sy - k * 24);
          set(s, { opacity: thirst * Math.sin(Math.PI * k) });
        });
        return;
      }
      PLANTS.forEach(([ux, uy], i) => {
        const x = bx + ux;
        const y = by + uy;
        const born = settle((t - 1 - b * 0.13 - (ux + uy) * 0.003) * 1.1);
        const passed = Math.hypot(x - from[0], y - from[1]) / 190;
        const cheer = waveOn > 0 || age < 3.5 ? bounce(age - passed) : 0;
        const draught = live > 0 ? bounce(c - READ_AT[b] - 0.05) : 0;
        const s = born * mix(1.12, NEEDS[b].small, thirst);
        const wind = 3.2 * Math.sin(t * 1.5 - (x + y) * 0.02) + 1.3 * Math.sin(t * 2.9 + i * 1.7);
        const lean = wind * (1 - thirst * 0.6) + thirst * NEEDS[b].droop + draught * 9;
        const [sx, sy] = P(x, y, BH);
        set(el.plants[(b - 1) * PLANTS.length + i], {
          transform: `translate(${sx} ${sy}) rotate(${n(lean)}) scale(${n(s * (1 - cheer * 0.12))} ${n(s * (1 + cheer * 0.42))})`,
        });
      });
    });

    // Station, pump house, pad and shrubs drop in one after another.
    el.props.forEach((p, i) => {
      const dt = t - 1.15 - i * 0.12;
      move(p, 0, -(1 - settle(dt)) * 46);
      set(p, { opacity: ramp(dt, 0, 0.15) });
    });
    el.rings.forEach((ring, i) => {
      const k = (t / 2.8 + i / 2) % 1;
      set(ring, { rx: mix(3, 27, k), ry: mix(2, 15, k), opacity: (1 - k) * 0.9 * ramp(t, 2, 2.4) });
    });
    el.probes.forEach((p, i) => set(p, { r: 3 + 1.6 * Math.max(0, Math.sin(t * 3 - i * 0.9)) ** 4 }));
    el.waves.forEach((w, i) => set(w, { "stroke-dashoffset": -t * (i ? 13 : 21) }));
    el.clouds.forEach((cl, i) => set(cl, { cx: ((t * (i ? 17 : 24) + i * 330 + 120) % 800) - 110 }));

    // Command to the pump, water down the pipe, sprinklers open.
    const pumping = live > 0 && dry !== PEST ? ramp(c, FLOW[0], FLOW[0] + 0.3) * (1 - ramp(c, SPRAY[1] - 0.3, SPRAY[1] + 0.2)) : 0;
    const pipe = pipeTo(dry);
    set(one.flow, { stroke: dry === HUNGRY ? FEED : "#0AD1C8", d: partial(pipe, (c - FLOW[0]) / (FLOW[1] - FLOW[0])).d, opacity: pumping });
    el.beads.forEach((bead, i) => {
      const k = (t * 0.9 + i / el.beads.length) % 1;
      const [cx, cy] = partial(pipe, k).end;
      set(bead, { cx, cy, opacity: k < (c - FLOW[0]) / (FLOW[1] - FLOW[0]) ? pumping : 0 });
    });
    set(one["pump-lamp"], { fill: tint("#FF9B6A", MINT, pumping), r: 2.6 + pumping * (1 + 0.6 * Math.sin(t * 9)) });
    const hit = c - COMMAND[1];
    const [callX, callY] = P(...(dry === PEST ? PAD : PUMP));
    set(one["pump-ring"], { cx: callX, cy: callY, rx: 8 + clamp(hit / 0.8) * 34, ry: 5 + clamp(hit / 0.8) * 19, opacity: live > 0 && hit > 0 && hit < 0.8 ? 1 - hit / 0.8 : 0 });

    const spray = live > 0 ? ramp(c, SPRAY[0], SPRAY[0] + 0.5) * (1 - ramp(c, SPRAY[1] - 0.5, SPRAY[1])) : 0;
    mist.set(dry === GLASS ? spray : 0);
    const spot = live > 0 && dry === PEST ? ramp(c, 8.5, 8.75) * (1 - ramp(c, 10.8, 11.05)) : 0;
    const open = dry === PEST ? spot : dry === GLASS || dry === HUNGRY ? 0 : spray;
    set(one.spray, { opacity: Math.min(1, open * 1.4) });
    const [ox, oy] = BLOCKS[dry];
    if (open > 0) {
      el.streaks.forEach((s, i) => {
        const [rx, ry] = RISERS[i % 2];
        const angle = t * 1.5 + i * 2.399;
        const range = 50 * open * (0.55 + 0.45 * ((i * 0.37) % 1));
        const k = (t * 1.15 + i * 0.7549) % 1;
        // Out of the sprinklers in an arc, or straight down from the drone.
        const drop = (u: number) =>
          dry === PEST
            ? P(fx + Math.cos(i * 2.399) * range * mix(0.25, 0.62, u), fy + Math.sin(i * 2.399) * range * mix(0.25, 0.62, u), BH + (fz - 14) * (1 - u))
            : P(ox + rx + Math.cos(angle) * range * u, oy + ry + Math.sin(angle) * range * u, BH + 25 * (1 - u) + 74 * u * (1 - u));
        const a = drop(Math.max(0, k - 0.08));
        const b = drop(k);
        set(s, { x1: a[0], y1: a[1], x2: b[0], y2: b[1], opacity: Math.min(1, (1 - k) * 2.5) });
      });
      el.mists.forEach((m, i) => {
        const [cx, cy] = dry === PEST ? P(fx, fy, BH + 6) : P(ox + RISERS[i][0], oy + RISERS[i][1], BH + 10);
        set(m, { cx, cy, opacity: open * (0.7 + 0.2 * Math.sin(t * 3 + i * 2)) });
      });
    }

    // Feeding: the drip lines fill up, and nutrients rise into the plants.
    const feed = dry === HUNGRY ? spray : 0;
    set(one.feed, { opacity: feed });
    if (feed > 0) {
      el.drips.forEach((d) => set(d, { "stroke-dashoffset": -t * 26 }));
      el.sparks.forEach((s, i) => {
        const k = (t * 0.75 + i * 0.6180) % 1;
        const [ux, uy] = PLANTS[(i * 5) % PLANTS.length];
        const [sx, sy] = P(BLOCKS[HUNGRY][0] + ux, BLOCKS[HUNGRY][1] + uy, BH + 4 + k * 40);
        move(s, sx + 3 * Math.sin(k * 6 + i), sy, ` scale(${n(1.15 - k * 0.5)})`);
        set(s, { opacity: Math.sin(Math.PI * k) });
      });
    }

    // Pests hover over their block, and scatter once the drone is at work.
    const plague = dryness(PEST, round, c);
    const raised = dry === PEST && live > 0 ? settle(c - DONE - 0.15) * (1 - ramp(c, 7.5, 8)) * 18 : 0;
    el.pests.forEach((p, i) => {
      const [ux, uy] = PLANTS[(i * 7 + 2) % PLANTS.length];
      const away = 1 + (1 - plague) * 0.9;
      const [x, y] = P(
        BLOCKS[PEST][0] + BW / 2 + (ux - BW / 2 + 9 * Math.sin(t * 2.1 + i * 1.9)) * away,
        BLOCKS[PEST][1] + BD / 2 + (uy - BD / 2 + 9 * Math.cos(t * 1.7 + i * 2.7)) * away,
        BH + 20 + 5 * Math.sin(t * 4 + i) + (away - 1) * 26,
      );
      move(p, x, y - raised);
      set(p, { opacity: ramp(plague, 0.05, 0.4) });
    });

    // Pin: drops on the block, and turns into a tick once it is well.
    const lift = settle(c - DONE - 0.15) * (1 - ramp(c, 7.5, 8)) * 18;
    const pinned = live > 0 && c > PIN ? 1 - ramp(c, 12.7, 13) : 0;
    const [pinX, pinY] = P(...centre(dry), BH + pinLift(dry));
    const bob = 2.5 * Math.sin(t * 2.2);
    const press = 1 + 0.14 * bounce(c - HEALED);
    move(one.pin, pinX, pinY - lift - (1 - settle(c - PIN)) * 60 - bob, ` scale(${n(mix(0.6, 1, pinned) * press * (1 - 0.3 * spray))})`);
    const ok = ramp(c, HEALED - 0.05, HEALED + 0.2);
    set(one.pin, { opacity: pinned * ramp(c, PIN, PIN + 0.15), color: tint(DRY, MINT, ok) });
    el.pinSigns.forEach((s, b) => set(s, { opacity: b === dry ? 1 - ok : 0 }));
    set(one["pin-ok"], { opacity: ok });

    // Drone: take off, survey, land. Its light stays on the block below.
    const next = flight(Math.min(CYCLE, c + 0.08), dry === PEST);
    const arrive = settle(t - 1.5);
    const air = ramp(fz, 14, 60);
    const [gx, gy] = P(fx, fy, BH);
    const swing = live > 0 ? (iso(next[0], next[1])[0] - iso(fx, fy)[0]) / 0.08 : 0;
    const droneX = gx + farm[0] + px * 7 * air;
    const droneY = gy - fz + farm[1] + 3 * air * Math.sin(t * 2.3) - (1 - arrive) * 120;
    move(one.drone, droneX, droneY, ` rotate(${n(clamp(swing * 0.09, -14, 14))}) scale(1.08)`);
    set(one.drone, { opacity: ramp(t, 1.5, 1.8) });
    move(one["drone-shadow"], gx + farm[0], gy + farm[1], ` scale(${n(1 + air * 0.4)})`);
    set(one["drone-shadow"], { opacity: arrive * mix(0.4, 0.22, air) });
    const scan = live > 0 ? ramp(c, 1.1, 1.6) * (1 - ramp(c, 4.7, 5.1)) : 0;
    set(one.scan, { opacity: scan });
    if (scan > 0) {
      const foot = FOOT.map(([x, y]): Pt => [gx + farm[0] + x, gy + farm[1] + y]);
      const eye: Pt = [droneX, droneY + 9];
      const [light, floor] = Array.from(one.scan.children) as SVGElement[];
      set(light, { points: poly([foot[3], eye, foot[1], foot[2]]) });
      set(floor, { points: poly(foot) });
      const k = 0.5 - 0.5 * Math.cos(t * 5);
      set(one.sweep, {
        x1: mix(foot[0][0], foot[3][0], k), y1: mix(foot[0][1], foot[3][1], k),
        x2: mix(foot[1][0], foot[2][0], k), y2: mix(foot[1][1], foot[2][1], k),
      });
    }

    // Field worker, walking between the tank and the edge of the land.
    const stroll = t * 0.32;
    const walk = 252 + 32 * Math.sin(stroll);
    const pace = Math.cos(stroll);
    const [hx, hy] = P(walk, 284);
    const stepping = Math.sin(walk * 0.75) * clamp(Math.abs(pace) * 3);
    move(one.worker, hx, hy - Math.abs(stepping) * 0.8, ` scale(${pace < 0 ? -1.25 : 1.25} 1.25)`);
    set(one.worker, { opacity: ramp(t, 2, 2.4) });
    set(one.legs, { d: `M-1.4 -6 L${n(-1.4 + stepping * 3)} 0 M1.4 -6 L${n(1.4 - stepping * 3)} 0` });

    // Dashboard, floating nearest to the viewer.
    const shown = settle(t - 1.3);
    const done = live > 0 && c > DONE ? Math.exp(-(c - DONE) * 1.8) : 0;
    const healed = live > 0 && c > HEALED ? Math.exp(-(c - HEALED) * 1.8) : 0;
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
      dry === PEST ? [droneX, droneY - 6] : [PUMP_TOP[0] + farm[0], PUMP_TOP[1] + farm[1]],
    ];
    el.command.forEach((p, i) => {
      const k = live > 0 ? ramp(c, COMMAND[0] + i * 0.022, COMMAND[1] + i * 0.022) : 0;
      const [cx, cy] = bezier(order, k);
      set(p, { cx, cy, opacity: k > 0 && k < 1 ? 1 - i / el.command.length : 0 });
    });

    // Sun, and the word of the tagline being told.
    move(one.sun, 88 + px * 3, 70 + py * 3 - (settle(t - 0.2) - 1) * 26, ` scale(${n(0.8 + 0.025 * Math.sin(t * 1.6))})`);
    set(one.sun, { opacity: ramp(t, 0.2, 0.9) });
    set(one.rays, { transform: `rotate(${n(t * 9)})` });
    el.words.forEach((w, i) => {
      const [a, z] = WORDS[i];
      const on = live > 0 ? ramp(c, a - 0.01, a + 0.3) * (1 - ramp(c, z - 0.15, z)) : 0;
      set(w, { opacity: ramp(t, 1.8 + i * 0.15, 2.2 + i * 0.15) * mix(0.38, 1, on), transform: `translate(${n(on * 6)} 0)` });
      set(el.marks[i], { transform: `scale(1 ${n(on)})` });
    });
  };
}

// ------------------------------------------------------------- still pieces

/** A soil layer on one of the two cut faces, with a slightly uneven edge. */
function cut(face: "left" | "right", top: number, bottom: number, wave: number) {
  const p = (k: number, z: number) => (face === "left" ? P(k * W, D, z) : P(W, D - k * D, z));
  const edge = (z: number) => Array.from({ length: 15 }, (_, i) => p(i / 14, z + (i % 14 ? Math.sin(i * 1.7 + z) * wave : 0)));
  return poly([...edge(top), ...edge(bottom).reverse()]);
}
const SOIL = [
  { top: -30, bottom: -42, left: "#40403F", right: "#2F3233", wave: 0 },
  { top: -12, bottom: -33, left: "#634D38", right: "#4A3A2B", wave: 1.8 },
  { top: -1, bottom: -16, left: "#80613F", right: "#604930", wave: 1.4 },
  { top: 0, bottom: -5, left: "#3FA987", right: "#2C8570", wave: 0 },
];
const CANAL = 127;

function Land() {
  return (
    <>
      {SOIL.map((s) => (
        <g key={s.top}>
          <polygon points={cut("left", s.top, s.bottom, s.wave)} fill={s.left} />
          <polygon points={cut("right", s.top, s.bottom, s.wave)} fill={s.right} />
        </g>
      ))}
      {[[26, -22], [150, -26], [206, -19], [262, -27]].map(([x, z]) => {
        const [cx, cy] = P(x, D, z);
        return <ellipse key={x} cx={cx} cy={cy} rx={3} ry={1.8} fill="#8C7860" />;
      })}
      {[[40, -24], [120, -20], [200, -27], [262, -21]].map(([y, z]) => {
        const [cx, cy] = P(W, y, z);
        return <ellipse key={y} cx={cx} cy={cy} rx={2.8} ry={1.7} fill="#6D5C49" />;
      })}
      <polygon points={quad(0, 0, W, D)} fill="#4B7F72" />
      <polygon points={quad(0, 252, W, 48)} fill="#2F8F78" />
      {/* Irrigation canal between the two rows of blocks. */}
      <polygon points={quad(0, CANAL - 6, W, 12)} fill="#1D5C58" />
      <polygon points={quad(0, CANAL - 3.5, W, 9.5)} fill="#19B4BF" />
      {[CANAL - 0.8, CANAL + 3].map((y, i) => (
        <path key={y} data-s="canal" d={path([P(2, y), P(W - 2, y)])} stroke="#C6F7F3" strokeOpacity={0.8} strokeDasharray={i ? "6 16" : "12 22"} fill="none" />
      ))}
      <Box at={AT} x={PIPE_X - 7} y={CANAL - 8} w={14} d={16} h={2.5} top="#7FA79B" left="#5C8278" right="#486A62" />
      {BLOCKS.map((_, b) => <path key={b} d={path(pipeTo(b))} fill="none" stroke="#0A3F49" strokeWidth={5} strokeLinejoin="round" />)}
      {BLOCKS.map((_, b) => <path key={b} d={path(pipeTo(b))} fill="none" stroke="#A9CCC5" strokeWidth={3} strokeLinejoin="round" />)}
      <path data-s="flow" fill="none" stroke="#0AD1C8" strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" opacity={0} />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} data-s="bead" r={2.1} fill="#FFFFFF" opacity={0} />)}
    </>
  );
}

function Block({ b, children }: { b: number; children?: ReactNode }) {
  const [x, y] = BLOCKS[b];
  const glass = b === GLASS;
  const things = glass ? [] : [...PLANTS.map((p) => ({ p, riser: false })), ...RISERS.map((p) => ({ p, riser: true }))];
  return (
    <>
      <polygon data-s="block-shadow" points={quad(x + 4, y + 4, BW + 3, BD + 3)} fill="#052127" opacity={0.2} />
      <g data-s="block" color="#5FDC9B">
        <Box at={AT} x={x} y={y} w={BW} d={BD} h={BH} top="#1D7F74" left="#5F4A36" right="#46382B" />
        <polygon data-s="block-top" points={quad(x, y, BW, BD, BH)} fill="#1D7F74" stroke="#B8F2DC" strokeOpacity={0.35} strokeWidth={1.3} strokeLinejoin="round" />
        <polygon data-s="wet" points={quad(x + 2, y + 2, BW - 4, BD - 4, BH)} fill={NEEDS[b].soak} opacity={0} />
        {!glass && [14, 39, 64, 89].map((v) => (
          <path key={v} d={path([P(x + 6, y + v, BH), P(x + BW - 6, y + v, BH)])} stroke="#083F40" strokeOpacity={0.4} strokeWidth={5} strokeLinecap="round" />
        ))}
        {/* Plants keep their order for the scene, so risers go in between. */}
        {things.map(({ p: [u, v], riser }) => {
          const [sx, sy] = P(x + u, y + v, BH);
          return riser ? (
            <g key={`r${u}`} transform={`translate(${sx} ${sy})`}>
              <path d="M0 0 V-25" stroke="#E8F7F3" strokeWidth={1.8} strokeLinecap="round" />
              <path d="M-4 -25 H4" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
            </g>
          ) : (
            <use key={`${u}${v}`} data-s="plant" href="#cta-plant" transform={`translate(${sx} ${sy})`} />
          );
        })}
        {children}
      </g>
    </>
  );
}

function Shrub({ x, y }: { x: number; y: number }) {
  const [cx, cy] = P(x, y);
  return (
    <>
      <ellipse cx={cx} cy={cy - 3} rx={6.5} ry={5} fill="#1C6F5F" />
      <ellipse cx={cx - 1.5} cy={cy - 5} rx={4} ry={2.8} fill="#4FBF95" />
    </>
  );
}

/** What stands on the strip in front, from the back forward. */
function Yard() {
  const [padX, padY] = P(...PAD);
  const [sx, sy] = P(...STATION);
  const [kx, ky] = P(206, 274);
  const wall = (x: number, z: number, w: number, h: number) => poly([P(x, 288, z), P(x + w, 288, z), P(x + w, 288, z + h), P(x, 288, z + h)]);
  const lamp = P(168, 275, 13);
  return (
    <>
      <g data-s="prop">
        <ellipse cx={padX} cy={padY + 2.5} rx={29} ry={15.5} fill="#0A3F49" />
        <ellipse cx={padX} cy={padY} rx={29} ry={15.5} fill="#0B6477" stroke={MINT} strokeWidth={1.4} />
        <ellipse cx={padX} cy={padY} rx={20} ry={10.7} fill="none" stroke={LINE} strokeOpacity={0.7} strokeDasharray="4 3" />
      </g>
      <g data-s="prop">
        {[0, 1].map((i) => <ellipse key={i} data-s="ring" cx={sx} cy={sy} rx={3} ry={2} fill="none" stroke={MINT} strokeWidth={1.4} opacity={0} />)}
        <path d={`M${sx - 8} ${sy + 2} L${sx} ${sy - 13} L${sx + 8} ${sy + 2}`} stroke={LINE} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d={`M${sx} ${sy + 2} V${sy - 54}`} stroke="#F1FAF7" strokeWidth={2.6} strokeLinecap="round" />
        <path d={`M${sx - 19} ${sy - 41} L${sx + 9} ${sy - 54} L${sx + 19} ${sy - 45} L${sx - 9} ${sy - 32} Z`} fill="#0D5F9A" stroke="#E8F7F3" strokeWidth={1.2} strokeLinejoin="round" />
        <path d={`M${sx - 14} ${sy - 36.5} L${sx + 14} ${sy - 49.5} M${sx - 9.7} ${sy - 45.3} L${sx + 0.3} ${sy - 36.3} M${sx - 0.3} ${sy - 49.7} L${sx + 9.7} ${sy - 40.7}`} stroke="#8FD8F0" strokeOpacity={0.7} strokeWidth={0.8} />
        <rect x={sx - 6.5} y={sy - 29} width={13} height={15} rx={2} fill="#F4FAF7" />
        <rect x={sx + 1} y={sy - 29} width={5.5} height={15} rx={2} fill="#BCD9D2" />
        <circle cx={sx - 2.6} cy={sy - 24} r={1.8} fill="#14B88A" />
        <circle cx={MAST_TOP[0]} cy={MAST_TOP[1]} r={2.8} fill={MINT} />
        {/* Its soil probes, seen in the cut. */}
        <path d={path([P(STATION[0], D, 0), P(STATION[0], D, -34)])} stroke="#FFFFFF" strokeWidth={1.8} />
        {[-10, -21, -32].map((z) => {
          const [cx, cy] = P(STATION[0], D, z);
          return <circle key={z} data-s="probe" cx={cx} cy={cy} r={3} fill={MINT} stroke="#FFFFFF" strokeWidth={0.9} />;
        })}
      </g>
      <g data-s="prop">
        <ellipse data-s="pump-ring" cx={P(...PUMP)[0]} cy={P(...PUMP)[1]} rx={8} ry={5} fill="none" stroke={GREEN} strokeWidth={2} opacity={0} />
        <Box at={AT} x={132} y={264} w={36} d={24} h={18} top="#CFE9E4" left="#F4FAF7" right="#B7D6CF" />
        <polygon points={wall(137, 0, 9, 13)} fill="#0B6477" />
        <polygon points={wall(151, 6, 11, 7)} fill="#FFDF8E" stroke="#0B6477" strokeWidth={0.8} />
        <polygon points={poly([P(168, 288, 18), P(168, 264, 18), P(168, 276, 29)])} fill="#9FC4BC" />
        <polygon points={poly([P(129, 291, 16), P(171, 291, 16), P(171, 276, 30), P(129, 276, 30)])} fill="#14919B" />
        <polygon points={poly([P(129, 276, 30), P(171, 276, 30), P(171, 261, 16), P(129, 261, 16)])} fill="#0B6477" />
        <circle data-s="pump-lamp" cx={lamp[0]} cy={lamp[1]} r={2.6} fill="#FF9B6A" />
      </g>
      <g data-s="prop">
        <path d={`M${kx - 12} ${ky - 28} V${ky} A12 6.500 0 0 0 ${kx + 12} ${ky} V${ky - 28} Z`} fill="#0E7F8B" />
        <path d={`M${kx + 2} ${ky - 28} V${ky + 6.4} A12 6.500 0 0 0 ${kx + 12} ${ky} V${ky - 28} Z`} fill="#0A6470" />
        <path d={`M${kx - 12} ${ky - 18} A12 6.500 0 0 0 ${kx + 12} ${ky - 18} M${kx - 12} ${ky - 8} A12 6.500 0 0 0 ${kx + 12} ${ky - 8}`} fill="none" stroke="#4CC9CF" strokeOpacity={0.6} />
        <ellipse cx={kx} cy={ky - 28} rx={12} ry={6.5} fill="#4CC9CF" />
      </g>
      <g data-s="prop">
        {[[8, 254], [66, 294], [184, 295], [290, 258], [292, 294]].map(([x, y]) => <Shrub key={`${x}${y}`} x={x} y={y} />)}
      </g>
    </>
  );
}

/** The four things being watched, drawn around (0, 0) at about 18 units. */
function SignArt({ sign }: { sign: Sign }) {
  if (sign === "drop") return <path d="M0 -10 C6 -2 9 2 9 6.500 A9 9 0 0 1 -9 6.500 C-9 2 -6 -2 0 -10 Z" transform="translate(0 -1.500)" fill="currentColor" />;
  if (sign === "heat")
    return (
      <>
        <path d="M-3.500 3 V-8 A3.500 3.500 0 0 1 3.500 -8 V3 A6 6 0 1 1 -3.500 3 Z" fill="currentColor" />
        <path d="M7.500 -9 H11 M7.500 -4.500 H11 M7.500 0 H11" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </>
    );
  if (sign === "leaf")
    return (
      <>
        <path d="M0 11 V-3" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M0 5 C-10 5 -11 -2 -11 -6 C-3 -6 0 -2 0 5 Z M0 -1 C0 -8 4 -11 11 -11 C11 -4 8 -1 0 -1 Z" fill="currentColor" />
      </>
    );
  return (
    <>
      <path d="M-5 -3 L-10 -6 M-6 2 H-11 M-5 6 L-9.500 10 M5 -3 L10 -6 M6 2 H11 M5 6 L9.500 10 M-2.500 -9 L-5 -12 M2.500 -9 L5 -12" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
      <ellipse cy={3} rx={5.800} ry={7.500} fill="currentColor" />
      <circle cy={-6.500} r={3.700} fill="currentColor" />
    </>
  );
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
  const mist = useMotionValue(0);
  // The academy greenhouse is 156 by 92 with its corner at (106, 51).
  const [glassX, glassY] = P(BLOCKS[GLASS][0] + (BW - 156 * GLASS_SCALE) / 2, BLOCKS[GLASS][1] + (BD - 92 * GLASS_SCALE) / 2, BH + 4);

  useEffect(() => {
    if (!ref.current) return;
    const draw = createScene(ref.current, mist);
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
  }, [inView, reduced, mx, my, boostRef, mist]);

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
        en: "A farm with open fields and a greenhouse, where a drone and sensors watch soil moisture, air temperature, nutrients and crop health, and each problem found is answered with watering, misting, feeding or precise spraying",
        id: "Lahan terbuka dan greenhouse tempat drone dan sensor memantau lengas tanah, suhu udara, hara, dan kondisi tanaman, lalu setiap masalah dijawab dengan penyiraman, pengabutan, pemupukan, atau penyemprotan presisi",
      })}
    >
      <defs>
        <g id="cta-plant">
          <ellipse cx={3} rx={8} ry={3} fill="#04242A" fillOpacity={0.3} />
          <path d="M0 0 V-19" stroke="#2C8F63" strokeWidth={2} strokeLinecap="round" />
          <path d="M0 -3 Q-10 -4 -12 -11 Q-3 -12 0 -3 Z M0 -9 Q-8 -11 -8.500 -18 Q-1 -17 0 -9 Z M0 -15 Q-4 -19 -1.500 -25 Q2 -20 0 -15 Z" fill="currentColor" />
          <path d="M0 -3 Q10 -4 12 -11 Q3 -12 0 -3 Z M0 -9 Q8 -11 8.500 -19 Q1 -17 0 -9 Z" fill="currentColor" />
          <path d="M0 -3 Q10 -4 12 -11 Q3 -12 0 -3 Z M0 -9 Q8 -11 8.500 -19 Q1 -17 0 -9 Z" fill="#063A3E" fillOpacity={0.3} />
        </g>
        <radialGradient id="cta-glow">
          <stop offset="0" stopColor={MINT} stopOpacity="0.32" />
          <stop offset="1" stopColor={MINT} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cta-base">
          <stop offset="0.5" stopColor="#021418" stopOpacity="0.6" />
          <stop offset="1" stopColor="#021418" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cta-mist">
          <stop offset="0" stopColor="#E6FEFF" stopOpacity="0.5" />
          <stop offset="1" stopColor="#E6FEFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cta-heat">
          <stop offset="0" stopColor="#FF7A3D" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFB05A" stopOpacity="0" />
        </radialGradient>
        <clipPath id="cta-land"><polygon points={quad(0, 0, W, D)} /></clipPath>
      </defs>

      <g data-s="sun" opacity={0}>
        <circle r={62} fill={DRY} fillOpacity={0.07} />
        <circle r={41} fill={DRY} fillOpacity={0.1} />
        <g data-s="rays">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M0 -28 V${i % 2 ? -33 : -37}`} transform={`rotate(${i * 30})`} stroke={DRY} strokeWidth={2.2} strokeLinecap="round" />
          ))}
        </g>
        <circle r={20} fill="#FFE3A3" />
        <path d="M0 -20 A20 20 0 0 1 0 20 A25 25 0 0 0 0 -20 Z" fill={DRY} />
      </g>

      {/* The farm: land, blocks, water and the yard in front. */}
      <g {...part("pilot")}>
        <ellipse cx={306} cy={300} rx={310} ry={150} fill="url(#cta-base)" />
        <g data-s="farm" opacity={0}>
          <g data-s="slab"><Land /></g>
          <g data-s="blocks">
            {BLOCKS.map((_, b) => (
              <Block key={b} b={b}>
                {b === GLASS && (
                  <g data-s="house">
                    <g transform={`translate(${glassX} ${glassY}) scale(${GLASS_SCALE}) translate(-106 -51)`}>
                      <Greenhouse mist={mist} live={inView && !reduced} uid="cta" />
                    </g>
                    <g data-s="heat" opacity={0}>
                      <ellipse cx={P(...centre(GLASS))[0]} cy={P(...centre(GLASS), BH + 20)[1]} rx={88} ry={50} fill="url(#cta-heat)" />
                    </g>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <path key={i} data-s="shimmer" d="M0 0 C-5 -5 5 -9 0 -14 C-5 -19 5 -23 0 -28" fill="none" stroke="#FFC48A" strokeWidth={2.2} strokeLinecap="round" opacity={0} />
                    ))}
                  </g>
                )}
              </Block>
            ))}
          </g>
          <g data-s="sky" clipPath="url(#cta-land)">
            <ellipse data-s="cloud" cx={-110} cy={220} rx={78} ry={32} fill="#03191E" fillOpacity={0.2} />
            <ellipse data-s="cloud" cx={-110} cy={320} rx={60} ry={25} fill="#03191E" fillOpacity={0.2} />
            <ellipse data-s="ripple" fill={GREEN} fillOpacity={0.12} stroke={GREEN} strokeWidth={2.4} opacity={0} />
          </g>
          <g data-s="feed" opacity={0}>
            {[14, 39, 64, 89].map((v) => {
              const [x, y] = BLOCKS[HUNGRY];
              return <path key={v} data-s="drip" d={path([P(x + 6, y + v + 5, BH), P(x + BW - 6, y + v + 5, BH)])} stroke={FEED} strokeWidth={2.6} strokeDasharray="7 6" strokeLinecap="round" />;
            })}
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} data-s="spark" d="M-3.500 0 H3.500 M0 -3.500 V3.500" stroke={i % 3 ? FEED : "#FFFFFF"} strokeWidth={2.2} strokeLinecap="round" opacity={0} />
            ))}
          </g>
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} data-s="pest" opacity={0}>
              <ellipse cx={-2.4} cy={-2} rx={3} ry={1.7} fill="#FFFFFF" fillOpacity={0.75} transform="rotate(28)" />
              <ellipse cx={2.4} cy={-2} rx={3} ry={1.7} fill="#FFFFFF" fillOpacity={0.75} transform="rotate(-28)" />
              <ellipse rx={2.1} ry={3.1} fill="#5A1F12" stroke="#FF9B6A" strokeWidth={0.9} />
            </g>
          ))}
          <g data-s="spray" opacity={0}>
            {RISERS.map(([x]) => <ellipse key={x} data-s="mist" rx={56} ry={32} fill="url(#cta-mist)" />)}
            {Array.from({ length: STREAKS }, (_, i) => (
              <line key={i} data-s="streak" stroke={i % 3 ? "#D9FBFF" : "#7DEBF0"} strokeWidth={2.1} strokeLinecap="round" />
            ))}
          </g>
          <g data-s="strip"><Yard /></g>
          <g data-s="pin" opacity={0} color={DRY}>
            <ellipse rx={11} ry={6} fill={INK} fillOpacity={0.35} stroke="#FFFFFF" strokeWidth={1.2} />
            <path d="M0 0 C-5 -19 -21 -27 -21 -45 A21 21 0 1 1 21 -45 C21 -27 5 -19 0 0 Z" fill="currentColor" />
            <path d="M0 0 C5 -19 21 -27 21 -45 A21 21 0 0 0 6 -65 C20 -51 14 -29 0 0 Z" fill={INK} fillOpacity={0.13} />
            <g transform="translate(0 -45)" color={INK}>
              {NEEDS.map(({ sign }) => <g key={sign} data-s="pin-sign" opacity={0}><SignArt sign={sign} /></g>)}
            </g>
            <path data-s="pin-ok" d="M-9 -45 L-2.500 -38.500 L9.500 -52" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
          </g>
        </g>
      </g>

      {/* The team at work: field worker, drone and its survey light. */}
      <g {...part("team")}>
        <g data-s="worker" opacity={0}>
          <ellipse cx={1} rx={5.5} ry={2.3} fill="#04242A" fillOpacity={0.35} />
          <path data-s="legs" d="M-1.400 -6 V0 M1.400 -6 V0" stroke={INK} strokeWidth={2.1} strokeLinecap="round" />
          <path d="M-3.200 -5.500 Q-3.400 -13 0 -13 Q3.400 -13 3.200 -5.500 Z" fill={MINT} />
          <circle cy={-15.6} r={2.6} fill="#D9A77C" />
          <path d="M-4 -16.200 H4.400 M-2.500 -16.400 Q0 -20.600 2.500 -16.400 Z" fill="#F4F1DE" stroke="#F4F1DE" />
        </g>
        <ellipse data-s="drone-shadow" rx={20} ry={9} fill="#04242A" opacity={0} />
        <g data-s="scan" opacity={0}>
          <polygon fill="#BFFFE8" fillOpacity={0.15} />
          <polygon fill={MINT} fillOpacity={0.2} stroke="#D6FFF0" strokeWidth={1.3} strokeDasharray="5 4" />
          <line data-s="sweep" stroke="#FFFFFF" strokeWidth={1.8} strokeOpacity={0.9} />
        </g>
        <path data-s="uplink" fill="none" stroke="#9FF6F1" strokeWidth={1.4} strokeDasharray="2 6" strokeLinecap="round" opacity={0} />
        {[0, 1, 2].map((i) => <circle key={i} data-s="uppacket" r={3} fill="#FFFFFF" stroke="#0AD1C8" strokeWidth={1.6} opacity={0} />)}
        <g data-s="drone" opacity={0}><Drone live={inView && !reduced} /></g>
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
            data-s="check" d={`M${PANEL.x + PANEL.w - 32.5} ${PANEL.y + 24} l3.500 3.500 l6.500 -7`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1}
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
    </svg>
  );
}
