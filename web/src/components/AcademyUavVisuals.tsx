import type { ReactNode } from "react";
import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, line, mix, mixPt, Panel, pulse, Step, stride, useNumber, type Clock } from "./academy-scene";
import { Sack } from "./estate-real";
import { Farmer, Grain, Plot, Real, rnd } from "./field-real";
import { PALE_TONES, Papaya, PapayaStock, Rows } from "./land-real";
import { fade, Live, put } from "./research-scene";
import { SPAD_JAW, Spad502 } from "./research-instruments";
import { Vtol, type Pose } from "./vtol-real";
import { RealArm } from "./water-real";


// One moving picture per module of the UAV syllabus. A clock drives each one,
// so the aircraft, the photos, the counts and the charts always agree. All
// values are examples.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Places children drawn in world units flat on the ground of a scene. */
function Flat({ o, children }: { o: Pt; children: ReactNode }) {
  return <g transform={`matrix(0.866 0.46 -0.866 0.46 ${o[0]} ${o[1]})`}>{children}</g>;
}

// ------------------------------------------------------------------- index

// Six points are sampled with a chlorophyll meter. Both indices follow the
// readings at first, but NDVI flattens where the canopy is dense.
const RICE_AT: Pt = [118, 26];
const vigour = (x: number, y: number) => clamp(0.05 + (0.72 * x) / 114 + 0.22 * (1 - y / 76) + 0.05 * Math.sin(x / 9 + y / 13));
const spad = (g: number) => 22 + 26 * g;
const ndvi = (g: number) => 0.35 + (0.5 * (1 - Math.exp(-4 * g))) / (1 - Math.exp(-4));
const rededge = (g: number) => 0.08 + 0.46 * g;
const STOPS: { p: Pt; e: [number, number] }[] = [
  { p: [10, 58], e: [0.02, -0.02] }, { p: [30, 30], e: [-0.02, 0.018] }, { p: [54, 54], e: [0.012, -0.016] },
  { p: [72, 24], e: [0.008, 0.02] }, { p: [94, 46], e: [-0.01, -0.018] }, { p: [108, 14], e: [0.006, 0.012] },
];
const LEG = 0.105;
const arrive = (k: number) => 0.02 + k * LEG + 0.05;
const manAt = (u: number): Pt => STOPS.reduce<Pt>((p, s, k) => (k === 0 ? s.p : mixPt(p, s.p, ramp(u, 0.02 + k * LEG, arrive(k)))), STOPS[0].p);
const stop = (u: number) => STOPS.reduce((a, _, k) => (u >= arrive(k) - 0.012 ? k : a), 0);
const clip = (u: number) => STOPS.reduce((a, _, k) => a + pulse(u, arrive(k), arrive(k) + 0.012, arrive(k) + 0.042, arrive(k) + 0.053), 0);
const SCALE: [number, number[]][] = [[0, [235, 192, 99]], [0.35, [190, 205, 110]], [0.65, [69, 223, 177]], [1, [11, 122, 134]]];
const shadeOf = (v: number) => {
  const i = Math.max(0, SCALE.findIndex(([s]) => s >= v) - 1);
  const [[a, p], [b, q]] = [SCALE[i], SCALE[i + 1]];
  const f = clamp((v - a) / (b - a));
  return `rgb(${p.map((c, k) => Math.round(mix(c, q[k], f))).join(",")})`;
};
const CELLS = Array.from({ length: 12 * 8 }, (_, i) => { const x = (i % 12) * 9.5; const y = Math.floor(i / 12) * 9.5; return { x, y, g: vigour(x + 4.75, y + 4.75) }; });
/** 0 shows NDVI on the map, 1 shows the red-edge index. */
const layer = (u: number) => pulse(u, 0.76, 0.8, 0.965, 0.99);
const SX = (v: number) => 34 + ((v - 20) / 30) * 212;
/** A rice leaf: long and narrow, with veins that run beside each other. */
const CLOSE = "M-70 36 Q-10 15 60 18 Q112 21 150 46 Q104 41 60 41 Q-8 43 -70 36 Z";
const VEINS = [0.14, 0.27, 0.4, 0.6, 0.73, 0.86].map((f) => `M-62 36 Q-8 ${r1(mix(17, 41, f))} 60 ${r1(mix(19, 40, f))} Q108 ${r1(mix(22, 41, f))} 144 44`).join("");
const SY = (v: number) => 302 - v * 112;

