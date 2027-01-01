import type { JSX, ReactNode } from "react";
import { at, Box, clamp, DRY, GREEN, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { Face, Ground, line, mix, mixPt, Panel, pulse, stride, Tick, WARN, type Clock } from "./academy-scene";
import { Fog, Grower, OVERALL, Salad, SaladStock, Still } from "./indoor-real";
import { FarmLand, Station, Surveyor } from "./land-real";
import { Vtol, type Pose } from "./vtol-real";
import { Cabinet, Farmer, fringe, Grain, Grown, Panels, Plot, Pole, Real, RealCloud, RealRiser, RealTree, rnd, Tufts } from "./field-real";
import { Foam, GateFrame, GateLeaf, Gauge, HandWheel, Paddy, RealArm, Side, Stream, wheelAt } from "./water-real";
import { FrondPile, Palm, PalmStock, PalmUse, Sack } from "./estate-real";
import { Munia, Rotor, TractorBody, Wake, type Drive } from "./field-parts";
import { Bricks, Coffee, CoffeeStock, Door, Folk, House, Jute, Pane, SHIRTS } from "./village-real";
import { Feed, fade, Live, put, Slab } from "./research-scene";

// The overview of each research area as one landscape, 560 x 380. All six run
// through the same three beats as the text beside them: sense, model, decide.
// There are no words inside, so they read the same on a phone.

type Art = (p: { c: Clock; uid: string }) => JSX.Element;
const WATER = "#29C7D6";
const SENSE = (u: number) => pulse(u, 0.03, 0.08, 0.31, 0.36);
const MODEL = (u: number) => pulse(u, 0.35, 0.4, 0.64, 0.69);
const ACT = (u: number) => pulse(u, 0.68, 0.73, 0.94, 0.985);
/** What the model found stays until the story starts again. */
const KNOWN = (u: number) => pulse(u, 0.38, 0.56, 0.94, 0.985);
/** Repeats a whole number of times per loop, so nothing jumps when the loop restarts. */
const wave = (u: number, n: number, k = 0) => Math.sin((u * n + k) * Math.PI * 2);

/** Rings that leave a sensor while it measures. */
function Signal({ c, p, on = SENSE, r = 22, color = GREEN }: { c: Clock; p: Pt; on?: (u: number) => number; r?: number; color?: string }) {
  return <>{[0, 0.5].map((k) => <Live key={k} c={c} as="ellipse" cx={p[0]} cy={p[1]} fill="none" stroke={color} strokeWidth={1.8} f={(u) => { const f = (u * 12 + k) % 1; return { rx: r1(4 + f * r), ry: r1(2.5 + f * r * 0.6), opacity: fade(on(u) * (1 - f)) }; }} />)}</>;
}

/** A card that floats beside the land and wakes up when the model works. */
function Board({ c, x, y, w, h, children }: { c: Clock; x: number; y: number; w: number; h: number; children: ReactNode }) {
  return <Live c={c} f={(u) => ({ transform: put([0, 2.4 * wave(u, 4)]), opacity: fade(0.5 + 0.5 * Math.max(MODEL(u), ACT(u))) })}><Panel x={x} y={y} w={w} h={h} />{children}</Live>;
}

/** A line that is drawn from left to right as `f` goes from 0 to 1. */
const drawn = (pts: Pt[], f: number) => line(pts.slice(0, Math.max(2, Math.round(f * (pts.length - 1)) + 1)));
const curve = (n: number, f: (i: number) => Pt) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
/** Lifts the middle of a straight way, for data that travels through the air. */
const hop = (a: Pt, b: Pt, h: number) => (f: number): Pt => { const p = mixPt(a, b, f); return [p[0], p[1] - h * Math.sin(f * Math.PI)]; };

// ------------------------------------------------------------- open field

const O: Pt = [254, 112];
const [W, D] = [270, 210];
const SKYCLOUD: Pt = [452, 66];
const LANE = [138, 178];
const [FROM, TO] = [70, 200];
/** Round and round: out on one lane, a half circle, back on the other and a half circle again. */
const plough = (u: number): Drive => {
  const h = u % 0.5;
  const back = u >= 0.5 && u < 1 ? 1 : 0;
  const dir = back ? -1 : 1;
  const a0 = back * Math.PI;
  const roll = u * 470;
  if (h < 0.37) return { x: mix(back ? 222 : 48, back ? 48 : 222, h / 0.37), y: LANE[back], a: a0, steer: 0, roll, lift: 0 };
  const q = (h - 0.37) / 0.13;
  const t = ramp(q, 0, 1) * 0.35 + q * 0.65;
  return { x: (back ? 48 : 222) + dir * 20 * Math.sin(t * Math.PI), y: LANE[back] + dir * 20 * (1 - Math.cos(t * Math.PI)), a: a0 + t * Math.PI, steer: 0.5 * pulse(q, 0, 0.2, 0.8, 1), roll, lift: 5 * pulse(q, 0, 0.12, 0.88, 1) };
};
/** Birds come in, settle on the rice while the model works, and leave when the sound starts. */
const PERCH: [number, number][] = [[176, 40], [212, 62], [232, 34]];
const flock = (u: number, k: number): { p: Pt; air: number; flip: boolean } => {
  const s = at(O, ...PERCH[k], 19);
  const b = at(O, 204, 52, 66);
  const a = (u * 4 + k / 3) * Math.PI * 2;
  const ring: Pt = [b[0] + Math.cos(a) * 44, b[1] + Math.sin(a) * 13];
  const come = ramp(u, 0, 0.14);
  const down = ramp(u, 0.2 + k * 0.03, 0.31 + k * 0.03);
  const off = clamp((u - 0.735 - k * 0.012) / 0.14);
  const fly = mixPt([ring[0] + 150 * (1 - come), ring[1] - 50 * (1 - come)], s, down);
  // While circling it faces the way it flies; it leaves to the upper right.
  return { p: [fly[0] + 190 * off ** 1.5, fly[1] - 95 * Math.sin(off * Math.PI * 0.5)], air: Math.max(1 - ramp(down, 0.85, 1), ramp(off, 0, 0.06)), flip: off > 0 || (down < 0.5 && come > 0.95 && Math.sin(a) < 0) };
};
/** Post of the open field art: solar panel, cabinet and steel tube. */
const FieldPost = ({ p, h = 40, color = MINT }: { p: Pt; h?: number; color?: string }) => (
  <g transform={put(p)}><Pole h={h} w={2.8} /><g transform={`translate(0 ${-h + 8})`}><Cabinet w={11} h={14} led={color} /></g><Panels q={[[-14, -h - 2], [6, -h - 9], [15, -h - 3], [-5, -h + 5]]} cols={4} rows={2} /></g>
);
const FieldArt: Art = ({ c, uid }) => {
  const jet = at(O, 66, 54, 15);
  return (
    <Real uid={uid}>
      <Plot o={O} w={W} d={D} h={16} top="#6F8F4A" tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} />
      <Ground o={O}>
        <rect x={10} y={10} width={118} height={92} rx={3} fill="#DFC690" /><Grain x={11} y={11} w={116} d={90} n={90} tones={["#C4A56A", "#F3E5BE", "#B08F57"]} /><path d="M10 26 H128 M10 48 H128 M10 70 H128 M10 92 H128" stroke="#C7AA6E" strokeWidth={6} />
        <Live c={c} as="rect" x={10} y={10} width={118} height={92} rx={3} fill="#6E5330" f={(u) => ({ opacity: fade(0.42 * pulse(u, 0.72, 0.88, 0.94, 0.99)) })} />
        <rect x={142} y={10} width={118} height={92} rx={3} fill="#6B5A35" /><rect x={10} y={116} width={250} height={84} rx={3} fill="#A98556" /><Grain x={11} y={117} w={248} d={82} n={150} tones={["#8A6841", "#CDAE7C", "#6F5233"]} seed={8} />
        {LANE.map((y, k) => (
          <Live key={y} c={c} f={(u) => ({ opacity: fade(1 - ramp(u, 0.94, 0.985)) })}>
            {[["#4B3422", 26, 0], ["#74543A", 2.8, -8], ["#684A32", 2.8, -3], ["#7C5B3F", 2.8, 3], ["#684A32", 2.8, 8], ["#A98560", 1.7, 5.5], ["#2F2014", 1.7, -5.5]].map(([stroke, width, off], n) => <Live key={n} c={c} as="path" stroke={stroke as string} strokeWidth={width} strokeLinecap={n > 4 ? "round" : undefined} strokeDasharray={n > 4 ? "0.1 6.3 0.1 9.1" : n ? ["5 1.2 2.5 1.8", "3 1.5 6 1"][n % 2] : undefined} f={(u) => { const x = plough(u).x; const end = k ? (u < 0.5 ? TO : u < 0.87 ? clamp(x + 24, FROM, TO) : FROM) : u < 0.37 ? clamp(x - 24, FROM, TO) : TO; return { d: `M${k ? TO : FROM} ${y + (off as number)} H${r1(end)}`, opacity: Math.abs(end - (k ? TO : FROM)) < 0.5 ? 0 : 1 }; }} />)}
          </Live>
        ))}
      </Ground>
      <FieldPost p={at(O, 134, 8)} h={58} />
      <Live c={c} f={(u) => ({ transform: put([at(O, 134, 8)[0], at(O, 134, 8)[1] - 70]) + ` scale(${r1(wave(u, 30) * 10) / 10 || 0.1} 1)` })}><path d="M-11 0 H11" stroke="#F4FAF7" strokeWidth={1.800} /><circle cx={-11} r={3.200} fill={DRY} /><circle cx={11} r={3.200} fill={DRY} /></Live>
      {[18, 40, 62, 84].map((y) => [22, 46, 70, 94, 118].map((x) => { const p = at(O, x, y); return <Grown key={`${x}${y}`} kind="crop" p={p} s={0.78} i={x + y} />; }))}
      <RealRiser o={O} x={66} y={54} />
      <Rotor c={c} o={O} x={66} y={54} z={25} r={40} turns={15} on={ACT} />
      <FieldPost p={at(O, 20, 96)} h={26} color={DRY} /><Signal c={c} p={at(O, 20, 96, 12)} />

      {[22, 46, 70, 92].map((y) => [152, 169, 186, 203, 220, 237, 252].map((x) => <Grown key={`${x}${y}`} kind="rice" p={at(O, x, y)} s={0.95} i={x + y} />))}
      <FieldPost p={at(O, 250, 12)} h={56} color={WARN} /><Signal c={c} p={[at(O, 250, 12)[0], at(O, 250, 12)[1] - 40]} on={(u) => Math.max(SENSE(u), ACT(u))} r={44} color={DRY} />
      {PERCH.map((_, k) => (
        <Live key={k} c={c} f={(u) => { const q = flock(u, k); return { transform: put(q.p, 0.95, q.air > 0.05 ? 0 : -16 * Math.max(0, wave(u, 22, k / 3)), q.flip), opacity: fade(pulse(u, 0, 0.03, 0.86, 0.9)) }; }}>
          <Munia c={c} beat={(u) => (flock(u, k).air < 0.05 ? null : 11 * wave(u, u > 0.7 ? 90 : 56, k / 3))} />
        </Live>
      ))}

      <Wake c={c} o={O} pose={plough} on={(u) => pulse(u, 0.005, 0.03, 0.97, 0.995)} />
      <TractorBody c={c} o={O} pose={plough} />
      <Tufts o={O} spots={fringe(W, D, 44, 31)} /><g transform={put(at(O, 250, 205), 0.72)}><Farmer c={c} /></g><RealTree at={at(O, 8, 204)} s={1.05} />

      <Feed c={c} way={hop(at(O, 20, 96, 26), [SKYCLOUD[0] - 44, SKYCLOUD[1] + 8], 96)} on={SENSE} speed={12} />
      <Feed c={c} way={hop([at(O, 250, 12)[0], at(O, 250, 12)[1] - 60], [SKYCLOUD[0] + 20, SKYCLOUD[1] + 26], 4)} on={SENSE} speed={12} />
      <Feed c={c} way={hop([SKYCLOUD[0] - 44, SKYCLOUD[1] + 8], jet, 60)} on={ACT} speed={12} />
      <Live c={c} f={(u) => ({ transform: put([SKYCLOUD[0] + 4 * wave(u, 1), SKYCLOUD[1] + 2 * wave(u, 3)], 2.3) })}>
        <RealCloud />
        {[7, 11, 9, 14].map((h, k) => <Live key={h} c={c} as="rect" x={-13 + k * 6.500} width={4} rx={1.200} fill={k === 3 ? MINT : "#14919B"} f={(u) => { const v = h * (0.25 + 0.75 * pulse(u, 0.38 + k * 0.05, 0.46 + k * 0.05, 0.94, 0.985)); return { height: r1(v), y: r1(5 - v) }; }} />)}
      </Live>
    </Real>
  );
};

