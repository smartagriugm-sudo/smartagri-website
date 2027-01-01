import { createContext, useContext, type ReactNode } from "react";
import { at, Box, clamp, mixHex, MINT, poly, r1, type Pt } from "./field-real-base";
import { Face, Ground, line, mixPt, type Clock } from "./academy-scene";
import { Live } from "./research-scene";

// Closer-to-life versions of the things in the open field drawings: soil with
// grain, plants with separate leaves, metal and glass that catch the light.
// The light always comes from the upper left.

const ArtId = createContext("");
/** For a second `<svg>` of the same drawing: it reuses what the first one defined under `uid`. */
export const Same = ({ uid, children }: { uid: string; children: ReactNode }) => <ArtId.Provider value={uid}>{children}</ArtId.Provider>;
/** Gives a paint that `Real` defined. */
export const usePaint = () => { const id = useContext(ArtId); return (name: string) => `url(#${name}${id})`; };
const useRef_ = () => { const id = useContext(ArtId); return (name: string) => `#${name}${id}`; };

/** Repeatable random numbers from 0 to 1, the same on the server and in the browser. */
export const rnd = (n: number) => { let t = Math.imul(n + 1, 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const ACROSS: Record<string, [number, string][]> = {
  metal: [[0, "#8CA19C"], [0.3, "#FFFFFF"], [0.6, "#D3DFDB"], [1, "#748C87"]],
  tank: [[0, "#0B5765"], [0.22, "#2BB3BA"], [0.38, "#7FDBDD"], [0.6, "#1A939C"], [1, "#07414D"]],
  shell: [[0, "#B7C7C3"], [0.1, "#F5F9F8"], [0.45, "#FFFFFF"], [0.8, "#DDE7E4"], [1, "#9DB1AC"]],
  cap: [[0, "#0A0E10"], [0.2, "#4A575D"], [0.5, "#232C31"], [1, "#050708"]],
  jet: [[0, "rgba(255,255,255,0.75)"], [0.35, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]],
  brass: [[0, "#8A6420"], [0.35, "#F4D88A"], [1, "#8F6A26"]],
  trunk: [[0, "#A07B55"], [0.5, "#7A5A3C"], [1, "#4C3623"]],
};
const DOWN: Record<string, [number, string][]> = {
  sky: [[0, "#FFFFFF"], [0.55, "#E4EFF0"], [1, "#A9C2C7"]],
  storm: [[0, "#C3D2D6"], [0.5, "#93A9B0"], [1, "#5C747C"]],
  wood: [[0, "#CFA26B"], [1, "#A8783F"]],
  plank: [[0, "#8C6438"], [1, "#5E4022"]],
  feather: [[0, "#A87F55"], [0.6, "#7E5836"], [1, "#5C3E26"]],
  breast: [[0, "#CBB08A"], [0.5, "#F1E6CF"], [1, "#D5BF9B"]],
  skin: [[0, "#E6B58A"], [1, "#B67A50"]],
  sleeve: [[0, "#1E9A7C"], [0.45, "#4FDDB1"], [1, "#18806A"]],
  straw: [[0, "#F8EBC0"], [1, "#C79F55"]],
  cell: [[0, "#2F6FB0"], [0.5, "#123C70"], [1, "#0A2346"]],
  lcd: [[0, "#C2CEC9"], [1, "#DFE8E3"]],
  pond: [[0, "#A4DAD4"], [0.35, "#58B3B3"], [1, "#2A8489"]],
  deep: [[0, "#4FB4B8"], [0.25, "#2B8F98"], [1, "#0B4551"]],
  dusk: [[0, "#0D4452"], [0.6, "#2C7882"], [1, "#6FB0AE"]],
  concrete: [[0, "#E3E7E2"], [0.55, "#BCC6C0"], [1, "#7F8F89"]],
  steel: [[0, "#3A9DB0"], [0.5, "#15697C"], [1, "#0A4353"]],
};

/** Wraps a drawing and defines its paints and repeated plants under ids of its own. */
export function Real({ uid, children }: { uid: string; children: ReactNode }) {
  const stops = (s: [number, string][]) => s.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />);
  return (
    <ArtId.Provider value={uid}>
      <defs>
        {Object.entries(ACROSS).map(([k, s]) => <linearGradient key={k} id={`${k}${uid}`}>{stops(s)}</linearGradient>)}
        {Object.entries(DOWN).map(([k, s]) => <linearGradient key={k} id={`${k}${uid}`} x2="0" y2="1">{stops(s)}</linearGradient>)}
        <radialGradient id={`shade${uid}`}><stop offset="0.2" stopColor="#01090C" stopOpacity={0.5} /><stop offset="1" stopColor="#01090C" stopOpacity={0} /></radialGradient>
        <radialGradient id={`puff${uid}`}><stop offset="0" stopColor="#D9BE92" stopOpacity={0.9} /><stop offset="1" stopColor="#D9BE92" stopOpacity={0} /></radialGradient>
        <radialGradient id={`smoke${uid}`}><stop offset="0" stopColor="#DCE7E4" stopOpacity={0.8} /><stop offset="1" stopColor="#DCE7E4" stopOpacity={0} /></radialGradient>
        <radialGradient id={`round${uid}`} cx="0.36" cy="0.4" r="0.72"><stop offset="0" stopColor="#FFF3DC" stopOpacity={0.36} /><stop offset="0.42" stopColor="#FFF3DC" stopOpacity={0} /><stop offset="0.55" stopColor="#1B0B04" stopOpacity={0} /><stop offset="1" stopColor="#1B0B04" stopOpacity={0.68} /></radialGradient>
        <radialGradient id={`bell${uid}`} cx="0.5" cy="0.5"><stop offset="0" stopColor="#10181B" /><stop offset="0.5" stopColor="#37474C" /><stop offset="0.82" stopColor="#8FA29E" /><stop offset="1" stopColor="#EEF4F2" /></radialGradient>
        <radialGradient id={`glass${uid}`} cx="0.35" cy="0.3"><stop offset="0" stopColor="#7FD6E4" /><stop offset="0.35" stopColor="#1B5C70" /><stop offset="1" stopColor="#04141A" /></radialGradient>
        <radialGradient id={`sun${uid}`}><stop offset="0" stopColor="#FFF9DD" /><stop offset="0.3" stopColor="#FFE08A" /><stop offset="0.42" stopColor="#FFD36B" stopOpacity={0.5} /><stop offset="1" stopColor="#FFD36B" stopOpacity={0} /></radialGradient>
        <linearGradient id={`lit${uid}`} x2="1" y2="0.6"><stop offset="0" stopColor="#FFF6DD" stopOpacity={0.26} /><stop offset="0.5" stopColor="#FFF6DD" stopOpacity={0} /><stop offset="1" stopColor="#0A0603" stopOpacity={0.2} /></linearGradient>
        {[0, 1].map((v) => <g key={v} id={`rice${v}${uid}`}><RiceShape v={v} /></g>)}
        {[0, 1].map((v) => <g key={v} id={`crop${v}${uid}`}><CropShape v={v} /></g>)}
        {[0, 1].map((v) => <g key={v} id={`paddy${v}${uid}`}><YoungShape v={v} /></g>)}
        {[0, 1].map((v) => <g key={v} id={`wilt${v}${uid}`}><YoungShape v={v} dry /></g>)}
      </defs>
      {children}
    </ArtId.Provider>
  );
}

// ------------------------------------------------------------------ land

/** Grains scattered over a piece of ground, as one path per tone. */
export function Grain({ x = 0, y = 0, w, d, n, tones, seed = 1, size = 1 }: { x?: number; y?: number; w: number; d: number; n: number; tones: string[]; seed?: number; size?: number }) {
  return <>{tones.map((tone, k) => <path key={tone} d={range(n).map((i) => { const s = seed * 997 + k * 311 + i * 2; return `M${r1(x + rnd(s) * w)} ${r1(y + rnd(s + 1) * d)}h.1`; }).join("")} stroke={tone} strokeWidth={r1((0.9 + k * 0.45) * size)} strokeLinecap="round" />)}</>;
}

const LAYERS = { soil: ["#7A5A3A", "#5A4029", "#A98A62"], sand: ["#CDB079", "#A98A56", "#F0E0B6"] };
/** One cut side of the land, `w` long and `h` high, with layers, stones and roots. */
export function Cut({ w, h, seed, kind }: { w: number; h: number; seed: number; kind: keyof typeof LAYERS }) {
  const [mid, deep, stone] = LAYERS[kind];
  const edge = (f: number, k: number) => `M0 ${r1(h * f)} ${range(Math.ceil(w / 12)).map((i) => `L${r1(Math.min(w, (i + 1) * 12))} ${r1(h * f + (rnd(seed + k * 50 + i) - 0.5) * h * 0.22)}`).join(" ")} V${h} H0 Z`;
  return (
    <>
      <path d={edge(0.3, 1)} fill={mid} fillOpacity={0.75} /><path d={edge(0.66, 2)} fill={deep} fillOpacity={0.75} />
      {range(Math.round(w / 11)).map((i) => { const s = seed * 31 + i * 5; const r = 0.6 + rnd(s + 2) * 1.5; return <ellipse key={i} cx={r1(3 + rnd(s) * (w - 6))} cy={r1(h * 0.35 + rnd(s + 1) * h * 0.5)} rx={r1(r * 1.3)} ry={r1(r)} fill={stone} fillOpacity={0.35 + rnd(s + 3) * 0.5} />; })}
      {kind === "soil" && <path d={range(Math.round(w / 9)).map((i) => `M${r1(rnd(seed + i * 7) * w)} ${r1(h * 0.05)} q${r1(rnd(seed + i * 7 + 1) * 3 - 1.5)} ${r1(h * 0.18)} ${r1(rnd(seed + i * 7 + 2) * 4 - 2)} ${r1(h * (0.2 + rnd(seed + i * 7 + 3) * 0.3))}`).join("")} stroke="#3E2A1A" strokeOpacity={0.6} strokeWidth={0.6} fill="none" />}
    </>
  );
}

/** A block of land with cut sides, grain on top and light that falls from the left. */
export function Plot({ o, w, d, h = 14, top, kind = "soil", tones, shade = 1 }: { o: Pt; w: number; d: number; h?: number; top: string; /** Strength of the shadow below it. */ shade?: number; kind?: keyof typeof LAYERS; tones: string[] }) {
  const paint = usePaint();
  const [cx, cy] = at(o, w / 2, d / 2);
  const [near, side] = kind === "soil" ? ["#8F6C48", "#6A4D33"] : ["#DEC48E", "#B3955F"];
  return (
    <>
      <ellipse cx={cx} cy={cy + h + 8} rx={(w + d) * 0.52} ry={(w + d) * 0.3} fill={paint("shade")} fillOpacity={shade} />
      <Box at={o} x={0} y={0} z={-h} w={w} d={d} h={h} top={top} left={near} right={side} />
      <Face o={at(o, 0, d)}><Cut w={w} h={h} seed={3} kind={kind} /></Face>
      <g transform={`matrix(-0.866 0.46 0 1 ${at(o, w, 0).join(" ")})`}><Cut w={d} h={h} seed={11} kind={kind} /><rect width={d} height={h} fill="#120A04" fillOpacity={0.3} /></g>
      <Ground o={o}><Grain w={w} d={d} n={Math.round((w * d) / 170)} tones={tones} /><rect width={w} height={d} fill={paint("lit")} /></Ground>
      <path d={line([at(o, 0, d), at(o, w, d), at(o, w, 0)])} stroke="#FFF3D2" strokeOpacity={0.35} strokeWidth={0.9} fill="none" />
    </>
  );
}

/** Small tufts of grass at the given places. */
export function Tufts({ o, spots }: { o: Pt; spots: [number, number][] }) {
  const blades = (k: number) => spots.map(([x, y], i) => { const [a, b] = at(o, x, y); return [-1, 0, 1].map((m) => `M${a} ${b} q${r1(m * 0.8)} ${-3 - k} ${r1(m * (2 + rnd(i * 3 + k) * 2) + k - 0.5)} ${r1(-4 - rnd(i * 5 + m + k) * 3)}`).join(""); }).join("");
  return <><path d={blades(0)} stroke="#4C7A3A" strokeWidth={1} strokeLinecap="round" fill="none" /><path d={blades(1)} stroke="#86AE55" strokeWidth={0.7} strokeLinecap="round" fill="none" /></>;
}
/** Spots for tufts along the edges of a plot. */
export const fringe = (w: number, d: number, n: number, seed = 5): [number, number][] => range(n).map((i) => { const [a, b, c] = [rnd(seed + i * 3), rnd(seed + i * 3 + 1), rnd(seed + i * 3 + 2)]; return a < 0.3 ? [b * w, 2 + c * 5] : a < 0.55 ? [2 + c * 5, b * d] : a < 0.8 ? [b * w, d - 2 - c * 4] : [w - 2 - c * 4, b * d]; });

// ---------------------------------------------------------------- plants

/** A narrow leaf from (x, y) that leans `dx` and rises `up`, then droops. */
const blade = (x: number, dx: number, up: number, droop: number, w: number) => `M${r1(x - w)} 0 Q${r1(x + dx * 0.25 - w)} ${r1(-up * 0.95)} ${r1(x + dx)} ${r1(-up + droop)} Q${r1(x + dx * 0.25 + w * 1.4)} ${r1(-up * 0.85)} ${r1(x + w)} 0 Z`;
function RiceShape({ v }: { v: number }) {
  const s = v * 40;
  const ears = [[-8, -19, 6], [-3, -23, 5], [3, -22, 5.5], [8, -18, 6]].map(([dx, top, fall], i) => { const j = rnd(s + i) * 3 - 1.5; return `M${r1(dx * 0.15)} -9 Q${r1(dx * 0.4 + j)} ${top} ${r1(dx + j)} ${r1(top + 2)} q${dx < 0 ? -3.5 : 3.5} 1 ${dx < 0 ? -4 : 4} ${fall}`; });
  return (
    <>
      <ellipse rx={8} ry={3} fill="#2A1C0C" fillOpacity={0.35} />
      {["#4F7D35", "#6C9A40", "#8DB04C", "#B3B356", "#7BA544"].map((tone, k) => <path key={tone} fill={tone} d={[0, 1].map((m) => { const q = s + k * 9 + m * 4; const side = (k + m) % 2 ? 1 : -1; return blade(side * rnd(q) * 2, side * (3 + rnd(q + 1) * 10), 14 + rnd(q + 2) * 8, rnd(q + 3) * 6, 0.75); }).join("")} />)}
      <path d={ears.join("")} stroke="#A98B3A" strokeWidth={0.7} fill="none" />
      <path d={ears.map((e) => e.replace(/^M\S+ \S+ Q\S+ \S+ /, "M")).join("")} stroke="#C49A3A" strokeWidth={2.2} strokeDasharray="0.5 1.5" strokeLinecap="round" fill="none" />
      <path d={ears.map((e) => e.replace(/^M\S+ \S+ Q\S+ \S+ /, "M")).join("")} transform="translate(-0.5 -0.5)" stroke="#F3DC93" strokeWidth={1} strokeDasharray="0.5 1.5" strokeLinecap="round" fill="none" />
    </>
  );
}
/** Rice before it flowers: upright and green, or yellow and bent when it lacks water. */
function YoungShape({ v, dry = false }: { v: number; dry?: boolean }) {
  const s = v * 40 + 300;
  const tones = dry ? ["#8A6F33", "#B8944A", "#D9B968", "#C4A253", "#E6CF8C"] : ["#2F7A3C", "#4C9F47", "#74C25A", "#5BAF4C", "#A5DB79"];
  return (
    <>
      <ellipse rx={6} ry={2.3} fill="#0B2A22" fillOpacity={0.28} />
      {tones.map((tone, k) => <path key={tone} fill={tone} d={[0, 1].map((m) => { const q = s + k * 9 + m * 4; const side = (k + m) % 2 ? 1 : -1; return blade(side * rnd(q) * 1.8, side * (1.5 + rnd(q + 1) * (dry ? 8 : 6)), (dry ? 8 : 12) + rnd(q + 2) * 5, rnd(q + 3) * (dry ? 7 : 3), 0.75); }).join("")} />)}
    </>
  );
}
/** A leafy crop. `tones` are its colours: shaded and lit on the left, shaded and lit on the right, and the stem. */
export function CropShape({ v, tones = ["#2F8A4E", "#9BDD7A", "#1F6B42", "#57AE5E", "#4A7A3C"] }: { v: number; tones?: [string, string, string, string, string] }) {
  const leaves = range(15).map((i) => { const s = v * 60 + i * 4; const a = (i % 2 ? 1 : -1) * (14 + rnd(s) * 78); const y = -3 - (i / 15) * 12 - rnd(s + 1) * 2; return { a, y, l: 7.5 + rnd(s + 2) * 3 - i * 0.16, t: i }; });
  const tone = (t: number, a: number) => mixHex(tones[a < 0 ? 0 : 2], tones[a < 0 ? 1 : 3], clamp(t / 15));
  return (
    <>
      <ellipse rx={9} ry={3.6} fill="#20140A" fillOpacity={0.35} />
      <path d="M-0.9 0 L-0.4 -15 H0.4 L0.9 0 Z M0 -6 L-4 -10 M0 -8 L4 -12" fill={tones[4]} stroke={tones[4]} strokeWidth={0.7} />
      {leaves.map(({ a, y, l, t }) => (
        <g key={t} transform={`translate(0 ${r1(y)}) rotate(${r1(a)})`}>
          <path d={`M0 0 Q${r1(-l * 0.34)} ${r1(-l * 0.5)} 0 ${r1(-l)} Q${r1(l * 0.34)} ${r1(-l * 0.5)} 0 0 Z`} fill={tone(t, a)} /><path d={`M0 -0.5 V${r1(-l * 0.86)}`} stroke="#E3F7C6" strokeOpacity={0.45} strokeWidth={0.4} />
        </g>
      ))}
    </>
  );
}
/** A rice hill or a leafy crop out of the definitions, swaying if `sway`. */
export function Grown({ kind, p, s = 1, i, sway = true }: { kind: "rice" | "crop" | "paddy" | "wilt"; p: Pt; s?: number; i: number; sway?: boolean }) {
  const ref = useRef_();
  return <g transform={`translate(${p[0]} ${p[1]}) scale(${i % 3 === 1 ? -s : s} ${s})`}><use href={ref(`${kind}${i % 2}`)} className={sway ? "academy-sway" : undefined} style={{ animationDelay: `${-((i * 7) % 50) / 10}s` }} /></g>;
}

const CROWN = range(46).map((i) => { const a = rnd(i * 3 + 900) * Math.PI * 2; const q = Math.sqrt(rnd(i * 3 + 901)); const x = Math.cos(a) * q * 11; const y = -24 + Math.sin(a) * q * 9.5; return { x, y, r: 2.6 + rnd(i * 3 + 902) * 1.9, t: clamp(0.5 - x / 30 - (y + 24) / 22 + (rnd(i * 7) - 0.5) * 0.25) }; }).sort((a, b) => a.t - b.t);
/** A broadleaf tree with a trunk, branches and a crown of leaf clusters. */
export function RealTree({ at: [a, b], s = 1 }: { at: Pt; s?: number }) {
  const paint = usePaint();
  return (
    <g transform={`translate(${a} ${b}) scale(${s})`}>
      <ellipse cx={3} rx={14} ry={4.6} fill={paint("shade")} />
      <path d="M-2.2 0.5 Q-1.2 -8 -1.3 -14 L-6 -20 M1.3 -14 L6 -21 M-2.2 0.5 Q-1 -8 -1.3 -18 H1.3 Q1.2 -8 2.6 0.5 Q0 1.6 -2.2 0.5 Z" fill={paint("trunk")} stroke="#5E442C" strokeWidth={1} />
      {CROWN.map(({ x, y, r, t }, i) => <path key={i} transform={`translate(${r1(x)} ${r1(y)}) rotate(${(i * 47) % 360}) scale(${r1(r / 3.2 * 10) / 10})`} d="M-3 0 Q-3.4 -2.6 -1 -2.8 Q1 -4 2.4 -1.8 Q4 0 2.2 1.8 Q0.6 3.6 -1 2.5 Q-3 2.6 -3 0 Z" fill={mixHex("#14503A", "#86CF6E", t)} />)}
    </g>
  );
}

// ------------------------------------------------------------- equipment

/** Solar panel from its four corners (far left, far right, near right, near left), with cells, frame and a reflection. */
export function Panels({ q, cols = 4, rows = 2 }: { q: [Pt, Pt, Pt, Pt]; cols?: number; rows?: number }) {
  const paint = usePaint();
  const p = (f: number, g: number) => mixPt(mixPt(q[0], q[1], f), mixPt(q[3], q[2], f), g).map(r1) as Pt;
  const low = q.map(([x, y]) => [x, y + 2] as Pt);
  return (
    <>
      <polygon points={poly(low)} fill="#5E7275" />
      <polygon points={poly(q)} fill="#E6EEEC" />
      <polygon points={poly([p(0.03, 0.05), p(0.97, 0.05), p(0.97, 0.95), p(0.03, 0.95)])} fill={paint("cell")} />
      <path d={[...range(cols - 1).map((i) => line([p((i + 1) / cols, 0.05), p((i + 1) / cols, 0.95)])), ...range(rows - 1).map((i) => line([p(0.03, (i + 1) / rows), p(0.97, (i + 1) / rows)]))].join("")} stroke="#B9D9EE" strokeOpacity={0.75} strokeWidth={0.6} />
      <polygon points={poly([p(0.1, 0.05), p(0.34, 0.05), p(0.16, 0.95), p(0.03, 0.95), p(0.03, 0.5)])} fill="#FFFFFF" fillOpacity={0.2} />
    </>
  );
}

/** Steel post of height `h` standing on a small concrete foot. */
export function Pole({ h, w = 3.2 }: { h: number; w?: number }) {
  const paint = usePaint();
  return <><ellipse cx={3} cy={1} rx={11} ry={4} fill={paint("shade")} /><path d="M-5 -1.500 V1 A5 2 0 0 0 5 1 V-1.500 Z" fill="#9AA7A3" /><ellipse cy={-1.500} rx={5} ry={2} fill="#D2DBD8" /><rect x={-w / 2} y={-h} width={w} height={h - 1.5} fill={paint("metal")} /></>;
}

/** Weatherproof box with a door, a lock and a status light. */
export function Cabinet({ w, h, led = MINT }: { w: number; h: number; led?: string }) {
  const paint = usePaint();
  return <><rect x={-w / 2 + 1} y={1} width={w} height={h} rx={1.6} fill="#06191F" fillOpacity={0.35} /><rect x={-w / 2} width={w} height={h} rx={1.6} fill={paint("shell")} /><rect x={-w / 2 + 1.3} y={1.6} width={w - 2.6} height={h - 3.2} rx={1} fill="none" stroke="#9DB1AC" strokeWidth={0.5} /><rect x={-w * 0.28} y={h * 0.2} width={w * 0.56} height={h * 0.26} rx={0.6} fill="#12323B" /><circle cy={h * 0.68} r={Math.min(w, h) * 0.1} fill={led} /></>;
}

/** Camera under its sunshade with a round speaker below, on top of a post; (0, 0) is the camera. */
export function BirdCam({ lens, turn }: { lens: ReactNode; turn: (shape: ReactNode) => ReactNode }) {
  const paint = usePaint();
  return (
    <>
      <path d="M0 -10 V-16" stroke="#8CA19C" strokeWidth={2} /><Panels q={[[-20, -19], [9, -28], [22, -21], [-7, -11]]} cols={4} rows={2} />
      <rect x={-3} y={4} width={6} height={7} fill={paint("metal")} />
      {turn(
        <>
          <path d="M-13 -5 Q-13 -8.500 -9 -8.500 H9 Q15 -8.500 15 -2 Q15 5.500 9 5.500 H-9 Q-13 5.500 -13 2 Z" fill={paint("shell")} /><path d="M-13 1 V2 Q-13 5.500 -9 5.500 H9 Q14 5.500 15 0 Q12 3 8 3 H-9 Q-12 3 -13 1 Z" fill="#8CA19C" />
          <path d="M-15 -9 Q0 -12 15 -8.500 L16.500 -6.500 Q0 -10 -16 -6.500 Z" fill="#FFFFFF" stroke="#9DB1AC" strokeWidth={0.5} />
          <circle cx={-4} cy={-1} r={5.800} fill="#0A1114" /><circle cx={-4} cy={-1} r={4.400} fill={paint("glass")} stroke="#4A5A60" strokeWidth={0.7} />{lens}<circle cx={-5.500} cy={-2.600} r={0.900} fill="#FFFFFF" fillOpacity={0.9} />
          <path d="M5 -3.500 h6 M5 -1.500 h6 M5 0.500 h6" stroke="#9DB1AC" strokeWidth={0.7} /><circle cx={11} cy={-5.500} r={1.100} fill="#F0705A" />
        </>,
      )}
      <circle cx={1} cy={18.200} r={10} fill="#04141A" fillOpacity={0.4} /><circle cy={17} r={10} fill={paint("bell")} /><circle cy={17} r={10} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={0.7} /><circle cy={17} r={6.500} fill="none" stroke="#0A1114" strokeOpacity={0.5} strokeWidth={0.8} /><path d="M-7 12.500 A8.500 8.500 0 0 1 0 8.500" stroke="#FFFFFF" strokeWidth={1.300} strokeLinecap="round" fill="none" />
    </>
  );
}

/** White riser pipe with a brass sprinkler head, its nozzle 25 above the ground. */
export function RealRiser({ o, x, y }: { o: Pt; x: number; y: number }) {
  const paint = usePaint();
  const [a, b] = at(o, x, y);
  return (
    <g transform={`translate(${a} ${b})`}>
      <ellipse cx={2} rx={8} ry={3} fill={paint("shade")} /><rect x={-1.600} y={-21} width={3.200} height={21} fill={paint("metal")} /><rect x={-2.400} y={-7} width={4.800} height={2.400} rx={0.6} fill="#DCE8E5" />
      <rect x={-2} y={-25} width={4} height={4.500} rx={0.8} fill={paint("brass")} /><path d="M-5.500 -26.500 L5 -24.500 V-23 L-5.500 -24.500 Z" fill="#C99A3E" stroke="#7D5A1E" strokeWidth={0.4} /><circle cy={-26} r={1.300} fill="#F4D88A" />
    </g>
  );
}

/** Ribbed water tank on the ground. */
export function Tank({ p, r = 20, h = 34 }: { p: Pt; r?: number; h?: number }) {
  const paint = usePaint();
  const e = r * 0.45;
  return (
    <g transform={`translate(${p[0]} ${p[1]})`}>
      <ellipse cx={5} cy={4} rx={r * 1.35} ry={e * 1.45} fill={paint("shade")} />
      <path d={`M${-r} ${-h} V0 A${r} ${e} 0 0 0 ${r} 0 V${-h} Z`} fill={paint("tank")} />
      {range(5).map((i) => { const y = -h + 5 + i * (h - 6) / 5; return <path key={i} d={`M${-r} ${r1(y)} A${r} ${e} 0 0 0 ${r} ${r1(y)}`} stroke="#053843" strokeOpacity={0.55} strokeWidth={1.1} fill="none" transform="translate(0 1)" />; })}
      {range(5).map((i) => { const y = -h + 5 + i * (h - 6) / 5; return <path key={i} d={`M${-r} ${r1(y)} A${r} ${e} 0 0 0 ${r} ${r1(y)}`} stroke="#A9EEEE" strokeOpacity={0.5} strokeWidth={0.8} fill="none" />; })}
      <ellipse cy={-h} rx={r} ry={e} fill="#3CBBC1" /><path d={`M${-r} ${-h} A${r} ${e} 0 0 1 ${r} ${-h} A${r * 0.94} ${e * 0.8} 0 0 0 ${-r} ${-h} Z`} fill="#C4F4F2" fillOpacity={0.7} />
      <path d={`M${-r * 0.36} ${-h - 4} V${-h - 1} A${r * 0.36} ${e * 0.36} 0 0 0 ${r * 0.36} ${-h - 1} V${-h - 4} Z`} fill={paint("tank")} /><ellipse cy={-h - 4} rx={r * 0.36} ry={e * 0.36} fill="#67CFD2" />
      <path d={`M${r * 0.5} ${-h + e} V${e * 0.8}`} stroke="#DDE9E6" strokeWidth={1.600} /><path d={`M${r * 0.5} ${-h + e} V${e * 0.8}`} stroke="#8CA19C" strokeWidth={0.5} transform="translate(0.8 0)" />
    </g>
  );
}

/** Communication satellite seen from below, centred on its body. */
export function Satellite() {
  const paint = usePaint();
  const wing = (s: 1 | -1) => <Panels q={s < 0 ? [[-42, -8], [-12, -3], [-12, 7], [-42, 3]] : [[12, -3], [42, -8], [42, 3], [12, 7]]} cols={5} rows={2} />;
  return (
    <>
      <path d="M-13 2 H13" stroke="#9DB1AC" strokeWidth={1.600} />{wing(-1)}{wing(1)}
      <path d="M-8 -8 L0 -11 L9 -8 L1 -5 Z" fill="#FFF0BE" /><path d="M-8 -8 L1 -5 V11 L-8 7 Z" fill="#E3B45A" /><path d="M1 -5 L9 -8 V7 L1 11 Z" fill="#9B7230" />
      <path d="M-8 -3 L1 0 L9 -3 M-8 3 L1 6 L9 3 M-4 -6.500 V9" stroke="#FFF6D6" strokeOpacity={0.55} strokeWidth={0.6} fill="none" />
      <path d="M1 11 L1 14" stroke="#9DB1AC" strokeWidth={1.200} /><path d="M-7 13 Q1 21 9 13 Q1 16 -7 13 Z" fill={paint("shell")} /><ellipse cx={1} cy={13} rx={8} ry={2} fill="#C8D6D2" /><path d="M1 13 V18" stroke="#7E928D" strokeWidth={0.8} />
    </>
  );
}

const PUFFS = [[-20, 2, 7], [-13, -5, 9], [-2, -10, 11.5], [10, -6, 9.5], [19, 1, 7.5], [-8, 2, 9], [5, 1, 10], [13, 3, 7.5]];
/** Cumulus of overlapping puffs on a flat base. */
export function RealCloud({ dark = false }: { dark?: boolean }) {
  const paint = usePaint();
  const fill = paint(dark ? "storm" : "sky");
  return <>{PUFFS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={fill} />)}<path d="M-27 4 Q-26 9.500 -18 9.500 H18 Q27 9 26.500 3 Z" fill={dark ? "#647C84" : "#BACFD3"} /><path d="M-24 2 Q0 7 24 2 Q20 7.500 0 7 Q-20 7.500 -24 2 Z" fill="#FFFFFF" fillOpacity={dark ? 0.12 : 0.5} /></>;
}
/** Sun with a soft glow, 12 in radius. */
export function RealSun() { const paint = usePaint(); return <circle r={34} fill={paint("sun")} />; }

