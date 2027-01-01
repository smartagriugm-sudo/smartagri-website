import { motion, useTransform, type MotionValue } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, LINE, MINT, poly, Pulse, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, Face, Ground, line, mixPt, Panel, pulse, Step, stride, Tick, useNumber, WARN, type Clock } from "./academy-scene";
import { CropStock } from "./crop-real";
import { Cabinet, Farmer, fringe, Grain, Grown, Panels, Plot, Pole, Real, RealCloud, RealRiser, RealSun, Tufts, usePaint } from "./field-real";
import { Surveyor } from "./land-real";
import { PumpSet, ThirstyCrop, Tool, Turf } from "./module-real";
import { fade, Live } from "./research-scene";
import { HandWheel, RealArm } from "./water-real";

// Field scenes for /technology: calibrating a soil moisture sensor, sprinkler
// uniformity and crop water need. All values are examples.

const WATER = "#7FE3F0";
const RESET: [number, number] = [0.975, 0.992];
const Z = "#FFFFFF";
const Example = ({ x, y }: { x: number; y: number }) => { const t = useT(); return <text x={x} y={y} textAnchor="end" fontSize={10.5} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>; };

const DIRS = Array.from({ length: 10 }, (_, i) => (i * 36 + 12) * (Math.PI / 180));
/** Water thrown to radius `r` around a sprinkler head. */
function Spray({ o, x, y, r, live, on }: { o: Pt; x: number; y: number; r: number; live: boolean; on: MotionValue<number> }) {
  const head = at(o, x, y, 25);
  return (
    <motion.g style={{ opacity: on }}>
      {DIRS.map((a, i) => {
        const end = at(o, x + r * Math.cos(a), y + r * Math.sin(a));
        const top = at(o, x + r * 0.55 * Math.cos(a), y + r * 0.55 * Math.sin(a), 25 + r * 0.4);
        const d = `M${head.join(" ")} Q${top.join(" ")} ${end.join(" ")}`;
        return <g key={i}><path d={d} stroke="#DFF7FB" strokeOpacity={0.14} strokeWidth={4} strokeLinecap="round" fill="none" /><motion.path d={d} stroke={i % 2 ? Z : "#BFEFF7"} strokeWidth={1.6} strokeLinecap="round" strokeDasharray="1.400 5.930" fill="none" initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -22 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.55, delay: (i % 4) * 0.06, repeat: Infinity, ease: "linear" } : undefined} /><ellipse cx={end[0]} cy={end[1]} rx={4} ry={1.7} fill="none" stroke="#E6FBFD" strokeOpacity={0.6} strokeWidth={0.7} /></g>;
      })}
    </motion.g>
  );
}
/** A turning jet: it sweeps the quarter of the field in front of its corner. */
function Jet({ clock, o, x, y, reach, lag, live, on }: { clock: Clock; o: Pt; x: number; y: number; reach: (u: number) => number; lag: number; live: boolean; on: MotionValue<number> }) {
  const land = (u: number): Pt => {
    const f = ((u - lag * 0.011) * 11 + x / 380 + y / 260 + 4) % 1;
    const q = (f < 0.5 ? f * 2 : 2 - f * 2) * 1.45 + 0.06;
    return [x + reach(u) * Math.cos(q) * (x < 100 ? 1 : -1), clamp(y + reach(u) * Math.sin(q) * (y < 60 ? 1 : -1), 6, 104)];
  };
  const d = useTransform(clock, (u) => {
    const [a, b] = land(u);
    const top = at(o, x + (a - x) * 0.5, y + (b - y) * 0.5, 22 + reach(u) * 0.3);
    return `M${at(o, x, y, 25).join(" ")} Q${top.join(" ")} ${at(o, a, b).join(" ")}`;
  });
  const cx = useTransform(clock, (u) => at(o, ...land(u))[0]);
  const cy = useTransform(clock, (u) => at(o, ...land(u))[1]);
  return (
    <motion.g style={{ opacity: on }}>
      {lag === 0 && <motion.path d={d} stroke="#DFF7FB" strokeOpacity={0.22} strokeWidth={5.5} strokeLinecap="round" fill="none" />}
      <motion.path d={d} stroke={lag % 2 ? WATER : "#FFFFFF"} strokeWidth={1.7} strokeOpacity={1 - lag * 0.2} strokeLinecap="round" strokeDasharray={lag ? "1.200 5.800" : "1.500 4"} fill="none" initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -77 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.6, repeat: Infinity, ease: "linear" } : undefined} />
      {lag === 0 && <motion.ellipse cx={cx} cy={cy} rx={7} ry={3.3} fill={Z} fillOpacity={0.35} stroke="#E6FBFD" strokeWidth={0.9} />}
    </motion.g>
  );
}

// ------------------------------------------------------- sensor calibration

const LAB: Pt = [96, 36];
const SAMPLES: Pt[] = [[260, 6.4], [380, 11.4], [540, 20], [660, 25.6], [780, 32.2]];
const FIT = (() => {
  const n = SAMPLES.length;
  const [mx, my] = [0, 1].map((k) => SAMPLES.reduce((a, p) => a + p[k], 0) / n);
  const m = SAMPLES.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / SAMPLES.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  return (raw: number) => my + m * (raw - mx);
})();
const CHECK: Pt = [450, 15.8];
const RX = (v: number) => 40 + ((v - 200) / 640) * 222;
const RY = (v: number) => 306 - v * 1.75;
const SOILS = ["#C9A56E", "#AE8653", "#8A6540", "#6B4A2E", "#4F3521"];
const DISH = at(LAB, 164, 28, 27);
const TRAY = (k: number) => at(LAB, 183 + k * 14.5, 73, 5);
/** Where each sample is dug: from the dry side to the wet side; the sixth is kept for the test. */
const HOLES: Pt[] = [[15, 42], [36, 42], [58, 42], [79, 42], [100, 42], [48, 52]];
const DUG = [0.03, 0.06, 0.1, 0.13, 0.16, 0.08];
const labWalk = (u: number) => 12 + 21 * ramp(u, 0.035, 0.055) + 12 * ramp(u, 0.065, 0.078) + 10 * ramp(u, 0.085, 0.098) + 21 * ramp(u, 0.105, 0.126) + 20 * ramp(u, 0.135, 0.156) + 62 * ramp(u, 0.17, 0.235) - 146 * ramp(u, 0.985, 1);
const labSpot = (u: number): Pt => at(LAB, labWalk(u), 64 - 9 * ramp(u, 0.17, 0.235) * (1 - ramp(u, 0.985, 1)));
const inCrate = (u: number, k: number): Pt => { const [x, y] = labSpot(u); return [x + 10 + (k % 3) * 7.500, y - 17 + Math.floor(k / 3) * 4.500 + (k % 3) * 2]; };
const inOven = (k: number) => at(LAB, 211 + (k % 3) * 13.500, 44, k < 3 ? 39 : 26);
const hop = (a: Pt, b: Pt, f: number, h: number): Pt => { const p = mixPt(a, b, f); return [p[0], p[1] - 4 * h * f * (1 - f)]; };
function tinAt(u: number, k: number): Pt {
  const s = k * 0.005;
  if (u < DUG[k] + 0.02) return hop(at(LAB, ...HOLES[k]), inCrate(u, k), ramp(u, DUG[k], DUG[k] + 0.016), 8);
  if (u < 0.24 + s) return inCrate(u, k);
  if (u < 0.3) return hop(inCrate(0.24, k), TRAY(k), ramp(u, 0.24 + s, 0.262 + s), 8);
  if (k === 2 && u < 0.375) return u < 0.335 ? hop(TRAY(2), DISH, ramp(u, 0.3, 0.32), 16) : hop(DISH, TRAY(2), ramp(u, 0.355, 0.373), 16);
  if (u < 0.5) return hop(TRAY(k), inOven(k), ramp(u, 0.38 + s, 0.4 + s), 10);
  if (u < 0.56) return hop(inOven(k), TRAY(k), ramp(u, 0.505 + s, 0.525 + s), 10);
  if (k === 2 && u < 0.64) return u < 0.6 ? hop(TRAY(2), DISH, ramp(u, 0.56, 0.58), 16) : hop(DISH, TRAY(2), ramp(u, 0.62, 0.638), 16);
  if (k === 5 && u > 0.82) return u < 0.87 ? hop(TRAY(5), DISH, ramp(u, 0.82, 0.842), 20) : hop(DISH, TRAY(5), ramp(u, 0.875, 0.895), 20);
  return TRAY(k);
}
/** The hole that is being dug at this moment. */
const nearest = (u: number) => DUG.reduce((b, d, i) => (Math.abs(d - u) < Math.abs(DUG[b] - u) ? i : b), 0);
/** One tin followed all the way from its hole to the bench. */
function Sample({ clock, k }: { clock: Clock; k: number }) {
  const x = useTransform(clock, (u) => tinAt(u, k)[0]);
  const y = useTransform(clock, (u) => tinAt(u, k)[1]);
  const scale = useTransform(clock, (u) => (0.56 + 0.24 * ramp(u, 0.24, 0.262) - 0.26 * pulse(u, 0.385 + k * 0.005, 0.4 + k * 0.005, 0.505 + k * 0.005, 0.52 + k * 0.005)) * pulse(u, DUG[k] - 0.003, DUG[k] + 0.004, ...RESET));
  const dried = useTransform(clock, (u) => ramp(u, 0.42, 0.49));
  const picked = useTransform(clock, (u) => (k < 5 ? pulse(u, sampleAt(k) - 0.006, sampleAt(k), sampleAt(k) + 0.014, sampleAt(k) + 0.03) : 0));
  return (
    <motion.g style={{ x, y }}><motion.g style={{ scale }}><circle r={18} fill="none" />
      <Tin soil={k === 5 ? SOILS[1] : SOILS[k]} /><motion.ellipse cy={-8} rx={5.8} ry={2.3} fill="#D8BC8A" style={{ opacity: dried }} />
      {k === 5 && <path d="M-7.500 -4 A7.500 3.300 0 0 0 7.500 -4" stroke={DRY} strokeWidth={3} fill="none" />}
      <motion.ellipse cy={-3} rx={13} ry={11} fill="none" stroke={GREEN} strokeWidth={2.4} style={{ opacity: picked }} />
    </motion.g></motion.g>
  );
}

