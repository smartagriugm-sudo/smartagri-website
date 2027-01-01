import { motion, useTransform, type MotionValue } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, forever, GREEN, INK, LINE, MINT, poly, Pulse, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { Ground } from "./academy-scene";
import { Real, usePaint } from "./field-real";
import { Salad, SaladStock } from "./indoor-real";
import { EASE } from "./NoteParts";

// Indoor scenes for /technology: light and nutrients on a rack, and signs of
// stress in a plant. All values are examples.

// -------------------------------------------------------- light and nutrients

const GRID = { c: 7, r: 3 };
/** Relative light: strongest under the middle of the lamps. */
const light = (c: number, r: number) => 1 - 0.052 * (c - 3) ** 2 - 0.13 * (r - 1) ** 2;
const LIGHT_TONES = ["#14606B", "#1C8580", "#45B98D", "#A9E27F", "#FFE9A0"];
const PASS = 0.86; // share of the loop spent measuring
/** The meter walks the grid row by row, turning at each end. */
const visit = (c: number, r: number) => ((r * GRID.c + (r % 2 ? GRID.c - 1 - c : c) + 0.5) / (GRID.c * GRID.r)) * PASS;
const walk = (u: number): Pt => {
  const k = clamp(u / PASS, 0, 0.9999) * GRID.c * GRID.r;
  const r = Math.floor(k / GRID.c);
  const f = clamp(k - r * GRID.c - 0.5, 0, GRID.c - 1);
  return [r % 2 ? GRID.c - 1 - f : f, r];
};

function LightCell({ clock, c, r }: { clock: MotionValue<number>; c: number; r: number }) {
  const seen = visit(c, r);
  const opacity = useTransform(clock, (u) => ramp(u, seen - 0.01, seen + 0.02) * (1 - ramp(u, 0.96, 1)));
  const tone = LIGHT_TONES[Math.round(clamp((light(c, r) - 0.4) / 0.6) * 4)];
  return <motion.rect x={271 + c * 16.4} y={46 + r * 16.4} width={14.8} height={14.8} rx={3} fill={tone} style={{ opacity }} />;
}

const RACK: Pt = [122, 60];
const RW = 142;
const RD = 58;
const TIERS = [0, 74, 148];