function Cell({ clock, c }: { clock: Clock; c: (typeof CELLS)[number] }) {
  const flatNdvi = (ndvi(c.g) - 0.35) / 0.5;
  const fill = useTransform(clock, (u) => shadeOf(mix(flatNdvi, c.g, layer(u))));
  return <motion.rect x={8 + c.x} y={28 + c.y} width={9.8} height={9.8} fill={fill} />;
}

function Sample({ clock, k }: { clock: Clock; k: number }) {
  const { p, e } = STOPS[k];
  const g = vigour(...p);
  const from = at(RICE_AT, 8 + p[0], 28 + p[1], 14);
  const drop = (v: number) => ({
    x: useTransform(clock, (u) => mix(from[0], SX(spad(g)), ramp(u, arrive(k) + 0.03, arrive(k) + 0.065))),
    y: useTransform(clock, (u) => { const f = ramp(u, arrive(k) + 0.03, arrive(k) + 0.065); return mix(from[1], SY(v), f) - 18 * Math.sin(Math.PI * f); }),
  });
  const [a, b] = [drop(ndvi(g) + e[0]), drop(rededge(g) + e[1])];
  const on = useTransform(clock, (u) => pulse(u, arrive(k) + 0.028, arrive(k) + 0.036, 0.97, 0.99));
  return (
    <motion.g style={{ opacity: on }}>
      <motion.circle cx={a.x} cy={a.y} r={4.500} fill={MINT} stroke={CARD} strokeWidth={1.500} />
      <motion.circle cx={b.x} cy={b.y} r={4.500} fill="#F0906A" stroke={CARD} strokeWidth={1.500} />
    </motion.g>
  );
}

function Flag({ clock, k }: { clock: Clock; k: number }) {
  const { p } = STOPS[k];
  const [x, y] = at(RICE_AT, 8 + p[0] + 5, 28 + p[1] - 3, 1);
  const scale = useTransform(clock, (u) => pulse(u, arrive(k) + 0.02, arrive(k) + 0.045, 0.97, 0.99));
  return <g transform={`translate(${x} ${y})`}><motion.g style={{ scale, originX: 0, originY: 1 }}><path d="M0 0 V-17" stroke="#FFFFFF" strokeWidth={1.800} strokeLinecap="round" /><path d="M0.500 -17 L10 -13.500 L0.500 -10 Z" fill="#F0906A" stroke="#FFFFFF" strokeWidth={0.8} /></motion.g></g>;
}

