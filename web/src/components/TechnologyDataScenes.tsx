import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { Tiles } from "./classroom-real";
import { CropStock } from "./crop-real";
import { Farmer, Grain, Grown, Plot, Real, RealCloud, RealRiser, RealSun, RealTree } from "./field-real";
import { Still } from "./indoor-real";
import { Surveyor } from "./land-real";
import { Bed, Lattice, Path, ThirstyCrop, Turf } from "./module-real";
import { RealArm } from "./water-real";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, Face, Ground, line, mix, mixPt, Panel, pulse, Step, stride, type Clock, useNumber, WARN } from "./academy-scene";

// Data scenes for /technology: readings that survive a lost signal, checking them
// and testing a model. All values are examples.

const RESET: [number, number] = [0.97, 0.99];

// ------------------------------------------------------ sensor to database

// Nine readings. The link is down for four of them: the device keeps those in
// its memory and sends them later with the time at which they were taken.
const FARM: Pt = [96, 36];
const DOWN: [number, number] = [0.285, 0.6];
const TRIP = 0.075;
const READS = Array.from({ length: 9 }, (_, i) => {
  const taken = 0.05 + i * 0.085 + (i > 6 ? 0.1 : 0);
  const late = taken > DOWN[0] && taken < DOWN[1];
  const slot = late ? i - 3 : -1;
  const sent = late ? DOWN[1] + 0.012 + slot * 0.032 : taken + 0.02;
  return { i, taken, late, slot, sent, stored: sent + TRIP, value: 34 - i * 0.9 - 0.8 * Math.sin(i * 1.7) };
});
const LID = at(FARM, 16, 54, 54);
const MAST = at(FARM, 70, 46, 74);
const TOWER = at(FARM, 150, 40);
const HUB: Pt = [TOWER[0], TOWER[1] - 86];
const RACK = at(FARM, 206, 70, 46);
const STORE: Pt = [at(FARM, 234, 48)[0], at(FARM, 234, 48, 68)[1]];
const arc = (a: Pt, b: Pt, f: number, h: number): Pt => { const p = mixPt(a, b, f); return [p[0], p[1] - h * 4 * f * (1 - f)]; };
const trip = (f: number): Pt => (f < 0.5 ? arc(MAST, HUB, f * 2, 4) : arc(HUB, STORE, f * 2 - 1, 12));
const TX = (i: number) => 44 + i * 27;
const TY = (v: number) => 298 - (v - 25) * 4.6;
const clockTime = (i: number) => `${String(8 + Math.floor(i / 6)).padStart(2, "0")}:${i % 6}0`;
/** The storm that takes the signal away: 0 is clear sky, 1 is overhead. */
const storm = (u: number) => pulse(u, DOWN[0] - 0.07, DOWN[0], DOWN[1] - 0.02, DOWN[1] + 0.06);
/** The farmer works, runs to the shelter of the data room, and comes back. */
const farmerAt = (u: number) => 34 + 52 * ramp(u, 0.04, 0.2) + 106 * ramp(u, DOWN[0] - 0.02, DOWN[0] + 0.1) - 130 * ramp(u, 0.68, 0.84) - 28 * ramp(u, 0.88, 0.98);

function Packet({ clock, d }: { clock: Clock; d: (typeof READS)[number] }) {
  const f = (u: number) => clamp((u - d.sent) / TRIP);
  const x = useTransform(clock, (u) => trip(f(u))[0]);
  const y = useTransform(clock, (u) => trip(f(u))[1]);
  const opacity = useTransform(clock, (u) => pulse(u, d.sent - 0.004, d.sent + 0.006, d.stored - 0.01, d.stored));
  return (
    <motion.g style={{ x, y, opacity }}>
      <rect x={-18} y={-9} width={36} height={18} rx={5} fill={d.late ? DRY : MINT} stroke="#FFFFFF" strokeWidth={1.4} />
      <text y={4} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={INK}>{clockTime(d.i)}</text>
    </motion.g>
  );
}

function Kept({ clock, d }: { clock: Clock; d: (typeof READS)[number] }) {
  const opacity = useTransform(clock, (u) => pulse(u, d.taken, d.taken + 0.015, d.sent - 0.004, d.sent + 0.004));
  return <motion.rect x={6 + d.slot * 12.500} y={27.5} width={10.5} height={10} rx={2} fill={DRY} style={{ opacity }} />;
}

function Stored({ clock, d }: { clock: Clock; d: (typeof READS)[number] }) {
  const scale = useTransform(clock, (u) => pulse(u, d.stored - 0.005, d.stored + 0.012, ...RESET) + 0.7 * pulse(u, d.stored, d.stored + 0.012, d.stored + 0.012, d.stored + 0.04));
  return <g transform={`translate(${TX(d.i)} ${r1(TY(d.value))})`}><motion.circle r={5} fill={d.late ? DRY : MINT} stroke={CARD} strokeWidth={1.5} style={{ scale }} /></g>;
}

/** One drawer of the data room lights up for every reading that is saved. */
function Drawer({ clock, d }: { clock: Clock; d: (typeof READS)[number] }) {
  const opacity = useTransform(clock, (u) => pulse(u, d.stored - 0.005, d.stored + 0.01, ...RESET));
  const [x, y] = [6 + (d.i % 3) * 15.2, 6.5 + Math.floor(d.i / 3) * 9.5];
  return <><rect x={x} y={y} width={13.5} height={7.5} rx={1.3} fill="#33454B" stroke="#55696F" strokeWidth={0.5} /><path d={`M${x + 2.500} ${y + 3.800} h4`} stroke="#8FA6A1" strokeWidth={1.1} /><motion.rect x={x} y={y} width={13.5} height={7.5} rx={1.3} fill={d.late ? DRY : MINT} style={{ opacity }} /></>;
}

