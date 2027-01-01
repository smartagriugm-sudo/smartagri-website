import type { ReactNode } from "react";
import { clamp, mixHex, r1, type Pt } from "./field-real-base";
import { mix, type Clock } from "./academy-scene";
import { Farmer, rnd, usePaint } from "./field-real";
import { Live } from "./research-scene";

// Parts for the indoor farming pictures: lettuce modelled leaf by leaf, roots
// that hang in the air, steel racks and the crew. Everything belongs inside `Real`.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// --------------------------------------------------------------- lettuce

interface Leaf { az: number; el: number; len: number; w: number; droop: number; ring: number; seed: number }
type View = "side" | "top";
/** Rings from the outside in: how many leaves, how steep they stand, how long and how wide. */
const head = (rings: [n: number, el: number, len: number, w: number, droop: number][], seed: number): Leaf[] => rings.flatMap(([n, el, len, w, droop], ring) => range(n).map((i) => {
  const s = seed * 61 + ring * 17 + i * 3;
  return { az: ((i + ring * 0.47 + (rnd(s) - 0.5) * 0.35) / n) * Math.PI * 2, el: el + (rnd(s + 1) - 0.5) * 0.16, len: len * (0.92 + rnd(s + 2) * 0.16), w, droop, ring: ring / (rings.length - 1), seed: s };
}));
const width = (t: number) => (0.15 + t * 1.3) * Math.sqrt(Math.max(0, 1 - t ** 3));
/** A point on a leaf: `t` runs from the heart to the tip, `side` from edge (-1) over the rib (0) to edge (1). */
const on = (q: Leaf, view: View, t: number, side: number): Pt => {
  const edge = Math.abs(side) ** 3;
  const out = q.len * (Math.cos(q.el) * t + 0.14 * t * t);
  const up = q.len * (Math.sin(q.el) * t - q.droop * t * t) + edge * Math.sin(t * 27 + q.seed * 2 + side) * q.len * 0.055 * t + Math.abs(side) * q.w * 0.16;
  const h = side * q.w * width(t) * (1 + edge * 0.13 * Math.sin(t * 34 + q.seed + side * 2));
  const x = out * Math.cos(q.az) - Math.sin(q.az) * h;
  const y = out * Math.sin(q.az) + Math.cos(q.az) * h;
  return view === "top" ? [x, y] : [x, y * 0.5 - up];
};
const path = (pts: Pt[]) => `M${pts.map((p) => p.map(r1).join(" ")).join("L")}`;
const GREENS = ["#1D5B2C", "#57A23F", "#7CC452", "#DDF39A"];
const REDS = ["#3E1630", "#8C3350", "#A4546A", "#B9CF7E"];