// ------------------------------------------------------------- irrigation

const GATE_X = 150;
const opened = (u: number) => pulse(u, 0.72, 0.86, 0.95, 1);
/** Water reaches the nearest plots first. */
const filled = (u: number, k: number) => pulse(u, 0.76 + k / 4000, 0.9, 0.95, 0.995);
/** A hill of rice; on the lower plots it is yellow until the water comes. */
const Hill = ({ c, x, y, dry }: { c: Clock; x: number; y: number; dry: boolean }) => {
  const p = at(O, x, y, 2);
  if (!dry) return <Grown kind="paddy" p={p} s={0.86} i={x + y} />;
  return <><Live c={c} f={(u) => ({ opacity: fade(1 - filled(u, x + y)) })}><Grown kind="wilt" p={p} s={0.86} i={x + y} sway={false} /></Live><Live c={c} f={(u) => ({ opacity: fade(filled(u, x + y)) })}><Grown kind="paddy" p={p} s={0.86} i={x + y} sway={false} /></Live></>;
};
const CanalArt: Art = ({ c, uid }) => {
  const officer = at(O, GATE_X + 26, 139);
  const gate = { o: O, across: "x", pos: GATE_X, a: 87, b: 121, h: 32, rim: 12, sill: -2 } as const;
  const crank = wheelAt(gate, 1);
  const spin = (u: number) => opened(u) * 9;
  const plots = [10, 98, 186].flatMap((x) => [[x, 8], [x, 134]]);
  const flow = curve(24, (f) => [410 + f * 62, 74 - 26 * Math.exp(-(((f - 0.42) / 0.2) ** 2)) - 6 * f]);
  const ahead = curve(18, (f) => [472 + f * 54, 67.5 - 30 * Math.exp(-(((f - 0.5) / 0.24) ** 2)) + 4 * f]);
  return (
    <Real uid={uid}>
      <Plot o={O} w={W} d={D} h={18} top="#6F8F4A" tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} />
      {plots.filter(([, y]) => y === 8).map(([x, y]) => <Paddy key={x} c={c} o={O} x={x} y={y} w={76} d={66} seed={x + 1} wet={(u) => (x < GATE_X ? 1 : filled(u, x + y))} />)}
      {[18, 32, 46, 60].map((y) => plots.filter(([, q]) => q === 8).flatMap(([x]) => [14, 30, 46, 62].map((a) => <Hill key={`${x}${y}${a}`} c={c} x={x + a} y={y + 2} dry={x > GATE_X} />)))}
      <Stream c={c} o={O} x0={0} x1={GATE_X} y0={87} y1={121} dep={7} n={9} speed={8} />
      <Stream c={c} o={O} x0={GATE_X} x1={W} y0={87} y1={121} dep={7} end={15} n={8} speed={8} wet={(u) => 0.12 + 0.88 * opened(u)} />
      <Foam c={c} o={O} x={GATE_X + 4} y0={95} y1={119} z={() => -5} on={opened} reach={44} />
      <FieldPost p={at(O, 48, 80)} h={50} /><Gauge p={at(O, 60, 92, -8)} h={26} /><Signal c={c} p={at(O, 48, 106, -6)} />
      <GateLeaf c={c} g={gate} lift={(u) => 19 * opened(u)} /><GateFrame g={gate} where={1} />
      {plots.filter(([, y]) => y === 134).map(([x, y]) => <Paddy key={x} c={c} o={O} x={x} y={y} w={76} d={66} seed={x + 2} wet={(u) => (x < GATE_X ? 1 : filled(u, x + y))} />)}
      <HandWheel c={c} p={crank} r={10} turn={spin} />
      {[146, 160, 174, 188].map((y) => plots.filter(([, q]) => q === 134).flatMap(([x]) => [14, 30, 46, 62].map((a) => <Hill key={`${x}${y}${a}`} c={c} x={x + a} y={y} dry={x > GATE_X} />)))}
      <Tufts o={O} spots={fringe(W, D, 40, 31).filter(([, y]) => y < 80 || y > 128)} /><RealTree at={at(O, 266, 4)} s={0.9} /><RealTree at={at(O, 5, 128)} s={0.9} />
      <g transform={put(officer, 0.86)}><Farmer c={c} arms={false} hat="helmet" /></g>
      <RealArm c={c} s={0.86} from={() => [officer[0] + 5, officer[1] - 28]} to={() => [officer[0] + 8, officer[1] - 13]} bend={-1} />
      <RealArm c={c} s={0.95} from={() => [officer[0] - 5, officer[1] - 28]} to={(u) => mixPt([officer[0] - 8, officer[1] - 13], [crank[0] + 5 + 3 * Math.cos(spin(u) * 2), crank[1] + 2 + 2.5 * Math.sin(spin(u) * 2)], pulse(u, 0.66, 0.71, 0.96, 0.995))} />

      {/* Rain upstream. */}
      {Array.from({ length: 18 }, (_, i) => <Live key={i} c={c} as="path" stroke="#C4EEF4" strokeWidth={r1(0.9 + rnd(i) * 0.8)} strokeLinecap="round" f={(u) => { const f = (u * 20 + rnd(i + 50)) % 1; return { d: `M${r1(70 + i * 5.400 + 5 * wave(u, 1) - f * 8)} ${r1(82 + f * (54 + rnd(i + 20) * 24))} l-1.400 ${r1(7 + rnd(i) * 5)}`, opacity: fade(SENSE(u) * Math.min(f * 8, (1 - f) * 8, 0.9)) }; }} />)}
      <Live c={c} f={(u) => ({ transform: put([116 + 5 * wave(u, 1), 62 + 2 * wave(u, 2)], 2.2) })}><RealCloud /><Live c={c} f={(u) => ({ opacity: fade(0.9 * SENSE(u)) })}><RealCloud dark /></Live></Live>

      {/* Measured discharge, then the days ahead. */}
      <Board c={c} x={394} y={14} w={150} h={88}>
        <path d="M408 84 H530" stroke={LINE} strokeOpacity={0.4} /><path d="M472 26 V84" stroke={LINE} strokeOpacity={0.4} strokeDasharray="3 4" />
        <path d={`${line(flow)} V84 H410 Z`} fill={WATER} fillOpacity={0.18} /><path d={line(flow)} fill="none" stroke={WATER} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <Live c={c} as="path" fill="none" stroke={GREEN} strokeWidth={3} strokeLinecap="round" strokeDasharray="5 6" f={(u) => ({ d: drawn(ahead, KNOWN(u)), opacity: fade(KNOWN(u) * 4) })} />
      </Board>
      <Feed c={c} way={hop([at(O, 48, 80)[0], at(O, 48, 80)[1] - 54], [396, 60], 40)} on={SENSE} speed={12} />
      <Feed c={c} way={hop([440, 104], [officer[0] + 8, officer[1] - 50], 10)} on={(u) => pulse(u, 0.6, 0.64, 0.78, 0.82)} speed={14} />
    </Real>
  );
};

