import type { ReactNode } from "react";
import { at, Box, clamp, mixHex, poly, r1, type Pt } from "./field-real-base";
import { Face, line, mix, type Clock } from "./academy-scene";
import { Farmer, rnd, usePaint } from "./field-real";
import { gather } from "./estate-real";
import { put } from "./research-scene";

// Village parts for the agro-informatics pictures: coffee shrubs, tiled houses,
// brick, sacks and the people who work there. Everything belongs inside `Real`.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const step = (t: number, n: number) => Math.round(clamp(t) * n) / n;

// ---------------------------------------------------------------- coffee

/** Side branches in tiers, with leaves in pairs and cherries where the leaves meet the branch. */
const branches = (v: number) => range(7).flatMap((k) => { const n = k < 5 ? 5 : 4; return range(n).map((i) => {
  const s = v * 500 + k * 40 + i * 7;
  const a = ((i + k * 0.38 + rnd(s) * 0.4) / n) * Math.PI * 2;
  const L = (15 - k * 1.5) * (0.88 + rnd(s + 1) * 0.24);
  const p = (t: number): Pt => [Math.cos(a) * L * t, -4 - k * 3.7 + Math.sin(a) * L * t * 0.5 - L * (0.5 * t - 0.5 * t * t)];
  const leaves = range(5).flatMap((j) => {
    const t = 0.3 + j * 0.175;
    const [[x, y], [x1, y1]] = [p(t), p(t + 0.05)];
    const q = Math.hypot(x1 - x, y1 - y) || 1;
    const [dx, dy] = [(x1 - x) / q, (y1 - y) / q];
    return [1, -1].map((side) => {
      const l = 5.9 - j * 0.35 + rnd(s + j * 3 + side) * 0.9;
      const [u, w] = [dx * 0.62 - dy * 0.72 * side, dy * 0.62 + dx * 0.72 * side + 0.22];
      const [mx, my, nx, ny] = [x + u * l * 0.45, y + w * l * 0.45, -w * l * 0.34, u * l * 0.34];
      return { t: 0.42 - Math.cos(a) * 0.2 + k * 0.045 - side * dx * 0.12 + (rnd(s + j * 5 + side + 9) - 0.5) * 0.4, d: `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(x + u * l)} ${r1(y + w * l)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z` };
    });
  });
  const cherries = k > 4 ? [] : range(2).filter((j) => rnd(s + j * 13 + 4) > 0.45).flatMap((j) => { const [x, y] = p(0.48 + j * 0.24); return [0, 1].map((m) => ({ t: rnd(s + j * 9 + m), d: `M${r1(x + m * 1.5 - 0.7)} ${r1(y + 0.8 + rnd(s + j + m) * 0.9)}h.1` })); });
  return { front: Math.sin(a) >= 0, leaves, cherries, rib: line([p(0), p(0.5), p(1)]) };
}); });
const SHRUBS = [0, 1].map(branches);

function CoffeeShape({ v }: { v: number }) {
  const layer = (front: boolean) => {
    const own = SHRUBS[v].filter((b) => b.front === front);
    return (
      <>
        <path d={own.map((b) => b.rib).join("")} stroke="#4A3A22" strokeWidth={0.6} fill="none" />
        {gather(own.flatMap((b) => b.leaves), (q) => mixHex(front ? "#14502E" : "#0C3A24", front ? "#86CC62" : "#4C9748", step(q.t, 4)), (q) => q.d).map(([tone, d]) => <path key={tone} d={d} fill={tone} />)}
        {gather(own.flatMap((b) => b.cherries), (q) => (q.t < 0.16 ? "#B9C64A" : q.t < 0.5 ? "#9E1F1C" : "#D2332A"), (q) => q.d).map(([tone, d]) => <path key={tone} d={d} stroke={tone} strokeWidth={1.800} strokeLinecap="round" />)}
      </>
    );
  };
  return <>{layer(false)}<path d="M-1 0.500 L-0.500 -29 H0.400 L1.100 0.500 Z" fill="#5A4329" />{layer(true)}</>;
}
/** Put this once inside `Real`; `Coffee` then draws from it. */
export const CoffeeStock = ({ uid }: { uid: string }) => <defs>{[0, 1].map((v) => <g key={v} id={`coffee${v}${uid}`}><CoffeeShape v={v} /></g>)}</defs>;
/** A coffee shrub with ripe cherries, 30 wide and 32 high. */
export function Coffee({ uid, p, s = 1, i = 0 }: { uid: string; p: Pt; s?: number; i?: number }) {
  const paint = usePaint();
  return <g transform={`translate(${r1(p[0])} ${r1(p[1])}) scale(${i % 3 === 1 ? -s : s} ${s})`}><ellipse cx={i % 3 === 1 ? -3 : 3} cy={1} rx={16} ry={6} fill={paint("shade")} /><use href={`#coffee${i % 2}${uid}`} /></g>;
}

