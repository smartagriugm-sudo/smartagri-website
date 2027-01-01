import type { ReactNode } from "react";
import { at, Box, clamp, poly, r1, type Pt } from "./field-real-base";
import { Face, Ground, line, mix, mixPt, type Clock } from "./academy-scene";
import { Cut, Grain, rnd, Tufts, usePaint } from "./field-real";
import { fade, Live, put } from "./research-scene";

// Water works for the irrigation drawings: lined canals, sluice gates, paddies
// and gauges. Everything here belongs inside `Real`, which defines the paints.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Puts a drawing on the near right side of a solid: x runs to the lower left, y down. */
export const Side = ({ p, children }: { p: Pt; children: ReactNode }) => <g transform={`matrix(-0.866 0.46 0 1 ${p[0]} ${p[1]})`}>{children}</g>;
const GRASS = "#6F8F4A";
const BLADES = ["#55753A", "#8FB05E", "#A9C474", "#47642F"];

// ----------------------------------------------------------------- water

/** Small waves that travel along x with the current. `z` lifts them with the water level. */
export function Ripples({ c, o, x0, x1, y0, y1, z = () => 0, on = () => 1, n = 8, speed = 6, seed = 1 }: { c: Clock; o: Pt; x0: number; x1: number; y0: number; y1: number; z?: (u: number) => number; on?: (u: number) => number; n?: number; speed?: number; seed?: number }) {
  return (
    <Live c={c} f={(u) => ({ transform: put([0, -z(u)]), opacity: fade(on(u)) })}>
      <Ground o={o}>
        {range(n).map((k) => {
          const q = seed * 71 + k * 5;
          const y = r1(mix(y0, y1, (k + 0.3 + rnd(q) * 0.4) / n));
          const l = 7 + rnd(q + 1) * 9;
          const times = Math.max(1, Math.round(speed * (0.75 + rnd(q + 2) * 0.5)));
          return <Live key={k} c={c} as="path" d={`M0 0 q${r1(l / 4)} -1.3 ${r1(l / 2)} 0 t${r1(l / 2)} 0`} stroke={k % 3 ? "#E9FBF8" : "#0F5A63"} strokeOpacity={k % 3 ? 0.85 : 0.5} strokeWidth={k % 3 ? 0.9 : 1.2} strokeLinecap="round" fill="none"
            f={(u) => { const f = (u * times + rnd(q + 3)) % 1; return { transform: `translate(${r1(x0 + f * (x1 - x0 - l))} ${y})`, opacity: fade(Math.min(f, 1 - f) * 7) }; }} />;
        })}
      </Ground>
    </Live>
  );
}

/** White water below a gate: clumps that spread and fade as they drift off. */
export function Foam({ c, o, x, y0, y1, reach = 34, along = "x", z = () => 0, on, n = 12, speed = 18 }: { c: Clock; o: Pt; x: number; y0: number; y1: number; reach?: number; along?: "x" | "y"; z?: (u: number) => number; on: (u: number) => number; n?: number; speed?: number }) {
  return (
    <Live c={c} f={(u) => ({ transform: put([0, -z(u)]), opacity: fade(on(u)) })}>
      <Ground o={o}>
        {range(n).map((k) => { const [a, b] = [rnd(k * 3 + 5), rnd(k * 3 + 6)]; return <Live key={k} c={c} as="ellipse" fill="#FFFFFF" f={(u) => { const f = (u * speed + k / n) % 1; const [p, q] = [x + f * reach * (0.6 + a * 0.5), mix(y0, y1, 0.1 + b * 0.8)]; return { cx: r1(along === "x" ? p : q), cy: r1(along === "x" ? q : p), rx: r1(1.6 + f * 2.6), ry: r1(1 + f * 1.4), opacity: fade(0.85 * Math.min(1, f * 9) * (1 - f)) }; }} />; })}
      </Ground>
    </Live>
  );
}

/** Rings where raindrops meet the water. */
export function Drops({ c, o, x0, x1, y0, y1, z = () => 0, on, n = 9 }: { c: Clock; o: Pt; x0: number; x1: number; y0: number; y1: number; z?: (u: number) => number; on: (u: number) => number; n?: number }) {
  return <>{range(n).map((k) => { const p = at(o, mix(x0, x1, rnd(k * 2 + 40)), mix(y0, y1, rnd(k * 2 + 41))); return <Live key={k} c={c} as="ellipse" cx={p[0]} fill="none" stroke="#F0FFFD" strokeWidth={0.8} f={(u) => { const f = (u * 26 + k / n) % 1; return { cy: r1(p[1] - z(u)), rx: r1(0.6 + f * 5), ry: r1(0.3 + f * 2.5), opacity: fade(on(u) * (1 - f)) }; }} />; })}</>;
}