export function SensorScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 22, 0.5);
  const broken = useTransform(clock, (u) => pulse(u, DOWN[0] - 0.01, DOWN[0] + 0.005, DOWN[1] - 0.005, DOWN[1] + 0.008));
  const joined = useTransform(broken, (v) => 1 - v);
  const dark = useTransform(clock, storm);
  const gloom = useTransform(dark, (v) => 0.95 * v);
  const sun = useTransform(dark, (v) => 1 - 0.8 * v);
  const turn = useTransform(clock, (u) => (u > 0.67 && u < 0.985 ? -1 : 1));
  const cloudX = useTransform(clock, (u) => 300 - 96 * ramp(u, DOWN[0] - 0.09, DOWN[0]) - 120 * ramp(u, DOWN[1] - 0.02, DOWN[1] + 0.09));
  const rain = useTransform(clock, (u) => pulse(u, DOWN[0] - 0.02, DOWN[0] + 0.01, DOWN[1] - 0.04, DOWN[1]));
  const bolt = useTransform(clock, (u) => [DOWN[0], 0.4, 0.5].reduce((a, s) => a + pulse(u, s - 0.006, s, s + 0.006, s + 0.016), 0));
  const led = useTransform(clock, (u) => READS.reduce((a, d) => a + pulse(u, d.taken - 0.012, d.taken, d.taken + 0.006, d.taken + 0.024), 0.15));
  const lift = useTransform(clock, (u) => { const d = READS.find((q) => u > q.taken - 0.03 && u < q.taken + 0.002); return d ? (u - d.taken + 0.03) / 0.032 : 0; });
  const wire: Pt[] = [at(FARM, 26, 68, -5), at(FARM, 26, 68, 12), at(FARM, 26, 54, 10), at(FARM, 26, 54, 14)];
  const alongWire = (f: number): Pt => { const g = clamp(f) * 3; const i = Math.min(2, Math.floor(g)); return mixPt(wire[i], wire[i + 1], g - i); };
  const sx = useTransform(lift, (f) => alongWire(f)[0]);
  const sy = useTransform(lift, (f) => alongWire(f)[1]);
  const so = useTransform(lift, (f) => (f > 0 ? 1 : 0));
  const wx = useTransform(clock, (u) => at(FARM, farmerAt(u), 91)[0]);
  const wy = useTransform(clock, (u) => at(FARM, farmerAt(u), 91)[1]);
  const saved = useTransform(clock, (u) => (u > 0.985 ? "0" : `${READS.filter((d) => u >= d.stored).length}`));
  const glow = useTransform(clock, (u) => READS.reduce((a, d) => a + pulse(u, d.stored - 0.01, d.stored, d.stored + 0.004, d.stored + 0.03), 0));
  const graph = useTransform(clock, (u) => (u > 0.985 ? "M0 0" : READS.slice(1).filter((d) => u >= d.stored + 0.01 && u >= READS[d.i - 1].stored + 0.01).map((d) => line([[TX(d.i - 1), TY(READS[d.i - 1].value)], [TX(d.i), TY(d.value)]])).join(" ") || "M0 0"));
  const lost = useTransform(clock, (u) => pulse(u, DOWN[0], DOWN[0] + 0.02, ...RESET));
  const linkA = line(Array.from({ length: 13 }, (_, i) => trip(i / 24)));
  const linkB = line(Array.from({ length: 13 }, (_, i) => trip(0.5 + i / 24)));
  const probe = at(FARM, 26, 68);
  const steps: [number, number, string][] = [
    [0.005, DOWN[0], t({ en: "Readings go to the database", id: "Data masuk ke basis data" })],
    [DOWN[0], DOWN[1], t({ en: "Signal lost: kept in the device", id: "Sinyal putus: disimpan di alat" })],
    [DOWN[1], 0.995, t({ en: "Signal back: the rest follows", id: "Sinyal pulih: sisanya menyusul" })],
  ];
  const plants = (y: number) => [10, 28, 46, 64, 82].map((x, i) => <Grown key={`${x}${y}`} kind="crop" p={at(FARM, x, y)} s={0.86 + ((i * 3 + y) % 4) * 0.05} i={i + y} />);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: a field device sends a soil moisture reading every ten minutes through a signal tower. A storm cuts the signal, so the device keeps four readings in its memory and sends them later with their original time, and the chart has no gap",
      id: "Contoh: alat di lahan mengirim data lengas tanah setiap sepuluh menit melalui menara sinyal. Badai memutus sinyal, sehingga empat data disimpan di memori alat lalu menyusul dengan waktu aslinya, dan grafik tidak berlubang",
    })}>
      <Real uid={uid}>
      <motion.g style={{ opacity: sun }}><g transform="translate(250 30)"><RealSun /></g></motion.g>
      <Turf o={FARM} w={282} d={100} />
      <Ground o={FARM}>
        <Path y={83} w={282} d={14} />
        {[[8, 14], [27, 33], [62, 68]].map(([y, row]) => <Bed key={y} x={4} y={y} w={88} d={13} rows={[row]} seed={y} />)}
        <rect x={134} y={26} width={32} height={28} fill="#C9D1CB" stroke="#8F9C96" strokeWidth={1} /><Grain x={134} y={26} w={32} d={28} n={18} tones={["#A9B5AF", "#EEF2EE"]} seed={8} size={0.7} />
        <rect x={198} y={20} width={70} height={60} fill="#C9D1CB" stroke="#8F9C96" strokeWidth={1} /><Grain x={198} y={20} w={70} d={60} n={60} tones={["#A9B5AF", "#EEF2EE"]} seed={9} size={0.7} /><path d="M198 50 h70 M233 20 v60" stroke="#9FACA6" strokeWidth={0.8} />
      </Ground>
      <motion.ellipse cx={TOWER[0] - 4} cy={TOWER[1] + 4} rx={92} ry={44} fill={`url(#shade${uid})`} style={{ opacity: gloom }} />
      {plants(14)}{plants(33)}
      <RealTree at={at(FARM, 108, 12)} s={0.9} /><RealTree at={at(FARM, 122, 26)} s={0.7} />
      {/* Signal tower. */}
      <Lattice p={TOWER} h={86} />
      <RealTree at={at(FARM, 184, 12)} s={0.8} />
      {/* Data room: a rack behind glass, one drawer per reading. */}
      <Box at={FARM} x={206} y={26} w={56} d={44} h={46} top="#AEBBB7" left="#E9EEEB" right="#9DADA8" />
      <path d={[32, 38, 44, 50, 56, 62].map((y) => line([at(FARM, 262, y, 44), at(FARM, 262, y, 2)])).join("")} stroke="#82948E" strokeWidth={0.9} />
      <polygon points={poly([at(FARM, 262, 62, 36), at(FARM, 262, 50, 36), at(FARM, 262, 50, 20), at(FARM, 262, 62, 20)])} fill="#DCE4E1" stroke="#5E7275" strokeWidth={0.7} /><ellipse cx={at(FARM, 262, 56, 28)[0]} cy={at(FARM, 262, 56, 28)[1]} rx={3.8} ry={5.5} fill="#22343A" />
      <Box at={FARM} x={203} y={23} z={46} w={62} d={50} h={3.5} top="#F2F5F3" left="#C6D2CE" right="#7E928D" />
      <Face o={RACK}><rect x={2} y={2.5} width={52} height={34} rx={1.5} fill="#8FA09A" /><rect x={3} y={3.5} width={50} height={32} rx={1} fill="#0A1418" />{READS.map((d) => <Drawer key={d.i} clock={clock} d={d} />)}<path d="M4 4 H20 L8 35 H4 Z" fill="#FFFFFF" fillOpacity={0.09} /><path d="M2 40.500 h52 M2 43 h52" stroke="#B5C1BC" strokeWidth={0.8} /></Face>
      <path d={line([at(FARM, 234, 48, 49), STORE])} stroke="#DCE6E3" strokeWidth={2.4} strokeLinecap="round" /><g transform={`translate(${STORE.join(" ")}) rotate(-18)`}><ellipse rx={9.5} ry={7} fill={`url(#bell${uid})`} stroke="#F4F8F6" strokeWidth={1} /><path d="M-6 4 L3 -6 L6 4" stroke="#DCE6E3" strokeWidth={0.8} fill="none" /><circle cx={3} cy={-6} r={1.7} fill="#F4F8F6" stroke="#5E7275" strokeWidth={0.5} /></g>
      <motion.circle cx={STORE[0]} cy={STORE[1]} r={12} fill="none" stroke={GREEN} strokeWidth={2.4} style={{ opacity: glow }} />

      {/* The device on its post, with the lid showing the board and its memory. */}
      <Ground o={FARM}><rect x={22} y={48} width={62} height={14} fill="#1E1208" fillOpacity={0.3} /></Ground>
      <Box at={FARM} x={43} y={46} w={6} d={5} h={14} top="#C6D2CE" left="#DCE6E3" right="#7E928D" />
      <path d={line([at(FARM, 70, 46, 54), MAST])} stroke="#8CA19C" strokeWidth={3.4} strokeLinecap="round" /><path d={line([at(FARM, 69, 46, 54), [MAST[0] - 0.800, MAST[1]]])} stroke="#FFFFFF" strokeWidth={1.2} strokeLinecap="round" />
      <Box at={FARM} x={16} y={40} z={12} w={60} d={14} h={42} top="#FFFFFF" left="#E4EBE8" right="#9DB1AC" />
      <Box at={FARM} x={14} y={38} z={53} w={64} d={18} h={2.5} top="#FBFDFC" left="#C6D2CE" right="#7E928D" />
      <Face o={LID}>
        <rect x={1.5} y={2} width={57} height={38.5} rx={1.5} fill="#AEBBB7" /><rect x={2.7} y={3} width={54.6} height={36.5} rx={1} fill="#2B383C" />
        <rect x={4} y={4} width={52} height={20} rx={1.2} fill="#135C45" /><path d="M8 8 h9 v5 h7 M8 20 h11 v-4 h5 M52 8 h-8 v4 h-5 M52 20 h-7 v-3 h-6 M8 11 h5 v6 M30 21 v2 M34 21 v2" stroke="#D8B45A" strokeWidth={0.8} fill="none" />
        {[[8, 8], [8, 20], [52, 8], [52, 20], [8, 11]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.1} fill="#F1D98B" />)}<rect x={12} y={15.5} width={4.5} height={2.6} fill="#C9A96B" /><rect x={45.5} y={5.5} width={4} height={2} fill="#10181B" />
        <rect x={23} y={7.5} width={16} height={13} rx={0.8} fill="#11181B" stroke="#4A575D" strokeWidth={0.6} /><path d="M24 7.500 v-1.500 M27 7.500 v-1.500 M30 7.500 v-1.500 M33 7.500 v-1.500 M36 7.500 v-1.500 M24 20.500 v1.500 M27 20.500 v1.500 M30 20.500 v1.500 M33 20.500 v1.500 M36 20.500 v1.500" stroke="#DCE6E3" strokeWidth={0.8} /><path d="M26 11 h7 M26 13.500 h5" stroke="#7E928D" strokeWidth={0.8} />
        <motion.circle cx={48} cy={14} r={3} fill={GREEN} style={{ opacity: led }} />
        <rect x={4} y={25.5} width={52} height={14} rx={1.2} fill="#162226" />
        {[0, 1, 2, 3].map((k) => <rect key={k} x={6 + k * 12.500} y={27.5} width={10.5} height={10} rx={2} fill="#FFFFFF" fillOpacity={0.13} />)}
        {READS.filter((d) => d.late).map((d) => <Kept key={d.i} clock={clock} d={d} />)}
      </Face>
      <circle cx={MAST[0]} cy={MAST[1]} r={3.5} fill={MINT} />
      <path d={line(wire)} stroke="#10181B" strokeWidth={2.6} fill="none" strokeLinejoin="round" /><path d={line(wire)} stroke="#5E7275" strokeWidth={0.7} fill="none" strokeLinejoin="round" />
      <motion.circle cx={sx} cy={sy} r={3.4} fill={GREEN} style={{ opacity: so }} />
      {plants(68).filter((_, i) => i !== 1)}
      <path d={`M${probe[0] - 3} ${probe[1]} v6 M${probe[0]} ${probe[1]} v7 M${probe[0] + 3} ${probe[1]} v6`} stroke="#DCE6E3" strokeWidth={1.4} strokeLinecap="round" /><rect x={probe[0] - 5} y={probe[1] - 8} width={10} height={9} rx={2} fill="#F4F8F6" stroke="#7E928D" strokeWidth={0.6} /><rect x={probe[0] + 1} y={probe[1] - 7.700} width={3.7} height={8.4} rx={1.6} fill="#A9BAB6" />
      <motion.g style={{ x: wx, y: wy, scaleX: turn }}><g transform="scale(0.78)"><Farmer c={clock} arms={false} swing={stride((u) => farmerAt(u) * 1.1)} /><RealArm c={clock} from={() => [-6, -32]} to={() => [7, -17]} /><path d="M8 -21 q1 -6 6.500 -7 q6 1 6.500 7 v9 q-6.500 2.500 -13 0 Z" fill="#A8783F" /><path d="M8 -18 q6.500 2.500 13 0 M8 -15 q6.500 2.500 13 0 M11 -20 v8.500 M14.500 -19 v8.500 M18 -20 v8.500" stroke="#5E4022" strokeWidth={0.7} fill="none" /><path d="M9 -21 l3 -5 2 4 3 -5 2 6 Z" fill="#57AE5E" /><path d="M12 -21 l1 -6 2 5 2 -4 1 5 Z" fill="#9BDD7A" /><RealArm c={clock} bend={-1} from={() => [6, -32]} to={() => [13, -15]} /></g></motion.g>

      {/* Weather: the storm rolls in over the tower and moves on. */}
      <motion.g style={{ opacity: rain }}>
        {live ? [0, 0.3].map((d) => <motion.path key={d} d={Array.from({ length: 9 }, (_, i) => `M${166 + i * 11} ${34 + ((i * 17) % 26)} l-3 10`).join(" ")} stroke="#9BE3EE" strokeWidth={1.7} strokeLinecap="round" initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 62], opacity: [0, 1, 0] }} transition={{ duration: 0.6, delay: d, repeat: Infinity, ease: "linear" }} />) : <path d={Array.from({ length: 9 }, (_, i) => `M${166 + i * 11} ${50 + ((i * 17) % 42)} l-3 10`).join(" ")} stroke="#9BE3EE" strokeWidth={1.7} strokeLinecap="round" />}
      </motion.g>
      <motion.path d="M212 30 L200 54 H208 L198 78 L220 48 H211 L222 30 Z" fill="#FFE08A" stroke="#FFFFFF" strokeWidth={1} style={{ opacity: bolt }} />
      <motion.g style={{ opacity: joined }}><path d={linkA} stroke={MINT} strokeWidth={1.8} strokeDasharray="2 5" strokeLinecap="round" fill="none" /></motion.g>
      <path d={linkB} stroke={MINT} strokeWidth={1.8} strokeDasharray="2 5" strokeLinecap="round" fill="none" />
      <motion.g style={{ opacity: broken }}><path d={linkA} stroke={WARN} strokeWidth={1.8} strokeDasharray="5 5" fill="none" /></motion.g>
      {READS.map((d) => <Packet key={d.i} clock={clock} d={d} />)}
      <motion.g style={{ x: cloudX, opacity: dark }}><g transform="translate(0 36) scale(1.2)"><RealCloud dark /></g><g transform="translate(24 45) scale(0.66)"><RealCloud dark /></g></motion.g>
      <motion.g style={{ opacity: broken }}>
        <g transform={`translate(${trip(0.25).join(" ")})`}><circle r={10} fill={WARN} stroke="#FFFFFF" strokeWidth={2} /><path d="M-3.500 -3.500 L3.500 3.500 M3.500 -3.500 L-3.500 3.500" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" /></g>
      </motion.g>
      <Panel x={308} y={8} w={84} h={58} />
      <text x={319} y={27} fontSize={11.5} fontWeight={500} fill="#FFFFFF">{t({ en: "Database", id: "Basis data" })}</text>
      <motion.text x={319} y={53} fontSize={21} fontWeight={600} fill={MINT}>{saved}</motion.text><text x={336} y={52} fontSize={11.5} fill={LINE}>/ 9 data</text>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} y={212} />)}

      <Panel x={8} y={230} w={384} h={92} />
      <path d="M32 303 H274" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.3} />
      <motion.rect x={TX(2) + 13.500} y={251} width={27 * 4} height={52} rx={4} fill={WARN} fillOpacity={0.13} style={{ opacity: lost }} />
      <motion.path d={graph} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} fill="none" />
      {READS.map((d) => <Stored key={d.i} clock={clock} d={d} />)}
      {[0, 2, 4, 6, 8].map((i) => <text key={i} x={TX(i)} y={316} textAnchor="middle" fontSize={10.5} fill={LINE}>{clockTime(i)}</text>)}
      <text x={24} y={246} fontSize={11.5} fontWeight={500} fill="#FFFFFF">{t({ en: "Soil moisture", id: "Lengas tanah" })}</text>
      <circle cx={297} cy={256} r={4.5} fill={MINT} /><text x={308} y={260} fontSize={11} fill="#FFFFFF">{t({ en: "Direct", id: "Langsung" })}</text>
      <circle cx={297} cy={276} r={4.5} fill={DRY} /><text x={308} y={280} fontSize={11} fill="#FFFFFF">{t({ en: "Late", id: "Menyusul" })}</text>
      <text x={380} y={314} textAnchor="end" fontSize={10.5} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>
      </Real>
    </svg>
  );
}