export function IndexVisual() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 19, 0.93);
  const spot = (u: number) => { const [x, y] = manAt(u); return at(RICE_AT, 8 + x, 28 + y, 1); };
  const manX = useTransform(clock, (u) => spot(u)[0]);
  const manY = useTransform(clock, (u) => spot(u)[1]);
  const gone = useTransform(clock, (u) => 1 - ramp(u, 0.69, 0.72) * (1 - ramp(u, 0.985, 1)));
  const swing = stride((u) => manAt(u)[0] * 1.2 + manAt(u)[1] * 0.4);
  const reading = useTransform(clock, (u) => num(spad(vigour(...STOPS[stop(u)].p)), 1));
  const readOn = useTransform(clock, (u) => 0.25 + 0.75 * clamp(clip(u) + ramp(u, 0.66, 0.68)));
  const leaf = useTransform(clock, (u) => shadeOf(0.3 + 0.7 * vigour(...STOPS[stop(u)].p)));
  // The pressing arm stands open between two leaves; the next leaf slides in while it does.
  const jaw = (u: number) => -17 * (1 - clamp(clip(u) + ramp(u, 0.66, 0.68) * (1 - ramp(u, 0.97, 0.985))));
  const slide = useTransform(clock, (u) => { const k = stop(u); const a = arrive(k); return u > 0.97 ? mix(0, 150, ramp(u, 0.97, 0.99)) : mix(-130, 0, ramp(u, a - 0.012, a + 0.002)) + (k < 5 ? 150 * ramp(u, a + 0.058, a + 0.085) : 0); });
  const count = useTransform(clock, (u) => `N ${stop(u) + 1}`);
  const lamp = useTransform(clock, clip);
  const order = useTransform(clock, (u) => `${stop(u) + 1}/6`);
  const draw = useTransform(clock, (u) => ramp(u, 0.66, 0.75) * (1 - ramp(u, 0.985, 1)));
  const curveOn = useTransform(clock, (u) => pulse(u, 0.655, 0.665, 0.97, 0.99));
  const isRed = useTransform(clock, layer);
  const isNdvi = useTransform(isRed, (v) => 1 - v);
  const dense = useTransform(clock, (u) => pulse(u, 0.74, 0.77, 0.965, 0.985));
  const curve = (f: (g: number) => number) => line(Array.from({ length: 31 }, (_, i): Pt => { const g = 0.06 + (i / 30) * 0.92; return [SX(spad(g)), SY(f(g))]; }));
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: a worker takes chlorophyll readings at six points on an index map. NDVI levels off where the crop is dense, while the red-edge index still shows differences",
      id: "Contoh: petugas mengambil pembacaan klorofil di enam titik pada peta indeks. NDVI mendatar di tanaman yang rapat, sedangkan indeks red-edge masih menunjukkan perbedaan",
    })}>
      <defs><linearGradient id={`g${uid}`}><stop offset="0" stopColor="rgb(235,192,99)" /><stop offset="0.35" stopColor="rgb(190,205,110)" /><stop offset="0.65" stopColor="rgb(69,223,177)" /><stop offset="1" stopColor="rgb(11,122,134)" /></linearGradient></defs>
      <Real uid={uid}>
      <Plot o={RICE_AT} w={130} d={112} h={13} top="#7E7B48" tones={["#5F6A32", "#8EA657", "#A99A66"]} />
      <Flat o={RICE_AT}>
        <rect y={2} width={130} height={18} fill="#6B5A35" /><rect y={4.500} width={130} height={13} fill={`url(#deep${uid})`} /><path d="M0 5.500 H130" stroke="#02161C" strokeOpacity={0.4} strokeWidth={2} />
        <rect x={5} y={25} width={120} height={82} fill="#6E5636" /><path d="M5 107 V25 H125" stroke="#2B2010" strokeOpacity={0.5} strokeWidth={2} fill="none" />
        {CELLS.map((c, i) => <Cell key={i} clock={clock} c={c} />)}
      </Flat>
      {range(8).map((i) => <Live key={i} c={clock} as="path" stroke="#E4FDFF" strokeWidth={1.100} strokeLinecap="round" f={(u) => { const f = (u * 5 + i / 8) % 1; const y = 7 + ((i * 5) % 8); return { d: line([at(RICE_AT, f * 122, y), at(RICE_AT, f * 122 + 7, y)]), opacity: fade(0.8 * Math.min(f, 1 - f) * 8) }; }} />)}
      {/* The crop is thin on the left and closes on the right. */}
      {range(6).map((k) => <Rows key={k} o={RICE_AT} x={8 + k * 19} y={28} w={19} d={76} gap={[6.300 - k * 0.450, 7]} h={4.500 + k * 0.900} lean={2.200} seed={k + 40} tones={k ? ["#1C5A3A", "#3F8F4C", "#8CC867"] : PALE_TONES} />)}
      {STOPS.map((_, k) => <Flag key={k} clock={clock} k={k} />)}
      <motion.g style={{ opacity: gone }}>
        <motion.g style={{ x: manX, y: manY }}><g transform="scale(0.74)">
          <Farmer c={clock} swing={swing} arms={false} />
          <RealArm c={clock} from={() => [-6, -32]} to={(u) => mixPt([-9, -15], [6, -17], clip(u))} bend={1} />
          <Live c={clock} f={(u) => ({ transform: put(mixPt([10, -19], [13, -13], clip(u)), 1, 20 + 50 * clip(u)) })}><rect x={-2.600} y={-8} width={5.200} height={11} rx={1.500} fill="#F4F3EA" stroke="#6C7A74" strokeWidth={0.5} /><rect x={-1.700} y={-3} width={3.400} height={2.600} fill="#5E7A6E" /><path d="M2.600 -7 V2" stroke="#8B8A74" strokeWidth={1} /></Live>
          <RealArm c={clock} from={() => [6, -32]} to={(u) => mixPt([10, -18], [12, -13], clip(u))} bend={-1} />
        </g></motion.g>
      </motion.g>
      {/* Dense corner where the two maps disagree. */}
      <motion.g style={{ opacity: dense }}><ellipse cx={at(RICE_AT, 100, 52)[0]} cy={at(RICE_AT, 100, 52)[1]} rx={42} ry={27} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="6 5" /></motion.g>
      <rect x={164} y={4} width={90} height={24} rx={12} fill={CARD} stroke={LINE} strokeOpacity={0.3} />
      <motion.g style={{ opacity: isNdvi }}><circle cx={178} cy={16} r={5} fill={MINT} /><text x={189} y={20} fontSize={12} fontWeight={600} fill="#FFFFFF">NDVI</text></motion.g>
      <motion.g style={{ opacity: isRed }}><circle cx={178} cy={16} r={5} fill="#F0906A" /><text x={189} y={20} fontSize={11.500} fontWeight={600} fill="#FFFFFF">Red-edge</text></motion.g>
      <rect x={8} y={136} width={86} height={6} rx={3} fill={`url(#g${uid})`} /><text x={8} y={155} fontSize={10.500} fill={LINE}>{t({ en: "Low", id: "Rendah" })}</text><text x={94} y={155} textAnchor="end" fontSize={10.500} fill={LINE}>{t({ en: "High", id: "Tinggi" })}</text>

      {/* A SPAD-502 closes on a leaf and reads its chlorophyll. */}
      <Panel x={266} y={8} w={126} h={314} />
      <text x={280} y={29} fontSize={12.500} fontWeight={600} fill="#FFFFFF">SPAD-502</text><motion.text x={380} y={29} textAnchor="end" fontSize={11.500} fill={LINE}>{order}</motion.text>
      <clipPath id={`m${uid}`}><rect x={267} y={38} width={124} height={220} /></clipPath>
      <g clipPath={`url(#m${uid})`}><g transform="translate(278 46)">
        <Spad502
          leaf={<motion.g style={{ x: slide }}><motion.path d={CLOSE} fill={leaf} /><path d="M-70 36 Q-8 43 60 41 Q104 41 150 46 Q106 33 60 31 Q-6 31 -70 36 Z" fill="#05343A" fillOpacity={0.22} /><path d={VEINS} stroke="#06343A" strokeOpacity={0.28} strokeWidth={0.7} fill="none" /><path d={VEINS} transform="translate(0 -0.8)" stroke="#F4FFF0" strokeOpacity={0.4} strokeWidth={0.6} fill="none" /><path d="M-66 36 Q-6 29 60 29.500 Q108 31 146 45" stroke="#F4FFF0" strokeOpacity={0.75} strokeWidth={2.200} fill="none" /><motion.circle cx={SPAD_JAW[0]} cy={SPAD_JAW[1]} r={11} fill="#F0906A" style={{ opacity: lamp }} /></motion.g>}
          arm={(shape) => <Live c={clock} f={(u) => ({ transform: `rotate(${r1(jaw(u))} 72 92)` })}>{shape}</Live>}
          screen={<><motion.text x={37} y={22} textAnchor="end" fontSize={15} fontWeight={600} fill="#16211F" style={{ opacity: readOn }}>{reading}</motion.text><motion.text x={4} y={30} fontSize={7} fontWeight={600} fill="#16211F">{count}</motion.text></>}
        />
      </g></g>
      <text x={280} y={278} fontSize={11.500} fill={LINE}>{t({ en: "Chlorophyll", id: "Klorofil" })}</text>
      <motion.text x={280} y={306} fontSize={25} fontWeight={600} fill={GREEN} style={{ opacity: readOn }}>{reading}</motion.text>

      <Panel x={8} y={164} w={248} h={158} />
      {[0.25, 0.5, 0.75].map((v) => <path key={v} d={`M34 ${SY(v)} H246`} stroke={LINE} strokeOpacity={0.12} />)}
      <path d="M34 196 V302 H246" fill="none" stroke={LINE} strokeOpacity={0.5} strokeWidth={1.400} />
      <text x={18} y={254} fontSize={11.500} fill={LINE} transform="rotate(-90 24 250)">{t({ en: "Index", id: "Indeks" })}</text><text x={246} y={316} textAnchor="end" fontSize={11.500} fill={LINE}>{t({ en: "SPAD reading", id: "Pembacaan SPAD" })}</text>
      <motion.g style={{ opacity: dense }}><rect x={SX(41)} y={196} width={246 - SX(41)} height={106} fill="#FFFFFF" fillOpacity={0.08} /></motion.g>
      <motion.g style={{ opacity: curveOn }}>
        <motion.path d={curve(ndvi)} fill="none" stroke={MINT} strokeWidth={3} strokeLinecap="round" style={{ pathLength: draw }} />
        <motion.path d={curve(rededge)} fill="none" stroke="#F0906A" strokeWidth={3} strokeLinecap="round" style={{ pathLength: draw }} />
      </motion.g>
      {STOPS.map((_, k) => <Sample key={k} clock={clock} k={k} />)}
      <g fontSize={12} fill="#FFFFFF">
        <circle cx={26} cy={181} r={5} fill={MINT} /><text x={36} y={185} fontWeight={600}>NDVI</text>
        <circle cx={88} cy={181} r={5} fill="#F0906A" /><text x={98} y={185} fontWeight={600}>Red-edge</text>
        <text x={244} y={185} textAnchor="end" fontSize={10.500} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>
        <motion.g fontSize={10.500} textAnchor="end" style={{ opacity: dense }}><text x={178} y={204} fill="#A8F7D8">{t({ en: "levels off", id: "mendatar" })}</text><text x={243} y={290} fill="#FFC9B3">{t({ en: "still rising", id: "masih naik" })}</text></motion.g>
      </g>
      </Real>
    </svg>
  );
}

