import type { ReactNode } from "react";
import { at, clamp, mixHex, r1, type Pt } from "./field-real-base";
import { Ground, mixPt, type Clock } from "./academy-scene";
import { gather } from "./estate-real";
import { Farmer, Grain, rnd, usePaint } from "./field-real";
import { fade, Live } from "./research-scene";
import { RealArm } from "./water-real";

// Fields as a drone sees them: rows of small plants that stay light to draw,
// papaya trees, a mixed farm and the crew. Everything belongs inside `Real`.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ------------------------------------------------------------------ rows

export const RICE_TONES = ["#2E7438", "#57A84C", "#9AD56C"];
export const PALE_TONES = ["#7A7A34", "#B3AB4C", "#DDD07A"];
export const RIPE_TONES = ["#94702B", "#CDA345", "#F0D585"];
export const MAIZE_TONES = ["#1F5E33", "#3E9148", "#86C963"];

/** Small plants in rows, in world units. Every row is its own group, so near rows stand in front. */
export function Rows({ o, x, y, w, d, gap = [4, 5], h = 5, tones = RICE_TONES, seed = 1, lean = 2.2, stroke = 0.8 }: { o: Pt; x: number; y: number; w: number; d: number; gap?: Pt; h?: number; tones?: string[]; seed?: number; lean?: number; stroke?: number }) {
  const [nx, ny] = [Math.max(1, Math.floor(w / gap[0])), Math.max(1, Math.floor(d / gap[1]))];
  return (
    <>
      {range(ny).map((r) => tones.map((tone, k) => (
        <path key={`${r}${k}`} stroke={tone} strokeWidth={stroke} strokeLinecap="round" fill="none" d={range(nx).map((c) => {
          const s = seed * 131 + r * 47 + c;
          const [a, b] = at(o, x + ((c + 0.5) * w) / nx + (rnd(s) - 0.5) * gap[0] * 0.3, y + ((r + 0.5) * d) / ny + (rnd(s + 9) - 0.5) * gap[1] * 0.2);
          const up = h * (0.8 + rnd(s + 5) * 0.35) * [0.8, 0.95, 1][k];
          const side = [-1, 1, rnd(s + 2) - 0.5][k];
          return `M${r1(a)} ${r1(b)}q${r1(side * lean * 0.2)} ${r1(-up * 0.7)} ${r1(side * lean)} ${r1(-up)}`;
        }).join("")} />
      )))}
    </>
  );
}

// ---------------------------------------------------------------- papaya

/** Large leaves cut into fingers, on long stalks that all start at the top of a single stem. */
const LEAVES = ([[7, 10.5, 3, 0], [6, 8, -3.5, 1], [3, 3.5, -8, 2]] as const).flatMap(([n, out, drop, ring]) => range(n).map((i) => {
  const a = ((i + ring * 0.45 + rnd(i + ring * 11 + 700) * 0.3) / n) * Math.PI * 2;
  const p: Pt = [Math.cos(a) * out, -27 + Math.sin(a) * out * 0.5 + drop];
  const R = [5.8, 5.2, 3.2][ring];
  const tip = range(15).map((k) => { const g = a + ((k - 7) / 7) * 2.7; const q = (k % 2 ? 1 : 0.56) * R * (1 - Math.abs(k - 7) * 0.035); return `${r1(p[0] + Math.cos(g) * q)} ${r1(p[1] + Math.sin(g) * q * 0.62 + (k % 2 ? 0.7 : 0))}`; });
  const ribs = [1, 3, 5, 7, 9, 11, 13].map((k) => `M${p.map(r1).join(" ")}L${tip[k]}`).join("");
  return { ring, front: Math.sin(a) + ring * 0.25, t: clamp(0.4 + Math.sin(a) * 0.2 - Math.cos(a) * 0.22 + ring * 0.16), d: `M${tip.join("L")}Z`, ribs, stalk: `M0 -26Q${r1(p[0] * 0.5)} ${r1((p[1] - 27) / 2 - 2.5)} ${p.map(r1).join(" ")}` };
})).sort((a, b) => a.front - b.front);
const TREE_TONES = [["#6E7A2C", "#D5DA72"], ["#1F6636", "#8ED667"], ["#0F4F33", "#58B85C"]];