// ----------------------------------------------------------------- estate

const PALMS = Array.from({ length: 24 }, (_, i) => ({ c: i % 6, r: Math.floor(i / 6) }));
const WEAK = (q: { c: number; r: number }) => q.r >= 2 && q.c >= 2 && q.c <= 3;
const palmAt = (q: { c: number; r: number }): [number, number] => [24 + q.c * 44, 26 + q.r * 52];
const across = (u: number): Pose => ({ p: [mix(-90, 380, (u - 0.02) / 0.36), 96, 104], heading: 0.06 * Math.sin(u * 40), cruise: 1 });
/** Fed palms turn green again, the nearest first. */
const fed = (u: number, q: { c: number; r: number }) => pulse(u, 0.84 + (q.c - 2) * 0.01, 0.92, 0.975, 1);
const EstateArt: Art = ({ c, uid }) => {
  const craft = Vtol({ clock: c, o: O, pose: across, spin: (u) => u * 900 });
  const aloft = (u: number) => pulse(u, 0.02, 0.06, 0.33, 0.38);
  const walk = (u: number): [number, number] => [134, mix(208, 158, ramp(u, 0.68, 0.79) - ramp(u, 0.9, 0.985))];
  const load = (u: number) => 1 - ramp(u, 0.795, 0.815);
  const sow = (u: number) => pulse(u, 0.81, 0.825, 0.88, 0.9);
  return (
    <Real uid={uid}>
      <PalmStock uid={uid} />
      <Plot o={O} w={W} d={D} h={18} top="#6C8746" tones={["#4F6B30", "#8DA957", "#AFC678", "#42592A"]} />
      <Ground o={O}>
        {/* Path for the harvest, and the bare circle that is kept clean around every palm. */}
        <path d="M0 104 H270" stroke="#A98A5B" strokeWidth={11} /><path d="M0 101 H270 M0 107 H270" stroke="#8A6C43" strokeWidth={2} strokeDasharray="14 3 6 4" /><path d="M134 130 V210" stroke="#A98A5B" strokeOpacity={0.55} strokeWidth={9} />
        {PALMS.map((q) => { const [x, y] = palmAt(q); return <circle key={`${q.c}${q.r}`} cx={x} cy={y} r={15} fill="#9A7A4E" fillOpacity={0.75} />; })}
        <Grain x={2} y={2} w={266} d={206} n={120} tones={["#3F5527", "#C2D389"]} seed={41} />
        {PALMS.map((q) => { const [x, y] = palmAt(q); return <Live key={`${q.c}${q.r}`} c={c} as="rect" x={x - 20} y={y - 23} width={40} height={46} rx={4} fill={WEAK(q) ? "#F2B93B" : MINT} f={(u) => ({ opacity: fade((WEAK(q) ? 0.72 : 0.3) * pulse(u, 0.37 + q.c * 0.02, 0.43 + q.c * 0.02, WEAK(q) ? 0.86 : 0.93, 0.97)) })} />; })}
      </Ground>
      {[50, 154].map((y) => [30, 118, 206].map((x) => <FrondPile key={`${x}${y}`} o={O} x={x} y={y} w={34} />))}
      <Live c={c} f={(u) => ({ opacity: fade(aloft(u)) })}>{craft.shade}</Live>
      {PALMS.map((q, i) => (
        <g key={`${q.c}${q.r}`}>
          {i === 21 && <>
            {([[152, 200], [160, 190], [166, 203]] as const).map(([x, y]) => <g key={x} transform={put(at(O, x, y), 0.42)}><Sack /></g>)}
            <Live c={c} f={(u) => ({ transform: put(at(O, ...walk(u)), 0.84), opacity: fade(pulse(u, 0.67, 0.7, 0.96, 0.99)) })}>
              <Farmer c={c} swing={stride((u) => walk(u)[1] * 1.5)} arms={false} />
              <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.67, 0.68) * (1 - ramp(u, 0.89, 0.92))), transform: put([mix(0, 16, 1 - load(u)), mix(-13, 2, 1 - load(u))], 0.5) })}><Sack /></Live>
              <RealArm c={c} from={() => [-6, -32]} to={(u) => mixPt(mixPt([-9, -15], [-8, -19], load(u)), [-17, -27 + 7 * wave(u, 60)], sow(u))} />
              <RealArm c={c} from={() => [6, -32]} to={(u) => mixPt(mixPt([9, -15], [8, -19], load(u)), [17, -27 - 7 * wave(u, 60)], sow(u))} bend={-1} />
            </Live>
          </>}
          <Palm uid={uid} p={at(O, ...palmAt(q))} s={0.96 + rnd(i) * 0.12} i={i} over={WEAK(q) && <Live c={c} f={(u) => ({ opacity: fade(1 - fed(u, q)) })}><PalmUse uid={uid} kind="weak" /></Live>} />
        </g>
      ))}
      {/* Fertiliser lands at the foot of the weak palms. */}
      {Array.from({ length: 40 }, (_, i) => <Live key={i} c={c} as="circle" r={1.3} fill="#F2F4EE" f={(u) => { const s = 0.81 + (i % 10) * 0.007; const f = clamp((u - s) / 0.022); const a = at(O, 134, 158, 22); const g = rnd(i + 30) * Math.PI * 2; const b = at(O, 112 + (i % 2) * 44 + Math.cos(g) * 13, 130 + (Math.floor(i / 2) % 2) * 52 + Math.sin(g) * 13); return { cx: r1(mix(a[0], b[0], f)), cy: r1(mix(a[1], b[1], f) - 12 * Math.sin(f * Math.PI)), opacity: fade(pulse(u, s, s + 0.004, 0.93, 0.96)) }; }} />)}
      <Tufts o={O} spots={fringe(W, D, 44, 17)} />
      <FieldPost p={at(O, 262, 204)} h={44} /><Signal c={c} p={at(O, 262, 204, 4)} />
      <Live c={c} f={(u) => ({ opacity: fade(aloft(u)) })}>
        <Live c={c} as="polygon" fill="#D6FFF0" fillOpacity={0.2} f={(u) => { const { p: [x, , z] } = across(u); return { points: poly([at(O, x, 96, z - 4), at(O, x, 2), at(O, x, 206)]), opacity: fade(pulse(x, -4, 12, 258, 274)) }; }} />{craft.craft}
      </Live>
      <Board c={c} x={420} y={14} w={124} h={92}>
        {["N", "P", "K"].map((n, k) => <g key={n}><text x={434} y={41 + k * 23} fontSize={13} fontWeight={600} fill="#FFFFFF">{n}</text><rect x={454} y={32 + k * 23} width={76} height={9} rx={4.500} fill="#FFFFFF" fillOpacity={0.16} /><Live c={c} as="rect" x={454} y={32 + k * 23} height={9} rx={4.500} f={(u) => ({ width: r1(76 * (0.06 + [0.72, 0.34, 0.6][k] * pulse(u, 0.4 + k * 0.05, 0.5 + k * 0.05, 0.94, 0.985) + [0, 0.4, 0][k] * pulse(u, 0.83, 0.9, 0.94, 0.985))), fill: k === 1 && u < 0.87 ? DRY : MINT })} /></g>)}
      </Board>
      <Feed c={c} way={hop([at(O, 262, 204)[0], at(O, 262, 204)[1] - 54], [484, 110], 0)} on={(u) => pulse(u, 0.24, 0.28, 0.44, 0.48)} speed={14} />
    </Real>
  );
};