// ------------------------------------------------------------ data quality

// Readings ride a belt as blocks. The gate marks the bad ones, the pusher takes
// them off, and only the good ones reach the dashboard.
const BELT: Pt = [36, 58];
const BZ = 30;
const SIZE = 19;
type Fault = "gap" | "limit" | "stuck";
const BLOCKS: { v: string; n: number; bad?: Fault }[] = [
  { v: "34", n: 34 }, { v: "33", n: 33 }, { v: "?", n: 0, bad: "gap" }, { v: "31", n: 31 }, { v: "140", n: 0, bad: "limit" },
  { v: "30", n: 30 }, { v: "30", n: 0, bad: "stuck" }, { v: "30", n: 0, bad: "stuck" }, { v: "26", n: 26 }, { v: "23", n: 23 },
];
const LIMIT = 25;
const SPEED = 640;
const GAP = 29;
const GATE = 92;
const KICK = 150;
const END = 232;
const when = (i: number, x: number) => (x + 22 + i * GAP) / SPEED;
const DX = (i: number) => 40 + i * 21.5;
const DY = (v: number) => 298 - (v - 20) * 3.7;

function Block({ clock, i }: { clock: Clock; i: number }) {
  const { v, n, bad } = BLOCKS[i];
  const pos = (u: number): Pt => {
    const x = -22 + u * SPEED - i * GAP;
    if (bad && x > KICK) {
      const f = clamp((u - when(i, KICK)) / 0.045);
      return at(BELT, KICK, 5 + 46 * f, BZ - 30 * f * f);
    }
    if (x > END) {
      const f = ramp(u, when(i, END), when(i, END) + 0.05);
      return arc(at(BELT, END, 5, BZ), [DX(i), DY(n)], f, 22);
    }
    return at(BELT, x, 5, BZ);
  };
  const x = useTransform(clock, (u) => pos(u)[0]);
  const y = useTransform(clock, (u) => pos(u)[1]);
  const opacity = useTransform(clock, (u) => pulse(u, when(i, 20), when(i, 27), bad ? when(i, KICK) + 0.05 : when(i, END) + 0.035, bad ? when(i, KICK) + 0.075 : when(i, END) + 0.05));
  const scale = useTransform(clock, (u) => 1 - 0.7 * ramp(u, when(i, END), when(i, END) + 0.05) * (bad ? 0 : 1));
  const seen = useTransform(clock, (u) => ramp(u, when(i, GATE), when(i, GATE + 8)));
  const label = (fill: string) => <Face o={at([0, 0], 0, SIZE, SIZE)}><rect x={1.5} y={4} width={SIZE - 3} height={12} rx={0.8} fill={fill} stroke="#6E4A28" strokeOpacity={0.35} strokeWidth={0.4} /></Face>;
  const text = (fill: string) => <Face o={at([0, 0], 0, SIZE, SIZE)}><text x={SIZE / 2} y={13.5} textAnchor="middle" fontSize={v.length > 2 ? 9.500 : 11.500} fontWeight={600} fill={fill}>{v}</text></Face>;
  return (
    <motion.g style={{ x, y, opacity }}><motion.g style={{ scale, originX: 0.5, originY: 0.5 }}>
      <Box at={[0, 0]} x={0} y={0} w={SIZE} d={SIZE} h={SIZE} top="#E2C79A" left="#CFAC7A" right="#9A7443" /><path d={line([at([0, 0], SIZE / 2, 0, SIZE), at([0, 0], SIZE / 2, SIZE, SIZE), at([0, 0], SIZE / 2, SIZE, SIZE - 4)])} stroke="#F2E3C4" strokeWidth={3} strokeOpacity={0.8} fill="none" />{label("#FBFCFA")}{text(INK)}
      <motion.g style={{ opacity: seen }}><path d={line([at([0, 0], SIZE / 2, 0, SIZE), at([0, 0], SIZE / 2, SIZE, SIZE), at([0, 0], SIZE / 2, SIZE, SIZE - 4)])} stroke={bad ? WARN : MINT} strokeWidth={3} fill="none" />{label(bad ? "#E2673C" : MINT)}{text(bad ? "#FFFFFF" : INK)}</motion.g>
    </motion.g></motion.g>
  );
}

