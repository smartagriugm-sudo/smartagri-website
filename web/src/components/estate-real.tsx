import type { ReactNode } from "react";
import { at, clamp, mixHex, r1, type Pt } from "./field-real-base";
import { Cabinet, Panels, Pole, rnd, usePaint } from "./field-real";
import { put } from "./research-scene";

// Oil palm estate: palms with separate leaflets, fresh fruit bunches, sacks of
// fertiliser and the soil station. Everything here belongs inside `Real`.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ------------------------------------------------------------------ palm

/** Fronds in three rings: old ones hang, young ones stand. `t` is how much light they get. */
const FRONDS = ([[9, 17.5, 6, 17, 0], [8, 18, 12.5, 14, 1], [5, 10, 13, 5, 2]] as const).flatMap(([n, len, rise, droop, ring]) => range(n).map((i) => {
  const a = ((i + ring * 0.4 + rnd(i + ring * 20) * 0.35) / n) * Math.PI * 2;
  const L = len * (0.9 + rnd(i + ring * 30) * 0.2);
  const p = (t: number): Pt => [Math.cos(a) * L * t, -27 + Math.sin(a) * L * t * 0.5 - (rise * t * 1.6 - droop * t * t)];
  const steps = ring === 2 ? 9 : 13;
  const leaves = range(steps).flatMap((k) => {
    const t = 0.14 + (k / (steps - 1)) * 0.86;
    const [x, y] = p(t);
    const [x1, y1] = p(t + 0.02);
    const q = Math.hypot(x1 - x, y1 - y) || 1;
    const [dx, dy] = [(x1 - x) / q, (y1 - y) / q];
    const l = (ring === 2 ? 3.6 : 5.6) * Math.sin(Math.PI * (0.2 + 0.72 * t)) + 0.8;
    return [1, -1].map((s) => `M${r1(x)} ${r1(y)}l${r1(l * (dx * 0.5 - dy * 0.75 * s))} ${r1(l * (dy * 0.5 + dx * 0.75 * s + 0.32))}`);
  });
  return { ring, front: Math.sin(a), t: clamp(0.45 + Math.sin(a) * 0.25 - Math.cos(a) * 0.2 + ring * 0.12), d: leaves.join(""), rib: `M0 -27${range(6).map((k) => `L${p((k + 1) / 6).map(r1).join(" ")}`).join("")}` };
})).sort((a, b) => a.front + (a.ring === 2 ? 0.2 : 0) - b.front - (b.ring === 2 ? 0.2 : 0));
const TONES: Record<"healthy" | "weak", [string, string, string][]> = {
  healthy: [["#123F2C", "#4B9A4A", "#6F8F4A"], ["#17523A", "#63BD5C", "#8FB35A"], ["#2C7A45", "#9ADD78", "#B5D67F"]],
  // Hunger shows in the old fronds first: they turn yellow and brown while the youngest stay green.
  weak: [["#7A4A1C", "#DDA23A", "#A8752C"], ["#8A7324", "#E3C955", "#BFA043"], ["#4F8038", "#B9D468", "#B5C86C"]],
};
const TRUNK = range(44).map((i) => { const row = Math.floor(i / 4); const f = (i % 4) + (row % 2) * 0.5; return { x: -2.9 + f * 1.55, y: -1.5 - row * 2.15, t: clamp(0.85 - f * 0.22 + (rnd(i) - 0.5) * 0.3) }; }).filter((q) => q.x < 3);
const FRUIT = range(26).map((i) => { const s = i % 2 ? 1 : -1; const a = rnd(i * 3) * Math.PI * 2; const q = Math.sqrt(rnd(i * 3 + 1)); return { x: s * 3.1 + Math.cos(a) * q * 2, y: -22.4 + Math.sin(a) * q * 2.3, t: rnd(i * 3 + 2) }; });

/** Gathers strokes of the same tone, so a whole block of palms stays light to draw. */
export const gather = <T,>(list: T[], key: (q: T) => string, d: (q: T) => string) => [...list.reduce((m, q) => m.set(key(q), (m.get(key(q)) ?? "") + d(q)), new Map<string, string>())];
const step = (t: number, n: number) => Math.round(t * n) / n;
const dot = (x: number, y: number) => `M${r1(x)} ${r1(y)}h.1`;
type Kind = "healthy" | "weak";
const LEAVES = [FRONDS.filter((f) => f.front < -0.1), FRONDS.filter((f) => f.front >= -0.1)];