/** Aluminium sample tin, open at the top. */
function Tin({ soil, s = 1 }: { soil: string; s?: number }) {
  const paint = usePaint();
  return <g transform={`scale(${s})`}><path d="M-7.500 -8 V0 A7.500 3.300 0 0 0 7.500 0 V-8 Z" fill={paint("metal")} stroke="#5E7275" strokeWidth={0.5} /><path d="M-7.500 -2.500 A7.500 3.300 0 0 0 7.500 -2.500" stroke="#7E928D" strokeWidth={0.7} fill="none" /><ellipse cy={-8} rx={7.5} ry={3.3} fill="#F4F8F6" stroke="#8CA19C" strokeWidth={0.5} /><ellipse cy={-7.700} rx={6.1} ry={2.5} fill="#3A2818" /><ellipse cy={-7.900} rx={5.8} ry={2.2} fill={soil} /><path d="M-3 -8.300 h1.500 M1 -7.300 h1.600 M0 -9 h1 M-2 -7 h0.900" stroke="#2A1B0E" strokeOpacity={0.5} strokeWidth={0.9} strokeLinecap="round" /></g>;
}
const sampleAt = (k: number) => 0.655 + k * 0.022;
function SampleDot({ clock, k }: { clock: Clock; k: number }) {
  const scale = useTransform(clock, (u) => pulse(u, sampleAt(k), sampleAt(k) + 0.015, ...RESET));
  return <g transform={`translate(${r1(RX(SAMPLES[k][0]))} ${r1(RY(SAMPLES[k][1]))})`}><motion.circle r={5.5} fill={MINT} stroke={CARD} strokeWidth={1.5} style={{ scale }} /></g>;
}
export function CalibrationScene() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 30, 0.95);
  const wx = useTransform(clock, (u) => labSpot(u)[0]);
  const wy = useTransform(clock, (u) => labSpot(u)[1]);
  const crate = useTransform(clock, (u) => pulse(u, 0, 0.004, 0.27, 0.28));
  const heat = useTransform(clock, (u) => pulse(u, 0.41, 0.43, 0.49, 0.51));
  const grams = (u: number) => (u > 0.318 && u < 0.357 ? 120 : u > 0.578 && u < 0.622 ? 100 : 0);
  const shown = useTransform(clock, (u) => `${grams(u)} g`);
  const weighing = useTransform(clock, (u) => (grams(u) ? 1 : 0));
  const wetOn = useTransform(clock, (u) => 0.2 + 0.8 * pulse(u, 0.32, 0.33, ...RESET));
  const dryOn = useTransform(clock, (u) => 0.2 + 0.8 * pulse(u, 0.58, 0.59, ...RESET));
  const outOn = useTransform(clock, (u) => 0.2 + 0.8 * pulse(u, 0.61, 0.62, ...RESET));
  const lineLen = useTransform(clock, (u) => ramp(u, 0.765, 0.81));
  const lineOn = useTransform(clock, (u) => pulse(u, 0.765, 0.77, ...RESET));
  const testOn = useTransform(clock, (u) => pulse(u, 0.85, 0.862, ...RESET));
  const okOn = useTransform(clock, (u) => pulse(u, 0.885, 0.9, ...RESET));
  const raw = useTransform(clock, (u) => 1 - pulse(u, 0.91, 0.92, ...RESET));
  const cal = useTransform(raw, (v) => 1 - v);
  const led = useTransform(clock, (u) => 0.35 + 0.65 * Math.abs(Math.sin(u * 60)));
  const dig = (u: number) => DUG.reduce((a, d) => a + pulse(u, d - 0.012, d, d + 0.002, d + 0.014), 0);
  const steps: [number, number, string][] = [
    [0.005, 0.285, t({ en: "Take soil from dry to wet", id: "Ambil tanah, kering sampai basah" })],
    [0.285, 0.65, t({ en: "Weigh, dry, weigh again", id: "Timbang, keringkan, timbang lagi" })],
    [0.65, 0.815, t({ en: "Five samples give one line", id: "Lima contoh menjadi satu garis" })],
    [0.815, 0.995, t({ en: "Test it on a new sample", id: "Uji dengan contoh baru" })],
  ];
  const rows: [string, string, MotionValue<number>][] = [
    [t({ en: "Wet", id: "Basah" }), "120 g", wetOn], [t({ en: "Dry", id: "Kering" }), "100 g", dryOn], [t({ en: "Water", id: "Air" }), "20%", outOn],
  ];
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: soil taken next to a sensor weighs 120 grams wet and 100 grams after drying in an oven at 105 degrees, so it held 20 percent water. Five samples like this give a line that turns the raw sensor number into water content, and a new sample tests the line",
      id: "Contoh: tanah di dekat sensor beratnya 120 gram saat basah dan 100 gram setelah dikeringkan dalam oven 105 derajat, jadi kadar airnya 20 persen. Lima contoh seperti ini membentuk garis yang mengubah angka mentah sensor menjadi kadar air, lalu contoh baru menguji garis itu",
    })}>
      <Real uid={uid}>
      <Turf o={LAB} w={282} d={92} />
      <Ground o={LAB}>
        {/* A trial bed from dry to wet, then the tiled floor of the lab. */}
        <rect x={4} y={5} width={108} height={52} rx={2} fill="#54391F" />{SOILS.map((c, k) => <g key={c}><rect x={5 + k * 21.200} y={6} width={21.4} height={50} fill={c} /><Grain x={5 + k * 21.200} y={6} w={21} d={50} n={24} tones={["#3F2A17", "#E0C08C"]} seed={40 + k} size={0.8} /></g>)}<path d="M5 20 H111" stroke="#1E1208" strokeOpacity={0.3} strokeWidth={2.5} /><path d="M5 14 H111" stroke="#FFE9C4" strokeOpacity={0.14} strokeWidth={8} />
        {HOLES.map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx={6.5} ry={6.5} fill="#3F2A17" fillOpacity={0.55} /><ellipse cx={x} cy={y} rx={4.2} ry={4.2} fill="#160D06" /></g>)}
        <rect x={125} y={3} width={154} height={86} fill="#9FB0AA" /><rect x={126} y={4} width={152} height={84} fill="#DDE4DF" /><Grain x={126} y={4} w={152} d={84} n={50} tones={["#B9C4BE", "#FFFFFF"]} seed={6} size={0.7} /><path d="M126 25 H278 M126 46 H278 M126 67 H278 M147 4 V88 M168 4 V88 M189 4 V88 M210 4 V88 M231 4 V88 M252 4 V88" stroke="#A9B7B1" strokeWidth={0.8} />
      </Ground>
      {[12, 34, 56].map((x, i) => <Grown key={x} kind="crop" p={at(LAB, x, 14)} s={0.9} i={i} />)}
      <RealStation o={LAB} x={90} y={18} led={led} />
      <path d={line([at(LAB, 88, 25, 15), at(LAB, 80, 30), at(LAB, 72, 34)])} stroke="#10181B" strokeWidth={2} fill="none" strokeLinejoin="round" />
      <g transform={`translate(${at(LAB, 72, 34).join(" ")})`}><path d="M-3 -1 V4 M0 -1 V5 M3 -1 V4" stroke="#DCE6E3" strokeWidth={1.3} /><rect x={-5} y={-10} width={10} height={10} rx={2} fill="#F4F8F6" stroke="#7E928D" strokeWidth={0.6} /><rect x={1} y={-9.700} width={3.7} height={9.4} rx={1.6} fill="#A9BAB6" /></g>
      <Pulse cx={at(LAB, 72, 34)[0]} cy={at(LAB, 72, 34)[1]} r={17} live={live} />

      {/* Bench with the balance and the drying oven. */}
      <Ground o={LAB}><rect x={146} y={20} width={130} height={34} fill="#0A1D22" fillOpacity={0.25} /></Ground>
      <Box at={LAB} x={142} y={12} w={130} d={34} h={18} top="#F4F7F5" left="#D5DEDA" right="#8FA09A" /><Box at={LAB} x={140} y={10} z={18} w={134} d={38} h={2} top="#FAFCFB" left="#3A4B50" right="#22343A" />
      <Face o={at(LAB, 142, 46, 18)}><path d="M43 1 v16 M86 1 v16" stroke="#8FA09A" strokeWidth={1.1} /><path d="M2 6.500 h39 M45 6.500 h39 M88 6.500 h40" stroke="#A9B7B1" strokeWidth={0.7} /><path d="M18 3.800 h8 M61 3.800 h8 M104 3.800 h8 M18 10 h8 M61 10 h8 M104 10 h8" stroke="#5E7275" strokeWidth={1.3} strokeLinecap="round" /></Face>
      <Box at={LAB} x={150} y={16} z={20} w={28} d={24} h={6} top="#E9EEEB" left="#C6D2CE" right="#7E928D" /><Face o={at(LAB, 150, 40, 26)}><rect x={4} y={1} width={12} height={4} rx={0.6} fill="#0C2A33" /><path d="M6 3 h7" stroke="#45DFB1" strokeWidth={1.2} /><circle cx={20} cy={3} r={1} fill="#D2553B" /><circle cx={24} cy={3} r={1} fill="#5E7275" /></Face>
      <ellipse cx={DISH[0]} cy={DISH[1] + 1} rx={13.5} ry={6.3} fill="#5E7275" /><ellipse cx={DISH[0]} cy={DISH[1] - 1} rx={13} ry={6} fill="#D3DFDB" /><ellipse cx={DISH[0]} cy={DISH[1] - 1.400} rx={11} ry={4.9} fill="#F4F8F6" /><path d={`M${DISH[0] - 9} ${DISH[1] - 3} A11 4.900 0 0 1 ${DISH[0] + 2} ${DISH[1] - 6.200}`} stroke={Z} strokeWidth={1.3} fill="none" />
      <Box at={LAB} x={202} y={14} z={20} w={46} d={30} h={42} top="#EEF2F0" left="#D9E1DD" right="#8C9C97" />
      <Face o={at(LAB, 202, 44, 62)}>
        <rect x={0.8} y={0.8} width={44.4} height={40.4} fill="none" stroke="#8FA09A" strokeWidth={0.7} /><rect x={0} y={0} width={46} height={10} fill="#22343A" /><rect x={4} y={2} width={22} height={6.5} rx={0.8} fill="#0A1A1F" /><text x={15} y={7.6} textAnchor="middle" fontSize={6.5} fontWeight={600} fill="#FFB45C">105 °C</text><circle cx={33} cy={5} r={2.2} fill="#AEBBB7" /><path d="M33 5 v-2" stroke="#22343A" strokeWidth={0.9} /><circle cx={40} cy={5} r={1.3} fill="#D2553B" />
        <rect x={4} y={12} width={37} height={26} rx={2} fill="#AEBBB7" /><rect x={5.5} y={13.5} width={34} height={23} rx={1.5} fill="#0C1519" /><motion.rect x={5.5} y={13.5} width={34} height={23} rx={1.5} fill="#E2733C" fillOpacity={0.75} style={{ opacity: heat }} /><path d="M6 24 h33 M6 35 h33" stroke="#7E928D" strokeWidth={0.9} />
        <path d="M43.300 16 v17" stroke="#F4F8F6" strokeWidth={2} strokeLinecap="round" />
      </Face>
      <path d={[0, 1, 2, 3, 4].map((k) => line([at(LAB, 248, 20 + k * 4.5, 52), at(LAB, 248, 20 + k * 4.5, 40)])).join("")} stroke="#4E635E" strokeWidth={1.1} />
      <Box at={LAB} x={176} y={62} w={86} d={20} h={5} top="#C9D3D0" left="#A9B7B2" right="#6F8782" /><path d={line([at(LAB, 178, 64, 5), at(LAB, 260, 64, 5), at(LAB, 260, 80, 5), at(LAB, 178, 80, 5), at(LAB, 178, 64, 5)])} stroke="#7E928D" strokeWidth={0.8} fill="none" />
      <motion.g style={{ x: wx, y: wy }}><g transform="scale(0.78)"><Farmer c={clock} arms={false} swing={stride(labWalk)} /></g><motion.g style={{ opacity: crate }}><path d="M4 -17 L23 -10 L30 -14 L11 -21 Z" fill="#6E4A28" /><path d="M4 -17 L23 -10 V-4 L4 -11 Z" fill="#CFA26B" /><path d="M23 -10 L30 -14 V-8 L23 -4 Z" fill="#8C6438" /><path d="M4 -14 L23 -7" stroke="#8C6438" strokeWidth={0.7} /></motion.g></motion.g>
      <Tool c={clock} on={dig} from={(u) => { const [x, y] = labSpot(u); return [x + 13, y - 20]; }} to={(u) => at(LAB, ...HOLES[nearest(u)])} />
      <Live c={clock} f={(u) => ({ opacity: fade(pulse(u, 0, 0.004, 0.27, 0.28)) })}><RealArm c={clock} s={0.78} bend={1} from={(u) => { const [x, y] = labSpot(u); return [x - 5, y - 25]; }} to={(u) => { const [x, y] = labSpot(u); return [x + 5, y - 13]; }} /></Live>
      <RealArm c={clock} s={0.78} bend={-1} from={(u) => { const [x, y] = labSpot(u); return [x + 5, y - 25]; }} to={(u) => { const [x, y] = labSpot(u); const bench = Math.max(pulse(u, 0.292, 0.31, 0.32, 0.338), pulse(u, 0.552, 0.57, 0.58, 0.598), pulse(u, 0.812, 0.832, 0.842, 0.86)); return mixPt(mixPt([x + (u < 0.27 ? 14 : 8), y - (u < 0.27 ? 13 : 11)], [x + 13, y - 20], dig(u)), [DISH[0] - 9, DISH[1] - 1], bench); }} />
      {[3, 4, 5, 0, 1, 2].map((k) => <Sample key={k} clock={clock} k={k} />)}
      <Face o={at(LAB, 202, 44, 62)}><motion.path d="M6 24 q4 -4 8 0 t8 0 t8 0 t8 0 M6 32 q4 -4 8 0 t8 0 t8 0 t8 0" stroke="#FFE08A" strokeWidth={1.8} fill="none" style={{ opacity: heat }} /><path d="M9 14 l10 0 -12 16 z" fill={Z} fillOpacity={0.14} /></Face>
      <motion.g style={{ opacity: heat }}>{[0, 1, 2].map((i) => { const [a, b] = at(LAB, 214 + i * 10, 26, 64); return <motion.path key={i} d={`M${a} ${b} q-4 -5 0 -10 t0 -10`} stroke={WATER} strokeWidth={2} strokeLinecap="round" fill="none" initial={{ y: 0 }} animate={live ? { y: [4, -8], opacity: [0, 1, 0] } : { y: 0 }} transition={live ? { duration: 1.4, delay: i * 0.35, repeat: Infinity } : undefined} />; })}</motion.g>
      <motion.g style={{ opacity: weighing }}><rect x={DISH[0] - 25} y={DISH[1] - 41} width={50} height={21} rx={6} fill={INK} stroke={GREEN} strokeWidth={1.6} /><motion.text x={DISH[0]} y={DISH[1] - 26} textAnchor="middle" fontSize={13} fontWeight={600} fill={GREEN}>{shown}</motion.text></motion.g>

      <Panel x={300} y={8} w={92} h={64} />
      <text x={311} y={27} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Sensor shows", id: "Layar sensor" })}</text>
      <motion.g style={{ opacity: raw }}><text x={311} y={51} fontSize={20} fontWeight={600} fill={WARN}>540</text><text x={311} y={65} fontSize={10.5} fill={LINE}>{t({ en: "raw number", id: "angka mentah" })}</text></motion.g>
      <motion.g style={{ opacity: cal }}><text x={311} y={51} fontSize={20} fontWeight={600} fill={GREEN}>{num(FIT(540), 1)}%</text><text x={311} y={65} fontSize={10.5} fill={LINE}>{t({ en: "water content", id: "kadar air" })}</text></motion.g>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} y={209} />)}

      <Panel x={8} y={226} w={268} h={96} /><Panel x={286} y={226} w={106} h={96} />
      <path d="M36 236 V306 H266" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.3} fill="none" />
      <text transform="translate(26 302) rotate(-90)" fontSize={10.5} fill={LINE}>{t({ en: "Water (%)", id: "Air (%)" })}</text><text x={266} y={318} textAnchor="end" fontSize={10.5} fill={LINE}>{t({ en: "Raw sensor number", id: "Angka mentah sensor" })}</text>
      <motion.path d={line([[RX(215), RY(FIT(215))], [RX(820), RY(FIT(820))]])} stroke={Z} strokeWidth={2.4} strokeLinecap="round" style={{ pathLength: lineLen, opacity: lineOn }} />
      {SAMPLES.map((_, k) => <SampleDot key={k} clock={clock} k={k} />)}
      <motion.g style={{ opacity: testOn }}><path d={`M${r1(RX(CHECK[0]))} 306 V${r1(RY(CHECK[1]))} H36`} stroke={DRY} strokeWidth={1.5} strokeDasharray="4 4" fill="none" /><circle cx={RX(CHECK[0])} cy={RY(CHECK[1])} r={6} fill={DRY} stroke={Z} strokeWidth={1.5} /></motion.g>
      <motion.g style={{ opacity: okOn }}><Tick x={RX(CHECK[0]) + 1} y={RY(CHECK[1]) - 17} r={7} /></motion.g>
      <text x={298} y={245} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Balance", id: "Timbangan" })}</text>
      {rows.map(([name, value, o], i) => <motion.g key={name} style={{ opacity: o }}><text x={298} y={265 + i * 17} fontSize={11.5} fill={LINE}>{name}</text><text x={381} y={265 + i * 17} textAnchor="end" fontSize={12} fontWeight={600} fill={i === 2 ? GREEN : Z}>{value}</text></motion.g>)}
      <Example x={381} y={316} />
      </Real>
    </svg>
  );
}