function Reading({ clock, i }: { clock: Clock; i: number }) {
  const { n, bad } = BLOCKS[i];
  const a = bad ? when(i, KICK) + 0.05 : when(i, END) + 0.04;
  const scale = useTransform(clock, (u) => pulse(u, a, a + 0.015, ...RESET));
  return (
    <g transform={`translate(${DX(i)} ${bad ? 298 : r1(DY(n))})`}><motion.g style={{ scale }}>
      {bad ? <path d="M-3.500 -10 l7 7 m0 -7 l-7 7" stroke={WARN} strokeWidth={2.2} strokeLinecap="round" /> : <circle r={5} fill={n < LIMIT ? DRY : MINT} stroke={CARD} strokeWidth={1.5} />}
    </motion.g></g>
  );
}

function Found({ clock, y, kind, name }: { clock: Clock; y: number; kind: Fault; name: string }) {
  const hits = BLOCKS.flatMap((q, i) => (q.bad === kind ? [when(i, GATE + 6)] : []));
  const count = useTransform(clock, (u) => (u > 0.985 ? "0" : `${hits.filter((h) => u > h).length}`));
  const lit = useTransform(clock, (u) => 0.1 + 0.35 * hits.reduce((a, h) => Math.max(a, pulse(u, h - 0.005, h + 0.005, h + 0.02, h + 0.05)), 0));
  return (
    <>
      <motion.rect x={294} y={y - 17} width={90} height={26} rx={8} fill={WARN} style={{ opacity: lit }} />
      <text x={302} y={y} fontSize={11.5} fill="#FFFFFF">{name}</text><motion.text x={376} y={y + 0.500} textAnchor="end" fontSize={13} fontWeight={600} fill={WARN}>{count}</motion.text>
    </>
  );
}

const BED: Pt = [337, 248];