// -------------------------------------------------------------------- uav

const G: Pt = [250, 196];
const [GW, GD] = [190, 130];
const MAP = Array.from({ length: 70 }, (_, i) => ({ c: i % 10, r: Math.floor(i / 10) })).map((q) => ({ ...q, v: 0.5 + 0.32 * Math.sin(q.c * 0.75 + 0.4) * Math.cos(q.r * 0.8) + 0.16 * Math.sin(q.c * 1.9 + q.r) }));
const SHADE = (v: number) => ["#EBC063", "#B9D86B", "#6BDB8F", "#2FBF93", "#14919B"][Math.min(4, Math.floor(v * 5))];
const DOSE = (v: number) => (v < 0.4 ? DRY : v < 0.66 ? MINT : "#0B7A85");
const SPOT: [number, number] = [18, 92];
const circuit = (u: number): Pose => {
  const a = (u - 0.02) / 0.34;
  const t = ramp(a, 0.4, 0.6);
  return { p: [mix(-50, GW + 10, a / 0.4 > 1 ? 1 : a / 0.4) + 16 * Math.sin(t * Math.PI) - (a > 0.6 ? ((a - 0.6) / 0.4) * (GW + 90) : 0), mix(32, 98, t), 128], heading: t * Math.PI, cruise: 1 };
};
const lift = (u: number, z: number, k: number) => z * pulse(u, 0.37 + k * 0.08, 0.5 + k * 0.08, 0.95, 0.995);
/** The crew reads three points while the aircraft is up, and later goes to the spot the map shows. */
const READ: [number, number][] = [[166, 92], [116, 104], [72, 112]];
const crew = (u: number): [number, number] => {
  if (u > 0.965) return [184, 84];
  const way: [number, number][] = [[184, 84], ...READ, [SPOT[0] + 9, SPOT[1] + 2]];
  const legs = [[0.02, 0.07], [0.1, 0.17], [0.2, 0.27], [0.74, 0.85]];
  return legs.reduce<[number, number]>((p, [a, b], k) => { const f = ramp(u, a, b); return [mix(p[0], way[k + 1][0], f), mix(p[1], way[k + 1][1], f)]; }, way[0]);
};
const UavArt: Art = ({ c, uid }) => {
  const craft = Vtol({ clock: c, o: G, pose: circuit, spin: (u) => u * 900 });
  const aloft = (u: number) => pulse(u, 0.02, 0.06, 0.33, 0.37);
  const layer = (z: number, k: number, tone: (v: number) => string) => (
    <Live c={c} f={(u) => ({ transform: put([0, -lift(u, z, k)]), opacity: fade(pulse(u, 0.37 + k * 0.08, 0.41 + k * 0.08, 0.95, 0.99)) })}>
      <polygon points={poly([at(G, 0, 0, -4), at(G, GW, 0, -4), at(G, GW, GD, -4), at(G, 0, GD, -4)])} fill="#021A20" fillOpacity={0.3} />
      <Ground o={G}>{MAP.map((q) => <rect key={`${q.c}${q.r}`} x={q.c * 19 + 0.5} y={q.r * 18.57 + 0.5} width={18} height={17.600} fill={tone(q.v)} fillOpacity={0.92} />)}<rect width={GW} height={GD} fill="none" stroke="#FFFFFF" strokeWidth={2.400} /></Ground>
    </Live>
  );
  return (
    <Real uid={uid}>
      <Plot o={G} w={GW} d={GD} h={17} top="#708A48" tones={["#52702F", "#90AE5A", "#B0C77A", "#435C29"]} /><FarmLand c={c} o={G} />
      {[[3, 62, 0.75], [84, 4, 0.7], [187, 3, 0.8], [3, 127, 0.75], [136, 46, 0.6]].map(([x, y, s]) => <RealTree key={`${x}${y}`} at={at(G, x, y)} s={s} />)}
      <Tufts o={G} spots={fringe(GW, GD, 30, 19)} /><Station p={at(G, 108, 50)} s={0.62} />
      <Live c={c} f={(u) => ({ opacity: fade(aloft(u) * pulse(circuit(u).p[0], -22, 8, GW - 8, GW + 12)) })}>{craft.shade}</Live>
      {/* Readings on the ground teach the picture what its colours mean. */}
      {READ.map(([x, y], k) => { const a = [0.07, 0.17, 0.27][k]; const p = at(G, x - 5, y + 2); return <Live key={x} c={c} f={(u) => ({ opacity: fade(pulse(u, a, a + 0.015, 0.94, 0.965)), transform: put([p[0], p[1] - 8 * (1 - ramp(u, a, a + 0.025))]) })}><ellipse rx={3} ry={1.300} fill="#01090C" fillOpacity={0.4} /><path d="M0 0 V-19" stroke="#F4FAF7" strokeWidth={1.500} strokeLinecap="round" /><path d="M0.500 -19 Q5 -20.500 11 -16.500 Q6 -14 0.500 -12 Z" fill={WARN} /><path d="M0.500 -15 Q6 -15 11 -16.500 Q6 -14 0.500 -12 Z" fill="#B9583A" /></Live>; })}
      <Signal c={c} p={at(G, SPOT[0], SPOT[1])} on={ACT} r={30} color="#FFFFFF" />
      <Live c={c} f={(u) => ({ transform: put(at(G, ...crew(u)), 0.72), opacity: fade(1 - pulse(u, 0.945, 0.96, 0.97, 0.99)) })}><Surveyor c={c} swing={stride((u) => crew(u)[0] * 1.3)} /></Live>
      <Live c={c} f={(u) => ({ opacity: fade(aloft(u)) })}>
        <Live c={c} as="polygon" fill="#D6FFF0" fillOpacity={0.26} f={(u) => { const { p: [x, y, z] } = circuit(u); return { points: poly([at(G, x, y, z - 4), at(G, x, y - 32), at(G, x, y + 32)]), opacity: fade(pulse(x, -6, 8, GW - 8, GW + 6)) }; }} />{craft.craft}
      </Live>
      {/* One flight becomes a crop map, and the crop map a dose per zone. */}
      <Live c={c} as="path" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.500} strokeDasharray="3 5" f={(u) => ({ d: [[0, GD], [GW, GD], [GW, 0]].map(([x, y]) => line([at(G, x, y), at(G, x, y, Math.max(lift(u, 78, 0), lift(u, 150, 1)))])).join(" "), opacity: fade(KNOWN(u)) })} />
      {layer(78, 0, SHADE)}{layer(150, 1, DOSE)}
      <Live c={c} f={(u) => { const a = at(G, SPOT[0], SPOT[1], 150); return { transform: put([a[0], a[1] - 3 - 3 * Math.abs(wave(u, 6))]), opacity: fade(ACT(u)) }; }}><path d="M0 0 C-5 -8 -11 -12 -11 -20 A11 11 0 1 1 11 -20 C11 -12 5 -8 0 0 Z" fill="#FFFFFF" /><circle cy={-20} r={4.600} fill={WARN} /></Live>
    </Real>
  );
};