// ---------------------------------------------------- sprinkler uniformity

const YARD: Pt = [112, 30];
const HEADS: Pt[] = [[26, 18], [186, 18], [26, 98], [186, 98]];
const CANS: Pt[] = Array.from({ length: 12 }, (_, i) => [52 + (i % 4) * 36, 34 + Math.floor(i / 4) * 24]);
const REACH = [89, 124];
/** Water caught at a distance from one sprinkler: weak pressure throws a ring, enough pressure a cone. */
const caught = (r: number, high: boolean) => { const q = r / REACH[high ? 1 : 0]; return q >= 1 ? 0 : high ? 1 - q : 0.45 + 0.55 * q; };
const catches = (high: boolean) => { const v = CANS.map(([x, y]) => HEADS.reduce((a, [p, q]) => a + caught(Math.hypot(x - p, y - q), high), 0)); const m = v.reduce((a, b) => a + b) / 12; return v.map((c) => c / m); };
/** Christiansen: 100 x (1 - mean deviation / mean). */
const christiansen = (v: number[]) => 100 * (1 - v.reduce((a, c) => a + Math.abs(c - 1), 0) / v.length);
const RUNS = [catches(false), catches(true)];
const CU = RUNS.map(christiansen);
const RUN: [number, number][] = [[0.2, 0.4], [0.6, 0.8]];
const EMPTY = 0.52;
const filled = (i: number, u: number) => (u < EMPTY ? RUNS[0][i] * clamp((u - RUN[0][0]) / (RUN[0][1] - RUN[0][0])) * (1 - ramp(u, EMPTY - 0.025, EMPTY)) : RUNS[1][i] * clamp((u - RUN[1][0]) / (RUN[1][1] - RUN[1][0])) * (1 - ramp(u, ...RESET)));
const shade = (v: number) => (v < 0.7 ? WARN : v < 0.88 ? DRY : v > 1.3 ? "#3FA9F5" : MINT);