// -------------------------------------------------------------- building

/** Courses of brick on a flat face, `w` by `h`. */
export function Bricks({ w, h, tone = "#B4603F", dark = 0 }: { w: number; h: number; tone?: string; dark?: number }) {
  const rows = Math.max(1, Math.round(h / 3.2));
  const step_ = h / rows;
  return (
    <>
      <rect width={w} height={h} fill={tone} />
      {["#D98A62", "#7E3A26"].map((c, k) => <path key={c} fill={c} fillOpacity={0.5} d={range(rows * 2).map((i) => { const row = Math.floor(rnd(i * 7 + k * 50 + w) * rows); const x = clamp(Math.floor(rnd(i * 5 + k * 30) * (w / 7)) * 7 + (row % 2) * 3.5, 0, w - 6); return `M${r1(x)} ${r1(row * step_)}h6v${r1(step_)}h-6Z`; }).join("")} />)}
      <path d={range(rows - 1).map((r) => `M0 ${r1((r + 1) * step_)}H${w}`).join("") + range(rows).flatMap((r) => range(Math.ceil(w / 7)).map((c) => ({ x: c * 7 + (r % 2) * 3.5, r }))).filter((q) => q.x > 0 && q.x < w).map((q) => `M${r1(q.x)} ${r1(q.r * step_)}v${r1(step_)}`).join("")} stroke="#E8CDB4" strokeOpacity={0.55} strokeWidth={0.5} fill="none" />
      {dark > 0 && <rect width={w} height={h} fill="#1A0A05" fillOpacity={dark} />}
    </>
  );
}

/** A house whose ridge runs along x: plastered walls on a plinth and a roof of tiles, or of corrugated metal. `children` are its doors and windows. */
export function House({ o, x, y, w, d, h, rise = 18, over = 4, wall = ["#F3EDDD", "#C3B79D"], roof = ["#C96B49", "#7A3524"], metal = false, children }: { o: Pt; x: number; y: number; w: number; d: number; h: number; rise?: number; over?: number; wall?: [string, string]; roof?: [string, string]; metal?: boolean; children?: ReactNode }) {
  const paint = usePaint();
  const eave = h - (rise * over) / (d / 2);
  const p = (f: number, g: number): Pt => at(o, mix(x - over, x + w + over, f), mix(y + d + over, y + d / 2, g), mix(eave, h + rise, g));
  const [X, mid] = [x + w, y + d / 2];
  const rows = Math.max(4, Math.round(Math.hypot(d / 2, rise) / 3.4));
  const cols = Math.round((w + 2 * over) / 3.6);
  const scallop = (g: number) => `M${p(0, g).join(" ")}${range(cols).map((i) => { const [a, b] = [p((i + 0.5) / cols, g), p((i + 1) / cols, g)]; return `Q${a[0]} ${r1(a[1] + 1.5)} ${b.join(" ")}`; }).join("")}`;
  const tile = (i: number, k: number) => { const [c, r] = [Math.floor(rnd(i * 3 + k * 70 + w) * cols), Math.floor(rnd(i * 3 + 1 + k * 70) * rows)]; return `M${[p(c / cols, r / rows), p((c + 1) / cols, r / rows), p((c + 1) / cols, (r + 1) / rows), p(c / cols, (r + 1) / rows)].map((q) => q.join(" ")).join("L")}Z`; };
  return (
    <>
      <polygon points={poly([at(o, x - 2, y + d), at(o, x + w, y + d + 9), at(o, x + w + 11, y + d + 4), at(o, x + w + 11, y + 4), at(o, x + w, y)])} fill="#06140E" fillOpacity={0.28} />
      <Box at={o} x={x} y={y} w={w} d={d} h={h} top="#3B2A1E" left={wall[0]} right={wall[1]} />
      <polygon points={poly([at(o, X, y + d, h), at(o, X, mid, h + rise), at(o, X, y, h)])} fill={wall[1]} />
      <polygon points={poly([at(o, x, y + d, h), at(o, X, y + d, h), at(o, X, y + d, h - 7), at(o, x, y + d, h - 7)])} fill="#2A1A10" fillOpacity={0.2} />
      <Box at={o} x={x - 0.6} y={y - 0.6} w={w + 1.2} d={d + 1.2} h={4} top="#9C948A" left="#A39B8E" right="#756D62" />
      {children}
      <polygon points={poly([at(o, X, mid, h + rise), at(o, X + over, mid, h + rise), at(o, X + over, y - over, eave), at(o, X, y - over, eave)])} fill="#4A2A1C" />
      <polygon points={poly([p(0, 0), p(1, 0), p(1, 1), p(0, 1)])} fill={roof[0]} />
      {metal ? (
        <><path d={range(cols * 2 + 1).map((i) => line([p(i / (cols * 2), 0), p(i / (cols * 2), 1)])).join("")} stroke={roof[1]} strokeOpacity={0.6} strokeWidth={0.7} /><path d={range(cols * 2).map((i) => line([p((i + 0.4) / (cols * 2), 0), p((i + 0.4) / (cols * 2), 1)])).join("")} stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={0.6} /><path d={line([p(0, 0.5), p(1, 0.5)])} stroke={roof[1]} strokeOpacity={0.7} strokeWidth={0.8} /></>
      ) : (
        <>
          {["#FFC49A", roof[1]].map((tone, k) => <path key={tone} d={range(Math.round(cols * rows * 0.16)).map((i) => tile(i, k)).join("")} fill={tone} fillOpacity={k ? 0.35 : 0.28} />)}
          <path d={range(cols + 1).map((i) => line([p(i / cols, 0), p(i / cols, 1)])).join("")} stroke={roof[1]} strokeOpacity={0.3} strokeWidth={0.5} />
          <path d={range(rows).map((r) => scallop(r / rows)).join("")} stroke={roof[1]} strokeWidth={0.9} fill="none" /><path d={range(rows).map((r) => scallop(r / rows)).join("")} transform="translate(0 -0.8)" stroke="#FFD2AE" strokeOpacity={0.5} strokeWidth={0.5} fill="none" />
        </>
      )}
      <polygon points={poly([p(0, 0), p(1, 0), p(1, 1), p(0, 1)])} fill={paint("lit")} />
      <path d={line([p(1, 0), p(1, 1), at(o, X + over, y - over, eave)])} stroke="#F0E4CF" strokeWidth={1.700} strokeLinejoin="round" fill="none" /><path d={line([p(0, 0), p(1, 0)])} stroke="#5B3A28" strokeWidth={1.200} transform="translate(0 0.800)" />
      <path d={line([p(0, 1), p(1, 1)])} stroke={roof[1]} strokeWidth={3} strokeLinecap="round" /><path d={line([p(0, 1), p(1, 1)])} transform="translate(0 -0.700)" stroke={metal ? "#E8F1F0" : "#E59A76"} strokeWidth={1.300} strokeLinecap="round" />
    </>
  );
}