// ---------------------------------------------------------------- counting

// A papaya block: a drone photographs it, the window finds trees, a walk through the block finds its
// mistakes, and the checked trees are grouped into zones.
const GROVE: Pt = [122, 34];
const GW = 168;
const GD = 118;
const EMPTY = [[3, 4], [6, 1]];
const MISSED = [[1, 3], [5, 4]];
/** It grows where a tree is missing, so the model takes it for one. */
const SHRUB: Pt = [134, 31];
const PLANTS = Array.from({ length: 8 * 6 }, (_, i) => ({ c: i % 8, r: Math.floor(i / 8) }))
  .filter(({ c, r }) => !EMPTY.some(([a, b]) => a === c && b === r))
  .map(({ c, r }) => ({ c, r, x: 14 + c * 20, y: 12 + r * 19, missed: MISSED.some(([a, b]) => a === c && b === r) }));
const FOUND = PLANTS.filter((q) => !q.missed);
const MODEL = FOUND.length + 1;
const border = (k: number, y: number) => [0, 60 + 9 * Math.sin(y / 24), 118 + 9 * Math.sin(y / 20 + 2), GW][k];
const zoneOf = (q: { x: number; y: number }) => (q.x < border(1, q.y) ? 0 : q.x < border(2, q.y) ? 1 : 2);
const ZONES = ["#EBC063", "#45DFB1", "#1C9CA8"];
const DOSE = [0.9, 0.6, 0.35];
const windowX = (u: number) => mix(-24, GW + 8, clamp((u - 0.17) / 0.17));
const seenAt = (x: number) => 0.17 + (0.17 * (x + 24 - 4)) / (GW + 32);
const CROWN = 15;
const frame = (x: number, y: number, f: number) => { const h = 7.6 * f; const z = x === SHRUB[0] && y === SHRUB[1] ? 5 : CROWN; return `${line([at(GROVE, x - h, y - h, z), at(GROVE, x + h, y - h, z), at(GROVE, x + h, y + h, z), at(GROVE, x - h, y + h, z)])} Z`; };
const patrol = (u: number): Pt => [mix(GW - 12, 10, clamp((u - 0.38) / 0.21)), GD - 3];
// The aircraft crosses the block first: the photos come before the counting.
const pass = (u: number) => mix(-12, GW + 22, clamp((u - 0.01) / 0.15));
const overfly = (u: number): Pose => ({ p: [pass(u), GD / 2, 42], heading: 0, cruise: 1 });
const reveal = (u: number, a: number) => pulse(u, a, a + 0.03, 0.965, 0.99);