/** A lined canal level with the ground, seen from above; its water stands `dep` below the rim. `wet` fades the water in over the bed. */
export function Stream({ c, o, x0, x1, y0, y1, dep = 6, wet, end = 0, speed = 8, n = 9 }: { c: Clock; o: Pt; x0: number; x1: number; y0: number; y1: number; dep?: number; wet?: (u: number) => number; end?: number; speed?: number; n?: number }) {
  const paint = usePaint();
  const on = wet ?? (() => 1);
  const wall = [at(o, x0, y0), at(o, x1, y0), at(o, x1, y0, -dep), at(o, x0, y0, -dep)];
  return (
    <>
      <Ground o={o}>
        <rect x={x0} y={y0 - 4} width={x1 - x0} height={y1 - y0 + 8} fill="#CDD5CF" /><Grain x={x0} y={y0 - 4} w={x1 - x0} d={y1 - y0 + 8} n={Math.round((x1 - x0) / 3)} tones={["#A9B5AF", "#EEF2EE"]} seed={4} />
        <path d={range(Math.floor((x1 - x0) / 18)).map((i) => `M${x0 + 9 + i * 18} ${y0 - 4} v4 M${x0 + 9 + i * 18} ${y1} v4`).join("")} stroke="#8B9994" strokeWidth={0.8} />
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#5E5238" />
        <Live c={c} as="rect" x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={paint("pond")} f={(u) => ({ opacity: fade(on(u)) })} />
        <path d={`M${x0} ${y1 - 0.6} H${x1}`} stroke="#06333A" strokeOpacity={0.45} strokeWidth={1.6} />
      </Ground>
      <polygon points={poly(wall)} fill={paint("concrete")} /><path d={range(Math.floor((x1 - x0) / 18)).map((i) => line([at(o, x0 + 9 + i * 18, y0), at(o, x0 + 9 + i * 18, y0, -dep)])).join("")} stroke="#74837D" strokeWidth={0.7} />
      <path d={line([at(o, x0, y0, 0.6 - dep), at(o, x1, y0, 0.6 - dep)])} stroke="#4E6A55" strokeOpacity={0.75} strokeWidth={1.4} />
      {end > 0 && <>
        <polygon points={poly([at(o, x1, y0, -end), at(o, x1, y1, -end), at(o, x1, y1), at(o, x1, y0)])} fill="#4A3B26" />
        <Live c={c} as="polygon" points={poly([at(o, x1, y0, -dep), at(o, x1, y1, -dep), at(o, x1, y1, -end), at(o, x1, y0, -end)])} fill={paint("deep")} f={(u) => ({ opacity: fade(on(u)) })} />
        <path d={line([at(o, x1, y0), at(o, x1, y0, -end), at(o, x1, y1, -end), at(o, x1, y1)])} stroke="#C3CCC6" strokeWidth={2.4} strokeLinejoin="round" fill="none" />
      </>}
      <Ripples c={c} o={o} x0={x0 + 2} x1={x1 - 2} y0={y0 + dep + 1} y1={y1 - 1} on={on} n={n} speed={speed} seed={Math.round(x0) + 2} />
    </>
  );
}

// ----------------------------------------------------------------- canal

const [FAR, NEAR, BACK, SLOPE, BED] = [20, 50, 76, 8, -22];
/** Height of the water for a level from 0 (empty) to 1 (full). */
export const waterZ = (level: number) => BED + 19 * level;
const shore = (z: number): [number, number] => [FAR - (z * SLOPE) / -BED, NEAR + (z * SLOPE) / -BED];