export function QualityScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 22, 0.94);
  const good = BLOCKS.flatMap((q, i) => (q.bad ? [] : [when(i, END) + 0.045]));
  const kept = useTransform(clock, (u) => (u > 0.985 ? "0" : `${good.filter((h) => u > h).length}`));
  const push = useTransform(clock, (u) => BLOCKS.reduce((a, q, i) => (q.bad ? Math.max(a, pulse(u, when(i, KICK) - 0.004, when(i, KICK) + 0.014, when(i, KICK) + 0.018, when(i, KICK) + 0.036)) : a), 0));
  const px = useTransform(push, (v) => -0.866 * 22 * v);
  const py = useTransform(push, (v) => 0.46 * 22 * v);
  const tread = useTransform(clock, (u) => Array.from({ length: 21 }, (_, k) => { const x = (((k * 12 + u * SPEED) % 250) + 250) % 250; return line([at(BELT, x, 0, BZ), at(BELT, x, 28, BZ)]); }).join(" "));
  const beam = useTransform(clock, (u) => 0.18 + 0.5 * BLOCKS.reduce((a, _, i) => Math.max(a, pulse(u, when(i, GATE - 8), when(i, GATE - 2), when(i, GATE + 4), when(i, GATE + 12))), 0));
  const blink = useTransform(clock, (u) => 0.2 + 0.8 * BLOCKS.reduce((a, _, i) => Math.max(a, pulse(u, when(i, 12), when(i, 18), when(i, 26), when(i, 32))), 0));
  const man = at(BELT, 216, 74);
  const reach = (u: number) => BLOCKS.reduce((a, q, i) => (q.bad ? Math.max(a, pulse(u, when(i, KICK), when(i, KICK) + 0.03, when(i, KICK) + 0.05, when(i, KICK) + 0.08)) : a), 0);
  const lamp = useTransform(clock, (u) => (BLOCKS.some((q, i) => q.bad && u > when(i, GATE) && u < when(i, KICK + 6)) ? WARN : MINT));
  const graph = useTransform(clock, (u) => (u > 0.985 ? "M0 0" : BLOCKS.slice(1).map((q, k) => (!q.bad && !BLOCKS[k].bad && u > when(k + 1, END) + 0.045 ? line([[DX(k), DY(BLOCKS[k].n)], [DX(k + 1), DY(q.n)]]) : "")).join(" ").trim() || "M0 0"));
  const act = when(9, END) + 0.055;
  const yes = useTransform(clock, (u) => pulse(u, act, act + 0.015, ...RESET));
  const no = useTransform(yes, (v) => 1 - v);
  const spray = useTransform(clock, (u) => pulse(u, act + 0.01, act + 0.02, 0.95, 0.965));
  const wet = useTransform(clock, (u) => pulse(u, act + 0.015, act + 0.05, ...RESET));
  const post = (y: number) => <Box at={BELT} x={GATE} y={y} w={8} d={5} h={66} top="#F2F6F4" left="#C6D2CE" right="#6F8782" />;
  const [lx, ly] = at(BELT, GATE + 4, 14, 82);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: ten readings pass a checking gate. One missing, one impossible and two repeated values are taken off the belt. The dashboard shows the six good values with visible gaps and answers one question: does the plot need water",
      id: "Contoh: sepuluh data melewati gerbang pemeriksaan. Satu data hilang, satu nilai mustahil, dan dua nilai berulang dikeluarkan dari ban berjalan. Dashboard menampilkan enam data yang baik dengan celah yang terlihat dan menjawab satu pertanyaan: apakah petak perlu disiram",
    })}>
      <Real uid={uid}>
      <CropStock uid={uid} />
      <Tiles o={at(BELT, -8, -32)} w={266} d={70} size={24} /><Tiles o={at(BELT, 126, 38)} w={132} d={50} size={24} />
      <Ground o={BELT}><rect x={6} y={6} width={248} height={30} fill="#0A1D22" fillOpacity={0.3} /></Ground>
      {[8, 120, 226].map((x) => <Box key={x} at={BELT} x={x} y={0} w={6} d={4} h={BZ - 8} top="#8CA19C" left="#8CA19C" right="#5E7275" />)}
      <Box at={BELT} x={KICK + 4} y={-22} w={10} d={8} h={BZ - 4} top="#8CA19C" left="#A9BAB6" right="#5E7275" />
      <Box at={BELT} x={KICK - 2} y={-26} z={BZ - 4} w={22} d={16} h={20} top="#F2F6F4" left="#2F8F98" right="#0F5A66" /><Face o={at(BELT, KICK - 2, -10, BZ + 16)}><path d="M3 5 h10 M3 8.500 h7" stroke="#DFF3F1" strokeWidth={1.1} /><circle cx={18} cy={6} r={1.7} fill="#45DFB1" /></Face>
      <Box at={BELT} x={0} y={0} z={BZ - 8} w={250} d={28} h={8} top="#293337" left="#C6D2CE" right="#6F8782" />
      <Face o={at(BELT, 0, 28, BZ)}><rect y={-0.500} width={250} height={2.8} fill="#171E21" />{Array.from({ length: 16 }, (_, i) => <g key={i}><circle cx={8 + i * 15.600} cy={5} r={2.1} fill="#5E7275" /><circle cx={7.600 + i * 15.600} cy={4.6} r={1} fill="#F4F8F6" /></g>)}</Face>
      <motion.path d={tread} stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth={1.5} />
      {[8, 120, 226].map((x) => <Box key={x} at={BELT} x={x} y={25} w={6} d={4} h={BZ - 8} top="#C6D2CE" left="#C6D2CE" right="#6F8782" />)}
      <motion.g style={{ x: px, y: py }}><Box at={BELT} x={KICK} y={-10} z={BZ + 2} w={18} d={3} h={14} top="#F2F6F4" left="#22343A" right="#10181B" /><path d={line([at(BELT, KICK + 9, -10, BZ + 9), at(BELT, KICK + 9, -30, BZ + 9)])} stroke="#6F8782" strokeWidth={3.6} /><path d={line([at(BELT, KICK + 9, -10, BZ + 9.700), at(BELT, KICK + 9, -30, BZ + 9.700)])} stroke="#F4F8F6" strokeWidth={1.3} /></motion.g>
      {post(-6)}
      {/* The tray for blocks that need a closer look. */}
      <Ground o={BELT}><rect x={KICK - 8} y={44} width={40} height={38} fill="#021A20" fillOpacity={0.35} /></Ground>
      <polygon points={poly([at(BELT, KICK - 6, 46), at(BELT, KICK + 28, 46), at(BELT, KICK + 28, 46, 16), at(BELT, KICK - 6, 46, 16)])} fill="#7A4A2E" /><polygon points={poly([at(BELT, KICK - 6, 46), at(BELT, KICK - 6, 80), at(BELT, KICK - 6, 80, 16), at(BELT, KICK - 6, 46, 16)])} fill="#96603C" />
      {/* Field logger: every reading leaves it as a block. */}
      <Box at={BELT} x={-4} y={-7} w={26} d={42} h={50} top="#FFFFFF" left="#E4EBE8" right="#9DB1AC" /><Box at={BELT} x={-6} y={-9} z={50} w={30} d={46} h={2.5} top="#FBFDFC" left="#C6D2CE" right="#7E928D" />
      <polygon points={poly([at(BELT, 22, 2, BZ), at(BELT, 22, 28, BZ), at(BELT, 22, 28, BZ + 18), at(BELT, 22, 2, BZ + 18)])} fill="#0A1418" stroke="#5E7275" strokeWidth={1} />
      <Face o={at(BELT, -4, 35, 50)}><rect x={1.5} y={1.5} width={23} height={47} rx={1} fill="none" stroke="#9DB1AC" strokeWidth={0.8} /><rect x={4} y={6} width={18} height={15} rx={1} fill="#0C2A33" /><path d="M4 6 h8 l-5 15 h-3 Z" fill="#FFFFFF" fillOpacity={0.14} /><path d="M7 14 l3 -4 3 6 3 -4 3 2" stroke={GREEN} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /><motion.circle cx={8} cy={29} r={2.6} fill={GREEN} style={{ opacity: blink }} /><path d="M14 27 h7 M14 31 h7 M5 39 h16 M5 44 h16" stroke="#A9CDC6" strokeWidth={1.5} /></Face>
      {BLOCKS.map((_, i) => BLOCKS.length - 1 - i).map((i) => <Block key={i} clock={clock} i={i} />)}
      <polygon points={poly([at(BELT, KICK - 6, 80), at(BELT, KICK + 28, 80), at(BELT, KICK + 28, 80, 16), at(BELT, KICK - 6, 80, 16)])} fill={WARN} /><polygon points={poly([at(BELT, KICK + 28, 80), at(BELT, KICK + 28, 46), at(BELT, KICK + 28, 46, 16), at(BELT, KICK + 28, 80, 16)])} fill="#C4683F" />
      <Face o={at(BELT, KICK - 6, 80, 16)}><path d="M17 3 V9 M17 12.500 v0.100" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" /></Face>
      <g transform={`translate(${man.join(" ")})`}><g transform="scale(0.92)"><Farmer c={clock} arms={false} hat={false} /><g transform="rotate(8 11 -20)"><rect x={5} y={-27} width={12} height={15} rx={1} fill="#8C6438" /><rect x={5.8} y={-25.800} width={10.4} height={13} fill="#FBFCFA" /><path d="M7.500 -22.500 h7 M7.500 -19.500 h7 M7.500 -16.500 h4" stroke="#5E7275" strokeWidth={0.9} /><rect x={9} y={-28} width={4} height={2.2} rx={0.5} fill="#AEBBB7" /></g><RealArm c={clock} bend={-1} from={() => [6, -32]} to={() => [9, -14]} /></g></g>
      <RealArm c={clock} s={0.92} from={() => [man[0] - 5.500, man[1] - 29.500]} to={(u) => mixPt([man[0] - 9, man[1] - 13], [man[0] - 24, man[1] - 27], reach(u))} />
      <motion.polygon points={poly([at(BELT, GATE + 4, 0, BZ), at(BELT, GATE + 4, 28, BZ), at(BELT, GATE + 4, 28, 66), at(BELT, GATE + 4, 0, 66)])} fill={GREEN} style={{ opacity: beam }} />
      {post(29)}
      <Box at={BELT} x={GATE - 4} y={-8} z={66} w={16} d={44} h={14} top="#F4F8F6" left="#D3DFDB" right="#7E928D" /><Face o={at(BELT, GATE - 4, 36, 80)}><rect x={2} y={2.5} width={12} height={9} rx={0.8} fill="#0C2A33" /><path d="M4 7 h8" stroke="#45DFB1" strokeWidth={1} /></Face>
      <motion.circle cx={lx} cy={ly} r={5} fill={lamp} stroke="#FFFFFF" strokeWidth={1.8} />

      <Panel x={286} y={8} w={106} h={186} />
      <text x={298} y={29} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{t({ en: "Data checks", id: "Cek data" })}</text>
      <Found clock={clock} y={56} kind="gap" name={t({ en: "Missing", id: "Hilang" })} />
      <Found clock={clock} y={86} kind="limit" name={t({ en: "Impossible", id: "Mustahil" })} />
      <Found clock={clock} y={116} kind="stuck" name={t({ en: "Stuck", id: "Macet" })} />
      <path d="M298 134 H380" stroke={LINE} strokeOpacity={0.2} />
      <text x={302} y={155} fontSize={11.5} fill="#FFFFFF">{t({ en: "Used", id: "Dipakai" })}</text><motion.text x={376} y={155.5} textAnchor="end" fontSize={13} fontWeight={600} fill={MINT}>{kept}</motion.text>
      <text x={302} y={182} fontSize={10.5} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>

      <Panel x={8} y={210} w={268} h={112} />
      <text x={22} y={229} fontSize={11.5} fontWeight={500} fill="#FFFFFF">{t({ en: "Soil moisture (%)", id: "Lengas tanah (%)" })}</text>
      <path d="M22 302 H262" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.3} />
      <rect x={22} y={DY(LIMIT)} width={240} height={302 - DY(LIMIT)} fill={DRY} fillOpacity={0.1} /><path d={`M22 ${DY(LIMIT)} H262`} stroke={DRY} strokeWidth={1.5} strokeDasharray="5 4" />
      <text x={262} y={229} textAnchor="end" fontSize={10.5} fill={DRY}>{t({ en: "Water below 25", id: "Siram di bawah 25" })}</text>
      <motion.path d={graph} stroke={MINT} strokeWidth={2.4} fill="none" />
      {BLOCKS.map((_, i) => <Reading key={i} clock={clock} i={i} />)}
      <Panel x={286} y={210} w={106} h={112} />
      <motion.rect x={286} y={210} width={106} height={112} rx={14} fill={MINT} fillOpacity={0.12} stroke={MINT} strokeWidth={2} style={{ opacity: yes }} />
      <text x={339} y={229} textAnchor="middle" fontSize={11.5} fill={LINE}>{t({ en: "Water today?", id: "Siram hari ini?" })}</text>
      <Plot o={BED} w={48} d={44} h={7} shade={0.4} top="#A98459" tones={["#6E5032", "#D2AE80", "#7F6238"]} />
      <motion.polygon points={poly([at(BED, 0, 0), at(BED, 48, 0), at(BED, 48, 44), at(BED, 0, 44)])} fill="#3F2A17" fillOpacity={0.75} style={{ opacity: wet }} />
      {[[10, 10], [38, 10], [10, 34], [38, 34]].map(([x, y], i) => <ThirstyCrop key={`${x}${y}`} uid={uid} c={clock} p={at(BED, x, y)} s={0.85} i={i} thirst={(u) => 1 - Math.max(1 - ramp(u, 0.1, 0.7), ramp(u, act + 0.02, act + 0.06))} />)}
      <RealRiser o={BED} x={24} y={22} />
      <motion.g style={{ opacity: spray }}>{[-34, -20, 20, 34].map((dx, i) => <motion.path key={dx} d={`M${BED[0] + 1.700} ${BED[1] - 4} q${dx / 2} -14 ${dx} ${20 - Math.abs(dx) / 5}`} stroke={i % 2 ? "#FFFFFF" : "#BFEFF7"} strokeWidth={1.6} strokeLinecap="round" strokeDasharray="1.400 3.933" fill="none" initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -16 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.45, delay: i * 0.05, repeat: Infinity, ease: "linear" } : undefined} />)}</motion.g>
      <motion.text x={339} y={312} textAnchor="middle" fontSize={13} fontWeight={600} fill="#FFFFFF" style={{ opacity: no }}>{t({ en: "Not yet", id: "Belum" })}</motion.text><motion.text x={339} y={312} textAnchor="middle" fontSize={13} fontWeight={600} fill={GREEN} style={{ opacity: yes }}>{t({ en: "Yes, water it", id: "Ya, siram" })}</motion.text>
      </Real>
    </svg>
  );
}