// ---------------------------------------------------------------- people

/** A farmer 52 high. `swing` is the stride from -1 to 1; `arms` draws relaxed arms, otherwise the scene draws them. */
export function Farmer({ c, swing = () => 0, arms = true, shirt = ["#3CCB9F", "#1B8C70"], hat = true }: { c: Clock; swing?: (u: number) => number; arms?: boolean; shirt?: [string, string]; hat?: boolean | "helmet" }) {
  const paint = usePaint();
  const leg = (u: number, s: 1 | -1) => { const q = swing(u) * s; const foot: Pt = [s * -2.4 + q * 7, -1.6 - Math.max(0, q) * 2]; const hip: Pt = [s * -2, -20]; const knee: Pt = [(hip[0] + foot[0]) / 2 + 1 + Math.abs(q) * 1.4, -10.5 - Math.max(0, q)]; return { hip, knee, foot }; };
  return (
    <>
      <ellipse cx={2} rx={13} ry={4} fill={paint("shade")} />
      {([1, -1] as const).map((s) => (
        <g key={s}>
          <Live c={c} as="path" fill="none" stroke={s > 0 ? "#173F4B" : "#245866"} strokeWidth={4.8} strokeLinecap="round" strokeLinejoin="round" f={(u) => { const { hip, knee, foot } = leg(u, s); return { d: line([hip, knee, [foot[0], foot[1] - 3]]) }; }} />
          <Live c={c} as="path" fill="#2B2F2E" f={(u) => { const [x, y] = leg(u, s).foot; return { d: `M${r1(x - 2.3)} ${r1(y - 5)} h4.4 v3 q3 0.4 3.2 2.800 h-7.600 Z` }; }} />
        </g>
      ))}
      <Live c={c} f={(u) => ({ transform: `translate(0 ${r1(-Math.abs(swing(u)) * 1.2)})` })}>
        {arms && <path d="M6.500 -33 Q9.500 -27 8 -19" stroke={shirt[1]} strokeWidth={4} strokeLinecap="round" fill="none" />}{arms && <circle cx={7.900} cy={-16.800} r={1.800} fill="#B67A50" />}
        <path d="M-6.500 -18 Q-6 -26 -7.400 -32 Q-6 -36 -2 -36.600 H2 Q6.500 -36 7.400 -32 Q6 -26 6.300 -18 Q0 -16 -6.500 -18 Z" fill={shirt[0]} />
        <path d="M1.500 -36.600 Q6.500 -36 7.400 -32 Q6 -26 6.300 -18 Q4 -17 1.500 -16.700 Q4 -27 1.500 -36.600 Z" fill={shirt[1]} />
        <path d="M0 -36 V-17.500 M-5 -30 q2 1 3.500 0.500 M-5.500 -23 q2.500 1.500 4.500 0.500 M3 -25 q1.500 1 3 0" stroke="#0E5A48" strokeOpacity={0.45} strokeWidth={0.6} fill="none" /><path d="M-6.400 -19.500 Q0 -17.300 6.300 -19.500" stroke="#3B2C1E" strokeWidth={1.400} fill="none" />
        {arms && <path d="M-6.500 -33 Q-10 -27 -8 -19.500" stroke={shirt[0]} strokeWidth={4.200} strokeLinecap="round" fill="none" />}{arms && <circle cx={-7.800} cy={-17} r={1.900} fill="#D9A070" />}
        <path d="M-1.900 -39 H1.900 V-35.800 Q0 -34.600 -1.900 -35.800 Z" fill="#A9714A" />
        <path d="M-4.700 -43 Q-4.700 -48.500 0 -48.500 Q4.900 -48.500 4.700 -43 Q4.400 -38 0 -37.500 Q-4.300 -38 -4.700 -43 Z" fill={paint("skin")} /><path d="M1.600 -48 Q5 -47 4.700 -43 Q4.400 -38 1 -37.700 Q3.800 -42 1.600 -48 Z" fill="#8F5A38" fillOpacity={0.45} />
        <path d="M-2.700 -42.500 h1.200 M0.900 -42.500 h1.200" stroke="#2A1A10" strokeWidth={1} strokeLinecap="round" /><path d="M-1.300 -39.700 q1 0.600 2 0" stroke="#8A4F34" strokeWidth={0.6} fill="none" />
        {hat === "helmet" ? <><path d="M-6.300 -30.500 Q0 -28.500 6.300 -30.500 M-6.100 -24.500 Q0 -22.500 6.100 -24.500" stroke="#F3F7C8" strokeWidth={1.700} fill="none" /><path d="M-6.200 -44.500 Q-6.400 -52.300 0 -52.500 Q6.400 -52.300 6.200 -44.500 Z" fill="#F7F4E6" /><path d="M1.500 -52.400 Q6.400 -52 6.200 -44.500 H3 Q4.500 -49 1.500 -52.400 Z" fill="#B9BDAE" /><path d="M-1.300 -52.400 Q-2.300 -48 -1.800 -45 M1.300 -52.400 Q2 -48 1.800 -45" stroke="#C9CCBC" strokeWidth={0.6} fill="none" /><path d="M-8.300 -44.300 Q0 -47.200 8.300 -44.300 Q0 -42.300 -8.300 -44.300 Z" fill="#FFFEF4" stroke="#B9BDAE" strokeWidth={0.4} /></> : hat ? <><path d="M-12 -43.300 Q-1 -48.500 0 -54 Q1 -48.500 12 -43.300 Q0 -39.800 -12 -43.300 Z" fill={paint("straw")} /><path d="M1 -51 Q3.500 -46.500 12 -43.300 Q7 -41.700 2 -41.500 Q3 -46 1 -51 Z" fill="#8A6428" fillOpacity={0.35} /><path d="M-7.500 -44.600 Q0 -42.300 7.500 -44.600 M-4.200 -46.700 Q0 -45.300 4.200 -46.700 M-2 -49.400 Q0 -48.800 2 -49.400" stroke="#8A6428" strokeOpacity={0.6} strokeWidth={0.5} fill="none" /></> : <path d="M-5.200 -43 Q-6 -50 0 -50 Q6 -50 5.100 -43 Q4 -46 0 -46 Q-4 -46 -5.200 -43 Z" fill="#2A1D16" />}
      </Live>
    </>
  );
}