/** Glazed window in the wall that faces the lower left. */
export const Pane = ({ o, x, y, z, w, h }: { o: Pt; x: number; y: number; z: number; w: number; h: number }) => (
  <Face o={at(o, x, y, z + h)}>
    <rect x={-1} y={-1} width={w + 2} height={h + 2} fill="#7A5536" /><rect width={w} height={h} fill="#1D4B58" /><path d={`M0 ${h * 0.7} L${w * 0.55} 0 H${w * 0.9} L${w * 0.1} ${h} H0 Z`} fill="#BFE9EC" fillOpacity={0.5} /><path d={`M${w / 2} 0 V${h} M0 ${h * 0.45} H${w}`} stroke="#8E6845" strokeWidth={1} /><rect x={-2} y={h + 1} width={w + 4} height={1.500} fill="#D9CDB5" />
  </Face>
);
/** Wooden door, or a dark opening when it stands open. */
export const Door = ({ o, x, y, w, h, open = false, tone = "#8A5C36" }: { o: Pt; x: number; y: number; w: number; h: number; open?: boolean; tone?: string }) => (
  <Face o={at(o, x, y, h)}>
    <rect x={-1.200} y={-1.200} width={w + 2.400} height={h + 1.200} fill="#5E4022" /><rect width={w} height={h} fill={open ? "#13272C" : tone} />
    {open ? <><path d={`M0 0 L${w * 0.28} 3 V${h - 1} L0 ${h} Z`} fill={tone} /><path d={`M${w * 0.28} ${h * 0.8} H${w} V${h} H0 Z`} fill="#6D7F7C" fillOpacity={0.6} /></> : <><path d={`M${w / 2} 0 V${h}`} stroke="#4A3018" strokeWidth={0.8} /><path d={`M${w * 0.1} 2 h${w * 0.3} v${h * 0.36} h${-w * 0.3} Z M${w * 0.6} 2 h${w * 0.3} v${h * 0.36} h${-w * 0.3} Z M${w * 0.1} ${h * 0.54} h${w * 0.3} v${h * 0.36} h${-w * 0.3} Z M${w * 0.6} ${h * 0.54} h${w * 0.3} v${h * 0.36} h${-w * 0.3} Z`} stroke="#4A3018" strokeOpacity={0.6} strokeWidth={0.5} fill="#FFFFFF" fillOpacity={0.1} /><circle cx={w * 0.44} cy={h * 0.52} r={0.700} fill="#F4D88A" /></>}
  </Face>
);