/** The ground around a can darkens as much as the can fills. */
function Patch({ clock, i }: { clock: Clock; i: number }) {
  const opacity = useTransform(clock, (u) => clamp((filled(i, u) - 0.12) * 0.62, 0, 0.78));
  const [x, y] = CANS[i];
  return <motion.rect x={x - 17.500} y={y - 11.500} width={35} height={23} rx={5} fill="#6E4F2A" style={{ opacity }} />;
}
/** Marks a can that caught too little. */
function Dry({ clock, i }: { clock: Clock; i: number }) {
  const opacity = useTransform(clock, (u) => pulse(u, 0.42, 0.435, EMPTY - 0.04, EMPTY - 0.025));
  const [a, b] = at(YARD, ...CANS[i]);
  return <motion.g style={{ opacity }}><ellipse cx={a} cy={b} rx={15} ry={8} fill="none" stroke={WARN} strokeWidth={2} strokeDasharray="4 3" /><circle cx={a} cy={b - 26} r={7} fill={WARN} stroke={Z} strokeWidth={1.5} /><path d={`M${a - 2.500} ${b - 28.500} l5 5 m0 -5 l-5 5`} stroke={Z} strokeWidth={1.7} strokeLinecap="round" /></motion.g>;
}
function Can({ clock, i }: { clock: Clock; i: number }) {
  const [a, b] = at(YARD, ...CANS[i]);
  const scale = useTransform(clock, (u) => pulse(u, 0.02 + (i % 4) * 0.03, 0.035 + (i % 4) * 0.03, 0.992, 1));
  const height = useTransform(clock, (u) => Math.min(14, 7.500 * filled(i, u)));
  const y = useTransform(height, (h) => -h);
  const wet = useTransform(height, (h) => (h > 0.4 ? 1 : 0));
  return (
    <g transform={`translate(${a} ${b})`}><motion.g style={{ scale, originY: 1 }}><ellipse rx={8.5} ry={3.8} fill="#021A20" fillOpacity={0.25} />
      <path d="M-6 -15 L-5 0 A5 2.200 0 0 0 5 0 L6 -15 Z" fill="#F4FAF7" fillOpacity={0.55} />
      <motion.g style={{ opacity: wet }}><motion.rect x={-5} width={10} y={y} height={height} fill="#2B9FD0" /><path d="M-5 -0.300 A5 2.200 0 0 0 5 -0.300 Z" fill="#2B9FD0" /><motion.ellipse rx={5.2} ry={2.1} fill={WATER} style={{ y }} /></motion.g>
      <path d="M-6 -15 L-5 0 A5 2.200 0 0 0 5 0 L6 -15" stroke={Z} strokeWidth={0.9} fill="none" /><path d="M1 -12 h3.500 M1.500 -9 h2.300 M1 -6 h3.300 M1.500 -3 h2" stroke="#22343A" strokeOpacity={0.7} strokeWidth={0.6} /><path d="M-4.300 -12.500 L-3.700 -2" stroke={Z} strokeOpacity={0.8} strokeWidth={1.1} strokeLinecap="round" /><ellipse cy={-15} rx={6} ry={2.6} stroke={Z} strokeWidth={1.3} fill={Z} fillOpacity={0.2} />
    </motion.g></g>
  );
}
function Bar({ clock, i }: { clock: Clock; i: number }) {
  const height = useTransform(clock, (u) => 27 * filled(i, u));
  const y = useTransform(height, (h) => 304 - h);
  const fill = useTransform(clock, (u) => (pulse(u, 0.4, 0.401, EMPTY - 0.026, EMPTY - 0.025) + pulse(u, 0.8, 0.801, ...RESET) > 0.5 ? shade(RUNS[u < EMPTY ? 0 : 1][i]) : "#5CBFD6"));
  return <motion.rect x={24 + i * 20.500} width={14} y={y} height={height} rx={2.5} fill={fill} />;
}