// ----------------------------------------------------------------- indoor

const R: Pt = [242, 146];
const [RW, RD, RH] = [262, 176, 118];
const TIERS = [8, 46, 84];
const LED = (u: number) => 0.5 + 0.5 * pulse(u, 0.7, 0.78, 0.94, 0.99);
const BENCH: Pt = [188, 116];
/** The grower sets the leads, steps back while the signal is read, then looks at the rack once the light changes. */
const grower = (u: number): Pt => { const a = ramp(u, 0.3, 0.38) * (1 - ramp(u, 0.95, 0.999)); const b = ramp(u, 0.72, 0.82) * (1 - ramp(u, 0.95, 0.999)); return [mix(mix(140, 118, a), 96, b), mix(mix(122, 130, a), 92, b)]; };
const IndoorArt: Art = ({ c, uid }) => {
  const plant = at(R, BENCH[0], BENCH[1], 34);
  const fan = at(R, 0, 128, 84);
  const beat = (f: number, u: number) => { const s = (f * 3 + u * 10) % 1; return s < 0.12 ? -14 * Math.sin((s / 0.12) * Math.PI) : s < 0.22 ? 7 * Math.sin(((s - 0.12) / 0.1) * Math.PI) : 1.4 * Math.sin(f * 40); };
  const side = (x: number, y: number, z: number, w: number, h: number) => poly([at(R, x, y, z), at(R, x + w, y, z), at(R, x + w, y, z + h), at(R, x, y, z + h)]);
  const post = (x: number, y: number) => <Box at={R} x={x} y={y} w={4} d={4} h={118} top="#FFFFFF" left="#C7D3D0" right="#7F9691" />;
  const lead = (d: string, tone: string) => <><path d={d} stroke="#0A1519" strokeWidth={2.400} fill="none" strokeLinecap="round" /><path d={d} stroke={tone} strokeWidth={1.300} fill="none" strokeLinecap="round" /></>;
  return (
    <Real uid={uid}>
      <SaladStock uid={uid} big />
      <defs><linearGradient id={`wall${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#D3DFDE" /><stop offset="1" stopColor="#93ABA9" /></linearGradient><linearGradient id={`dim${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#A3B7B5" /><stop offset="1" stopColor="#647F7D" /></linearGradient><linearGradient id={`led${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#FFA9E4" stopOpacity={0.95} /><stop offset="1" stopColor="#FFB9E9" stopOpacity={0.12} /></linearGradient></defs>
      {/* Clean room: sealed floor, insulated wall panels, an extraction fan. */}
      <Slab o={R} w={RW} d={RD} h={12} top="#CBD5D2" left="#9DB1AC" right="#6F8782" />
      <Ground o={R}><rect width={RW} height={RD} fill={`url(#lit${uid})`} /><path d={`M0 ${RD / 2} H${RW} M${RW / 2} 0 V${RD}`} stroke="#A9BAB6" strokeWidth={0.8} /><rect x={22} y={10} width={176} height={52} fill="#F58BD0" fillOpacity={0.22} /><path d="M84 176 V72 H262" stroke="#E8C86A" strokeWidth={2} fill="none" strokeDasharray="10 5" /></Ground>
      <polygon points={poly([at(R, 0, 0), at(R, RW, 0), at(R, RW, 0, RH), at(R, 0, 0, RH)])} fill={`url(#wall${uid})`} /><polygon points={poly([at(R, 0, 0), at(R, 0, RD), at(R, 0, RD, RH), at(R, 0, 0, RH)])} fill={`url(#dim${uid})`} />
      <path d={[44, 88, 132, 176, 220].map((x) => line([at(R, x, 0), at(R, x, 0, RH)])).join("") + [44, 88, 132].map((y) => line([at(R, 0, y), at(R, 0, y, RH)])).join("")} stroke="#7F9691" strokeOpacity={0.6} strokeWidth={0.8} /><path d={line([at(R, 0, RD, 3), at(R, 0, 0, 3), at(R, RW, 0, 3)])} stroke="#6F8782" strokeWidth={4} fill="none" strokeLinejoin="round" />
      <path d={line([at(R, 0, RD, RH), at(R, 0, 0, RH), at(R, RW, 0, RH)])} fill="none" stroke="#7F9691" strokeWidth={5} strokeLinejoin="round" /><path d={line([at(R, 0, RD, RH + 1), at(R, 0, 0, RH + 1), at(R, RW, 0, RH + 1)])} fill="none" stroke="#FFFFFF" strokeWidth={2.400} strokeLinejoin="round" />
      <g transform={`matrix(-0.866 0.46 0 1 ${fan[0]} ${fan[1]})`}><rect x={-25} y={-25} width={50} height={50} rx={3} fill="#E7EEEC" stroke="#7F9691" strokeWidth={1} /><circle r={21} fill="#10181B" /><Live c={c} f={(u) => ({ transform: `rotate(${r1((u * 360 * 24) % 360)})` })}>{[0, 72, 144, 216, 288].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0 0 Q2 -14 12 -16 Q13 -6 0 0 Z" fill="#9DB1AC" /><path d="M0 0 Q2 -14 12 -16" stroke="#EAF2F0" strokeWidth={0.9} fill="none" /></g>)}</Live>{[6, 11, 16, 21].map((q) => <circle key={q} r={q} fill="none" stroke="#DCE6E3" strokeWidth={0.9} />)}<path d="M-21 0 H21 M0 -21 V21" stroke="#DCE6E3" strokeWidth={0.9} /><circle r={4} fill="#EAF2F0" /></g>
      {[0, 1, 2].map((k) => <Live key={k} c={c} as="path" fill="none" stroke="#FFFFFF" strokeWidth={1.600} strokeLinecap="round" f={(u) => { const f = (u * 9 + k / 3) % 1; const [x, y] = at(R, 20 + f * 60, 112 + k * 16, 78); return { d: `M${r1(x)} ${r1(y)} q7 -3 12 4 t12 5`, opacity: fade(0.7 * Math.sin(f * Math.PI)) }; }} />)}

      {/* Steel growing rack: white trays, lettuce in two rows, LED strips under every shelf. */}
      {post(28, 14)}{post(188, 14)}
      {TIERS.map((z, k) => (
        <g key={z}>
          <Box at={R} x={28} y={14} z={z} w={164} d={42} h={8} top="#F7FBFA" left="#DCE6E3" right="#9DB1AC" /><polygon points={poly([at(R, 31, 17, z + 8), at(R, 189, 17, z + 8), at(R, 189, 53, z + 8), at(R, 31, 53, z + 8)])} fill="#C2D0CE" /><polygon points={side(28, 56, z, 164, 1.800)} fill="#7F9691" /><polygon points={side(92, 56, z + 2.600, 26, 4)} fill="#35564F" />
          <Still>{[26, 44].map((y) => [40, 62, 84, 106, 128, 150, 172].map((x, i) => <Salad key={`${x}${y}`} uid={uid} p={at(R, x + (y > 30 ? 6 : 0), y, z + 8)} s={0.82} i={i + k + y} red={k === 1} />))}</Still>
          <Live c={c} as="polygon" points={side(32, 54, z + 8, 156, 27)} fill={`url(#led${uid})`} f={(u) => ({ opacity: fade(LED(u) * 0.66) })} />
          <Box at={R} x={28} y={14} z={z + 35} w={164} d={42} h={2.500} top="#DCE6E3" left="#EEF4F3" right="#9DB1AC" /><path d={line([at(R, 32, 54, z + 34), at(R, 188, 54, z + 34)])} stroke="#C77FB0" strokeWidth={3} strokeLinecap="round" /><Live c={c} as="path" d={line([at(R, 32, 54, z + 34), at(R, 188, 54, z + 34)])} stroke="#FFF3FC" strokeWidth={2.400} strokeLinecap="round" f={(u) => ({ opacity: fade(LED(u)) })} />
        </g>
      ))}
      {post(28, 52)}{post(188, 52)}

      {/* Nutrient tank with its pump and the pipe to the rack. */}
      {(() => { const [x, y] = at(R, 232, 30); return <g transform={`translate(${x} ${y})`}><ellipse cx={3} cy={1} rx={27} ry={11} fill={`url(#shade${uid})`} /><path d="M-19 -48 V0 A19 8 0 0 0 19 0 V-48 Z" fill={`url(#tank${uid})`} />{[-12, -25, -38].map((q) => <path key={q} d={`M-19 ${q} A19 8 0 0 0 19 ${q}`} stroke="#05323C" strokeOpacity={0.5} strokeWidth={1} fill="none" />)}<ellipse cy={-48} rx={19} ry={8} fill="#2BA6AE" /><ellipse cy={-50} rx={8} ry={3.200} fill="#0B5765" /><path d="M-8 -53 V-50 A8 3.200 0 0 0 8 -50 V-53 Z" fill="#0B5765" /><ellipse cy={-53} rx={8} ry={3.200} fill="#7FDBDD" /><path d="M9 -38 V-10" stroke="#DFFCFF" strokeWidth={3} strokeLinecap="round" strokeOpacity={0.75} /></g>; })()}
      {(() => { const pipe = line([at(R, 216, 42, 8), at(R, 206, 42, 8), at(R, 206, 42, 96), at(R, 192, 42, 96)]); return <><path d={pipe} stroke="#5F7772" strokeWidth={4.400} fill="none" strokeLinejoin="round" /><path d={pipe} stroke="#EAF2F0" strokeWidth={2.600} fill="none" strokeLinejoin="round" /><path className="academy-spray" d={pipe} stroke={WATER} strokeWidth={1.600} strokeDasharray="5 12" fill="none" strokeLinejoin="round" /></>; })()}

      {/* One plant on the bench tells how it feels: leaf electrodes on wires to a small amplifier. */}
      <ellipse cx={at(R, BENCH[0], BENCH[1])[0]} cy={at(R, BENCH[0], BENCH[1])[1] + 4} rx={54} ry={25} fill={`url(#shade${uid})`} />
      {[[160, 90], [214, 90], [160, 140], [214, 140]].map(([x, y]) => <Box key={`${x}${y}`} at={R} x={x} y={y} w={3} d={3} h={29} top="#FFFFFF" left="#C7D3D0" right="#7F9691" />)}
      <Box at={R} x={157} y={87} z={9} w={63} d={59} h={2} top="#A9BAB6" left="#DCE6E3" right="#7F9691" /><Box at={R} x={155} y={85} z={28} w={67} d={63} h={5} top="#F0F5F4" left="#DCE6E3" right="#8CA19C" />
      <g transform={put(at(R, 212, 102, 33))}><path d="M-9 0 L0 5 L9 0 V-8 L0 -13 L-9 -8 Z" fill="#22343A" /><path d="M-9 -8 L0 -3 L9 -8 L0 -13 Z" fill="#4A5F64" /><Live c={c} as="circle" cx={-4.500} cy={-1} r={1.500} fill={GREEN} f={(u) => ({ opacity: fade(0.35 + 0.65 * Math.max(SENSE(u), MODEL(u))) })} /></g>
      <g transform={put(plant)}><ellipse cx={3} cy={3} rx={25} ry={10} fill={`url(#shade${uid})`} /><path d="M-17 -15 L-13 3 Q0 9 13 3 L17 -15 Z" fill={`url(#shell${uid})`} stroke="#8CA19C" strokeWidth={0.5} /><ellipse cy={-15} rx={17} ry={6} fill="#F7FBFA" stroke="#8CA19C" strokeWidth={0.5} /><ellipse cy={-14.700} rx={14.500} ry={4.600} fill="#5A4531" /></g>
      <Still><use href={`#large${uid}`} transform={put([plant[0], plant[1] - 14], 2.2)} /></Still>
      {lead(`M${plant[0] + 21} ${plant[1] - 27} q22 -6 15 22`, MINT)}{lead(`M${plant[0] - 20} ${plant[1] - 28} q-16 20 6 38 q24 10 44 -8`, DRY)}
      {[[21, -27, MINT], [-20, -28, DRY]].map(([x, y, tone]) => <g key={x} transform={put([plant[0] + Number(x), plant[1] + Number(y)])}><rect x={-3.200} y={-2.400} width={6.400} height={4.800} rx={1.200} fill="#EAF2F0" stroke="#33474B" strokeWidth={0.6} /><circle r={1.300} fill={String(tone)} /></g>)}
      <Signal c={c} p={[plant[0], plant[1] - 24]} r={38} />
      {/* A small mist maker on the bench starts when the plant needs it. */}
      {(() => { const [x, y] = at(R, 170, 140, 33); return <>
        <g transform={put([x, y])}><ellipse cx={2} cy={2} rx={12} ry={5} fill={`url(#shade${uid})`} /><path d="M-8 0 V-11 Q-8 -15 0 -15 Q8 -15 8 -11 V0 A8 3.400 0 0 1 -8 0 Z" fill={`url(#shell${uid})`} stroke="#6F8782" strokeWidth={0.6} /><path d="M-8 -4 A8 3.400 0 0 0 8 -4" stroke="#14919B" strokeWidth={1.500} fill="none" /><path d="M-2.500 -14 L-1.500 -19 H3.500 L2.500 -14 Z" fill="#33474B" /><Live c={c} as="circle" cx={4} cy={-8} r={1.300} fill={GREEN} f={(u) => ({ opacity: fade(0.2 + ACT(u)) })} /></g>
        <Fog c={c} n={14} size={11} on={(u) => 1.3 * ACT(u)} place={(i, f) => [x + 1 + f * (14 + (i % 5) * 9), y - 20 - Math.sin(f * 2.2) * (16 + (i % 4) * 5)]} />
        {Array.from({ length: 16 }, (_, i) => <Live key={i} c={c} as="circle" r={1.100} fill="#E9FDFF" stroke="#2BA6AE" strokeWidth={0.4} f={(u) => { const f = (u * 18 + i * 0.618) % 1; return { cx: r1(x + 1 + f * (12 + (i % 6) * 9)), cy: r1(y - 20 - Math.sin(f * 2.4) * (14 + (i % 5) * 5)), opacity: fade(ACT(u) * Math.min(f, 1 - f) * 6) }; }} />)}
      </>; })()}
      <Live c={c} f={(u) => ({ transform: put(at(R, ...grower(u)), 0.98) })}>
        <Grower c={c} swing={stride((u) => grower(u)[0] * 1.2 + grower(u)[1] * 0.4)}>
          <Live c={c} f={(u) => ({ transform: put(mixPt([9, -25], [7, -23], SENSE(u))) })}><path d="M-7 4 L-5 -4.500 H8 L6 4 Z" fill="#14252B" stroke="#DDE8E4" strokeWidth={0.7} /><Live c={c} as="path" d="M-5 2.600 L-3.600 -3.100 H6.200 L4.800 2.600 Z" f={(u) => ({ fill: u > 0.66 && u < 0.97 ? GREEN : "#2FAE8C" })} /></Live>
          <RealArm c={c} from={() => [-6, -32]} to={() => [2, -22]} bend={1} shirt={OVERALL} /><RealArm c={c} from={() => [6, -32]} to={(u) => mixPt([14, -23], [20, -30], SENSE(u) * (0.7 + 0.3 * Math.abs(wave(u, 8))))} bend={-1} shirt={OVERALL} />
        </Grower>
      </Live>

      <Board c={c} x={404} y={12} w={142} h={84}>
        <path d="M418 54 H532" stroke={LINE} strokeOpacity={0.3} />
        <Live c={c} as="path" fill="none" stroke={GREEN} strokeWidth={2.600} strokeLinejoin="round" strokeLinecap="round" f={(u) => ({ d: line(curve(56, (f) => [418 + f * 114, 52 + beat(f, u)])), opacity: fade(0.45 + 0.55 * Math.max(MODEL(u), ACT(u))) })} />
        {[0, 1, 2].map((k) => <Live key={k} c={c} as="rect" x={418 + k * 40} y={78} width={34} height={6} rx={3} fill={MINT} f={(u) => ({ opacity: fade(0.2 + 0.8 * pulse(u, 0.42 + k * 0.07, 0.47 + k * 0.07, 0.94, 0.985)) })} />)}
      </Board>
      <Feed c={c} way={hop([plant[0] + 38, plant[1] - 20], [474, 100], 0)} on={SENSE} speed={12} />
    </Real>
  );
};

// ------------------------------------------------------- agro-informatics

const HUB: Pt = [280, 208];
const ISLES: Pt[] = [[108, 46], [452, 46], [108, 234], [452, 234]];
const edge: Pt[] = [[172, 104], [388, 104], [172, 262], [388, 262]];
const InformaticsArt: Art = ({ c, uid }) => {
  const [A, B, C, E] = ISLES;
  const grass = ["#3F7A35", "#6FA64C", "#A5CB6B"];
  const way = (k: number) => (f: number): Pt => { const [p, g] = [edge[k], 1 - f]; return [g * g * p[0] + 2 * g * f * mix(p[0], HUB[0], 0.5) + f * f * HUB[0], g * g * p[1] + 2 * g * f * (mix(p[1], HUB[1], 0.5) + 16) + f * f * HUB[1]]; };
  const yard = (o: Pt) => <><Plot o={o} w={86} d={86} h={11} top="#5C9443" tones={grass} /><Tufts o={o} spots={fringe(86, 86, 18, o[0])} /></>;
  const [cook, pick, rack] = [at(E, 53, 76), at(A, 50, 72), (z: number) => at(C, 12, 59, z)];
  const [cx, cy] = HUB;
  return (
    <Real uid={uid}>
      <CoffeeStock uid={uid} /><SaladStock uid={uid} />
      <Still>
        <ellipse cx={cx} cy={cy + 40} rx={112} ry={54} fill={`url(#shade${uid})`} />
        {edge.map((_, k) => { const d = line(curve(14, way(k))); return <g key={k} fill="none" strokeLinecap="round"><path d={d} stroke="#06191F" strokeOpacity={0.5} strokeWidth={10} transform="translate(0 4)" /><path d={d} stroke="#1B6F7B" strokeWidth={9} /><path d={d} stroke="#54B4BC" strokeWidth={3} transform="translate(0 -2)" /></g>; })}
        {/* Coffee garden. */}
        {yard(A)}<Ground o={A}><rect x={5} y={5} width={76} height={54} rx={6} fill="#6B4A2E" fillOpacity={0.7} /></Ground>
        {[[14, 12], [42, 12], [70, 12], [14, 36], [42, 36], [70, 36], [14, 60]].map(([x, y], i) => <Coffee key={`${x}${y}`} uid={uid} p={at(A, x, y)} s={0.95} i={i} />)}
        {/* Cooperative. */}
        {yard(B)}<House o={B} x={12} y={10} w={58} d={40} h={29} rise={21}><Door o={B} x={33} y={50} w={15} h={22} open /><Pane o={B} x={17} y={50} z={9} w={10} h={11} /><Pane o={B} x={54} y={50} z={9} w={10} h={11} /></House>
        {[[72, 62], [76, 74]].map(([x, y]) => <g key={y} transform={put(at(B, x, y), 0.8)}><Jute /></g>)}
        {/* Plant factory with a wide window on the racks. */}
        {yard(C)}<Box at={C} x={10} y={12} w={66} d={46} h={44} top="#E4ECEA" left="#D3DFDC" right="#8FA39E" /><path d={[26, 43, 60].map((x) => line([at(C, x, 58), at(C, x, 58, 44)])).join("") + [24, 41].map((y) => line([at(C, 76, y), at(C, 76, y, 44)])).join("")} stroke="#7C918C" strokeOpacity={0.6} strokeWidth={0.8} /><path d={line([at(C, 10, 58, 44), at(C, 76, 58, 44), at(C, 76, 12, 44)])} stroke="#FFFFFF" strokeWidth={1.600} fill="none" />
        <Face o={rack(39)}><rect width={62} height={35} fill="#15252B" stroke="#7C918C" strokeWidth={1.400} /></Face>
      </Still>
      <Live c={c} f={(u) => ({ opacity: fade(0.45 + 0.45 * ACT(u)) })}><Face o={rack(39)}><rect x={1} y={1} width={60} height={33} fill="#E77FC4" fillOpacity={0.75} /></Face></Live>
      <Still>
        {[22, 6].map((z) => <g key={z}><Face o={rack(z + 15)}><rect x={2} width={58} height={1.500} fill="#FFE3F6" /><rect x={2} y={13.500} width={58} height={2} fill="#F4F8F7" /></Face>{[18, 30, 42, 54, 66].map((x, i) => <Salad key={x} uid={uid} p={at(C, x, 59, z + 1.500)} s={0.44} i={i} red={z > 10} />)}</g>)}
        <Face o={rack(39)}><path d="M4 35 L22 0 H30 L12 35 Z" fill="#FFFFFF" fillOpacity={0.14} /><path d="M31 0 V35" stroke="#C9D4D1" strokeWidth={1.400} /></Face>
        <Box at={C} x={46} y={20} z={44} w={20} d={17} h={9} top="#DDE6E3" left="#A9BBB6" right="#6D817C" /><Ground o={at(C, 46, 20, 53)}><circle cx={10} cy={8.500} r={6.500} fill="#22343A" /><path d="M10 2 V15 M3.500 8.500 H16.500 M5.400 3.900 L14.600 13.100 M14.600 3.900 L5.400 13.100" stroke="#8CA19C" strokeWidth={0.9} /></Ground>
        {/* Tofu workshop with a brick chimney. */}
        {yard(E)}<Box at={E} x={46} y={8} w={13} d={13} h={64} top="#2A1A14" left="#B4603F" right="#7E3A26" /><Face o={at(E, 46, 21, 64)}><Bricks w={13} h={64} /></Face><Side p={at(E, 59, 8, 64)}><Bricks w={13} h={64} dark={0.3} /></Side><Box at={E} x={45} y={7} z={61} w={15} d={15} h={3} top="#3A2A20" left="#C9B59A" right="#8C7A62" />
      </Still>
      <Fog c={c} n={9} size={10} on={(u) => 1.2 * (1 - 0.8 * ACT(u))} place={(i, f) => { const [x, y] = at(E, 52, 14, 66); return [x + f * 20 + 3 * Math.sin(f * 6 + i), y - f * 36]; }} />
      <Still><House o={E} x={10} y={22} w={58} d={32} h={27} rise={16} roof={["#B9583C", "#6A2C1E"]}><Door o={E} x={17} y={54} w={15} h={20} open /><Pane o={E} x={42} y={54} z={8} w={17} h={10} /></House></Still>
      <FieldPost p={at(E, 80, 80)} h={34} color={WARN} />

      {/* Somebody works at each place. */}
      <g transform={put(pick, 0.76)}><Farmer c={c} arms={false} /><path d="M6 -20 H19 L17 -11 H8 Z" fill="#A8783F" /><path d="M6.500 -17 H18.500 M7 -14 H18" stroke="#6E4E2A" strokeWidth={0.8} /><ellipse cx={12.500} cy={-20} rx={6.500} ry={2.200} fill="#C23A2C" /><RealArm c={c} bend={-1} from={() => [6, -33]} to={() => [9, -20]} /><RealArm c={c} from={() => [-6, -33]} to={(u) => mixPt([-15, -33], [7, -23], 0.5 - 0.5 * Math.cos(u * Math.PI * 2 * 5))} /></g>
      <g transform={put(at(B, 30, 72), 0.74)}><Surveyor c={c} hat={false} /></g><Folk c={c} p={at(B, 54, 72)} s={0.74} shirt="gold" hat />
      <g transform={put(at(C, 34, 76), 0.76)}><Grower c={c}><g transform="translate(0 -24)"><path d="M-7.500 3.500 L-6 -4 H6 L7.500 3.500 Z" fill="#14252B" stroke="#DDE8E4" strokeWidth={0.7} /><path d="M-5.800 2.300 L-4.800 -2.900 H4.800 L5.800 2.300 Z" fill="#2FAE8C" /></g><RealArm c={c} shirt={OVERALL} from={() => [-6, -32]} to={() => [-7, -22]} /><RealArm c={c} shirt={OVERALL} from={() => [6, -32]} to={() => [7, -22]} bend={-1} /></Grower></g>
      <g transform={put(cook, 0.76)}><Farmer c={c} hat={false} shirt={SHIRTS.sky} /><path d="M-5.500 -31 Q0 -29 5.500 -31 L6.500 -11 Q0 -9 -6.500 -11 Z" fill="#F4F1E4" /></g>
      {edge.map((_, k) => <g key={k}><Feed c={c} way={way(k)} on={SENSE} speed={12} /><Feed c={c} way={(f) => way(k)(1 - f)} on={ACT} speed={12} /></g>)}
      <Signal c={c} p={[pick[0] - 8, pick[1] - 22]} /><Signal c={c} p={[at(B, 30, 72)[0], at(B, 30, 72)[1] - 18]} /><Signal c={c} p={[at(C, 34, 76)[0], at(C, 34, 76)[1] - 18]} /><Signal c={c} p={at(E, 80, 80, 20)} />

      {/* One shared database in the middle. Its layers light up as records turn into answers. */}
      <path d={`M${cx - 76} ${cy + 12} V${cy + 21} A76 40 0 0 0 ${cx + 76} ${cy + 21} V${cy + 12} Z`} fill={`url(#concrete${uid})`} /><ellipse cx={cx} cy={cy + 12} rx={76} ry={40} fill="#DDE4E0" /><ellipse cx={cx} cy={cy + 12} rx={66} ry={34} fill="none" stroke="#8FA39E" strokeWidth={5} /><ellipse cx={cx + 6} cy={cy + 12} rx={56} ry={28} fill={`url(#shade${uid})`} />
      <Live c={c} as="path" fill="none" stroke="#1FB98D" strokeWidth={3.400} strokeLinecap="round" f={(u) => ({ d: line(curve(14, (f) => { const a = (u * 6 + f * 0.24) * Math.PI * 2; return [cx + 66 * Math.cos(a), cy + 12 + 34 * Math.sin(a)]; })), opacity: fade(0.35 + 0.65 * MODEL(u)) })} />
      {[0, 1, 2].map((k) => {
        const y = cy - k * 27;
        const on = (u: number) => pulse(u, 0.37 + k * 0.08, 0.43 + k * 0.08, 0.94, 0.985);
        const wall = `M${cx - 44} ${y - 16} V${y + 4} A44 22 0 0 0 ${cx + 44} ${y + 4} V${y - 16} Z`;
        const tone = [DRY, MINT, GREEN][k];
        return (
          <g key={k}>
            <path d={`M${cx - 41} ${y} V${y + 9} A41 20.500 0 0 0 ${cx + 41} ${y + 9} V${y} Z`} fill="#10262D" /><path d={wall} fill={`url(#metal${uid})`} /><Live c={c} as="path" d={wall} fill={tone} f={(u) => ({ opacity: fade(0.62 * on(u)) })} />
            <ellipse cx={cx} cy={y - 16} rx={44} ry={22} fill="#EDF3F1" /><Live c={c} as="ellipse" cx={cx} cy={y - 16} rx={44} ry={22} fill={tone} f={(u) => ({ opacity: fade(0.75 * on(u)) })} /><ellipse cx={cx} cy={y - 16} rx={37} ry={18} fill="none" stroke="#0B3A45" strokeOpacity={0.25} strokeWidth={1} /><path d={`M${cx - 43} ${y - 14} A44 22 0 0 0 ${cx + 43} ${y - 14}`} stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.200} fill="none" />
            <path d={`M${cx - 33} ${y + 0.500} Q${cx - 18} ${y + 7.500} ${cx + 2} ${y + 8.500} V${y + 17} Q${cx - 18} ${y + 16} ${cx - 33} ${y + 9} Z`} fill="#10262D" /><path d={Array.from({ length: 7 }, (_, i) => `M${r1(cx - 30 + i * 4.700)} ${r1(y + 4 + Math.sin((i / 7) * 1.500) * 7)} v4.500`).join("")} stroke="#5D6E6C" strokeWidth={1.500} />
            {[0, 1].map((i) => <Live key={i} c={c} as="circle" cx={cx + 16 + i * 9} cy={y + 11 - i * 2.600} r={2.400} fill={i ? "#FFFFFF" : GREEN} f={(u) => ({ opacity: fade(0.35 + 0.65 * (0.5 + 0.5 * wave(u, 12, k / 3 + i / 2)) * Math.max(on(u), SENSE(u))) })} />)}
          </g>
        );
      })}
      {/* Everybody gets the answer that concerns them. */}
      {ISLES.map(([x, y], k) => <Live key={k} c={c} f={(u) => { const f = ramp(u, 0.76 + k * 0.03, 0.81 + k * 0.03); return { transform: put([x + (k % 2 ? 54 : -54), y + 4 - 10 * (1 - f)], 0.6 + 0.4 * f), opacity: fade(f * (1 - ramp(u, 0.95, 0.985))) }; }}><path d="M-17 -14 H17 a6 6 0 0 1 6 6 V8 a6 6 0 0 1 -6 6 H4 L0 21 L-4 14 H-17 a6 6 0 0 1 -6 -6 V-8 a6 6 0 0 1 6 -6 Z" fill="#FFFFFF" /><Tick x={-9} y={0} r={7} /><path d="M4 -3 H16 M4 4 H12" stroke="#0B6477" strokeWidth={2.600} strokeLinecap="round" /></Live>)}
    </Real>
  );
};

export const OVERVIEW_ART: Record<string, Art> = {
  "open-field-technology": FieldArt,
  "irrigation-modernization": CanalArt,
  "smart-estate-technology": EstateArt,
  "smart-uav-technology": UavArt,
  "indoor-farming-technology": IndoorArt,
  "agro-informatics": InformaticsArt,
};
