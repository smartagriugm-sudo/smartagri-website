import { Crop } from "./crop-real";
import { fringe, Grain, Plot, Tufts, usePaint } from "./field-real";
import { clamp, r1, type Pt } from "./field-real-base";
import { line, type Clock } from "./academy-scene";
import { fade, Live } from "./research-scene";

// Parts that several module pictures of the academy share, in the style of the
// field drawings. Everything here belongs inside `Real`.

/** A block of grassland, cut so that its soil shows. */
export const Turf = ({ o, w, d, h = 10 }: { o: Pt; w: number; d: number; h?: number }) => (
  <><Plot o={o} w={w} d={d} h={h} top="#6F8F4A" tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} /><Tufts o={o} spots={fringe(w, d, Math.round((w + d) / 9), 31)} /></>
);

/** A tilled bed in the plane of the ground, with a ridge for every row of plants. */
export const Bed = ({ x, y, w, d, rows = [], fill = "#8C6A45", seed = 1 }: { x: number; y: number; w: number; d: number; rows?: number[]; fill?: string; seed?: number }) => (
  <>
    <rect x={x - 1} y={y - 1} width={w + 2} height={d + 2} rx={1.5} fill="#54391F" /><rect x={x} y={y} width={w} height={d} rx={1} fill={fill} />
    {rows.map((r) => <g key={r}><rect x={x} y={r - 5} width={w} height={8} rx={3} fill="#FFE9C4" fillOpacity={0.16} /><rect x={x} y={r + 3.500} width={w} height={2.6} fill="#1E1208" fillOpacity={0.35} /></g>)}
    <Grain x={x} y={y} w={w} d={d} n={Math.round((w * d) / 50)} tones={["#54391F", "#C39E70", "#6E5032"]} seed={seed} size={0.8} />
  </>
);

/** A trodden path in the plane of the ground. */
export const Path = ({ x = 0, y, w, d, seed = 3 }: { x?: number; y: number; w: number; d: number; seed?: number }) => (
  <><rect x={x} y={y} width={w} height={d} fill="#C2A476" /><path d={`M${x} ${y} h${w} M${x} ${y + d} h${w}`} stroke="#8B6C44" strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="9 2 5 3" /><Grain x={x} y={y} w={w} d={d} n={Math.round((w * d) / 32)} tones={["#8B6C44", "#E4CDA4"]} seed={seed} size={0.8} /></>
);

/** A crop that hangs and yellows as `thirst` goes from 0 to 1. Needs `CropStock`. */
export function ThirstyCrop({ uid, c, p, s = 1, i, thirst }: { uid: string; c: Clock; p: Pt; s?: number; i: number; thirst: (u: number) => number }) {
  return (
    <g transform={`translate(${r1(p[0])} ${r1(p[1])})`}>
      <Live c={c} f={(u) => ({ transform: `scale(1 ${Math.round((1 - 0.3 * clamp(thirst(u))) * 100) / 100})`, opacity: fade(1.6 - 1.6 * thirst(u)) })}><Crop uid={uid} s={s} i={i} /></Live>
      <Live c={c} f={(u) => ({ transform: `scale(1 ${Math.round((1.1 - 0.15 * clamp(thirst(u))) * 100) / 100})`, opacity: fade(1.6 * thirst(u)) })}><Crop uid={uid} s={s} i={i} dry /></Live>
    </g>
  );
}