// -------------------------------------------------------- machine learning

// Four plots train the model, the covered fifth one tests it. Both curves are
// the same smoother with a narrow or a wide window, and every score is the R²
// of the points that are drawn.
const PLOTS: Pt = [78, 24];
const PITCH = 47;
const law = (x: number) => 0.16 + 0.68 * (1 - Math.exp(-2.3 * x)) / (1 - Math.exp(-2.3));
const point = (x: number, e: number): Pt => [x, law(x) + e];
const TRAIN: Pt[][] = [
  [point(0.05, 0.03), point(0.3, -0.12), point(0.55, 0.1), point(0.8, -0.08)],
  [point(0.12, -0.08), point(0.37, 0.12), point(0.62, -0.11), point(0.87, 0.09)],
  [point(0.18, 0.11), point(0.43, -0.1), point(0.68, 0.08), point(0.93, -0.07)],
  [point(0.24, -0.02), point(0.49, 0.02), point(0.74, -0.02), point(0.98, 0.05)],
];
const TEST: Pt[] = [point(0.09, 0.04), point(0.25, 0.1), point(0.42, 0.03), point(0.62, 0.08), point(0.89, -0.1)];
const ALL = TRAIN.flat();
const smoother = (h: number) => (x: number) => {
  let [a, b] = [0, 0];
  for (const [px, py] of ALL) { const w = Math.exp(-(((x - px) / h) ** 2) / 2) + 1e-12; a += w * py; b += w; }
  return a / b;
};
const NARROW = smoother(0.014);
const WIDE = smoother(0.105);
const fit = (pts: Pt[], f: (x: number) => number) => {
  const m = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return 1 - pts.reduce((a, [x, y]) => a + (y - f(x)) ** 2, 0) / pts.reduce((a, [, y]) => a + (y - m) ** 2, 0);
};
const SCORES = { memorised: [fit(ALL, NARROW), fit(TEST, NARROW)], simple: [fit(ALL, WIDE), fit(TEST, WIDE)] };
/** Average miss on plot E in t/ha, on a scale where the axis runs to 10. */
const miss = (f: (x: number) => number) => (10 * TEST.reduce((a, [x, y]) => a + Math.abs(y - f(x)), 0)) / TEST.length;
const MISS = [miss(NARROW), miss(WIDE)];
const MX = (x: number) => 40 + x * 226;
const MY = (y: number) => 304 - y * 88;
const GRID = Array.from({ length: 121 }, (_, i) => i / 120).map((x) => ({ x, a: NARROW(x), b: WIDE(x) }));
const VISIT = [0.05, 0.12, 0.19, 0.26, 0.56];
const strollAt = (u: number): number => VISIT.reduce((p, v, k) => (k ? mix(p, k * PITCH + 22, ramp(u, VISIT[k - 1] + 0.03, v)) : 22), 22);
const simple = (u: number) => ramp(u, 0.76, 0.84) * (1 - ramp(u, 0.985, 1));