function Leaves({ leaves, view, n, tones, veins, burnt = false }: { leaves: Leaf[]; view: View; n: number; tones: string[]; veins: number; burnt?: boolean }) {
  const order = [...leaves].sort((a, b) => (view === "top" ? a.ring - b.ring : Math.sin(a.az) * (1.15 - a.ring) - Math.sin(b.az) * (1.15 - b.ring)));
  return (
    <>
      {order.map((q) => {
        const base = mixHex(mixHex(tones[0], tones[1], 0.35), tones[2], q.ring);
        const shade = (side: number) => {
          // The half that faces the lamp from the upper left is the lighter one.
          const facing = 0.5 - 0.5 * Math.cos(q.az + side * 1.57 - 0.75);
          const t = clamp(0.1 + facing * 0.55 + q.ring * 0.3 + (view === "side" ? Math.sin(q.az) * 0.14 : 0));
          return t < 0.5 ? mixHex(tones[0], base, t * 2) : mixHex(base, tones[3], (t - 0.5) * 1.5);
        };
        // Closer steps towards the tip keep it round.
        const edge = (side: number) => range(n + 1).map((i) => on(q, view, Math.sin((i / n) * 1.5708), side));
        const rib = range(7).map((i) => on(q, view, (i / 6) * 0.94, 0));
        const burn = burnt && q.ring > 0.3 && q.seed % 5 < 2;
        // Dead tissue sits in uneven spots along the margin, not in one line.
        const spots = (k: number) => [1, -1].flatMap((side) => range(13).filter((i) => rnd(q.seed * 5 + i * 3 + side * 50) > 0.3 && Math.floor(rnd(q.seed + i + side * 20) * 3) === k).map((i) => { const [x, y] = on(q, view, 0.74 + (i / 12) * 0.25, side * (0.97 - rnd(i + q.seed) * 0.16)); return `M${r1(x)} ${r1(y)}l${r1(rnd(i) - 0.5)} ${r1(rnd(i + 7) - 0.5)}`; })).join("");
        const blots = burn ? [0, 1, 2].map(spots) : [];
        return (
          <g key={q.seed}>
            {[1, -1].map((side) => <path key={side} d={`${path([...rib, ...edge(side).reverse()])}Z`} fill={shade(side)} stroke={mixHex(shade(side), tones[0], 0.45)} strokeWidth={0.18} strokeLinejoin="round" />)}
            <path d={path([...edge(1).slice(Math.round(n * 0.35)), ...edge(-1).slice(Math.round(n * 0.35)).reverse()])} stroke={tones[3]} strokeOpacity={0.5} strokeWidth={0.3} fill="none" />
            {["#C79A4E", "#6B3A14", "#44220B"].flatMap((tone, layer) => blots.map((d, k) => d && <path key={`${layer}${k}`} d={d} stroke={tone} strokeOpacity={layer ? 0.95 : 0.7} strokeWidth={r1([1.9, 1.15, 0.5][layer] * (0.55 + k * 0.3))} strokeLinecap="round" fill="none" />))}
            <path d={path(rib)} stroke={mixHex(tones[3], "#FFFFFF", 0.45)} strokeWidth={q.len * 0.045} strokeLinecap="round" fill="none" strokeOpacity={0.85} />
            {veins > 0 && <path d={range(veins).flatMap((i) => [1, -1].map((side) => { const t = 0.16 + (i / veins) * 0.62; return path([on(q, view, t, 0), on(q, view, t + 0.1, side * 0.45), on(q, view, t + 0.17, side * 0.82)]); })).join("")} stroke={tones[3]} strokeOpacity={0.45} strokeWidth={0.22} fill="none" />}
          </g>
        );
      })}
    </>
  );
}

const SMALL = [head([[6, 0.3, 13, 4.8, 0.18], [5, 0.82, 12.5, 4.6, 0.12], [4, 1.22, 10, 3.4, 0]], 3), head([[7, 0.34, 12.5, 4.6, 0.14], [5, 0.9, 12.5, 4.4, 0.16], [3, 1.25, 10.5, 3.6, 0]], 8)];
const LARGE = head([[8, 0.24, 14, 4.6, 0.2], [7, 0.62, 14.5, 4.7, 0.16], [6, 0.98, 14, 4.2, 0.08], [4, 1.28, 11.5, 3.2, 0]], 5);
const FLAT = head([[8, 0.1, 13.5, 5, 0], [7, 0.45, 12.5, 4.9, 0], [6, 0.8, 11, 4.4, 0], [5, 1.05, 8, 3.6, 0]], 11);

/** Plants that do not move, kept on a layer of their own so the browser does not redraw every leaf when something passes by. */
export const Still = ({ children }: { children: ReactNode }) => <g style={{ willChange: "transform" }}>{children}</g>;