/** Steel lattice tower, `h` high, standing on `p`. */
export function Lattice({ p: [x, y], h }: { p: Pt; h: number }) {
  const paint = usePaint();
  const n = 6;
  const half = (k: number) => 13 - (10.5 * k) / n;
  const z = (k: number) => -(h - 6) * (k / n);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={3} rx={22} ry={8} fill={paint("shade")} />
      {[-13, 13].map((a) => <path key={a} d={`M${a - 4} -1 h8 v4 h-8 Z`} fill="#AEB9B4" stroke="#6E7C76" strokeWidth={0.5} />)}
      <path d={Array.from({ length: n }, (_, k) => `M${r1(-half(k))} ${r1(z(k))} L${r1(half(k + 1))} ${r1(z(k + 1))} M${r1(half(k))} ${r1(z(k))} L${r1(-half(k + 1))} ${r1(z(k + 1))} M${r1(-half(k + 1))} ${r1(z(k + 1))} H${r1(half(k + 1))}`).join("")} stroke="#93A5A0" strokeWidth={1.2} />
      <path d={`M-13 0 L-2.500 ${z(n)}`} stroke="#F2F7F5" strokeWidth={2.6} strokeLinecap="round" /><path d={`M13 0 L2.500 ${z(n)}`} stroke="#A9BAB5" strokeWidth={2.6} strokeLinecap="round" /><path d={`M0 ${z(n)} V${-h}`} stroke="#DCE6E3" strokeWidth={2} strokeLinecap="round" />
      {[[-10, 1], [5, 0]].map(([a, lit]) => <g key={a}><rect x={a} y={-h + 9} width={5.5} height={17} rx={1.2} fill={lit ? "#FBFDFC" : "#C6D2CE"} stroke="#7E928D" strokeWidth={0.5} /><path d={`M${a + 1.200} ${-h + 12} v11`} stroke="#A9BAB5" strokeWidth={0.7} /></g>)}
    </g>
  );
}

/** Electric pump on a steel frame; the riser to the valve leaves its casing. */
export function PumpSet({ p: [x, y], s = 1 }: { p: Pt; s?: number }) {
  const paint = usePaint();
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={2} cy={3} rx={26} ry={9} fill={paint("shade")} />
      <path d="M-20 -2 L8 12 L22 4 L-6 -10 Z" fill="#B9C2BD" /><path d="M-20 -2 L8 12 V15 L-20 1 Z" fill="#8D9993" /><path d="M8 12 L22 4 V7 L8 15 Z" fill="#6E7C76" />
      <g transform="translate(5 -3) rotate(27)"><rect x={-2} y={-9} width={19} height={16} rx={3} fill={paint("tank")} /><path d="M1.500 -9 v16 M4.500 -9 v16 M7.500 -9 v16 M10.500 -9 v16 M13.500 -9 v16" stroke="#07414D" strokeOpacity={0.7} strokeWidth={0.9} /><rect x={3} y={-13} width={9} height={5} rx={1} fill="#DCE6E3" stroke="#7E928D" strokeWidth={0.5} /></g>
      <circle cx={-3} cy={-7} r={10} fill="#0F6B78" stroke="#07414D" strokeWidth={0.8} /><circle cx={-4} cy={-8} r={7.5} fill="#1A939C" /><circle cx={-5} cy={-9} r={3.2} fill="#0B4551" stroke="#7FDBDD" strokeWidth={0.8} />
      {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={r1(-4 + 6 * Math.cos((a * Math.PI) / 180))} cy={r1(-8 + 6 * Math.sin((a * Math.PI) / 180))} r={0.8} fill="#E8F2F0" />)}
      <rect x={-5} y={-27} width={5} height={12} fill={paint("metal")} /><rect x={-7} y={-18} width={9} height={2.6} rx={0.6} fill="#C6D2CE" stroke="#6E7C76" strokeWidth={0.4} />
    </g>
  );
}

/** Long tool between a hand and the ground, shown while `on`. */
export const Tool = ({ c, from, to, on }: { c: Clock; from: (u: number) => Pt; to: (u: number) => Pt; on: (u: number) => number }) => (
  <Live c={c} f={(u) => ({ opacity: fade(on(u)) })}>
    <Live c={c} as="path" stroke="#5E4022" strokeWidth={2.6} strokeLinecap="round" fill="none" f={(u) => ({ d: line([from(u), to(u)]) })} /><Live c={c} as="path" stroke="#CFA26B" strokeWidth={1} strokeLinecap="round" fill="none" f={(u) => ({ d: line([from(u), to(u)]) })} />
    <Live c={c} f={(u) => { const [x, y] = to(u); return { transform: `translate(${r1(x)} ${r1(y)})` }; }}><path d="M-2.500 -5 H2.500 L1.800 2 Q0 4 -1.800 2 Z" fill="#D3DFDB" stroke="#5E7275" strokeWidth={0.6} /></Live>
  </Live>
);