function Datum({ clock, k, j }: { clock: Clock; k: number; j: number }) {
  const p = k < 4 ? TRAIN[k][j] : TEST[j];
  const a = VISIT[k] + 0.012 + j * 0.008;
  const from = at(PLOTS, k * PITCH + 10 + (j % 2) * 22, 12 + Math.floor(j / 2) * 18, 14);
  const pos = (u: number) => arc(from, [MX(p[0]), MY(p[1])], ramp(u, a, a + 0.05), 20);
  const cx = useTransform(clock, (u) => pos(u)[0]);
  const cy = useTransform(clock, (u) => pos(u)[1]);
  const opacity = useTransform(clock, (u) => pulse(u, a - 0.004, a + 0.004, ...RESET));
  return <motion.circle cx={cx} cy={cy} r={4.6} fill={k < 4 ? MINT : WARN} stroke={CARD} strokeWidth={1.4} style={{ opacity }} />;
}

function Score({ clock, y, name, color, value }: { clock: Clock; y: number; name: string; color: string; value: (u: number) => number }) {
  const num = useNumber();
  const text = useTransform(clock, (u) => (value(u) > 0.01 ? num(value(u), 2) : "-"));
  const width = useTransform(clock, (u) => 82 * clamp(value(u)));
  return (
    <>
      <text x={298} y={y} fontSize={11.5} fill={LINE}>{name}</text><motion.text x={380} y={y + 24} textAnchor="end" fontSize={21} fontWeight={600} fill={color}>{text}</motion.text>
      <rect x={298} y={y + 33} width={82} height={7} rx={3.5} fill="#FFFFFF" fillOpacity={0.14} /><motion.rect x={298} y={y + 33} height={7} rx={3.5} fill={color} width={width} />
    </>
  );
}

/** The plot that is being measured lights up. */
function Sampled({ clock, k }: { clock: Clock; k: number }) {
  const opacity = useTransform(clock, (u) => pulse(u, VISIT[k] - 0.01, VISIT[k] + 0.01, VISIT[k] + 0.04, VISIT[k] + 0.07));
  const [x, w] = [k * PITCH + 2, 43];
  return <motion.polygon points={poly([at(PLOTS, x, 3), at(PLOTS, x + w, 3), at(PLOTS, x + w, 53), at(PLOTS, x, 53)])} fill="#FFFFFF" fillOpacity={0.22} stroke="#FFFFFF" strokeWidth={2} style={{ opacity }} />;
}