export function UniformityScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 26, 0.9);
  const water = useTransform(clock, (u) => RUN.reduce((a, [p, q]) => a + pulse(u, p - 0.01, p + 0.01, q - 0.01, q + 0.005), 0));
  const reach = (u: number) => REACH[u < EMPTY ? 0 : 1];
  const walk = (u: number) => 34 + 126 * ramp(u, 0.02, 0.14) + 52 * ramp(u, 0.14, 0.18) - 104 * pulse(u, 0.41, 0.45, 0.495, 0.535);
  const reset = (u: number) => walk(u) - 178 * ramp(u, 0.985, 1);
  // The valve stands a few steps off the path.
  const stand = (u: number): Pt => at(YARD, reset(u) + 10, 116 - 30 * ramp(reset(u), 184, 210));
  const wx = useTransform(clock, (u) => stand(u)[0]);
  const wy = useTransform(clock, (u) => stand(u)[1]);
  const pressure = (u: number) => 0.3 * pulse(u, 0.18, 0.21, 0.4, 0.42) + 0.68 * pulse(u, 0.555, 0.6, 0.8, 0.82);
  const needle = useTransform(clock, (u) => -110 + 220 * pressure(u));
  const cu = useTransform(clock, (u) => { const f = u < EMPTY ? ramp(u, 0.41, 0.45) * CU[0] : ramp(u, 0.81, 0.86) * CU[1]; return (u > 0.41 && u < EMPTY) || (u > 0.81 && u < 0.985) ? `${Math.round(f)}%` : "-"; });
  const cuColor = useTransform(clock, (u) => (u > EMPTY ? GREEN : WARN));
  const poor = useTransform(clock, (u) => pulse(u, 0.43, 0.45, EMPTY - 0.02, EMPTY));
  const good = useTransform(clock, (u) => pulse(u, 0.84, 0.86, ...RESET));
  const valve: Pt = [at(YARD, 214, 64)[0] - 2.5, at(YARD, 214, 64)[1] - 31];
  const steps: [number, number, string][] = [
    [0.005, 0.19, t({ en: "Set out cans between sprinklers", id: "Tata wadah di antara sprinkler" })],
    [0.19, EMPTY, t({ en: "Low pressure: uneven water", id: "Tekanan rendah: air tidak rata" })],
    [EMPTY, 0.8, t({ en: "Open the valve, throw further", id: "Katup dibuka, siraman lebih jauh" })],
    [0.8, 0.995, t({ en: "Now nearly every can is even", id: "Kini hampir semua wadah merata" })],
  ];
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: `Example: twelve catch cans stand between four sprinklers. At low pressure the water reaches ${Math.round(CU[0])} percent uniformity. With more pressure the sprinklers overlap and uniformity rises to ${Math.round(CU[1])} percent`,
      id: `Contoh: dua belas wadah penampung berdiri di antara empat sprinkler. Pada tekanan rendah keseragamannya ${Math.round(CU[0])} persen. Saat tekanan dinaikkan, siraman saling menutupi dan keseragaman naik menjadi ${Math.round(CU[1])} persen`,
    })}>
      <Real uid={uid}>
      <Plot o={YARD} w={236} d={126} h={10} kind="sand" top="#DFC690" tones={["#C4A56A", "#F3E5BE", "#B08F57", "#FFF8DF"]} /><Tufts o={YARD} spots={fringe(236, 126, 26, 12)} />
      <Ground o={YARD}>
        <rect y={107} width={236} height={19} fill="#EFE0B8" /><path d="M0 107 H236" stroke="#B08F57" strokeOpacity={0.6} strokeWidth={1.4} strokeDasharray="8 3 4 2" />
        {["M8 34 H200", "M8 58 H200", "M8 82 H200"].map((d) => <g key={d}><path d={d} stroke="#A98A54" strokeWidth={6} strokeLinecap="round" /><path d={d} stroke="#CDB27C" strokeWidth={4} strokeLinecap="round" transform="translate(0 -0.800)" /></g>)}
        {CANS.map((_, i) => <Patch key={i} clock={clock} i={i} />)}
        <g fill="none" strokeLinejoin="round"><path d="M214 68 V18 H26 M214 60 V98 H26" transform="translate(1.500 2)" stroke="#3A2A12" strokeOpacity={0.35} strokeWidth={5} /><path d="M214 68 V18 H26 M214 60 V98 H26" stroke="#0B4551" strokeWidth={5} /><path d="M214 68 V18 H26 M214 60 V98 H26" stroke="#1F8F98" strokeWidth={3.4} /><path d="M214 68 V18 H26 M214 60 V98 H26" transform="translate(-0.500 -0.800)" stroke="#9FE6E6" strokeWidth={0.9} /></g>
        {[[214, 18], [214, 98], [26, 18], [26, 98], [120, 18], [120, 98]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 4} y={y - 4} width={8} height={8} rx={1.5} fill="#0F6B78" stroke="#07414D" strokeWidth={0.6} />)}
      </Ground>
      {HEADS.slice(0, 2).map(([x, y]) => <RealRiser key={x} o={YARD} x={x} y={y} />)}
      {HEADS.slice(0, 2).map(([x, y]) => <g key={x}>{[3, 2, 1, 0].map((lag) => <Jet key={lag} clock={clock} o={YARD} x={x} y={y} reach={reach} lag={lag} live={live} on={water} />)}</g>)}
      {/* Pump with the valve that sets the pressure. */}
      <PumpSet p={at(YARD, 214, 64)} s={1.05} />
      <HandWheel c={clock} p={[valve[0], valve[1]]} r={8} turn={(u) => (200 * ramp(u, 0.17, 0.2) + 360 * ramp(u, 0.545, 0.6) - 560 * ramp(u, 0.8, 0.83)) * (Math.PI / 180)} />
      {CANS.map((_, i) => <Can key={i} clock={clock} i={i} />)}
      {CANS.map((_, i) => (RUNS[0][i] < 0.8 ? <Dry key={i} clock={clock} i={i} /> : null))}
      {HEADS.slice(2).map(([x, y]) => <RealRiser key={x} o={YARD} x={x} y={y} />)}
      {HEADS.slice(2).map(([x, y]) => <g key={x}>{[3, 2, 1, 0].map((lag) => <Jet key={lag} clock={clock} o={YARD} x={x} y={y} reach={reach} lag={lag} live={live} on={water} />)}</g>)}
      <motion.g style={{ x: wx, y: wy }}><g transform="scale(0.78)"><Farmer c={clock} arms={false} swing={stride(walk)} /></g></motion.g>
      <RealArm c={clock} s={0.78} from={(u) => { const [x, y] = stand(u); return [x + 5, y - 25]; }} to={(u) => { const [x, y] = stand(u); return [x + 8, y - 12]; }} bend={-1} />
      <RealArm c={clock} s={0.78} from={(u) => { const [x, y] = stand(u); return [x - 5, y - 25]; }} to={(u) => { const [x, y] = stand(u); const f = pulse(u, 0.175, 0.185, 0.2, 0.22) + pulse(u, 0.53, 0.545, 0.6, 0.62) + pulse(u, 0.79, 0.8, 0.825, 0.84); return mixPt([x - 7, y - 12], [valve[0] + 7, valve[1] + 1], f); }} />

      <Panel x={306} y={8} w={86} h={86} />
      <text x={349} y={26} textAnchor="middle" fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Pressure", id: "Tekanan" })}</text>
      <g transform="translate(349 62)"><circle r={24} fill="#F4FAF7" stroke="#8FB8B1" strokeWidth={2.5} /><path d="M-17.900 6.500 A19 19 0 0 1 -9.500 -16.450" stroke={WARN} strokeWidth={4} fill="none" /><path d="M3.300 -18.700 A19 19 0 0 1 17.900 6.500" stroke="#23B98D" strokeWidth={4} fill="none" /><motion.g style={{ rotate: needle }}><circle r={17} fill="none" /><path d="M0 4 V-15" stroke={INK} strokeWidth={2.4} strokeLinecap="round" /></motion.g><circle r={3.5} fill={INK} /></g>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} y={211} />)}

      <Panel x={8} y={228} w={268} h={94} /><Panel x={286} y={228} w={106} h={94} />
      <text x={22} y={247} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Water in each can", id: "Air di tiap wadah" })}</text><text x={264} y={247} textAnchor="end" fontSize={10.5} fill={LINE}>{t({ en: "dashed: average", id: "putus-putus: rata-rata" })}</text>
      <path d="M20 304 H268" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.3} />{CANS.map((_, i) => <Bar key={i} clock={clock} i={i} />)}
      <path d="M20 277 H268" stroke={Z} strokeOpacity={0.8} strokeWidth={1.3} strokeDasharray="4 4" />
      {CANS.map((_, i) => <text key={i} x={31 + i * 20.5} y={316} textAnchor="middle" fontSize={9.5} fill={LINE}>{i + 1}</text>)}
      <text x={339} y={247} textAnchor="middle" fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Uniformity", id: "Keseragaman" })}</text>
      <motion.text x={339} y={279} textAnchor="middle" fontSize={27} fontWeight={600} fill={cuColor}>{cu}</motion.text>
      <motion.text x={339} y={297} textAnchor="middle" fontSize={11.5} fill={WARN} style={{ opacity: poor }}>{t({ en: "Some dry spots", id: "Ada yang kering" })}</motion.text><motion.text x={339} y={297} textAnchor="middle" fontSize={11.5} fill={GREEN} style={{ opacity: good }}>{t({ en: "Even", id: "Merata" })}</motion.text>
      <Example x={381} y={315} />
      </Real>
    </svg>
  );
}