/** A stretch of trapezoidal canal, cut open at its right end. `behind` stands between the far bank and the water, `gate` between the two reaches. */
export function CutCanal({ c, o, w, uid, up, down, split = w, h = 31, behind, gate, over, speed = 8 }: { c: Clock; o: Pt; w: number; uid: string; up: (u: number) => number; down?: (u: number) => number; split?: number; h?: number; behind?: ReactNode; gate?: ReactNode; over?: ReactNode; speed?: number }) {
  const paint = usePaint();
  const last = down ?? up;
  const [cx, cy] = at(o, w / 2, BACK / 2);
  const reach = (level: (u: number) => number, a: number, b: number, seed: number) => (
    <>
      <Live c={c} as="polygon" fill={paint("pond")} f={(u) => { const z = waterZ(level(u)); const [p, q] = shore(z); return { points: poly([at(o, a, p, z), at(o, b, p, z), at(o, b, q, z), at(o, a, q, z)]) }; }} />
      <Live c={c} as="polygon" fill="#0B4149" fillOpacity={0.28} f={(u) => { const z = waterZ(level(u)); const p = shore(z)[0]; return { points: poly([at(o, a, p, z), at(o, b, p, z), at(o, b, p + 5, z), at(o, a, p + 5, z)]) }; }} />
      <Live c={c} as="path" stroke="#E6FAF6" strokeOpacity={0.8} strokeWidth={0.9} fill="none" f={(u) => { const z = waterZ(level(u)); const p = shore(z)[0]; return { d: line([at(o, a, p, z), at(o, b, p, z)]) }; }} />
      <Ripples c={c} o={o} x0={a + 1} x1={b - 1} y0={27} y1={46} z={(u) => waterZ(level(u))} on={(u) => clamp(level(u) * 4)} n={8} speed={Math.max(2, Math.round(speed * 90 / (b - a)))} seed={seed} />
    </>
  );
  const joints = range(Math.floor(w / 17)).map((i) => 10 + i * 17);
  return (
    <>
      <ellipse cx={cx} cy={cy + h + 4} rx={(w + BACK) * 0.5} ry={(w + BACK) * 0.27} fill={paint("shade")} />
      <defs><clipPath id={`bank${uid}`}><path d={`M${NEAR} 0 H${BACK} V${h} H${NEAR - SLOPE} V${-BED} Z`} /></clipPath></defs>
      <Side p={at(o, w, 0)}><rect width={BACK} height={h} fill="#6A4D33" /><Cut w={BACK} h={h} seed={11} kind="soil" /><rect width={BACK} height={h} fill="#120A04" fillOpacity={0.3} /></Side>
      <Ground o={o}><rect width={w} height={FAR - 3} fill={GRASS} /><Grain w={w} d={FAR - 3} n={Math.round(w / 4)} tones={BLADES} /><rect y={FAR - 3} width={w} height={3} fill="#DDE2DD" /></Ground>
      <polygon points={poly([at(o, 0, FAR), at(o, w, FAR), at(o, w, FAR + SLOPE, BED), at(o, 0, FAR + SLOPE, BED)])} fill={paint("concrete")} />
      <polygon points={poly([at(o, 0, FAR + SLOPE, BED), at(o, w, FAR + SLOPE, BED), at(o, w, NEAR - SLOPE, BED), at(o, 0, NEAR - SLOPE, BED)])} fill="#5B5036" />
      <path d={joints.map((x) => line([at(o, x, FAR), at(o, x, FAR + SLOPE, BED)])).join("")} stroke="#6E7E78" strokeWidth={0.8} />
      <path d={joints.map((x, i) => `${line([at(o, x + 3 + rnd(i) * 8, FAR + 0.6, -1), at(o, x + 3 + rnd(i) * 8, FAR + 3 + rnd(i + 9) * 3, -9 - rnd(i + 9) * 7)])}`).join("")} stroke="#5D6F60" strokeOpacity={0.4} strokeWidth={1.8} strokeLinecap="round" />
      <polygon points={poly([at(o, 0, FAR + 2, -5), at(o, w, FAR + 2, -5), at(o, w, FAR + SLOPE, BED), at(o, 0, FAR + SLOPE, BED)])} fill="#46614E" fillOpacity={0.35} />
      {behind}
      {reach(up, 0, split, 1)}
      {gate}
      {down && reach(down, split, w, 2)}
      <Live c={c} as="polygon" fill={paint("deep")} f={(u) => { const z = waterZ(last(u)); const [p, q] = shore(z); return { points: poly([at(o, w, p, z), at(o, w, q, z), at(o, w, NEAR - SLOPE, BED), at(o, w, FAR + SLOPE, BED)]) }; }} />
      {over}
      {/* Near bank: it hides the near side of the canal. */}
      <Side p={at(o, w, 0)}><g clipPath={`url(#bank${uid})`}><rect width={BACK} height={h} fill="#6A4D33" /><Cut w={BACK} h={h} seed={11} kind="soil" /><rect width={BACK} height={h} fill="#120A04" fillOpacity={0.3} /></g><path d={`M${FAR} 0 L${FAR + SLOPE} ${-BED} H${NEAR - SLOPE} L${NEAR} 0`} stroke="#CCD4CE" strokeWidth={2.6} strokeLinejoin="round" fill="none" /></Side>
      <Ground o={o}><rect y={NEAR} width={w} height={BACK - NEAR} fill={GRASS} /><Grain y={NEAR + 3} w={w} d={BACK - NEAR - 3} n={Math.round(w / 2.6)} tones={BLADES} seed={6} /><rect y={NEAR} width={w} height={3} fill="#DDE2DD" /><path d={joints.map((x) => `M${x} ${NEAR} v3`).join("")} stroke="#8B9994" strokeWidth={0.8} /><rect y={NEAR} width={w} height={BACK - NEAR} fill={paint("lit")} /></Ground>
      <Box at={o} x={0} y={BACK} z={-h} w={w} d={0} h={h} top="none" left="#8F6C48" right="none" /><Face o={at(o, 0, BACK)}><Cut w={w} h={h} seed={3} kind="soil" /></Face>
      <Tufts o={o} spots={range(Math.round(w / 6)).map((i) => [rnd(i * 2 + 60) * w, i % 3 ? 70 + rnd(i * 2 + 61) * 5 : 2 + rnd(i * 2 + 61) * 12])} />
    </>
  );
}