function Zone({ clock, k }: { clock: Clock; k: number }) {
  const opacity = useTransform(clock, (u) => reveal(u, 0.62 + k * 0.05));
  const ys = Array.from({ length: 15 }, (_, i) => (i / 14) * GD);
  const pts = [...ys.map((y): Pt => at(GROVE, border(k, y), y, 1)), ...[...ys].reverse().map((y): Pt => at(GROVE, border(k + 1, y), y, 1))];
  return <motion.polygon points={poly(pts)} fill={ZONES[k]} fillOpacity={0.62} stroke="#FFFFFF" strokeWidth={1.200} style={{ opacity }} />;
}

function ZoneCard({ clock, k }: { clock: Clock; k: number }) {
  const t = useT();
  const a = 0.62 + k * 0.05;
  const on = useTransform(clock, (u) => 0.35 + 0.65 * reveal(u, a));
  const width = useTransform(clock, (u) => 98 * DOSE[k] * reveal(u, a + 0.05));
  const n = PLANTS.filter((q) => zoneOf(q) === k).length;
  const sacks = [3, 2, 1][k];
  return (
    <g transform={`translate(${8 + k * 131} 214)`}>
      <Panel x={0} y={0} w={122} h={108} />
      <motion.g style={{ opacity: on }}>
        <rect x={12} y={12} width={14} height={14} rx={4} fill={ZONES[k]} /><text x={33} y={23.500} fontSize={12.500} fontWeight={600} fill="#FFFFFF">{t({ en: "Zone", id: "Zona" })} {k + 1}</text>
        <text x={12} y={45} fontSize={11.500} fill={LINE}>{n} {t({ en: "trees", id: "pohon" })}</text>
        <text x={12} y={86} fontSize={11.500} fill={LINE}>{t({ en: "Example dose", id: "Contoh dosis" })}</text>
        <rect x={12} y={92} width={98} height={6} rx={3} fill="#FFFFFF" fillOpacity={0.15} /><motion.rect x={12} y={92} height={6} rx={3} fill={ZONES[k]} width={width} />
        {Array.from({ length: sacks }, (_, i) => <Dose key={i} clock={clock} a={a + 0.04 + i * 0.02} x={102 - i * 17} y={68} />)}
      </motion.g>
    </g>
  );
}