function PalmShape({ kind }: { kind: Kind }) {
  const crown = (list: typeof FRONDS) => [0, 1, 2].flatMap((ring) => {
    const own = list.filter((f) => f.ring === ring);
    const [dark, light, rib] = TONES[kind][ring];
    return [...gather(own, (f) => mixHex(dark, light, step(f.t, 4)), (f) => f.d).map(([tone, d]) => <path key={`${ring}${tone}`} d={d} stroke={tone} strokeWidth={0.95} strokeLinecap="round" fill="none" />), <path key={ring} d={own.map((f) => f.rib).join("")} stroke={rib} strokeWidth={0.7} fill="none" />];
  });
  return (
    <>
      {crown(LEAVES[0])}
      <path d="M-3.4 0.6 Q-2.400 -10 -2.600 -27 H2.600 Q2.400 -10 3.600 0.6 Q0 2.200 -3.400 0.600 Z" fill="#4B3727" />
      {gather(TRUNK, (q) => mixHex("#3C2A1D", "#A98963", step(q.t, 4)), (q) => `M${r1(q.x - 0.9)} ${r1(q.y)}l0.9 -2.1 0.9 2.1 -0.9 0.6Z`).map(([tone, d]) => <path key={tone} d={d} fill={tone} />)}
      {gather(FRUIT, (q) => mixHex("#5A1E14", "#EE8A35", step(q.t, 3)), (q) => dot(q.x, q.y)).map(([tone, d]) => <path key={tone} d={d} stroke={tone} strokeWidth={1.5} strokeLinecap="round" />)}
      {crown(LEAVES[1])}
    </>
  );
}
/** Put this once inside `Real`; `Palm` then draws from it. */
export const PalmStock = ({ uid }: { uid: string }) => <defs>{(["healthy", "weak"] as const).map((k) => <g key={k} id={`${k}${uid}`}><PalmShape kind={k} /></g>)}</defs>;
export const PalmUse = ({ uid, kind }: { uid: string; kind: Kind }) => <use href={`#${kind}${uid}`} />;
/** An oil palm 45 high. `over` draws on top of it and moves with the crown. */
export function Palm({ uid, p, s = 1, i = 0, kind = "healthy", sway = true, over }: { uid: string; p: Pt; s?: number; i?: number; kind?: Kind; sway?: boolean; over?: ReactNode }) {
  const paint = usePaint();
  return <g transform={`translate(${r1(p[0])} ${r1(p[1])}) scale(${i % 2 ? -s : s} ${s})`}><ellipse cx={i % 2 ? -3 : 3} cy={1} rx={17} ry={7} fill={paint("shade")} /><g className={sway ? "academy-sway" : undefined} style={sway ? { animationDelay: `${-((i * 7) % 50) / 10}s` } : undefined}><PalmUse uid={uid} kind={kind} />{over}</g></g>;
}

/** A fresh fruit bunch, 30 wide, lying on its stalk. */
const LOOSE = range(70).map((i) => { const a = rnd(i * 4 + 11) * Math.PI * 2; const q = Math.sqrt(rnd(i * 4 + 12)); const [x, y] = [Math.cos(a) * q * 14, Math.sin(a) * q * 11]; return { x, y, r: 1.9 + rnd(i * 4 + 13) * 0.7, t: clamp(0.62 - x / 34 - y / 26 + (rnd(i * 4 + 14) - 0.5) * 0.3) }; }).sort((a, b) => a.y - b.y);
export const Bunch = () => (
  <>
    <ellipse cx={2} cy={11} rx={17} ry={4} fill="#01090C" fillOpacity={0.35} /><path d="M-3 -9 L-5 -17 H2 L3 -9 Z" fill="#8A7346" /><ellipse rx={14.5} ry={11.5} fill="#3A120C" />
    {LOOSE.map((q, i) => <g key={i}><ellipse cx={r1(q.x)} cy={r1(q.y)} rx={r1(q.r * 0.85)} ry={r1(q.r)} fill={mixHex("#6B1E12", "#F39A3E", q.t)} /><circle cx={r1(q.x - 0.3)} cy={r1(q.y - q.r * 0.6)} r={0.65} fill="#2A0D09" /></g>)}
    <path d={range(12).map((i) => `M${r1(-12 + i * 2.2)} ${r1(-4 + rnd(i + 5) * 9)}l${r1(rnd(i) * 2 - 1)} -2.600`).join("")} stroke="#C9A765" strokeWidth={0.6} strokeLinecap="round" />
  </>
);

// ---------------------------------------------------------- sack, station