// ------------------------------------------------------- sacks and people

/** A full sack lying down, 15 wide and 9 high. */
export const Bag = ({ kind }: { kind: "jute" | "paddy" | "rice" }) => {
  const [base, dark, light] = { jute: ["#B98D58", "#6E4E2A", "#E2BE8A"], paddy: ["#DDB65C", "#8D6B26", "#F8E09C"], rice: ["#F2F1E8", "#9FA99F", "#FFFFFF"] }[kind];
  return (
    <>
      <path d="M-7 0.500 Q-8.500 -4 -6.500 -7.500 L-8 -8.600 Q0 -10.600 8 -8.600 L6.500 -7.500 Q8.500 -4 7 0.500 Q0 2 -7 0.500 Z" fill={base} /><path d="M3 -9.400 Q8 -9 8 -8.600 L6.500 -7.500 Q8.500 -4 7 0.500 Q4 1.300 1.500 1.200 Q5.500 -4 3 -9.400 Z" fill={dark} fillOpacity={0.5} /><path d="M-5.500 -7 Q-7 -4 -5.700 -0.600" stroke={light} strokeWidth={1.100} strokeLinecap="round" fill="none" />
      {kind === "rice" ? <path d="M-7.500 -5 Q0 -3.400 7.500 -5 L7.400 -2 Q0 -0.400 -7.400 -2 Z" fill="#14919B" /> : <path d="M-7 -6 Q0 -4.600 7 -6 M-7.500 -3.500 Q0 -2 7.500 -3.500 M-7.200 -1 Q0 0.500 7.200 -1 M-3.500 -8.500 V0.800 M0 -9 V1.200 M3.500 -8.500 V0.800" stroke={dark} strokeOpacity={0.4} strokeWidth={0.5} fill="none" />}
    </>
  );
};
/** A jute sack of coffee standing on (0, 0), 19 wide and 26 high. */
export function Jute() {
  const paint = usePaint();
  return (
    <>
      <ellipse cx={2} cy={0.500} rx={13} ry={4.500} fill={paint("shade")} />
      <path d="M-8.500 0 Q-11.500 -11 -7 -20 L-8.500 -25 Q0 -27.500 8.500 -25 L7 -20 Q11.500 -11 8.700 0 Q0 2.800 -8.500 0 Z" fill="#C2965F" /><path d="M2 -26.400 Q6 -26 8.500 -25 L7 -20 Q11.500 -11 8.700 0 Q5 1.400 2 1.400 Q7.500 -12 2 -26.400 Z" fill="#5A3D1E" fillOpacity={0.45} />
      <path d={range(6).map((i) => `M${r1(-9 - Math.sin(i / 1.7) * 0.8)} ${-2 - i * 3.3} Q0 ${r1(0.300 - i * 3.3)} ${r1(9 + Math.sin(i / 1.7) * 0.8)} ${-2 - i * 3.3}`).join("") + range(5).map((i) => `M${-6 + i * 3} -19.500 Q${r1(-7.600 + i * 3.800)} -10 ${-6.500 + i * 3.200} 0.800`).join("")} stroke="#6E4E2A" strokeOpacity={0.4} strokeWidth={0.5} fill="none" /><path d="M-7 -20 Q0 -18 7 -20" stroke="#6E4E2A" strokeWidth={1.400} fill="none" /><path d="M-6 -17 Q-8.500 -10 -6.500 -2.500" stroke="#F0D3A2" strokeOpacity={0.7} strokeWidth={1.300} strokeLinecap="round" fill="none" />
      <ellipse cy={-9.500} rx={4} ry={2.900} fill="none" stroke="#5A3D1E" strokeOpacity={0.75} strokeWidth={0.9} /><path d="M-3.200 -8 Q0 -11.500 3.200 -11" stroke="#5A3D1E" strokeOpacity={0.75} strokeWidth={0.9} fill="none" />
    </>
  );
}

export const SHIRTS = { white: ["#FBFBF6", "#B9C6C2"], clay: ["#C9764F", "#8A4529"], sky: ["#6FB7C9", "#35788E"], gold: ["#E3B552", "#A67A26"], mint: ["#3CCB9F", "#1B8C70"], plum: ["#8E6A9A", "#5B3F68"] } satisfies Record<string, [string, string]>;
/** Somebody standing at `p`. */
export const Folk = ({ c, p, s = 0.64, shirt = "mint", hat = false }: { c: Clock; p: Pt; s?: number; shirt?: keyof typeof SHIRTS; hat?: boolean }) => <g transform={put(p, s)}><Farmer c={c} shirt={SHIRTS[shirt] as [string, string]} hat={hat} /></g>;