function Dose({ clock, a, x, y }: { clock: Clock; a: number; x: number; y: number }) {
  return <Live c={clock} f={(u) => ({ transform: put([x, y - 16 * (1 - ramp(u, a, a + 0.03))], 0.5), opacity: fade(reveal(u, a)) })}><Sack /></Live>;
}

export function CountVisual() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 24, 0.9);
  const { shade, craft } = Vtol({ clock, o: GROVE, pose: overfly, spin: (u) => (u < 0.17 ? u * 1500 : 0), size: 0.75 });
  const craftOn = useTransform(clock, (u) => pulse(u, 0.01, 0.03, 0.145, 0.16));
  const strip = (u: number) => [pass(u) - 13, pass(u) + 13].map((x) => clamp(x, 0, GW));
  const beam = useTransform(clock, (u) => {
    const [a, b] = strip(u);
    if (b - a < 1) return "M0 0";
    const c = at(GROVE, pass(u), GD / 2, 40);
    const g = [at(GROVE, a, GD, 1), at(GROVE, a, 0, 1), at(GROVE, b, 0, 1), at(GROVE, b, GD, 1)];
    return g.map((q, i) => `${line([c, q, g[(i + 1) % 4]])} Z`).join(" ");
  });
  const shot = useTransform(clock, (u) => { const b = strip(u)[1]; return poly([at(GROVE, 0, 0, 1), at(GROVE, b, 0, 1), at(GROVE, b, GD, 1), at(GROVE, 0, GD, 1)]); });
  const shotOn = useTransform(clock, (u) => pulse(u, 0.03, 0.05, 0.17, 0.2));
  const steps: [number, number, string][] = [
    [0.005, 0.165, t({ en: "Drone takes photos", id: "Drone memotret" })],
    [0.17, 0.365, t({ en: "Model counts trees", id: "Model menghitung" })],
    [0.37, 0.605, t({ en: "Checked by hand", id: "Dicek manual" })],
    [0.61, 0.995, t({ en: "Zones for fertiliser", id: "Zona pemupukan" })],
  ];
  const rows = [0, 1, 2, 3, 4, 5];
  const got = [...FOUND, { x: SHRUB[0], y: SHRUB[1] }];
  const boxes = useTransform(clock, (u) => got.map((q) => { const f = ramp(u, seenAt(q.x), seenAt(q.x) + 0.02); return f > 0 ? frame(q.x, q.y, f + 0.35 * f * (1 - f) * 2) : ""; }).join(" ") || "M0 0");
  const boxOn = useTransform(clock, (u) => pulse(u, 0.17, 0.18, 0.6, 0.66));
  const scan = useTransform(clock, (u) => { const x = clamp(windowX(u), 0, GW); const w = clamp(windowX(u) + 24, 0, GW); return poly([at(GROVE, x, 0, 1), at(GROVE, w, 0, 1), at(GROVE, w, GD, 1), at(GROVE, x, GD, 1)]); });
  const scanOn = useTransform(clock, (u) => pulse(u, 0.17, 0.185, 0.33, 0.345));
  const model = useTransform(clock, (u) => (u > 0.985 ? "0" : `${got.filter((q) => u >= seenAt(q.x) + 0.01).length}`));
  const manual = useTransform(clock, (u) => (u > 0.985 ? "0" : `${Math.round(PLANTS.length * clamp((u - 0.38) / 0.21))}`));
  // The walker reaches the far columns last, so mistakes show up one by one.
  const spotted = (x: number) => 0.38 + 0.21 * ((GW - 12 - x) / (GW - 22));
  const marks = MISSED.map(([c, r]) => { const q = { x: 14 + c * 20, y: 12 + r * 19 }; return { ...q, on: useTransform(clock, (u) => pulse(u, spotted(q.x), spotted(q.x) + 0.02, 0.965, 0.985)) }; });
  const wrong = useTransform(clock, (u) => pulse(u, spotted(SHRUB[0]), spotted(SHRUB[0]) + 0.02, 0.965, 0.985));
  const miss = useTransform(clock, (u) => (u > 0.985 ? "0" : `${MISSED.filter(([c]) => u > spotted(14 + c * 20)).length}`));
  const extra = useTransform(clock, (u): string => (u > spotted(SHRUB[0]) && u < 0.985 ? "1" : "0"));
  const foot = (u: number) => at(GROVE, ...patrol(u));
  const manX = useTransform(clock, (u) => foot(u)[0]);
  const manY = useTransform(clock, (u) => foot(u)[1]);
  const manOn = useTransform(clock, (u) => pulse(u, 0.36, 0.38, 0.595, 0.615));
  const shrub = at(GROVE, ...SHRUB);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: `Example: a drone photographs a papaya block and a model counts ${MODEL} trees. A manual count finds ${PLANTS.length}: two trees were missed and one shrub was counted by mistake. The checked block is then divided into three zones`,
      id: `Contoh: drone memotret satu blok pepaya dan model menghitung ${MODEL} pohon. Hitungan manual menemukan ${PLANTS.length}: dua pohon terlewat dan satu semak salah terhitung. Blok yang sudah dicek lalu dibagi menjadi tiga zona`,
    })}>
      <Real uid={uid}>
      <PapayaStock uid={uid} />
      <Plot o={GROVE} w={GW} d={GD} h={13} top="#6F8A48" tones={["#52702F", "#90AE5A", "#B0C77A", "#435C29"]} />
      <Flat o={GROVE}>
        {rows.map((r) => <g key={r}><rect x={4} y={6.5 + r * 19} width={GW - 8} height={12} rx={3} fill="#6A4B2E" /><rect x={4} y={6.5 + r * 19} width={GW - 8} height={9} rx={3} fill="#93704A" /><Grain x={5} y={7 + r * 19} w={GW - 10} d={10} n={70} tones={["#6E4F31", "#B8946A"]} seed={r + 4} /></g>)}
      </Flat>
      {[0, 1, 2].map((k) => <Zone key={k} clock={clock} k={k} />)}
      <motion.polygon points={shot} fill="#CFFBEF" fillOpacity={0.3} style={{ opacity: shotOn }} />
      <motion.g style={{ opacity: craftOn }}>{shade}</motion.g>
      {rows.map((r) => (
        <g key={r}>
          {PLANTS.filter((q) => q.r === r).map((q) => <Papaya key={q.c} uid={uid} p={at(GROVE, q.x, q.y, 1)} s={q.missed ? 0.4 : [0.56, 0.59, 0.62, 0.65][(q.c * 7 + r * 3) % 4]} i={q.c * 3 + r} zone={zoneOf(q)} />)}
          {r === 1 && <g transform={`translate(${shrub[0]} ${shrub[1]}) scale(0.5)`}><ellipse cx={2} rx={17} ry={6} fill={`url(#shade${uid})`} />{range(40).map((i) => { const a = rnd(i + 800) * Math.PI * 2; const q = Math.sqrt(rnd(i + 850)); return [Math.cos(a) * q * 13, -9 + Math.sin(a) * q * 8.5, rnd(i + 900)] as const; }).sort((a, b) => a[1] - b[1]).map(([x, y, t], i) => <ellipse key={i} cx={r1(x)} cy={r1(y)} rx={3.4} ry={2.2} transform={`rotate(${Math.round(t * 120 - 60)} ${r1(x)} ${r1(y)})`} fill={["#3C6130", "#5C8440", "#86AE58"][Math.min(2, Math.floor((t + (8 - y) / 34) * 1.6))]} />)}</g>}
        </g>
      ))}
      {/* The model draws its boxes on the crowns, which is what the camera sees from above. */}
      <motion.path d={boxes} fill={MINT} fillOpacity={0.1} stroke="#FFFFFF" strokeWidth={1.100} strokeLinejoin="round" style={{ opacity: boxOn }} />
      <motion.polygon points={scan} fill="#CFFBEF" fillOpacity={0.28} stroke="#FFFFFF" strokeWidth={1.600} style={{ opacity: scanOn }} />
      {marks.map((q) => { const [x, y] = at(GROVE, q.x, q.y, 6); return <motion.g key={q.x} style={{ opacity: q.on }}><circle cx={x} cy={y} r={12} fill="none" stroke={DRY} strokeWidth={2.400} />{live && <motion.circle cx={x} cy={y} fill="none" stroke={DRY} strokeWidth={1.200} initial={{ r: 12, opacity: 0.8 }} animate={{ r: [12, 19], opacity: [0.8, 0] }} transition={{ duration: 1.500, repeat: Infinity }} />}</motion.g>; })}
      <motion.g style={{ opacity: wrong }}><g transform={`translate(${shrub[0]} ${shrub[1] - 6})`}><circle r={11} fill="none" stroke="#F0906A" strokeWidth={2.400} /><path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#F0906A" strokeWidth={2.400} strokeLinecap="round" /></g></motion.g>
      <motion.g style={{ opacity: manOn }}>
        <motion.g style={{ x: manX, y: manY }}><g transform="scale(0.78)">
          <Farmer c={clock} swing={stride((u) => patrol(u)[0])} arms={false} hat="helmet" />
          <g transform="translate(-9 -25) rotate(-8)"><rect x={-5.500} y={-7} width={11} height={14} rx={1.200} fill="#8A6438" /><rect x={-4.500} y={-5.500} width={9} height={11.500} fill="#FFFFFF" /><rect x={-2} y={-8} width={4} height={2.200} rx={0.800} fill="#8CA19C" /><path d="M-3 -3 h6 M-3 -0.500 h6 M-3 2 h4" stroke="#14919B" strokeWidth={1} /></g>
          <RealArm c={clock} from={() => [-6, -32]} to={() => [-10, -19]} bend={1} /><RealArm c={clock} from={() => [6, -32]} to={(u) => [-5 + Math.sin(u * 400), -24]} bend={-1} />
        </g></motion.g>
      </motion.g>

      <motion.g style={{ opacity: craftOn }}><motion.path d={beam} fill={MINT} fillOpacity={0.12} />{craft}</motion.g>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} />)}

      <Panel x={286} y={8} w={106} h={186} />
      <text x={298} y={28} fontSize={11.500} fill={LINE}>Model</text><motion.text x={298} y={52} fontSize={22} fontWeight={600} fill={MINT}>{model}</motion.text>
      <path d="M298 62 H380" stroke={LINE} strokeOpacity={0.2} />
      <text x={298} y={80} fontSize={11.500} fill={LINE}>Manual</text><motion.text x={298} y={104} fontSize={22} fontWeight={600} fill="#FFFFFF">{manual}</motion.text>
      <path d="M298 114 H380" stroke={LINE} strokeOpacity={0.2} />
      <circle cx={304} cy={132} r={5} fill="none" stroke={DRY} strokeWidth={2.200} /><text x={316} y={136} fontSize={11.500} fill="#FFFFFF">{t({ en: "Missed", id: "Terlewat" })}</text><motion.text x={380} y={136} textAnchor="end" fontSize={12.500} fontWeight={600} fill={DRY}>{miss}</motion.text>
      <path d="M300 151 l8 8 m0 -8 l-8 8" stroke="#F0906A" strokeWidth={2.400} strokeLinecap="round" /><text x={316} y={159} fontSize={11.500} fill="#FFFFFF">{t({ en: "Wrong", id: "Keliru" })}</text><motion.text x={380} y={159} textAnchor="end" fontSize={12.500} fontWeight={600} fill="#F0906A">{extra}</motion.text>
      <text x={298} y={183} fontSize={10.500} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>
      {[0, 1, 2].map((k) => <ZoneCard key={k} clock={clock} k={k} />)}
      </Real>
    </svg>
  );
}