/** Put this once inside `Real`. `big` adds the heads that are seen from close by or from above. */
export const SaladStock = ({ uid, big = false }: { uid: string; big?: boolean }) => (
  <defs>
    {[0, 1].map((v) => <g key={v} id={`salad${v}${uid}`}><Leaves leaves={SMALL[v]} view="side" n={10} tones={GREENS} veins={0} /></g>)}
    {[0, 1].map((v) => <g key={v} id={`red${v}${uid}`}><Leaves leaves={SMALL[v]} view="side" n={10} tones={REDS} veins={0} /></g>)}
    {big && <><g id={`large${uid}`}><Leaves leaves={LARGE} view="side" n={26} tones={GREENS} veins={6} /></g><g id={`flat${uid}`}><Leaves leaves={FLAT} view="top" n={18} tones={GREENS} veins={3} /></g><g id={`burnt${uid}`}><Leaves leaves={FLAT} view="top" n={18} tones={GREENS} veins={3} burnt /></g></>}
  </defs>
);
/** A lettuce head, about 28 wide and 15 high, standing on `p`. */
export const Salad = ({ uid, p, s = 1, i = 0, red = false }: { uid: string; p: Pt; s?: number; i?: number; red?: boolean }) => <use href={`#${red ? "red" : "salad"}${i % 2}${uid}`} transform={`translate(${r1(p[0])} ${r1(p[1])}) scale(${i % 3 === 1 ? -s : s} ${s})`} />;

// ----------------------------------------------------------------- roots

/** A bundle of roots 58 long that hangs from (0, 0), with fine side roots. */
function RootShape({ v }: { v: number }) {
  const main = range(17).map((i) => {
    const s = v * 200 + i * 7;
    const spread = (i / 16 - 0.5) * 2;
    const len = (1 - Math.abs(spread) * 0.45) * (40 + rnd(s) * 18);
    return range(9).map((k): Pt => { const f = k / 8; return [spread * (4 + 15 * f ** 0.8) + Math.sin(f * 7 + s) * 1.7 * f, f * len]; });
  });
  const fine = main.flatMap((pts, i) => range(13).map((k) => { const [x, y] = pts[2 + (k % 7)]; const s = v * 900 + i * 31 + k; const side = k % 2 ? 1 : -1; return `M${r1(x)} ${r1(y)}q${r1(side * (1 + rnd(s) * 2))} ${r1(1 + rnd(s + 1) * 2)} ${r1(side * (2 + rnd(s + 2) * 3.5))} ${r1(3 + rnd(s + 3) * 4)}`; }));
  return (
    <>
      <path d={main.filter((_, i) => i % 2).map(path).join("")} stroke="#9C8D6C" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={fine.join("")} stroke="#E9DFC2" strokeOpacity={0.6} strokeWidth={0.4} strokeLinecap="round" fill="none" />
      <path d={main.filter((_, i) => !(i % 2)).map(path).join("")} stroke="#EFE6CC" strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={main.filter((_, i) => !(i % 4)).map(path).join("")} transform="translate(-0.3 0)" stroke="#FFFDF2" strokeWidth={0.45} strokeLinecap="round" fill="none" />
    </>
  );
}
export const RootStock = ({ uid }: { uid: string }) => <defs>{[0, 1].map((v) => <g key={v} id={`root${v}${uid}`}><RootShape v={v} /></g>)}</defs>;
export const Roots = ({ uid, i = 0 }: { uid: string; i?: number }) => <use href={`#root${i % 2}${uid}`} transform={i % 3 === 1 ? "scale(-1 1)" : undefined} />;

// ------------------------------------------------------------- equipment

/** Slotted steel post between two heights, seen from the front. */
export const Upright = ({ x, y, h, w = 7 }: { x: number; y: number; h: number; w?: number }) => {
  const paint = usePaint();
  return <><rect x={x - w / 2} y={y} width={w} height={h} fill={paint("metal")} stroke="#4E635E" strokeWidth={0.5} /><path d={`M${x} ${y + 5} V${y + h - 3}`} stroke="#33474B" strokeWidth={w * 0.24} strokeDasharray="4 6" strokeLinecap="round" /><path d={`M${x - w * 0.7} ${y + h} H${x + w * 0.7} V${y + h + 3} H${x - w * 0.7} Z`} fill="#1E2A2E" /></>;
};