// ------------------------------------------------------- crop water need

const PLOT: Pt = [90, 40];
const [PW, PD, PH] = [214, 86, 34];
const KC = 0.9;
/** Reference evapotranspiration of five days in mm; the third day is cloudy. */
const ETO = [5, 5, 3, 5, 4.6];
const NEED = ETO.map((e) => e * KC);
const ALLOW = 15;
const START = 0.03;
const DAY = 0.15;
const GIVE: [number, number] = [START + 4 * DAY + 0.03, START + 4 * DAY + 0.14];
const GIVEN = NEED.slice(0, 4).reduce((a, b) => a + b);
/** Water works by daylight: each day's loss follows the sun. */
const dayOf = (u: number) => { const v = u < GIVE[0] ? Math.min(u, START + 4 * DAY) : u < GIVE[1] + 0.03 ? START + 4 * DAY : u - (GIVE[1] + 0.03 - START - 4 * DAY); return clamp((v - START) / DAY, 0, 5); };
const spent = (u: number) => { const d = dayOf(u); let s = 0; NEED.forEach((n, i) => { s += n * ramp(d, i + 0.12, i + 0.88); }); return (s - GIVEN * ramp(u, ...GIVE)) * (1 - ramp(u, ...RESET)); };
const sunUp = (u: number) => { const f = dayOf(u) % 1; return pulse(f, 0.02, 0.14, 0.86, 0.98); };

function NeedBar({ clock, i }: { clock: Clock; i: number }) {
  const num = useNumber();
  const height = useTransform(clock, (u) => 7 * NEED[i] * ramp(dayOf(u), i + 0.12, i + 0.88) * (1 - ramp(u, ...RESET)));
  const y = useTransform(height, (h) => 304 - h);
  const done = useTransform(clock, (u) => pulse(u, 0, 0.001, ...RESET) * ramp(dayOf(u), i + 0.8, i + 0.9));
  const x = 34 + i * 48;
  return <><motion.rect x={x} width={28} y={y} height={height} rx={3} fill={i === 2 ? "#8FB8B1" : DRY} /><motion.text x={x + 14} y={299 - 7 * NEED[i]} textAnchor="middle" fontSize={11} fontWeight={600} fill={Z} style={{ opacity: done }}>{num(NEED[i], 1)}</motion.text></>;
}

const Wilting = ({ clock, uid, x, y }: { clock: Clock; uid: string; x: number; y: number }) => <ThirstyCrop uid={uid} c={clock} p={at(PLOT, x, y)} s={0.95 + ((x * 7 + y) % 5) * 0.04} i={Math.round(x / 24) + y} thirst={(u) => clamp((spent(u) - 5) / 11)} />;