// ------------------------------------------------------------------ gate

/** Cast hand wheel lying flat, seen at an angle. `turn` is in radians. */
export function HandWheel({ c, p, r = 11, flat = 0.5, turn }: { c: Clock; p: Pt; r?: number; flat?: number; turn: (u: number) => number }) {
  const e = r * flat;
  return (
    <g transform={put(p)}>
      <ellipse cy={2.2} rx={r} ry={e} fill="none" stroke="#7A5513" strokeWidth={3} />
      <Live c={c} as="path" stroke="#B98A2F" strokeWidth={2.2} strokeLinecap="round" f={(u) => ({ d: [0, 1, 2].map((k) => { const a = turn(u) + (k * Math.PI) / 3; return `M${r1(-r * Math.cos(a))} ${r1(-e * Math.sin(a))} L${r1(r * Math.cos(a))} ${r1(e * Math.sin(a))}`; }).join("") })} />
      <ellipse rx={r} ry={e} fill="none" stroke="#E2B04A" strokeWidth={3} /><path d={`M${r1(-r)} 0 A${r} ${e} 0 0 1 ${r1(r * 0.5)} ${r1(-e * 0.87)}`} stroke="#FFEBB0" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <ellipse rx={2.8} ry={1.9} fill="#8A6420" /><ellipse cy={-0.8} rx={2.4} ry={1.5} fill="#F4D88A" />
    </g>
  );
}

type GateAt = { o: Pt; /** Across x: the leaf faces the lower right. Across y: it faces the lower left. */ across: "x" | "y"; pos: number; a: number; b: number; h?: number; sill?: number; rim?: number };
const spotOn = ({ o, across, pos }: GateAt) => (v: number, z = 0): Pt => (across === "x" ? at(o, pos, v, z) : at(o, v, pos, z));
/** Where the hand wheel of a gate sits. `where` 0 is the far or left post, 1 the other one. */
export const wheelAt = (g: GateAt, where = 0.5): Pt => spotOn(g)(mix(g.a, g.b, where), (g.h ?? 30) + 9);
const Post = ({ g, v }: { g: GateAt; v: number }) => <Box at={g.o} {...(g.across === "x" ? { x: g.pos - 3, y: v - 2, w: 6, d: 4 } : { x: v - 2, y: g.pos - 3, w: 4, d: 6 })} z={0} h={g.h ?? 30} top="#EEF1ED" left="#C6CFC9" right="#96A49E" />;