export function LightScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 11, 0.9);
  const p = (x: number, y: number, z: number) => at(RACK, x, y, z - 6);
  const spot = (u: number): Pt => {
    const [c, r] = walk(u);
    return p(14 + c * 19, 11 + r * 18, TIERS[2] + 23);
  };
  const mx = useTransform(clock, (u) => spot(u)[0]);
  const my = useTransform(clock, (u) => spot(u)[1]);
  // Plants draw nutrients down; one small dose brings the value back.
  const ec = (u: number) => (u < 0.62 ? 0.62 - 0.42 * (u / 0.62) : 0.2 + 0.42 * ramp(u, 0.66, 0.84));
  const ecX = useTransform(clock, (u) => 272 + ec(u) * 112);
  const phX = useTransform(clock, (u) => 272 + (0.48 + 0.2 * (0.62 - ec(u)) / 0.42) * 112);
  const dose = useTransform(clock, (u) => ramp(u, 0.63, 0.67) * (1 - ramp(u, 0.8, 0.85)));
  const post = (x: number, y: number) => {
    const [a, b] = p(x, y, -2);
    const [c, d] = p(x, y, TIERS[2] + 60);
    return <g key={`${x}${y}`}><path d={`M${a} ${b} L${c} ${d}`} stroke="#5E7275" strokeWidth={5} /><path d={`M${a - 0.6} ${b} L${c - 0.6} ${d}`} stroke="#E3EBE8" strokeWidth={2.8} /><path d={`M${a + 0.6} ${b - 4} L${c + 0.6} ${d + 4}`} stroke="#37474C" strokeWidth={1.1} strokeDasharray="2.500 4.500" /><path d={`M${a - 5} ${b} h10 v3 h-10 Z`} fill="#1E2A2E" /></g>;
  };
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "A light meter crosses the top rack and builds a map that is brighter in the middle, while a small dose brings the nutrient solution back to its target",
      id: "Alat ukur cahaya menyusuri rak atas dan membentuk peta yang lebih terang di tengah, sementara dosis kecil mengembalikan larutan nutrisi ke targetnya",
    })}>
      <Real uid={uid}>
      <SaladStock uid={uid} />
      <defs>
        <linearGradient id={`l${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD0EE" stopOpacity="0.42" /><stop offset="1" stopColor="#FF9BDC" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <g transform="translate(-14 148) scale(0.9)">
        <ellipse cx={158} cy={112} rx={160} ry={74} fill={`url(#shade${uid})`} />
        {post(0, 0)}
        {TIERS.map((z, k) => (
          <g key={z}>
            <Box at={[RACK[0], RACK[1] + 6]} x={0} y={0} z={z} w={RW} d={RD} h={7} top="#FBFDFC" left="#DDE7E4" right="#9DB1AC" /><Ground o={p(0, 0, z + 7)}>{[15, 42].map((y) => <g key={y}><rect x={3} y={y - 9} width={RW - 6} height={18} rx={2} fill="#E4EBE8" stroke="#A9BAB6" strokeWidth={0.7} />{[16, 43, 70, 97, 124].map((x) => <circle key={x} cx={x} cy={y} r={5} fill="#22343A" />)}</g>)}</Ground><path d={`M${p(0, RD, z + 0.8).join(" ")} L${p(RW, RD, z + 0.8).join(" ")} L${p(RW, 0, z + 0.8).join(" ")}`} stroke="#6F8782" strokeWidth={1.4} fill="none" />
            <path d={`M${p(0, RD, z + 3.5).join(" ")} L${p(RW, RD, z + 3.5).join(" ")}`} stroke="#19B4BF" strokeWidth={2.4} />
            {live && (
              <motion.path d={`M${p(0, RD, z + 3.5).join(" ")} L${p(RW, RD, z + 3.5).join(" ")}`} stroke="#D8FBFF" strokeWidth={2} strokeDasharray="7 13"
                initial={{ strokeDashoffset: 0 }} animate={{ strokeDashoffset: -40 }} transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }} />
            )}
            {[15, 42].flatMap((y) => [16, 43, 70, 97, 124].map((x) => {
              const [a, b] = p(x, y, z + 7);
              return <Salad key={`${x}${y}`} uid={uid} p={[a, b]} s={0.66 + (2 - k) * 0.08} i={x + y + k} red={k === 1 && y === 15} />;
            }))}
            {/* Lamps hang under the shelf above; their light falls to this one. */}
            <polygon points={poly([p(0, RD, z + 62), p(RW, RD, z + 62), p(RW, RD, z + 8), p(0, RD, z + 8)])} fill={`url(#l${uid})`} />
            <polygon points={poly([p(RW, RD, z + 62), p(RW, 0, z + 62), p(RW, 0, z + 8), p(RW, RD, z + 8)])} fill={`url(#l${uid})`} fillOpacity={0.7} />
            {k === 2 && [6, 28, 50].map((y) => <Box key={y} at={[RACK[0], RACK[1] + 6]} x={0} y={y} z={z + 60} w={RW} d={5} h={3} top="#E3EBE8" left="#FFF6DA" right="#9DB1AC" />)}{k === 2 && [11, 33, 55].map((y) => <path key={y} d={`M${p(3, y, z + 61).join(" ")} L${p(RW - 3, y, z + 61).join(" ")}`} stroke="#FFFFFF" strokeWidth={1.7} strokeDasharray="0.1 5" strokeLinecap="round" />)}
            {k < 2 && <path d={`M${p(2, RD, z + 66).join(" ")} L${p(RW, RD, z + 66).join(" ")} L${p(RW, 2, z + 66).join(" ")}`} fill="none" stroke="#8CA19C" strokeWidth={5.5} strokeLinejoin="round" />}{k < 2 && <path d={`M${p(2, RD, z + 65.5).join(" ")} L${p(RW, RD, z + 65.5).join(" ")} L${p(RW, 2, z + 65.5).join(" ")}`} fill="none" stroke="#FFF6DA" strokeWidth={2.6} strokeLinejoin="round" />}
          </g>
        ))}
        {post(0, RD)}{post(RW, 0)}{post(RW, RD)}
        <motion.g style={{ x: mx, y: my }}>
          <Pulse cx={0} cy={0} r={16} color="#FFFFFF" live={live} />
          <path d="M-8 0 V3 A8 4.600 0 0 0 8 3 V0 Z" fill="#10181B" /><ellipse rx={8} ry={4.6} fill="#37474C" stroke="#AEBBB7" strokeWidth={0.9} /><path d="M-4.500 -0.500 A4.500 4 0 0 1 4.500 -0.500 A4.500 2.500 0 0 1 -4.500 -0.500 Z" fill="#FFFFFF" /><path d="M1.500 -4 Q4.500 -3.500 4.500 -0.500 Q3 1.500 0.500 1.800 Q3.500 -1 1.500 -4 Z" fill="#C6D2CE" />
        </motion.g>
      </g>

      <rect x={260} y={12} width={132} height={104} rx={14} fill="#0C424E" stroke={LINE} strokeOpacity={0.2} />
      <text x={272} y={33} fontSize={13} fontWeight={500} fill="#FFFFFF">{t({ en: "Light map", id: "Peta cahaya" })}</text>
      {Array.from({ length: GRID.c * GRID.r }, (_, i) => {
        const c = i % GRID.c;
        const r = Math.floor(i / GRID.c);
        return (
          <g key={i}>
            <rect x={271 + c * 16.4} y={46 + r * 16.4} width={14.8} height={14.8} rx={3} fill="#FFFFFF" fillOpacity={0.08} />
            <LightCell clock={clock} c={c} r={r} />
          </g>
        );
      })}
      <text x={272} y={109} fontSize={11.5} fill={LINE}>{t({ en: "Edges are dimmer", id: "Tepi lebih redup" })}</text>

      {/* Nutrient tank with its two readings. */}
      <rect x={260} y={128} width={132} height={190} rx={14} fill="#0C424E" stroke={LINE} strokeOpacity={0.2} />
      <text x={272} y={149} fontSize={13} fontWeight={500} fill="#FFFFFF">{t({ en: "Nutrient solution", id: "Larutan nutrisi" })}</text>
      <path d="M284 182 V218 A42 9 0 0 0 368 218 V182 Z" fill={`url(#tank${uid})`} /><path d="M284 194 A42 9 0 0 0 368 194 M284 206 A42 9 0 0 0 368 206" stroke="#07414D" strokeOpacity={0.5} strokeWidth={1.3} fill="none" />
      <ellipse cx={326} cy={182} rx={42} ry={9} fill={`url(#pond${uid})`} stroke="#DCE6E3" strokeWidth={2} />
      {live && [0, 1.3].map((d) => (
        <motion.ellipse key={d} cx={326} cy={182} fill="none" stroke="#FFFFFF" initial={{ rx: 4, ry: 1, opacity: 0 }}
          animate={{ rx: [4, 38], ry: [1, 8], opacity: [0.7, 0] }} transition={{ duration: 2.6, delay: d, repeat: Infinity, ease: "easeOut" }} />
      ))}
      {[302, 352].map((x) => <g key={x}><path d={x < 320 ? "M302 158 q0 -4 -4 -4 h-8 q-8 0 -8 8 v28" : "M352 158 q0 -4 4 -4 h6 q8 0 8 8 v28"} stroke="#10181B" strokeWidth={1.6} fill="none" /><rect x={x - 3} y={158} width={6} height={26} rx={1.5} fill={`url(#shell${uid})`} stroke="#7E928D" strokeWidth={0.5} /><rect x={x - 3} y={163} width={6} height={4} fill="#22343A" /><path d={`M${x} 184 v5`} stroke="#DFF7FB" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" /></g>)}
      <motion.g style={{ opacity: dose }}>
        <path d="M320 158 H332 V164 L328 169 H324 L320 164 Z" fill={`url(#metal${uid})`} stroke="#5E7275" strokeWidth={0.5} />
        {live && [0, 0.3].map((d) => (
          <motion.circle key={d} cx={326} r={2.6} fill={GREEN} initial={{ cy: 168 }} animate={{ cy: [168, 182] }} transition={{ duration: 0.6, delay: d, repeat: Infinity, ease: "easeIn" }} />
        ))}
      </motion.g>
      {[
        { y: 252, name: "EC", from: 0.45, x: ecX },
        { y: 288, name: "pH", from: 0.4, x: phX },
      ].map((g) => (
        <g key={g.name}>
          <text x={272} y={g.y} fontSize={12.5} fontWeight={500} fill="#FFFFFF">{g.name}</text>
          {g.name === "EC" && <text x={384} y={g.y} textAnchor="end" fontSize={11.5} fill={GREEN}>Target</text>}
          <rect x={272} y={g.y + 7} width={112} height={8} rx={4} fill="#FFFFFF" fillOpacity={0.15} />
          <rect x={272 + g.from * 112} y={g.y + 7} width={0.3 * 112} height={8} fill={MINT} />
          <motion.circle cx={g.x} cy={g.y + 11} r={6} fill="#FFFFFF" stroke={INK} strokeWidth={2} />
        </g>
      ))}
      </Real>
    </svg>
  );
}