// ------------------------------------------------------------------ fruit

/** Outline of a salak, 44 wide, from its pointed end at -32 to 28. */
export const SALAK = "M0 -33 C2.500 -27 8 -22 14 -14 C21 -5 24 3 22 12 C19.500 24 9 28 0 28 C-9 28 -19.500 24 -22 12 C-24 3 -21 -5 -14 -14 C-8 -22 -2.500 -27 0 -33 Z";
const wide = (y: number) => (y < -14 ? 14 * ((y + 33) / 19) ** 0.85 : y < 8 ? 14 + 9 * Math.sin(((y + 14) / 22) * Math.PI * 0.5) : 23 * Math.sqrt(clamp(1 - ((y - 8) / 21) ** 2)));
/** Scales that overlap towards the pointed end, smaller near the rim where the skin turns away. */
const SCALES = range(13).flatMap((r) => { const y = -25 + r * 4.3; const W = wide(y); const n = Math.max(2, Math.round(W / 2.5)); return range(n + 1).map((i) => { const a = ((i + (r % 2) * 0.5) / n - 0.5) * Math.PI * 0.98; const turn = Math.cos(a); return { r, x: Math.sin(a) * W, y: y + (1 - turn) * -1.5, w: Math.max(0.7, (W / n) * 1.75 * turn), h: 6.4, lean: Math.sin(a) * 26 * (y < 0 ? -1 : -0.5), t: clamp(0.5 - Math.sin(a) * 0.35 - y / 90 + (rnd(r * 20 + i) - 0.5) * 0.3) }; }).filter((q) => Math.abs(q.x) + q.w * 0.6 < W + 0.8); });
/** Scales joined per row and per tone: rows still overlap in order, with far fewer shapes to repaint. */
const ROWS = range(13 * 4).map((n) => {
  const [row, tone] = [Math.floor(n / 4), n % 4];
  const d = SCALES.filter((q) => q.r === row && Math.min(3, Math.floor(q.t * 4)) === tone).map((q) => {
    const [c, v] = [Math.cos((q.lean * Math.PI) / 180), Math.sin((q.lean * Math.PI) / 180)];
    const p = (x: number, y: number) => `${r1(q.x + x * c - y * v)} ${r1(q.y + x * v + y * c)}`;
    return `M${p(-q.w, 2.5)} Q${p(-q.w, -q.h * 0.4)} ${p(0, -q.h)} Q${p(q.w, -q.h * 0.4)} ${p(q.w, 2.5)} Q${p(0, 4)} ${p(-q.w, 2.5)} Z`;
  }).join("");
  return { d, t: (tone + 0.5) / 4 };
}).filter((q) => q.d);
export function RealSalak({ skin }: { skin: string }) {
  const paint = usePaint();
  return (
    <>
      <path d="M-1 -31 Q-1.500 -36 0.500 -38.500 L2 -37.500 Q1 -35 1.400 -31 Z" fill="#6B4B2A" />
      <path d={SALAK} fill={mixHex(skin, "#1A0B05", 0.45)} />
      {ROWS.map((q, i) => <path key={i} d={q.d} fill={mixHex(mixHex(skin, "#2A1208", 0.28), mixHex(skin, "#F0C48A", 0.34), q.t)} stroke={mixHex(skin, "#25110A", 0.7)} strokeWidth={0.4} />)}
      <path d={SALAK} fill={paint("round")} />
      <path d="M-15 1 Q-13 -9 -7 -17" stroke="#FFF6E2" strokeOpacity={0.35} strokeWidth={2.600} strokeLinecap="round" fill="none" />
    </>
  );
}