/** Steel leaf with stiffeners, its guides and the threaded spindle. `lift` is how far it has been raised. */
export function GateLeaf({ c, g, lift }: { c: Clock; g: GateAt; lift: (u: number) => number }) {
  const paint = usePaint();
  const p = spotOn(g);
  const [w, sill, rim, h] = [g.b - g.a, g.sill ?? 0, g.rim ?? 12, g.h ?? 30];
  const H = rim - sill;
  const leaf = (
    <>
      <rect width={w} height={H} fill={paint("steel")} /><rect width={w} height={H} fill="none" stroke="#0A3947" strokeWidth={1.2} />
      {[0.08, 0.38, 0.68].map((f) => <g key={f}><rect x={0.8} y={H * f} width={w - 1.6} height={2.2} fill="#56B2C2" /><rect x={0.8} y={H * f + 2.2} width={w - 1.6} height={1.3} fill="#062C38" fillOpacity={0.6} /></g>)}
      {[0.3, 0.7].map((f) => <rect key={f} x={w * f} y={1} width={1.5} height={H - 2} fill="#2B8A9C" />)}
      <path d={range(Math.floor(w / 4)).map((i) => `M${2 + i * 4} ${r1(H * 0.08 + 1.1)}h.1`).join("")} stroke="#CDEDF2" strokeWidth={0.8} strokeLinecap="round" /><path d={`M1 ${H - 2} H${w - 1}`} stroke="#7A4A2A" strokeOpacity={0.6} strokeWidth={2} />
    </>
  );
  return (
    <>
      <Post g={g} v={g.a - 2} />
      <Live c={c} f={(u) => ({ transform: put([0, -lift(u)]) })}>{g.across === "x" ? <Side p={p(g.a, rim)}>{leaf}</Side> : <Face o={p(g.a, rim)}>{leaf}</Face>}</Live>
      <Live c={c} as="path" stroke="#8CA19C" strokeWidth={2.2} f={(u) => ({ d: line([p((g.a + g.b) / 2, rim + lift(u)), p((g.a + g.b) / 2, h + 2)]) })} />
      <Live c={c} as="path" stroke="#33464B" strokeWidth={2.2} strokeDasharray="0.6 1.2" f={(u) => ({ d: line([p((g.a + g.b) / 2, rim + lift(u)), p((g.a + g.b) / 2, h + 2)]) })} />
    </>
  );
}
/** Near post, beam and gearbox: everything of a gate in front of the water. */
export function GateFrame({ g, where = 0.5 }: { g: GateAt; where?: number }) {
  const h = g.h ?? 30;
  const len = g.b - g.a + 8;
  const hub = spotOn(g)(mix(g.a, g.b, where), h + 4);
  return (
    <>
      <Post g={g} v={g.b + 2} />
      <Box at={g.o} {...(g.across === "x" ? { x: g.pos - 4, y: g.a - 4, w: 8, d: len } : { x: g.a - 4, y: g.pos - 4, w: len, d: 8 })} z={h} h={4} top="#F4F6F3" left="#CBD3CD" right="#9AA8A2" />
      <g transform={put(hub)}><path d="M-4.500 0 V-3.500 H4.500 V0 Q0 2.500 -4.500 0 Z" fill="#35515A" /><ellipse cy={-3.500} rx={4.500} ry={2.200} fill="#6F8C93" /><path d="M0 -4 V-6" stroke="#B9C7C3" strokeWidth={2.200} /></g>
    </>
  );
}

// ------------------------------------------------------- paddy and gauges

/** Jittered net of cracks over a dry field. */
const cracks = (w: number, d: number, seed: number) => {
  const [nx, ny] = [Math.round(w / 13), Math.round(d / 13)];
  const v = (i: number, j: number) => { const q = seed + i * 31 + j * 7; const inside = (k: number, n: number) => (k === 0 || k === n ? 0 : 1); return `${r1(((i + inside(i, nx) * (rnd(q) - 0.5) * 0.8) * w) / nx)} ${r1(((j + inside(j, ny) * (rnd(q + 1) - 0.5) * 0.8) * d) / ny)}`; };
  return range(nx).flatMap((i) => range(ny).map((j) => `${rnd(seed + i * 3 + j) > 0.12 && j ? `M${v(i, j)} L${v(i + 1, j)}` : ""}${rnd(seed + i + j * 5) > 0.12 && i ? `M${v(i, j)} L${v(i, j + 1)}` : ""}`)).join("");
};
/** A rice field inside low earth bunds: cracked when dry, a sheet of water when `wet`. */
export function Paddy({ c, o, x, y, w, d, wet, seed = 1, children }: { c: Clock; o: Pt; x: number; y: number; w: number; d: number; wet: (u: number) => number; seed?: number; children?: ReactNode }) {
  const paint = usePaint();
  return (
    <>
      <Box at={o} x={x} y={y} w={w} d={d} h={2.5} top="#8A6B45" left="#6B4F32" right="#553D26" />
      <Ground o={at(o, x, y, 2.5)}>
        <Grain w={w} d={d} n={Math.round((w * d) / 130)} tones={["#6E5334", "#A98A5E", "#7C9A4C"]} seed={seed} />
        <g transform="translate(4 4)">
          <rect width={w - 8} height={d - 8} fill="#A98A58" /><Grain w={w - 8} d={d - 8} n={Math.round((w * d) / 90)} tones={["#8C6E42", "#C6AA78"]} seed={seed + 3} /><path d={cracks(w - 8, d - 8, seed * 40)} stroke="#5A4225" strokeWidth={1} strokeLinecap="round" fill="none" />
          <Live c={c} f={(u) => ({ opacity: fade(wet(u)) })}><rect width={w - 8} height={d - 8} fill={paint("pond")} /><path d={range(7).map((i) => { const a = rnd(seed * 9 + i) * (w - 40); return `M${r1(a + 2)} ${r1(((i + 0.5) * (d - 8)) / 7)} q6 -1.500 12 0 t${r1(6 + rnd(seed + i) * 10)} 0`; }).join("")} stroke="#F1FFFC" strokeOpacity={0.6} strokeWidth={0.9} strokeLinecap="round" fill="none" /></Live>
          {children}
          <path d={`M0 ${d - 8} V0 H${w - 8}`} stroke="#3B2A18" strokeOpacity={0.55} strokeWidth={2} fill="none" />
        </g>
      </Ground>
    </>
  );
}