function PapayaShape({ zone }: { zone: number }) {
  const [dark, light] = TREE_TONES[zone];
  const crown = (list: typeof LEAVES) => (
    <>
      <path d={list.map((f) => f.stalk).join("")} stroke="#B9C97A" strokeWidth={0.7} fill="none" />
      {gather(list, (f) => `${f.ring}${mixHex(dark, light, Math.round(f.t * 4) / 4)}`, (f) => f.d).map(([k, d]) => <path key={k} d={d} fill={k.slice(1)} stroke={mixHex(k.slice(1), "#08241A", 0.35)} strokeWidth={0.3} />)}
      <path d={list.map((f) => f.ribs).join("")} stroke="#F0F7C4" strokeOpacity={0.4} strokeWidth={0.35} fill="none" />
    </>
  );
  return (
    <>
      {crown(LEAVES.filter((f) => f.front < 0))}
      <path d="M-2 0.5 Q-1.300 -12 -1.100 -27 H1.100 Q1.300 -12 2.200 0.5 Q0 1.500 -2 0.500 Z" fill="#A3927A" /><path d="M0.300 1 Q0.700 -12 0.400 -27 H1.100 Q1.300 -12 2.200 0.5 Q1.500 1 0.300 1 Z" fill="#62533F" />
      <path d={range(9).map((i) => `M-1.500 ${-2 - i * 2.100}q1.500 1 2.800 0`).join("")} stroke="#4E4131" strokeWidth={0.45} fill="none" />
      {[[-2.400, -21.500, 0], [2.300, -22, 0], [-1.700, -18.500, 1], [1.900, -18.200, 0], [0.100, -20, 1], [0.200, -16, 2]].map(([x, y, k]) => <g key={`${x}${y}`}><ellipse cx={x} cy={y} rx={1.900} ry={2.800} fill={["#5D9440", "#A9B648", "#EFA23C"][k]} stroke="#2F4A22" strokeWidth={0.25} /><ellipse cx={x - 0.450} cy={y - 0.700} rx={0.450} ry={0.800} fill="#FFFFFF" fillOpacity={0.45} /></g>)}
      {crown(LEAVES.filter((f) => f.front >= 0))}
    </>
  );
}
export const PapayaStock = ({ uid }: { uid: string }) => <defs>{[0, 1, 2].map((k) => <g key={k} id={`papaya${k}${uid}`}><PapayaShape zone={k} /></g>)}</defs>;
/** A papaya tree 38 high; `zone` 0 is pale and hungry, 2 is dark and well fed. */
export function Papaya({ uid, p, s = 1, i = 0, zone = 1 }: { uid: string; p: Pt; s?: number; i?: number; zone?: number }) {
  const paint = usePaint();
  return <g transform={`translate(${r1(p[0])} ${r1(p[1])}) scale(${i % 2 ? -s : s} ${s})`}><ellipse cx={i % 2 ? -3 : 3} cy={1} rx={13} ry={5.5} fill={paint("shade")} /><use href={`#papaya${zone}${uid}`} /></g>;
}

// ------------------------------------------------------------------ farm