export function NeedScene() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 28, 0.6);
  const sunX = useTransform(clock, (u) => 120 + 176 * (dayOf(u) % 1));
  const sunY = useTransform(clock, (u) => 46 - 112 * (dayOf(u) % 1) * (1 - (dayOf(u) % 1)));
  const sunOn = useTransform(clock, sunUp);
  const night = useTransform(sunOn, (v) => 1 - v);
  const dim = useTransform(night, (v) => 0.3 * v);
  const damp = useTransform(clock, (u) => 0.5 * clamp(1 - spent(u) / 15));
  const gray = useTransform(clock, (u) => pulse(dayOf(u), 1.95, 2.15, 2.85, 3.05));
  const cloudX = useTransform(clock, (u) => 130 + 150 * (clamp(dayOf(u), 1.95, 3.05) - 1.95) / 1.1);
  const breath = useTransform(clock, (u) => sunUp(u) * (1 - 0.6 * pulse(dayOf(u), 1.95, 2.15, 2.85, 3.05)) * (u > GIVE[0] - 0.02 && u < GIVE[1] + 0.03 ? 0 : 1));
  const frac = (u: number) => 1 - 0.85 * clamp(spent(u) / 18);
  const wetL = useTransform(clock, (u) => { const h = PH * (1 - frac(u)); return poly([at(PLOT, 0, PD, -h), at(PLOT, PW, PD, -h), at(PLOT, PW, PD, -PH), at(PLOT, 0, PD, -PH)]); });
  const wetR = useTransform(clock, (u) => { const h = PH * (1 - frac(u)); return poly([at(PLOT, PW, PD, -h), at(PLOT, PW, 0, -h), at(PLOT, PW, 0, -PH), at(PLOT, PW, PD, -PH)]); });
  const mark = PH * 0.85 * (ALLOW / 18);
  const day = useTransform(clock, (u) => `${Math.min(5, Math.floor(dayOf(u) + (dayOf(u) >= 4 && u < GIVE[1] + 0.03 ? -0.01 : 0)) + 1)}`);
  const idx = (u: number) => Math.min(4, Math.max(0, Math.floor(dayOf(u) - (u >= GIVE[0] - 0.03 && u < GIVE[1] + 0.03 ? 0.01 : 0))));
  const eto = useTransform(clock, (u) => num(ETO[idx(u)], 1));
  const need = useTransform(clock, (u) => `${num(NEED[idx(u)], 1)} mm`);
  const used = useTransform(clock, (u) => num(Math.max(0, spent(u)), 1));
  const meter = useTransform(clock, (u) => 82 * clamp(spent(u) / 18));
  const meterFill = useTransform(clock, (u) => (spent(u) > ALLOW ? WARN : MINT));
  const rain = useTransform(clock, (u) => pulse(u, GIVE[0] - 0.005, GIVE[0] + 0.01, GIVE[1] - 0.01, GIVE[1] + 0.005));
  const giveOn = useTransform(clock, (u) => pulse(u, GIVE[0] - 0.02, GIVE[0], GIVE[1] + 0.02, GIVE[1] + 0.03));
  const usedOn = useTransform(giveOn, (v) => 1 - v);
  const walk = (u: number) => 60 + 118 * ramp(u, GIVE[0] - 0.09, GIVE[0] - 0.01) - 118 * ramp(u, GIVE[1] + 0.03, GIVE[1] + 0.12);
  const wx = useTransform(clock, (u) => at(PLOT, walk(u), 77)[0]);
  const wy = useTransform(clock, (u) => at(PLOT, walk(u), 77)[1]);
  const face = useTransform(clock, (u) => (u > GIVE[1] + 0.02 && u < 0.985 ? -1 : 1));
  const mast = at(PLOT, 24, 14);
  const send = useTransform(clock, (u) => pulse(dayOf(u) % 1, 0.1, 0.2, 0.75, 0.9));
  const steps: [number, number, string][] = [
    [0.005, START + 2 * DAY, t({ en: "The station records the weather", id: "Stasiun mencatat cuaca" })],
    [START + 2 * DAY, START + 3 * DAY, t({ en: "Cloudy day, less water lost", id: "Mendung: air hilang sedikit" })],
    [START + 3 * DAY, GIVE[0] - 0.01, t({ en: "Water used passes the limit", id: "Air terpakai melewati batas" })],
    [GIVE[0] - 0.01, 0.995, t({ en: "Give back what was lost", id: "Ganti air yang hilang" })],
  ];
  const plants = (y: number, xs: number[]) => xs.map((x) => <Wilting key={`${x}${y}`} clock={clock} uid={uid} x={x} y={y} />);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: `Example: a weather station gives the reference evapotranspiration of each day. Times the crop coefficient 0.9 it becomes the water the crop used. After four days ${num(GIVEN, 1)} millimetres are gone, more than the limit of 15, so the same amount is given back`,
      id: `Contoh: stasiun cuaca memberi nilai evapotranspirasi acuan tiap hari. Dikalikan koefisien tanaman 0,9, hasilnya adalah air yang dipakai tanaman. Setelah empat hari, ${num(GIVEN, 1)} milimeter sudah hilang, melewati batas 15, sehingga air sebanyak itu diganti`,
    })}>
      <Real uid={uid}>
      <CropStock uid={uid} />
      <motion.g style={{ x: sunX, y: sunY, opacity: sunOn }}><RealSun /></motion.g>
      <motion.g style={{ opacity: night }}><path d="M236 14 a11 11 0 1 0 9 17 a9 9 0 0 1 -9 -17 Z" fill="#E8F4F1" />{[[176, 24], [204, 12], [264, 14], [278, 38], [196, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.5} fill={Z} fillOpacity={0.8} />)}</motion.g>
      <Plot o={PLOT} w={PW} d={PD} h={PH} kind="sand" top="#DFC690" tones={["#C4A56A", "#F3E5BE", "#B08F57", "#FFF8DF"]} />
      <motion.polygon points={wetL} fill="#1B6178" fillOpacity={0.62} /><motion.polygon points={wetR} fill="#0E4358" fillOpacity={0.66} />
      <path d={line([at(PLOT, 0, PD, -mark), at(PLOT, PW, PD, -mark), at(PLOT, PW, 0, -mark)])} stroke={WARN} strokeWidth={1.6} strokeDasharray="5 4" fill="none" />
      {[62, 98, 134, 170].map((x) => { const [a, b] = at(PLOT, x, PD); return <path key={x} d={`M${a} ${b} q-2 7 -5 12 M${a} ${b} q0 9 1 17 M${a} ${b} q3 6 6 10`} stroke="#F4E6C4" strokeWidth={1.2} fill="none" strokeLinecap="round" />; })}
      <Ground o={PLOT}><rect y={68} width={PW} height={18} fill="#EFE0B8" /><path d={`M0 68 H${PW}`} stroke="#B08F57" strokeOpacity={0.6} strokeWidth={1.4} strokeDasharray="8 3 4 2" /><motion.rect x={2} y={2} width={PW - 4} height={65} rx={5} fill="#7A5A32" style={{ opacity: damp }} />{["M52 14 H206", "M52 34 H206", "M8 54 H206"].map((d) => <g key={d}><path d={d} stroke="#7F6238" strokeOpacity={0.6} strokeWidth={9} strokeLinecap="round" /><path d={d} stroke="#C7AA70" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" transform="translate(0 -1)" /><path d={d} stroke="#5B4220" strokeWidth={1.2} strokeDasharray="0.1 4.300 0.1 7.100" strokeLinecap="round" /></g>)}<rect x={12} y={6} width={24} height={17} rx={1} fill="#C9D1CB" stroke="#8F9C96" strokeWidth={0.8} />
        <path d="M122 44 H204 V76 H214" stroke="#0B4551" strokeWidth={4.6} fill="none" strokeLinejoin="round" /><path d="M122 44 H204 V76 H214" stroke="#1F8F98" strokeWidth={3} fill="none" strokeLinejoin="round" /><path d="M122 43.400 H203.500" stroke="#9FE6E6" strokeWidth={0.8} /><motion.path d="M214 76 H204 V44 H122" stroke={WATER} strokeWidth={2} strokeDasharray="6 8" fill="none" style={{ opacity: rain }} initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -28 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.6, repeat: Infinity, ease: "linear" } : undefined} /></Ground>
      {/* Weather station: wind, sun, temperature and humidity. */}
      <g transform={`translate(${mast.join(" ")})`}><Pole h={48} w={3} /><path d="M-18 -40 H18" stroke="#6F8782" strokeWidth={3} strokeLinecap="round" /><path d="M-18 -40.600 H18" stroke="#F4F8F6" strokeWidth={1.3} strokeLinecap="round" /><g transform="translate(0 -12)"><Cabinet w={12} h={13} /></g></g>
      <g transform={`translate(${mast[0] - 17} ${mast[1] - 47})`}><path d="M0 7 V0" stroke="#DCE6E3" strokeWidth={2} /><motion.g initial={{ scaleX: 1 }} animate={live ? { scaleX: [1, -1, 1] } : { scaleX: 1 }} transition={live ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" } : undefined}><path d="M-8 0 H8" stroke="#A9BAB6" strokeWidth={1.3} /><path d="M-11.500 -3 A3.300 3.300 0 0 0 -11.500 3.600 Z" fill="#F4F8F6" /><path d="M11.500 -3 A3.300 3.300 0 0 0 11.500 3.600 Z" fill="#A9BAB6" /><circle r={1.8} fill="#37474C" /></motion.g></g>
      <g transform={`translate(${mast[0] + 17} ${mast[1] - 44})`}><rect x={-6} y={1} width={12} height={3} rx={1} fill="#F4F8F6" stroke="#8CA19C" strokeWidth={0.5} /><path d="M-4.500 1 A4.500 4.500 0 0 1 4.500 1 Z" fill="#8FD3DF" fillOpacity={0.85} stroke={Z} strokeWidth={0.6} /><circle cy={-0.300} r={1.3} fill="#10181B" /></g>
      <g transform={`translate(${mast[0] + 9} ${mast[1] - 35})`}>{[0, 1, 2, 3, 4].map((k) => <g key={k}><ellipse cy={k * 2.800 + 0.700} rx={6} ry={2} fill="#9DB1AC" /><ellipse cy={k * 2.800} rx={6} ry={2} fill="#FBFDFC" /></g>)}</g>
      <motion.path d={`M${mast[0] + 18} ${mast[1] - 46} Q200 -4 294 30`} stroke={MINT} strokeWidth={1.6} strokeDasharray="2 5" strokeLinecap="round" fill="none" style={{ opacity: send }} />
      {plants(14, [62, 86, 110, 134, 158, 182])}{plants(34, [62, 86, 110, 134, 158, 182])}
      <RealRiser o={PLOT} x={122} y={44} /><Spray o={PLOT} x={122} y={44} r={56} live={live} on={rain} />
      {plants(54, [16, 40, 64, 88, 112, 136, 160, 184])}
      <motion.g style={{ opacity: breath }}>{[[74, 20], [122, 30], [170, 22], [98, 46], [148, 48], [48, 50]].map(([x, y], i) => { const [a, b] = at(PLOT, x, y, 18); return <motion.path key={i} d={`M${a} ${b} q-4 -5 0 -10 t0 -10 m-3 3.500 l3 -4 l3.500 3`} stroke={WATER} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" fill="none" initial={{ y: 0, opacity: 0.9 }} animate={live ? { y: [6, -8], opacity: [0, 1, 0] } : { y: 0, opacity: 0.9 }} transition={live ? { duration: 1.7, delay: i * 0.28, repeat: Infinity } : undefined} />; })}</motion.g>
      <g transform={`translate(${at(PLOT, 204, 70).join(" ")})`}><path d="M0 0 V-14" stroke="#6F8782" strokeWidth={4.2} /><path d="M-0.800 0 V-14" stroke="#F4F8F6" strokeWidth={1.8} /><rect x={-3.500} y={-9} width={7} height={5} rx={1} fill="#C99A3E" stroke="#7D5A1E" strokeWidth={0.5} /></g>
      <HandWheel c={clock} p={[at(PLOT, 204, 70)[0], at(PLOT, 204, 70)[1] - 16]} r={7} turn={(u) => 3 * Math.PI * (ramp(u, GIVE[0] - 0.012, GIVE[0] + 0.01) - ramp(u, GIVE[1] - 0.01, GIVE[1] + 0.012))} />
      <motion.polygon points={poly([at(PLOT, 0, 0), at(PLOT, PW, 0), at(PLOT, PW, PD), at(PLOT, 0, PD)])} fill="#021A20" style={{ opacity: dim }} />
      <motion.g style={{ x: wx, y: wy, scaleX: face }}><g transform="scale(0.78)"><Surveyor c={clock} swing={stride(walk)} hat /></g></motion.g>
      <motion.g style={{ x: cloudX, opacity: gray }}><g transform="translate(0 34) scale(1.1)"><RealCloud dark /></g><g transform="translate(22 42) scale(0.62)"><RealCloud /></g></motion.g>

      <Panel x={296} y={8} w={96} h={82} />
      <text x={307} y={27} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Day", id: "Hari" })}</text><motion.text x={334} y={27} fontSize={11.5} fontWeight={600} fill={Z}>{day}</motion.text>
      <text x={307} y={45} fontSize={11} fill={LINE}>ETo</text><motion.text x={381} y={45} textAnchor="end" fontSize={11.5} fontWeight={600} fill={Z}>{eto}</motion.text>
      <text x={307} y={60} fontSize={11} fill={LINE}>× Kc</text><text x={381} y={60} textAnchor="end" fontSize={11.5} fontWeight={600} fill={Z}>{num(KC, 1)}</text>
      <path d="M307 65.500 H381" stroke={LINE} strokeOpacity={0.35} /><motion.text x={381} y={81} textAnchor="end" fontSize={14} fontWeight={600} fill={GREEN}>{need}</motion.text>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} y={211} />)}

      <Panel x={8} y={228} w={268} h={94} /><Panel x={286} y={228} w={106} h={94} />
      <text x={22} y={246} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Water used each day (mm)", id: "Air terpakai per hari (mm)" })}</text><path d="M22 304 H266" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.3} />
      {NEED.map((_, i) => <NeedBar key={i} clock={clock} i={i} />)}{NEED.map((_, i) => <text key={i} x={48 + i * 48} y={317} textAnchor="middle" fontSize={10.5} fill={LINE}>{i + 1}</text>)}
      <motion.g style={{ opacity: usedOn }}><text x={298} y={246} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Total used", id: "Total terpakai" })}</text><motion.text x={298} y={273} fontSize={22} fontWeight={600} fill={meterFill}>{used}</motion.text><text x={381} y={272} textAnchor="end" fontSize={11} fill={LINE}>mm</text></motion.g>
      <motion.g style={{ opacity: giveOn }}><text x={298} y={246} fontSize={11.5} fontWeight={500} fill={Z}>{t({ en: "Water now", id: "Siram" })}</text><text x={298} y={273} fontSize={22} fontWeight={600} fill={WATER}>{num(GIVEN, 1)}</text><text x={381} y={272} textAnchor="end" fontSize={11} fill={LINE}>mm</text></motion.g>
      <rect x={298} y={283} width={82} height={7} rx={3.5} fill={Z} fillOpacity={0.15} /><motion.rect x={298} y={283} height={7} rx={3.5} width={meter} fill={meterFill} /><path d={`M${298 + (82 * ALLOW) / 18} 279 v15`} stroke={WARN} strokeWidth={2} />
      <text x={298} y={310} fontSize={10.5} fill={LINE}>{t({ en: "Limit 15", id: "Batas 15" })}</text><Example x={381} y={310} />
      </Real>
    </svg>
  );
}