/** Outline of a finger along a bend, thinner towards the tip. */
const finger = (a: Pt, b: Pt, e: Pt, w0: number, w1: number) => {
  const pts = range(9).map((i) => { const f = i / 8; const p = mixPt(mixPt(a, b, f), mixPt(b, e, f), f); const q = mixPt(a, b, f); const s = mixPt(b, e, f); const l = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1; const w = (w0 + (w1 - w0) * f) * (1 + 0.1 * Math.sin(f * Math.PI * 3)); return { p, n: [-(s[1] - q[1]) / l * w, (s[0] - q[0]) / l * w] as Pt, w }; });
  const up = pts.map(({ p, n }) => `${r1(p[0] + n[0])} ${r1(p[1] + n[1])}`);
  const back = pts.map(({ p, n }) => `${r1(p[0] - n[0])} ${r1(p[1] - n[1])}`).reverse();
  return `M${up.join("L")} A${w1} ${w1} 0 0 0 ${back[0]} L${back.slice(1).join("L")} Z`;
};
const FINGERS: Record<"thumb" | "index" | "middle", { d: string; nail: Pt; turn: number; crease: string }> = {
  thumb: { d: finger([13, -17], [-5, -17], [-10.500, 7], 4.600, 3), nail: [-10.700, 4.800], turn: 12, crease: "M-7.500 -7 q2.500 -0.500 4 1" },
  index: { d: finger([17, -15], [11, -7], [10.500, 8.500], 4, 2.900), nail: [11, 6.400], turn: -2, crease: "M9 -3 q2.500 1 5 0" },
  middle: { d: finger([14, -15], [3, -12], [1, 5], 3.700, 2.700), nail: [0.900, 3], turn: 3, crease: "M0.500 -5 q2 1 4.500 0.500" },
};
/** One finger of the hand that holds the fruit. */
export function Finger({ name, far = false }: { name: keyof typeof FINGERS; far?: boolean }) {
  const paint = usePaint();
  const { d, nail, turn, crease } = FINGERS[name];
  return <><path d={d} fill={far ? "#B98058" : paint("skin")} stroke="#8E5938" strokeWidth={0.6} strokeOpacity={0.7} /><path d={crease} stroke="#8E5938" strokeOpacity={0.7} strokeWidth={0.6} fill="none" />{!far && <ellipse cx={nail[0]} cy={nail[1]} rx={1.700} ry={2.300} transform={`rotate(${turn} ${nail.join(" ")})`} fill="#F7DCC4" stroke="#C48F69" strokeWidth={0.4} />}</>;
}
/** Back of the hand, wrist and sleeve that come in from the upper right. */
export function Forearm() {
  const paint = usePaint();
  return (
    <>
      <path d="M26 -46 L44 -34 Q62 -66 74 -102 L50 -108 Q42 -74 26 -46 Z" fill="#26AE8B" /><path d="M36 -39 L44 -34 Q62 -66 74 -102 L64 -104.500 Q54 -66 36 -39 Z" fill="#136853" fillOpacity={0.55} /><path d="M26 -46 Q42 -74 50 -108 L56 -106.500 Q46 -70 31 -42.700 Z" fill="#8FF0CF" fillOpacity={0.4} />
      <path d="M37 -60 q7 3 12 9 M44 -76 q6 2 10 8 M42 -66 q3 4 3 8" stroke="#0E5A48" strokeOpacity={0.55} strokeWidth={1} fill="none" />
      <path d="M24.500 -42 L43 -30 L46 -35 L27.500 -47.500 Z" fill="#35C79F" stroke="#136853" strokeWidth={0.7} />
      <path d="M27 -41 Q16 -34 9 -23 Q5 -16 10 -10.500 Q15 -7 20 -10.500 Q27 -17 39 -32.500 Z" fill={paint("skin")} /><path d="M39 -32.500 Q27 -17 20 -10.500 Q17 -8.500 14 -9 Q22 -20 33 -36.500 Z" fill="#8E5938" fillOpacity={0.45} /><path d="M15 -23 q3 1 4 4 M20 -27 q3 1 4 4" stroke="#8E5938" strokeOpacity={0.5} strokeWidth={0.7} fill="none" />
    </>
  );
}
/** Wooden shelf, `w` wide at its front edge, with the grain running along. */
export function Shelf({ x, y, w, h = 14, t = 8 }: { x: number; y: number; w: number; h?: number; t?: number }) {
  const paint = usePaint();
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M8 0 H${w - 8} L${w} ${h} H0 Z`} fill={paint("wood")} />
      <path d={range(7).map((i) => { const g = (i + 0.7) / 7.4; const a = 8 * (1 - g) + rnd(i + 70) * w * 0.3; return `M${r1(a)} ${r1(h * g)} q${r1(w * 0.12)} ${r1(rnd(i) * 1.4 - 0.7)} ${r1(w * 0.25)} 0 t${r1(w * (0.2 + rnd(i + 30) * 0.2))} 0`; }).join("")} stroke="#7D5527" strokeOpacity={0.5} strokeWidth={0.7} fill="none" />
      <rect y={h} width={w} height={t} fill={paint("plank")} /><path d={`M0 ${h + 0.4} H${w}`} stroke="#F2D3A0" strokeOpacity={0.6} strokeWidth={0.9} /><path d={`M${w * 0.1} ${h + t * 0.45} q${w * 0.2} 1.500 ${w * 0.4} 0 t${w * 0.35} 0.500`} stroke="#3F2912" strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
    </g>
  );
}