/** An LED fixture of length `w` with its diodes, lighting downwards. */
export function LedBar({ x, y, w }: { x: number; y: number; w: number }) {
  const paint = usePaint();
  return (
    <>
      <rect x={x} y={y} width={w} height={9} rx={1.5} fill={paint("sky")} stroke="#6F8782" strokeWidth={0.5} /><path d={`M${x + 2} ${y + 2.500} H${x + w - 2}`} stroke="#FFFFFF" strokeWidth={1} /><path d={`M${x + 2} ${y + 5.500} H${x + w - 2}`} stroke="#8BA19C" strokeWidth={0.6} />
      <rect x={x + 3} y={y + 9} width={w - 6} height={3} rx={1.2} fill="#FFF6DA" /><path d={`M${x + 7} ${y + 10.500} H${x + w - 6}`} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="0.1 6" strokeLinecap="round" /><path d={`M${x + 10} ${y + 10.500} H${x + w - 6}`} stroke="#F58BD0" strokeWidth={1.700} strokeDasharray="0.1 18" strokeLinecap="round" />
    </>
  );
}

/** Somebody from the growing room, in overalls with a cap and a mask. `children` hold the arms and what they carry. */
export function Grower({ c, swing = () => 0, children }: { c: Clock; swing?: (u: number) => number; children?: ReactNode }) {
  return (
    <>
      <Farmer c={c} swing={swing} arms={false} hat={false} shirt={["#3A5F8F", "#22406A"]} />
      <Live c={c} f={(u) => ({ transform: `translate(0 ${r1(-Math.abs(swing(u)) * 1.2)})` })}>
        <path d="M-5.600 -44.300 Q-7.200 -52.400 0 -52.600 Q7.200 -52.400 5.600 -44.300 Q0 -46 -5.600 -44.300 Z" fill="#F6FAF9" /><path d="M1.500 -52.600 Q7.200 -52.400 5.600 -44.300 Q4 -45 2.600 -45.200 Q4.400 -49.500 1.500 -52.600 Z" fill="#B5C6C2" /><path d="M-5 -45.300 Q0 -47 5 -45.300 M-3 -51 Q-4 -48 -3.400 -46 M0 -52 V-46.500 M2.800 -51.200 Q3.600 -48 3 -46" stroke="#9DB1AC" strokeWidth={0.45} fill="none" />
        <path d="M-4.300 -41.600 Q0 -42.700 4.300 -41.600 Q4 -37.600 0 -37 Q-4 -37.600 -4.300 -41.600 Z" fill="#EAF2F0" /><path d="M1.500 -42.200 Q3.300 -42 4.300 -41.600 Q4 -37.600 1 -37.100 Q2.800 -39.500 1.500 -42.200 Z" fill="#A9BCB7" /><path d="M-3.600 -40 Q0 -39.300 3.400 -40" stroke="#9DB1AC" strokeWidth={0.4} fill="none" />
      </Live>
      {children}
    </>
  );
}
export const OVERALL: [string, string] = ["#3A5F8F", "#22406A"];

/** Soft fog that rises from `from` and spreads; `on` says how thick it is. */
export function Fog({ c, n, place, on, size = 16 }: { c: Clock; n: number; place: (i: number, f: number) => Pt; on: (u: number) => number; size?: number }) {
  const paint = usePaint();
  return <>{range(n).map((i) => <Live key={i} c={c} as="circle" fill={paint("smoke")} f={(u) => { const f = (u * 12 + i * 0.618) % 1; const [cx, cy] = place(i, f); return { cx: r1(cx), cy: r1(cy), r: r1(size * mix(0.35, 1.25, f)), opacity: Math.round(clamp(on(u) * 0.75 * Math.min(1, f * 6) * (1 - f)) * 100) / 100 }; }} />)}</>;
}