export function LearningScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 24, 0.93);
  const curve = useTransform(clock, (u) => { const s = simple(u); const n = Math.max(2, Math.round(ramp(u, 0.35, 0.46) * GRID.length)); return line(GRID.slice(0, n).map((g): Pt => [MX(g.x), MY(mix(g.a, g.b, s))])); });
  const curveOn = useTransform(clock, (u) => pulse(u, 0.345, 0.355, ...RESET));
  const misses = useTransform(clock, (u) => TEST.map(([x, y]) => line([[MX(x), MY(y)], [MX(x), MY(mix(NARROW(x), WIDE(x), simple(u)))]])).join(" "));
  const missOn = useTransform(clock, (u) => pulse(u, 0.66, 0.68, ...RESET));
  const spot = (u: number) => at(PLOTS, strollAt(u), 66);
  const wx = useTransform(clock, (u) => spot(u)[0]);
  const wy = useTransform(clock, (u) => spot(u)[1]);
  const lid = useTransform(clock, (u) => -34 * ramp(u, 0.535, 0.57));
  const lidOn = useTransform(clock, (u) => 1 - ramp(u, 0.545, 0.58) * (1 - ramp(u, 0.985, 1)));
  const knob = useTransform(clock, (u) => 298 + 82 * simple(u));
  const num = useNumber();
  const off = useTransform(clock, (u) => `${num(mix(MISS[0], MISS[1], simple(u)), 1)} t/ha`);
  const offColor = useTransform(clock, (u) => (simple(u) > 0.5 ? GREEN : WARN));
  const [m, s] = [SCORES.memorised, SCORES.simple];
  const steps: [number, number, string][] = [
    [0.005, 0.34, t({ en: "Collect data from plots A to D", id: "Kumpulkan data petak A sampai D" })],
    [0.345, 0.49, t({ en: "The model memorises the data", id: "Model menghafal data latih" })],
    [0.495, 0.745, t({ en: "Test on plot E: it fails", id: "Uji di petak E: meleset" })],
    [0.75, 0.995, t({ en: "A simpler model works better", id: "Model sederhana lebih andal" })],
  ];
  const E0 = 4 * PITCH;
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: `Example: a model that memorises data from four plots scores ${m[0].toFixed(2)} in training but only ${m[1].toFixed(2)} on a fifth plot it has not seen. A simpler model scores ${s[0].toFixed(2)} and ${s[1].toFixed(2)}`,
      id: `Contoh: model yang menghafal data empat petak mendapat skor latih ${m[0].toFixed(2)}, tetapi hanya ${m[1].toFixed(2)} di petak kelima yang belum pernah dilihat. Model yang lebih sederhana mendapat ${s[0].toFixed(2)} dan ${s[1].toFixed(2)}`,
    })}>
      <Real uid={uid}>
      <Turf o={PLOTS} w={235} d={78} />
      <Ground o={PLOTS}>
        <Path y={58} w={235} d={15} />
        {VISIT.map((_, k) => <Bed key={k} x={k * PITCH + 3} y={4} w={41} d={48} rows={[12, 28, 44]} seed={k * 5} fill={k < 4 ? "#8C6A45" : "#9A6548"} />)}
      </Ground>
      <Still>{VISIT.map((_, k) => [12, 28, 44].map((y) => [10, 24, 37].map((x) => <Grown key={`${k}${x}${y}`} kind="crop" sway={false} p={at(PLOTS, k * PITCH + x, y)} s={0.62 + (((k * 5 + x + y) % 7) / 7) * 0.3} i={k + x + y} />)))}</Still>
      {VISIT.map((_, k) => <Sampled key={k} clock={clock} k={k} />)}
      {/* Plot E stays covered until the model has been trained. */}
      <motion.g style={{ y: lid, opacity: lidOn }}>
        <polygon points={poly([at(PLOTS, E0 + 2, 52), at(PLOTS, E0 + 45, 52), at(PLOTS, E0 + 45, 52, 26), at(PLOTS, E0 + 2, 52, 26)])} fill="#D5F2F3" fillOpacity={0.36} /><polygon points={poly([at(PLOTS, E0 + 45, 52), at(PLOTS, E0 + 45, 3), at(PLOTS, E0 + 45, 3, 26), at(PLOTS, E0 + 45, 52, 26)])} fill="#7CC9CF" fillOpacity={0.42} />
        <polygon points={poly([at(PLOTS, E0 + 2, 3, 26), at(PLOTS, E0 + 45, 3, 26), at(PLOTS, E0 + 45, 52, 26), at(PLOTS, E0 + 2, 52, 26)])} fill="#E8FBFA" fillOpacity={0.5} stroke="#FFFFFF" strokeWidth={1.4} /><path d={line([at(PLOTS, E0 + 2, 52, 26), at(PLOTS, E0 + 2, 52), at(PLOTS, E0 + 45, 52), at(PLOTS, E0 + 45, 3), at(PLOTS, E0 + 45, 3, 26)]) + line([at(PLOTS, E0 + 45, 52, 26), at(PLOTS, E0 + 45, 52)])} stroke="#F4F8F6" strokeWidth={1.5} fill="none" strokeLinejoin="round" /><path d={line([at(PLOTS, E0 + 8, 52, 22), at(PLOTS, E0 + 17, 52, 5)])} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
        <g transform={`translate(${at(PLOTS, E0 + 23, 28, 26).join(" ")})`}><path d="M-5 -6 v-4 a5 5 0 0 1 10 0 v4" stroke="#8CA19C" strokeWidth={3.2} fill="none" /><path d="M-5 -6 v-4 a5 5 0 0 1 10 0 v4" stroke="#F4F8F6" strokeWidth={1.4} fill="none" /><rect x={-8} y={-7} width={16} height={12} rx={2} fill="#C99A3E" stroke="#7D5A1E" strokeWidth={0.7} /><path d="M-7 -5.500 h14" stroke="#F4D88A" strokeWidth={1.3} /><circle cy={-1} r={1.9} fill={INK} /></g>
      </motion.g>
      <motion.g style={{ x: wx, y: wy }}><g transform="scale(0.78)"><Surveyor c={clock} swing={stride((u) => strollAt(u) * 1.2)} hat /></g></motion.g>
      {VISIT.map((_, k) => { const [x, y] = at(PLOTS, k * PITCH + 23, 78, -5); return <g key={k}><circle cx={x} cy={y + 2} r={8.5} fill={k < 4 ? MINT : WARN} stroke="#FFFFFF" strokeWidth={1.5} /><text x={x} y={y + 6} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK}>{"ABCDE"[k]}</text></g>; })}
      <motion.g style={{ opacity: missOn }}><text x={276} y={22} textAnchor="end" fontSize={11.5} fill={LINE}>{t({ en: "Average miss", id: "Rata-rata meleset" })}</text><motion.text x={276} y={46} textAnchor="end" fontSize={19} fontWeight={600} fill={offColor}>{off}</motion.text></motion.g>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} />)}

      <Panel x={8} y={210} w={268} h={112} /><Panel x={286} y={8} w={106} h={186} /><Panel x={286} y={210} w={106} h={112} />
      <path d="M28 220 V306 H266" stroke={LINE} strokeOpacity={0.5} strokeWidth={1.3} fill="none" />
      <text transform="translate(21 288) rotate(-90)" fontSize={10.5} fill={LINE}>{t({ en: "Yield", id: "Hasil panen" })}</text><text x={266} y={318} textAnchor="end" fontSize={10.5} fill={LINE}>{t({ en: "Leaf chlorophyll", id: "Klorofil daun" })}</text>
      <motion.path d={curve} stroke="#FFFFFF" strokeWidth={2.4} fill="none" strokeLinejoin="round" style={{ opacity: curveOn }} />
      <motion.path d={misses} stroke={WARN} strokeWidth={2} strokeDasharray="3 2.500" style={{ opacity: missOn }} />
      {[...TRAIN.map((p) => p.length), TEST.length].map((n, k) => Array.from({ length: n }, (_, j) => <Datum key={`${k}${j}`} clock={clock} k={k} j={j} />))}
      <text x={298} y={29} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{t({ en: "Model score", id: "Skor model" })}</text>
      <Score clock={clock} y={53} name={t({ en: "Training A-D", id: "Latih A-D" })} color={MINT} value={(u) => mix(m[0], s[0], simple(u)) * ramp(u, 0.37, 0.46) * (1 - ramp(u, ...RESET))} />
      <Score clock={clock} y={117} name={t({ en: "Test E", id: "Uji E" })} color={WARN} value={(u) => mix(m[1], s[1], simple(u)) * ramp(u, 0.65, 0.7) * (1 - ramp(u, ...RESET))} />
      <text x={298} y={183} fontSize={10.5} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>
      <text x={298} y={231} fontSize={12.5} fontWeight={600} fill="#FFFFFF">Model</text>
      <path d="M298 250 l5 10 5 -14 5 18 5 -16 5 8" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinejoin="round" /><path d="M354 262 Q362 248 380 247" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" />
      <path d="M298 280 H380" stroke="#FFFFFF" strokeOpacity={0.25} strokeWidth={5} strokeLinecap="round" /><motion.circle cx={knob} cy={280} r={7.5} fill={MINT} stroke="#FFFFFF" strokeWidth={2} />
      <text x={294} y={307} fontSize={10.5} fill={LINE}>{t({ en: "Complex", id: "Rumit" })}</text><text x={384} y={307} textAnchor="end" fontSize={10.5} fill={LINE}>{t({ en: "Simple", id: "Sederhana" })}</text>
      </Real>
    </svg>
  );
}