/** A woven fertiliser sack, 30 wide and 42 high, standing on (0, 0). */
export function Sack({ mark, tone = "#14919B", open }: { mark?: string; tone?: string; open?: string }) {
  const paint = usePaint();
  return (
    <>
      <ellipse cx={3} cy={1} rx={23} ry={7} fill={paint("shade")} />
      <path d="M-15 0 Q-19.500 -18 -13 -35 Q-15 -39 -15.500 -42 Q0 -39.500 15 -42 Q14.500 -38 13 -35 Q19.500 -18 15.500 0 Q0 5 -15 0 Z" fill="#F1EEDF" />
      <path d={range(9).map((i) => `M${r1(-14 + i * 3.5)} ${i % 8 ? -35 : -30} Q${r1(-17 + i * 4.25)} -18 ${r1(-14 + i * 3.5)} 2`).join("") + range(9).map((i) => `M${r1(-15 - Math.sin((i / 8) * Math.PI) * 2)} ${-i * 4} Q0 ${r1(3.500 - i * 4)} ${r1(15 + Math.sin((i / 8) * Math.PI) * 2)} ${-i * 4}`).join("")} stroke="#B9B294" strokeOpacity={0.45} strokeWidth={0.5} fill="none" />
      <path d="M-14.500 -26 Q0 -22.500 14.800 -26 L16.600 -9 Q0 -4.500 -16.400 -9 Z" fill={tone} /><path d="M-14.500 -24.500 Q0 -21 14.800 -24.500" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={0.9} fill="none" />
      <path d="M5 -40.500 Q10 -41 15 -42 Q14.500 -38 13 -35 Q19.500 -18 15.500 0 Q9 2.800 4 2.900 Q12 -18 5 -40.500 Z" fill="#3C3218" fillOpacity={0.24} /><path d="M-11 -33 Q-15 -18 -11.500 -2" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2.200} strokeLinecap="round" fill="none" />
      <path d="M-13 -35 Q0 -32.500 13 -35" stroke="#9A8A5C" strokeWidth={1.600} fill="none" /><path d="M-13 -35.400 Q0 -32.900 13 -35.400" stroke="#F7F3DF" strokeWidth={1.100} strokeDasharray="1.600 1.600" fill="none" /><path d="M-6 -30 q3 2 4 5 M7 -31 q-2 3 -1 6 M-9 -4 q4 -2 5 -4" stroke="#8F8662" strokeOpacity={0.6} strokeWidth={0.7} fill="none" />
      {open && <><ellipse cy={-41.500} rx={15.500} ry={4.200} fill="#D8D2B8" /><ellipse cy={-41.200} rx={13} ry={3} fill={mixHex(open, "#1B120A", 0.35)} /><path d={range(26).map((i) => dot((rnd(i * 2 + 60) - 0.5) * 22, -41.200 + (rnd(i * 2 + 61) - 0.5) * 3.600)).join("")} stroke={open} strokeWidth={1.800} strokeLinecap="round" /></>}
      {mark && <text y={-10.500} textAnchor="middle" fontSize={13} fontWeight={600} fill="#FFFFFF">{mark}</text>}
    </>
  );
}

/** Solar post with its box of electronics. */
export const SolarPost = ({ p, h = 46, s = 1 }: { p: Pt; h?: number; s?: number }) => <g transform={put(p, s)}><Pole h={h} w={2.8} /><g transform={`translate(0 ${9 - h})`}><Cabinet w={12} h={15} /></g><Panels q={[[-15, -h - 2], [6, -h - 9], [16, -h - 3], [-5, -h + 5]]} cols={4} rows={2} /></g>;

/** Cut fronds stacked between the palm rows, as estates do. */
export const FrondPile = ({ o, x, y, w }: { o: Pt; x: number; y: number; w: number }) => <path d={range(Math.round(w / 2.4)).map((i) => { const [a, b] = at(o, x + i * 2.4, y + rnd(i + x) * 5); return `M${a} ${b}l${r1(5 + rnd(i) * 5)} ${r1(1 - rnd(i + 3) * 4)}`; }).join("")} stroke="#8A7040" strokeWidth={0.9} strokeLinecap="round" fill="none" />;

/** Grass on a hillside, drawn straight on the picture. */
export const Grass = ({ spots }: { spots: Pt[] }) => <>{["#2F6B3A", "#8CC76A"].map((tone, k) => <path key={tone} d={spots.map(([x, y], i) => [-2.400, 0.400, 2.800].map((a, n) => `M${r1(x + k)} ${r1(y)}q${r1(a * 0.3)} -3 ${r1(a + k)} ${r1(-4.500 - rnd(i * 3 + n) * 3)}`).join("")).join("")} stroke={tone} strokeWidth={1} strokeLinecap="round" fill="none" />)}</>;