// ------------------------------------------------------- automatic control

/** The field station up close: panel with cells, cabinet with a door, cable and a concrete foot. */
function RealStation({ o, x, y, led }: { o: Pt; x: number; y: number; led: MotionValue<number> }) {
  return (
    <>
      <g transform={`translate(${at(o, x, y).join(" ")})`}><Pole h={53} w={3.8} /></g>
      <Box at={o} x={x - 11} y={y - 2} z={14} w={22} d={9} h={27} top="#FFFFFF" left="#E9F1EF" right="#9FB3AE" />
      <Face o={at(o, x - 11, y + 7, 41)}>
        <rect x={1.5} y={1.5} width={19} height={24} rx={0.8} fill="none" stroke="#9DB1AC" strokeWidth={0.7} /><path d="M3 2 V25" stroke="#FFFFFF" strokeWidth={0.8} />
        <rect x={5} y={4.5} width={12} height={8} rx={0.7} fill="#0C2A33" /><path d="M5 4.500 H11 L7 12.500 H5 Z" fill="#FFFFFF" fillOpacity={0.18} /><path d="M6.500 10 l2 -2.500 2 1.500 2.500 -3 2.500 2" stroke="#45DFB1" strokeWidth={0.8} fill="none" />
        <motion.circle cx={7.5} cy={18} r={1.7} fill="#14B88A" style={{ opacity: led }} /><circle cx={12} cy={18} r={1.3} fill="#EBC063" /><path d="M17 15.500 v4" stroke="#5E7275" strokeWidth={1.3} strokeLinecap="round" /><path d="M6 22.500 h10 M6 24 h10" stroke="#B7C7C3" strokeWidth={0.6} />
      </Face>
      <Panels q={[at(o, x - 19, y - 12, 59), at(o, x + 19, y - 12, 59), at(o, x + 19, y + 12, 48), at(o, x - 19, y + 12, 48)]} cols={5} rows={3} />
    </>
  );
}