/** Enamelled staff gauge standing at `p`, `h` high, with a mark every 2 units. */
export function Gauge({ p, h = 30, w = 7 }: { p: Pt; h?: number; w?: number }) {
  const n = Math.floor(h / 2.4);
  return (
    <g transform={put(p)}>
      <rect x={w / 2 - 1} y={-h - 2} width={2.4} height={h + 2} fill="#7E928D" /><rect x={-w / 2} y={-h} width={w} height={h} rx={0.8} fill="#FBFCFA" stroke="#A9B7B2" strokeWidth={0.5} />
      <path d={range(n).filter((i) => i % 2 === 0).map((i) => `M${-w / 2 + 0.4} ${r1(-h + 1.8 + i * 2.4)} h${i % 4 ? w * 0.45 : w * 0.8}`).join("")} stroke="#14272D" strokeWidth={1.3} /><path d={range(n).filter((i) => i % 4 === 2).map((i) => `M${w * 0.05} ${r1(-h + 1.8 + i * 2.4)} h${r1(w * 0.36)}`).join("")} stroke="#D2452F" strokeWidth={1.5} />
    </g>
  );
}

// ---------------------------------------------------------------- people

/** Upper arm, forearm and hand between a shoulder and the thing it holds. `s` is the size of the person, `bend` the side of the elbow. */
export function RealArm({ c, from, to, s = 1, bend = 1, shirt = ["#3CCB9F", "#1B8C70"] }: { c: Clock; from: (u: number) => Pt; to: (u: number) => Pt; s?: number; bend?: 1 | -1; shirt?: [string, string] }) {
  const L = 10.5 * s;
  const joints = (u: number) => {
    const [a, b] = [from(u), to(u)];
    const d = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1]));
    const hand = d > 2 * L ? mixPt(a, b, (2 * L) / d) : b;
    const k = Math.sqrt(Math.max(0, L * L - (Math.min(d, 2 * L) / 2) ** 2)) * bend;
    const elbow: Pt = [(a[0] + hand[0]) / 2 - ((b[1] - a[1]) / d) * k, (a[1] + hand[1]) / 2 + ((b[0] - a[0]) / d) * k];
    return { a, elbow, hand, cuff: mixPt(elbow, hand, 0.55) };
  };
  return (
    <>
      <Live c={c} as="path" stroke="#C48A60" strokeWidth={r1(2.9 * s)} strokeLinecap="round" fill="none" f={(u) => { const j = joints(u); return { d: line([j.cuff, j.hand]) }; }} />
      <Live c={c} as="path" stroke={shirt[1]} strokeWidth={r1(4.6 * s)} strokeLinecap="round" strokeLinejoin="round" fill="none" f={(u) => { const j = joints(u); return { d: line([j.a, j.elbow, j.cuff]) }; }} />
      <Live c={c} as="path" stroke={shirt[0]} strokeWidth={r1(2.8 * s)} strokeLinecap="round" strokeLinejoin="round" fill="none" f={(u) => { const j = joints(u); return { d: line([j.a, j.elbow, j.cuff].map(([x, y]) => [x - 0.6 * s, y - 0.5 * s] as Pt)) }; }} />
      <Live c={c} as="circle" r={r1(2.1 * s)} fill="#DBA377" stroke="#9A6440" strokeWidth={0.4} f={(u) => { const [x, y] = joints(u).hand; return { cx: r1(x), cy: r1(y) }; }} />
    </>
  );
}