// ------------------------------------------------------------ plant condition

const LEAVES = [
  { a: -78, l: 50, y: -34 }, { a: 78, l: 50, y: -34 }, { a: -52, l: 58, y: -44 }, { a: 52, l: 58, y: -44 },
  { a: -24, l: 54, y: -54 }, { a: 26, l: 54, y: -54 }, { a: 0, l: 48, y: -60 },
];

/** A potted plant on (0, 0). Under stress the leaves hang lower. `lit` is the edge that catches the light. */
function Potted({ droop, leaf, dark, vein, pot, lit }: { droop: number; leaf: string; dark: string; vein: string; pot: [string, string]; lit?: string }) {
  const paint = usePaint();
  return (
    <>
      <path d="M-20 -24 H20 L16.500 4 Q0 9 -16.500 4 Z" fill={pot[0]} />{lit && <path d="M-20 -24 H20 L16.500 4 Q0 9 -16.500 4 Z" fill={paint("lit")} />}
      <path d="M6 -24 H20 L16.500 4 Q12 6 6 6.600 Z" fill={pot[1]} /><path d="M-22.500 -28 V-22.500 Q0 -17 22.500 -22.500 V-28 Z" fill={pot[0]} /><path d="M7 -20 Q16 -20.700 22.500 -22.500 V-28 H7 Z" fill={pot[1]} />
      <ellipse cy={-28} rx={22.5} ry={5.2} fill={pot[1]} /><ellipse cy={-27.700} rx={20} ry={4.3} fill={lit ? "#3A2818" : pot[1]} />{lit && <path d="M-14 -27 h2 M-7 -25.500 h2 M4 -25 h2.500 M10 -27.500 h2 M-3 -29.500 h2 M14 -26 h1.500" stroke="#8C6A45" strokeWidth={1.5} strokeLinecap="round" />}
      <path d="M0 -26 C-1 -40 1 -50 0 -62" fill="none" stroke={dark} strokeWidth={3.6} strokeLinecap="round" />{lit && <path d="M-0.800 -27 C-1.800 -40 0.200 -50 -0.800 -61" fill="none" stroke={lit} strokeWidth={1} strokeLinecap="round" />}
      {LEAVES.map(({ a, l, y }, k) => (
        <g key={a} transform={`translate(0 ${y}) rotate(${a + Math.sign(a) * droop})`}>
          {lit && <path transform="translate(2 3)" d={`M0 0 C-15 ${-l * 0.3} -13 ${-l * 0.75} 0 ${-l} C13 ${-l * 0.75} 15 ${-l * 0.3} 0 0 Z`} fill="#06231C" fillOpacity={0.3} />}
          <path d={`M0 0 C-15 ${-l * 0.3} -13 ${-l * 0.75} 0 ${-l} C13 ${-l * 0.75} 15 ${-l * 0.3} 0 0 Z`} fill={leaf} />
          <path d={`M0 0 C15 ${-l * 0.3} 13 ${-l * 0.75} 0 ${-l} Z`} fill={dark} fillOpacity={lit ? 0.72 : 0.5} />
          {lit && [0.22, 0.36, 0.5, 0.64, 0.78].map((f) => { const w = 11.500 * Math.sin(Math.PI * Math.min(1, f + 0.12)) ** 0.7; return <path key={f} d={`M0 ${r1(-l * f)} Q${r1(-w * 0.6)} ${r1(-l * f - 2)} ${r1(-w)} ${r1(-l * f - 7)} L${r1(-w * 0.55)} ${r1(-l * f - 7.5)} Z`} fill={lit} fillOpacity={0.35} />; })}
          <path d={[0.2, 0.34, 0.48, 0.62, 0.76].map((f) => { const w = 10.500 * Math.sin(Math.PI * Math.min(1, f + 0.12)) ** 0.7; return `M0 ${r1(-l * f)} Q${r1(-w * 0.6)} ${r1(-l * f - 1.5)} ${r1(-w)} ${r1(-l * f - 6)} M0 ${r1(-l * f)} Q${r1(w * 0.6)} ${r1(-l * f - 1.5)} ${r1(w)} ${r1(-l * f - 6)}`; }).join("")} fill="none" stroke={vein} strokeOpacity={0.45} strokeWidth={0.6} strokeLinecap="round" /><path d={`M0 0 V${-l + 3}`} stroke={vein} strokeOpacity={0.8} strokeWidth={1.1} strokeLinecap="round" />
          {lit && k % 2 === 0 && <path d={`M-9.500 ${r1(-l * 0.35)} Q-10.500 ${r1(-l * 0.62)} -4 ${r1(-l * 0.9)}`} stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" fill="none" />}
        </g>
      ))}
    </>
  );
}

/** Leaf surface through a lens: pores open for a healthy plant, nearly shut under stress. */
function Pores({ x, y, gap, live, clip }: { x: number; y: number; gap: number; live: boolean; clip: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={27} fill="#4C8F4A" />
      <g clipPath={`url(#${clip})`}>
        <path d="M-30 -8 Q-16 -16 -4 -7 T26 -12 M-28 12 Q-12 4 2 13 T30 8 M-8 -30 Q-2 -16 -6 -6 T2 12 T-4 30 M16 -28 Q10 -16 17 -9 T14 12 T20 28" fill="none" stroke="#2A5E33" strokeWidth={1.6} /><path d="M-30 -9 Q-16 -17 -4 -8 T26 -13 M-28 11 Q-12 3 2 12 T30 7 M-9 -30 Q-3 -16 -7 -6 T1 12 T-5 30 M15 -28 Q9 -16 16 -9 T13 12 T19 28" fill="none" stroke="#B6E39A" strokeOpacity={0.5} strokeWidth={0.6} />
        {[[-12, -11, -20], [11, 2, 25], [-9, 15, 10]].map(([px, py, a], i) => (
          <g key={px} transform={`translate(${px} ${py}) rotate(${a})`}>
            <ellipse rx={10} ry={7} fill="#2A5E33" /><path d="M-9.500 0 A9.500 6.500 0 0 1 9.500 0 Q0 -3 -9.500 0 Z" fill="#B4E58F" /><path d="M-9.500 0 A9.500 6.500 0 0 0 9.500 0 Q0 3 -9.500 0 Z" fill="#82C066" />{[-6, -2.500, 2.500, 6].map((q) => <g key={q}><circle cx={q} cy={-4} r={1} fill="#3F8743" /><circle cx={q} cy={4} r={1} fill="#2F7A3C" /></g>)}
            <motion.ellipse rx={6.5} fill="#0A1A12" initial={{ ry: gap }} animate={live ? { ry: [gap, gap * 0.7, gap] } : { ry: gap }} transition={forever(3, i * 0.3)} />
            {live && gap > 2 && (
              <motion.circle r={1.5} fill="#D8FBFF" initial={{ cy: 0, opacity: 0 }} animate={{ cy: [0, -13], opacity: [0, 1, 0] }} transition={{ duration: 1.700, repeat: Infinity, delay: i * 0.5, ease: "easeOut" }} />
            )}
          </g>
        ))}
      </g>
      <circle r={27} fill="none" stroke="#04141A" strokeOpacity={0.35} strokeWidth={7} /><circle r={28} fill="none" stroke="#5E7275" strokeWidth={4} /><circle r={27.7} fill="none" stroke="#EEF4F2" strokeWidth={2} /><path d="M-19 -12 A22 22 0 0 1 -8 -21" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
    </g>
  );
}

export function HealthScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 9, 0.36);
  const sweep = (u: number) => 200 - 122 * Math.cos(2 * Math.PI * u);
  const camX = useTransform(clock, sweep);
  const winX = useTransform(clock, (u) => sweep(u) - 40);
  const pots: [string, string] = ["#C9764F", "#8A4529"];
  const plants = [
    { x: 104, droop: 0, name: t({ en: "Healthy", id: "Sehat" }), leaf: "#57AE5E", dark: "#1F6B42", lit: "#A8E07F", heat: ["#38BDE0", "#1C7FB8"], gap: 4, chl: 0.8, gas: 0.78 },
    { x: 296, droop: 26, name: t({ en: "Stressed", id: "Tercekam" }), leaf: "#9FAE52", dark: "#66752F", lit: "#DDD07A", heat: ["#FFB45C", "#E0663C"], gap: 1, chl: 0.7, gas: 0.22 },
  ];
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example comparison of a healthy and a stressed plant: the camera shows warmer leaves and the pores are nearly closed, while chlorophyll has changed little",
      id: "Contoh perbandingan tanaman sehat dan tercekam: kamera menunjukkan daun yang lebih hangat dan stomata hampir menutup, sedangkan klorofil baru sedikit berubah",
    })}>
      <Real uid={uid}>
      <defs>
        <clipPath id={`w${uid}`}><motion.rect y={34} width={80} height={150} x={winX} /></clipPath>
        <clipPath id={`p${uid}`}><circle r={27} /></clipPath>
      </defs>
      {/* Rail with the camera. */}
      <rect x={20} y={12} width={360} height={9} rx={1.5} fill={`url(#sky${uid})`} stroke="#6F8782" strokeWidth={0.6} /><path d="M24 16.500 H376" stroke="#37474C" strokeWidth={2} strokeDasharray="5 7" strokeLinecap="round" /><path d="M21 13 H379" stroke="#FFFFFF" strokeWidth={0.9} />
      {[26, 374].map((x) => <g key={x}><rect x={x - 6} y={7} width={12} height={20} rx={1.5} fill={`url(#shell${uid})`} stroke="#5E7275" strokeWidth={0.6} /><circle cx={x} cy={11} r={1.3} fill="#5E7275" /><circle cx={x} cy={23} r={1.3} fill="#5E7275" /></g>)}
      <rect x={16} y={180} width={368} height={6} rx={1} fill="#F4F7F5" /><rect x={16} y={185} width={368} height={6} rx={1} fill="#8FA09A" /><path d="M16 185.500 H384" stroke="#D5DEDA" strokeWidth={1} />
      {plants.map((p) => (
        <g key={p.x} transform={`translate(${p.x} 176)`}>
          <ellipse cx={4} cy={7} rx={36} ry={5} fill="#04242A" fillOpacity={0.3} /><path d="M-22 4 H22 L19 9 H-19 Z" fill="#A65A3A" /><ellipse cy={4} rx={22} ry={3} fill="#7A3E26" />
          <Potted droop={p.droop} leaf={p.leaf} dark={p.dark} vein="#E3F7C6" lit={p.lit} pot={pots} />
        </g>
      ))}
      <motion.g style={{ x: camX }}>
        <polygon points="0,42 -40,60 -40,184 40,184 40,60" fill="#BFFFE8" fillOpacity={0.08} />
      </motion.g>
      <g clipPath={`url(#w${uid})`}>
        <rect x={16} y={34} width={368} height={146} fill="#12305E" fillOpacity={0.88} />
        {plants.map((p) => (
          <g key={p.x} transform={`translate(${p.x} 176)`}>
            <Potted droop={p.droop} leaf={p.heat[0]} dark={p.heat[1]} vein="#FFFFFF" pot={["#4A4F8C", "#373C73"]} />
          </g>
        ))}
      </g>
      <motion.g style={{ x: camX }}>
        <path d="M-40 48 V34 H-26 M40 48 V34 H26 M-40 166 V180 H-26 M40 166 V180 H26" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
        <rect x={-10} y={4} width={20} height={8} rx={1.5} fill="#37474C" /><rect x={-18} y={9} width={36} height={21} rx={3} fill={`url(#shell${uid})`} stroke="#5E7275" strokeWidth={0.7} /><path d="M8 13 h7 M8 16 h7 M8 19 h7 M8 22 h7" stroke="#7E928D" strokeWidth={0.9} /><path d="M-17 26.500 H17" stroke="#A9BAB6" strokeWidth={0.7} />
        <path d="M-9 29 H9 L7.500 36 H-7.500 Z" fill={`url(#cap${uid})`} /><ellipse cy={36} rx={7.5} ry={2.6} fill="#10181B" stroke="#8FA29E" strokeWidth={0.8} /><ellipse cy={36} rx={5} ry={1.6} fill={`url(#glass${uid})`} />
        <circle cx={-11} cy={16} r={2} fill="#FF7A59" />
      </motion.g>

      {plants.map((p, i) => {
        const x = 12 + i * 192;
        return (
          <g key={p.name}>
            <rect x={x} y={202} width={184} height={118} rx={16} fill="#0C424E" stroke={i ? DRY : MINT} strokeOpacity={0.55} />
            <text x={x + 14} y={224} fontSize={14} fontWeight={600} fill={i ? DRY : GREEN}>{p.name}</text>
            <Pores x={x + 42} y={272} gap={p.gap} live={live} clip={`p${uid}`} />
            {[[t({ en: "Stomata", id: "Stomata" }), p.gas], [t({ en: "Chlorophyll", id: "Klorofil" }), p.chl]].map(([name, v], k) => (
              <g key={String(name)}>
                <text x={x + 84} y={253 + k * 34} fontSize={12.5} fill="#FFFFFF">{name}</text>
                <rect x={x + 84} y={260 + k * 34} width={86} height={8} rx={4} fill="#FFFFFF" fillOpacity={0.16} />
                <motion.rect x={x + 84} y={260 + k * 34} height={8} rx={4} fill={i ? DRY : MINT}
                  initial={{ width: 0 }} animate={{ width: Number(v) * 86 }} transition={{ delay: 0.4 + k * 0.15 + i * 0.2, duration: 0.8, ease: EASE }} />
              </g>
            ))}
          </g>
        );
      })}
      </Real>
    </svg>
  );
}