const RIVER: Pt[] = range(25).map((i) => { const x = (i / 24) * 190; return [x, x < 88 ? 65 + 3 * Math.sin(x / 15) : 66 - 20 * ((x - 88) / 102) + 3 * Math.sin((x - 88) / 16)]; });
const BANK = `M${RIVER.map((p) => p.map(r1).join(" ")).join("L")}`;
/** A mixed farm, 190 by 130: maize, two paddies, ripe rice, vegetable beds, a stream and a dirt road. */
export function FarmLand({ c, o }: { c: Clock; o: Pt }) {
  const paint = usePaint();
  const field = (x: number, y: number, w: number, d: number, fill: string, tones: string[], seed: number, wet = false) => (
    <><rect x={x - 1.5} y={y - 1.5} width={w + 3} height={d + 3} rx={1.5} fill="#8A7146" /><rect x={x} y={y} width={w} height={d} fill={wet ? paint("pond") : fill} /><Grain x={x} y={y} w={w} d={d} n={Math.round((w * d) / 60)} tones={tones} seed={seed} size={0.8} /><path d={`M${x} ${y + d} V${y} H${x + w}`} stroke="#2A1E10" strokeOpacity={0.4} strokeWidth={1.2} fill="none" /></>
  );
  return (
    <>
      <Ground o={o}>
        {field(6, 6, 74, 48, "#7B5D3B", ["#5F4529", "#9A7A50"], 2)}
        {field(97, 6, 87, 32, "", ["#8FD0CB", "#3E8F92"], 3, true)}
        {field(97, 68, 40, 56, "#B08C45", ["#8C6B2E", "#D8B768"], 4)}
        {field(145, 58, 39, 66, "#6E4F32", ["#54391F", "#94704A"], 5)}
        {field(6, 80, 74, 44, "", ["#8FD0CB", "#3E8F92"], 6, true)}
        <path d={BANK} stroke="#6B5A35" strokeWidth={11} fill="none" /><path d={BANK} stroke="#2F98A3" strokeWidth={7.5} fill="none" /><path d={BANK} stroke="#7FD6DC" strokeOpacity={0.55} strokeWidth={2.5} fill="none" />
        <path d="M88 0 V130" stroke="#8F7650" strokeWidth={9} /><path d="M88 0 V130" stroke="#CDB588" strokeWidth={7} /><path d="M86 0 V130 M90 0 V130" stroke="#A98D5E" strokeWidth={1.4} strokeDasharray="9 2 4 3" /><path d="M83 59 V73 M93 58 V72" stroke="#E7E1CE" strokeWidth={1.6} />
      </Ground>
      {range(7).map((i) => <Live key={i} c={c} as="path" stroke="#EFFFFC" strokeWidth={1} strokeLinecap="round" fill="none" f={(u) => { const f = (u * 5 + i / 7) % 1; const k = Math.min(23, Math.floor(f * 24)); const p = mixPt(RIVER[k], RIVER[k + 1], f * 24 - k); const off = ((i * 5) % 5) - 2; const [a, b] = [at(o, p[0], p[1] + off), at(o, Math.min(190, p[0] + 7), p[1] + off - 0.5)]; return { d: `M${a.map(r1).join(" ")}L${b.map(r1).join(" ")}`, opacity: p[0] > 82 && p[0] < 95 ? 0 : fade(Math.min(f, 1 - f) * 8) }; }} />)}
      <Rows o={o} x={97} y={6} w={87} d={32} h={5} seed={3} />
      <Rows o={o} x={6} y={6} w={74} d={48} gap={[6, 8]} h={11} lean={3.6} tones={MAIZE_TONES} seed={2} stroke={1.2} />
      <Rows o={o} x={145} y={58} w={39} d={66} gap={[7.5, 5]} h={3.4} lean={3} tones={["#256B3D", "#5FB554", "#B6E685"]} seed={5} stroke={1.8} />
      <Rows o={o} x={97} y={68} w={40} d={56} h={6} tones={RIPE_TONES} seed={4} />
      <Rows o={o} x={6} y={80} w={74} d={44} h={5} seed={6} />
    </>
  );
}

// ------------------------------------------------------------------ crew

/** Somebody from the field team with a tablet in both hands. Draw it at the feet. */
export function Surveyor({ c, swing, screen, hat = "helmet" }: { c: Clock; swing?: (u: number) => number; screen?: ReactNode; hat?: boolean | "helmet" }) {
  return (
    <>
      <Farmer c={c} swing={swing} arms={false} hat={hat} />
      <g transform="translate(0 -24)"><path d="M-7.500 3.500 L-6 -4 H6 L7.500 3.500 Z" fill="#14252B" stroke="#DDE8E4" strokeWidth={0.7} />{screen ?? <><path d="M-5.800 2.300 L-4.800 -2.900 H4.800 L5.800 2.300 Z" fill="#2FAE8C" /><path d="M-3 1 L0 -2 L3 0.500" stroke="#EBC063" strokeWidth={1} fill="none" /></>}</g>
      <RealArm c={c} from={() => [-6, -32]} to={() => [-7, -22]} /><RealArm c={c} from={() => [6, -32]} to={() => [7, -22]} bend={-1} />
    </>
  );
}

/** Take-off pad and a folding table with the ground station. */
export const Station = ({ p, s = 1 }: { p: Pt; s?: number }) => (
  <g transform={`translate(${p[0]} ${p[1]}) scale(${s})`}>
    <path d="M-13 1 L-9 -12 M13 1 L9 -12 M-9 -1 L-6 -12 M9 -1 L6 -12" stroke="#8FA6A1" strokeWidth={1.3} /><path d="M-15 -12 L-9 -17 H15 L10 -12 Z" fill="#EEF4F2" /><path d="M-15 -12 H10 V-10.500 H-15 Z" fill="#A9BCB7" /><path d="M10 -12 L15 -17 V-15.500 L10 -10.500 Z" fill="#7C918C" />
    <path d="M-7 -14 L-5 -23 H7 L5.500 -14 Z" fill="#22343A" /><path d="M-5.600 -15 L-4 -22 H5.700 L4.500 -15 Z" fill="#45DFB1" /><path d="M-3 -17 l3 -3 l3 2" stroke="#08313A" strokeWidth={0.9} fill="none" />
  </g>
);
