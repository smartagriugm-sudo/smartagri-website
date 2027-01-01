import { motion, useTransform, type MotionValue } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, LINE, MINT, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, Face, Ground, line, mixPt, Panel, pulse, Step, stride, useNumber, WARN } from "./academy-scene";
import { Rotor } from "./field-parts";
import { Farmer, fringe, Grain, Grown, Panels, Plot, Pole, Real, RealCloud, RealRiser, RealSun, RealTree, Tank, Tufts } from "./field-real";
import { fade, Live } from "./research-scene";

const WATER = "#7FE3F0";
const RESET: [number, number] = [0.975, 0.992];
const Z = "#FFFFFF";
const Example = ({ x, y }: { x: number; y: number }) => { const t = useT(); return <text x={x} y={y} textAnchor="end" fontSize={10.500} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>; };

// ------------------------------------------------------- automatic control

/** The field station up close: panel with cells, cabinet with a door, cable and a concrete foot. */
function RealStation({ o, x, y, led }: { o: Pt; x: number; y: number; led: MotionValue<number> }) {
  return (
    <>
      <g transform={`translate(${at(o, x, y).join(" ")})`}><Pole h={53} w={3.8} /></g>
      <Box at={o} x={x - 11} y={y - 2} z={14} w={22} d={9} h={27} top="#FFFFFF" left="#E9F1EF" right="#9FB3AE" />
      <Face o={at(o, x - 11, y + 7, 41)}>
        <rect x={1.500} y={1.500} width={19} height={24} rx={0.800} fill="none" stroke="#9DB1AC" strokeWidth={0.700} /><path d="M3 2 V25" stroke="#FFFFFF" strokeWidth={0.800} />
        <rect x={5} y={4.500} width={12} height={8} rx={0.700} fill="#0C2A33" /><path d="M5 4.500 H11 L7 12.500 H5 Z" fill="#FFFFFF" fillOpacity={0.18} /><path d="M6.500 10 l2 -2.500 2 1.500 2.500 -3 2.500 2" stroke="#45DFB1" strokeWidth={0.800} fill="none" />
        <motion.circle cx={7.500} cy={18} r={1.700} fill="#14B88A" style={{ opacity: led }} /><circle cx={12} cy={18} r={1.300} fill="#EBC063" /><path d="M17 15.500 v4" stroke="#5E7275" strokeWidth={1.300} strokeLinecap="round" /><path d="M6 22.500 h10 M6 24 h10" stroke="#B7C7C3" strokeWidth={0.600} />
      </Face>
      <Panels q={[at(o, x - 19, y - 12, 59), at(o, x + 19, y - 12, 59), at(o, x + 19, y + 12, 48), at(o, x - 19, y + 12, 48)]} cols={5} rows={3} />
    </>
  );
}

const GROVE: Pt = [96, 34];
const [LOW, HIGH] = [21, 24];
const CUT = 0.88;
const FUZZY = 0.45;
/** Two waterings chosen by fuzzy logic: how dry, how hot, and the minutes that follow. */
const CHOICES = [{ a: 0.47, z: 0.57, dry: 0.82, hot: 0.9, min: 14 }, { a: 0.74, z: 0.785, dry: 0.5, hot: 0.25, min: 6 }, { a: 0.85, z: 1, dry: 0.55, hot: 0.85, min: 10 }];
const cloudy = (u: number) => pulse(u, 0.59, 0.64, 0.785, 0.82);
/** The field as a small simulation: it dries with the weather and wets while the pump runs. */
const LOG = (() => {
  const out: { m: number; on: boolean }[] = [];
  let [m, on] = [22.4, false];
  for (let i = 0; i <= 400; i++) {
    const u = i / 400;
    if (u >= CUT) on = false;
    else if (u >= FUZZY) on = CHOICES.some((c) => u >= c.a && u < c.z);
    else if (m <= LOW) on = true; else if (m >= HIGH) on = false;
    out.push({ m, on });
    m += on ? 0.052 : -0.034 + 0.022 * cloudy(u);
  }
  return out;
})();
const log = (u: number) => LOG[Math.round(clamp(u) * 400)];
const flips = LOG.flatMap((s, i) => (i && s.on !== LOG[i - 1].on ? [i / 400] : []));
const CX = (u: number) => 40 + u * 226;
const CY = (m: number) => 292 - (m - 20) * 9.5;
const pumping = (u: number) => flips.reduce((a, f, i) => (i % 2 ? a : a + pulse(u, f, f + 0.012, flips[i + 1] - 0.002, flips[i + 1] + 0.012)), 0);

export function ControlVisual() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 34, 0.54);
  const on = useTransform(clock, pumping);
  const off = useTransform(on, (v) => 1 - v);
  const choice = (u: number) => CHOICES[u < 0.6 ? 0 : u < 0.8 ? 1 : 2];
  const smart = useTransform(clock, (u) => (u >= FUZZY && u < CUT ? 1 : 0));
  const fixed = useTransform(clock, (u) => (u < FUZZY || u > 0.985 ? 1 : 0));
  const limits = useTransform(clock, (u) => 1 - 0.7 * pulse(u, FUZZY - 0.01, FUZZY + 0.01, ...RESET));
  const dryBar = useTransform(clock, (u) => 40 * clamp((24 - log(u).m) / 3));
  const hotBar = useTransform(clock, (u) => 40 * (0.9 - 0.65 * cloudy(u)));
  const minutes = useTransform(clock, (u) => `${choice(u).min}`);
  const chosen = useTransform(clock, (u) => (CHOICES.some((c) => u >= c.a - 0.012 && u < c.z + 0.03) ? 1 : 0.25));
  const sunOn = useTransform(clock, (u) => 1 - 0.75 * cloudy(u));
  const veil = useTransform(clock, cloudy);
  const cloudX = useTransform(clock, (u) => 214 + 34 * ramp(u, 0.58, 0.66) + 40 * ramp(u, 0.785, 0.83) - 74 * ramp(u, 0.985, 1));
  const onText = useTransform(on, (v) => (v > 0.5 ? 1 : 0));
  const lost = useTransform(clock, (u) => pulse(u, CUT, CUT + 0.008, ...RESET));
  const plugged = useTransform(lost, (v) => 1 - v);
  const idle = useTransform(clock, (u) => (pumping(u) > 0.5 ? 0 : 1) * (u >= CUT && u < 0.985 ? 0 : 1));
  const value = useTransform(clock, (u) => (u >= CUT && u < 0.985 ? "?" : `${num(log(u).m, 1)}%`));
  const valueFill = useTransform(clock, (u) => (u >= CUT && u < 0.985 ? WARN : log(u).on ? WATER : MINT));
  const wet = useTransform(clock, (u) => clamp((log(u).m - LOW) / (HIGH - LOW)) * 0.42);
  const led = useTransform(clock, (u) => (u >= CUT ? (Math.sin(u * 700) > 0 ? 1 : 0.15) : 0.4 + 0.6 * Math.abs(Math.sin(u * 50))));
  const trace = useTransform(clock, (u) => line(LOG.slice(0, Math.max(2, Math.round(Math.min(u > 0.985 ? 0 : u, CUT) * 400) + 1)).map((s, i): Pt => [CX(i / 400), CY(s.m)])));
  const nowX = useTransform(clock, (u) => CX(Math.min(u, CUT)));
  const nowY = useTransform(clock, (u) => CY(log(Math.min(u, CUT)).m));
  const strip = flips.filter((_, i) => i % 2 === 0).map((f, i) => [f, flips[i * 2 + 1] ?? 1]);
  const stripW = useTransform(clock, (u) => (u > 0.985 ? 0 : CX(u) - 40));
  // The farmer hoes along the row and catches the sensor cable.
  const walk = (u: number) => 214 - 122 * ramp(u, 0.66, CUT - 0.025) + 122 * ramp(u, 0.985, 1);
  const wx = useTransform(clock, (u) => at(GROVE, walk(u), 88)[0]);
  const wy = useTransform(clock, (u) => at(GROVE, walk(u), 88)[1]);
  const swing = (u: number) => (u > 0.15 && u < CUT + 0.004 ? 0.5 - 0.5 * Math.cos(((CUT - u) * 28 * 2 * Math.PI) / 1.5) : u >= CUT ? 1 - ramp(u, CUT + 0.015, CUT + 0.03) : 0);
  const hoe = useTransform(clock, (u) => -58 * swing(u) * (u > CUT - 0.006 && u < CUT + 0.015 ? 0.1 : 1));
  const spin = useTransform(clock, (u) => u * 28 * 540);
  const fan = at(GROVE, 252, 62, 11);
  const cable: Pt[] = [at(GROVE, 60, 30, 15), at(GROVE, 60, 38), at(GROVE, 78, 60), at(GROVE, 96, 66)];
  const snag = at(GROVE, 80, 62);
  const steps: [number, number, string][] = [
    [0.005, flips[1], t({ en: "Fixed limit: water up to 24", id: "Ambang tetap: siram sampai 24" })],
    [flips[1], FUZZY, t({ en: "Upper limit: the pump stops", id: "Batas atas: pompa berhenti" })],
    [FUZZY, 0.6, t({ en: "Fuzzy, hot day: water longer", id: "Fuzzy, hari panas: siram lama" })],
    [0.6, 0.81, t({ en: "Fuzzy, cloudy: water briefly", id: "Fuzzy, mendung: siram sebentar" })],
    [0.81, CUT, t({ en: "The sun is back, so it waters", id: "Panas lagi: pompa menyala" })],
    [CUT, 0.995, t({ en: "Cable cut: the pump turns off", id: "Kabel putus: pompa dimatikan" })],
  ];
  const plants = (y: number, xs: number[]) => xs.map((x) => { const [a, b] = at(GROVE, x, y); return <Grown key={`${x}${y}`} kind="crop" p={[a, b]} s={0.94} i={x * 3 + y} />; });
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: with fixed limits the pump starts at 21 percent soil moisture and stops at 24. With fuzzy logic it waters 14 minutes on a hot day and 6 minutes on a cloudy one. When a hoe cuts the sensor cable during watering, the controller turns the pump off and raises an alarm",
      id: "Contoh: dengan ambang tetap, pompa menyala saat lengas tanah 21 persen dan berhenti pada 24 persen. Dengan logika fuzzy, penyiraman berlangsung 14 menit saat panas dan 6 menit saat mendung. Saat cangkul memutus kabel sensor di tengah penyiraman, pengendali mematikan pompa dan memberi peringatan",
    })}>
      <Real uid={uid}>
      <motion.g style={{ opacity: sunOn }}><Live c={clock} f={(u) => ({ transform: `translate(246 32) scale(${Math.round((1 + 0.05 * Math.sin(u * 60)) * 100) / 100})` })}><RealSun /></Live></motion.g>
      <motion.g style={{ x: cloudX, opacity: veil }}><g transform="translate(0 38) scale(1.1)"><RealCloud dark /></g><g transform="translate(22 46) scale(0.62)"><RealCloud /></g></motion.g>
      <Plot o={GROVE} w={282} d={100} h={11} kind="sand" top="#DFC690" tones={["#C4A56A", "#F3E5BE", "#B08F57", "#FFF8DF"]} />
      <Ground o={GROVE}>
        {/* The wet patch spreads from each sprinkler and draws back as the sand dries. */}
        <clipPath id={`bed${uid}`}><rect x={3} y={3} width={216} height={74} rx={6} /></clipPath>
        <motion.rect x={3} y={3} width={216} height={74} rx={6} fill="#7A5A32" style={{ opacity: wet }} />
        <g clipPath={`url(#bed${uid})`}>{[112, 188].map((x) => <Live key={x} c={clock} as="circle" cx={x} cy={46} fill="#6B4A28" f={(u) => { const w = clamp((log(u).m - LOW) / (HIGH - LOW)); return { r: r1(12 + 44 * w), opacity: fade(0.34 * Math.min(1, w * 3)) }; }} />)}</g>
        {["M10 14 H36 M84 14 H212 M10 34 H48 M76 34 H212 M10 56 H212"].map((d) => <g key={d}><path d={d} stroke="#A98A54" strokeWidth={10} strokeLinecap="round" /><path d={d} stroke="#C7AA70" strokeWidth={7} strokeLinecap="round" transform="translate(0 -1.2)" /><path d={d} stroke="#7F6238" strokeWidth={1.400} strokeDasharray="0.1 4.300 0.1 7.100" strokeLinecap="round" /><path d={d} stroke="#F3E5BE" strokeWidth={1.100} strokeDasharray="0.1 6.100 0.1 3.700" strokeLinecap="round" transform="translate(2 -2.5)" /></g>)}
        <rect y={80} width={282} height={20} fill="#EEDDB2" /><Grain y={80} w={282} d={20} n={60} tones={["#CDB27A", "#FFF8DF", "#BB9C63"]} seed={4} /><path d="M0 84 q20 2 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 M0 92 q20 2 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#C9AE78" strokeWidth={0.9} fill="none" /><rect x={226} y={6} width={52} height={70} rx={2} fill="#AEB9B5" /><Grain x={227} y={7} w={50} d={68} n={70} tones={["#8E9B97", "#D3DBD8"]} seed={6} size={0.7} /><path d="M226 41 H278 M252 6 V76" stroke="#84918D" strokeWidth={1} />
        <path d="M252 63.500 H233.500 V47.500 H112" stroke="#3B2A14" strokeOpacity={0.35} strokeWidth={5} fill="none" strokeLinejoin="round" /><path d="M252 62 H232 V46 H112" stroke="#2C6F9B" strokeWidth={4.500} fill="none" strokeLinejoin="round" /><path d="M252 61 H231 V45 H112" stroke="#9CCBEA" strokeWidth={1.100} fill="none" strokeLinejoin="round" /><motion.path d="M252 62 H232 V46 H112" stroke={WATER} strokeWidth={2} strokeDasharray="6 8" fill="none" style={{ opacity: on }} initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -28 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.6, repeat: Infinity, ease: "linear" } : undefined} />
      </Ground>
      <Tufts o={GROVE} spots={fringe(222, 100, 20, 21)} />
      <RealTree at={at(GROVE, 12, 6)} s={0.85} />
      {plants(14, [30, 92, 114, 136, 158, 180, 202])}
      <RealStation o={GROVE} x={60} y={22} led={led} />
      {plants(34, [14, 36, 94, 138, 162, 186, 208])}
      {[112, 188].map((x) => <g key={x}><RealRiser o={GROVE} x={x} y={46} /><Rotor c={clock} o={GROVE} x={x} y={46} r={42} turns={26} on={pumping} /></g>)}
      {/* Readings run from the probe to the station until the cable is cut. */}
      {[0, 1, 2].map((k) => <Live key={k} c={clock} as="circle" r={2.400} fill={GREEN} f={(u) => { const f = (u * 40 + k / 3) % 1; const g = (1 - f) * 2.999; const i = Math.floor(g); const [cx, cy] = mixPt(cable[i], cable[i + 1], g - i); return { cx: r1(cx), cy: r1(cy), opacity: u < CUT ? fade(Math.min(f, 1 - f) * 8) : 0 }; }} />)}
      <Live c={clock} as="ellipse" cx={at(GROVE, 96, 66)[0]} cy={at(GROVE, 96, 66)[1]} fill="none" stroke={GREEN} strokeWidth={1.600} f={(u) => { const f = (u * 20) % 1; return { rx: r1(4 + f * 15), ry: r1(2 + f * 8), opacity: u < CUT ? fade(0.8 * (1 - f)) : 0 }; }} />
      {/* Tank, pump and its fan. */}
      <Tank p={at(GROVE, 252, 26)} />
      <Live c={clock} f={(u) => ({ transform: `translate(0 ${r1(pumping(u) * 0.5 * Math.sin(u * 2600))})` })}><Box at={GROVE} x={241} y={52} w={24} d={18} h={16} top="#2F86BF" left="#3E9BD6" right="#1D5E8C" /><Box at={GROVE} x={246} y={56} z={16} w={14} d={10} h={4} top="#5D6E73" left="#3D4D52" right="#26343A" /></Live>
      <Face o={at(GROVE, 241, 70, 16)}><circle cx={8} cy={8} r={6.700} fill="#D5E0DD" /><circle cx={8} cy={8} r={5.600} fill="#0C1A1F" /><g transform="translate(8 8)"><motion.path d="M-4.500 0 H4.500 M0 -4.500 V4.500" stroke={MINT} strokeWidth={1.800} strokeLinecap="round" style={{ rotate: spin, opacity: on }} /><motion.path d="M-3.200 -3.200 L3.200 3.200 M3.200 -3.200 L-3.200 3.200" stroke="#5F8E90" strokeWidth={1.800} strokeLinecap="round" style={{ opacity: off }} /><circle r={3.800} fill="none" stroke="#9FB3AE" strokeWidth={0.5} /><path d="M-5.600 0 H5.600 M0 -5.600 V5.600" stroke="#9FB3AE" strokeWidth={0.4} /></g><motion.circle cx={18.500} cy={5} r={2.300} fill={GREEN} style={{ opacity: on }} /><motion.circle cx={18.500} cy={5} r={2.300} fill={WARN} style={{ opacity: lost }} /></Face>
      <motion.ellipse cx={fan[0]} cy={fan[1]} rx={23} ry={14} fill="none" stroke={GREEN} strokeWidth={2} style={{ opacity: on }} />
      {plants(56, [14, 38, 62, 118, 142, 166, 190, 212])}
      <motion.path d={line(cable)} stroke={INK} strokeWidth={2.200} fill="none" strokeLinejoin="round" style={{ opacity: plugged }} />
      <motion.path d={`${line(cable.slice(0, 2))} L${line([mixPt(cable[1], cable[2], 0.75)]).slice(1)} l3 -4 ${line([mixPt(cable[2], cable[3], 0.35), cable[3]])}`} stroke={INK} strokeWidth={2.200} fill="none" strokeLinejoin="round" style={{ opacity: lost }} />
      {/* Soil probe: a white head on steel needles in the sand. */}
      <g transform={`translate(${at(GROVE, 96, 66).join(" ")})`}><ellipse cx={1} rx={6} ry={2.400} fill="#3B2A14" fillOpacity={0.4} /><path d="M-1.800 0 V-3 M0 0.600 V-3 M1.800 0 V-3" stroke="#9FB0AE" strokeWidth={0.900} /><rect x={-3.600} y={-12} width={7.200} height={9.500} rx={1.400} fill="#F7FAF9" /><path d="M1 -12 H2.200 Q3.600 -12 3.600 -10.600 V-4 Q3.600 -2.500 2.200 -2.500 H1 Z" fill="#A9BCB7" /><rect x={-2.300} y={-9.500} width={2.600} height={2} fill="#14919B" /></g>
      <motion.g style={{ x: wx, y: wy }}><g transform="scale(-0.78 0.78)"><Farmer c={clock} swing={stride(walk)} arms={false} /><motion.g style={{ x: 3, y: -26, rotate: hoe }}><circle r={40} fill="none" /><g><path d="M0 0 L25 19" stroke="#6E4A28" strokeWidth={2.800} strokeLinecap="round" /><path d="M0 -0.700 L25 18.300" stroke="#C0905B" strokeWidth={0.900} strokeLinecap="round" /><path d="M22.500 14.500 l8.500 2.500 -5 9.500 -6.500 -4.500 Z" fill="#7B8B8C" stroke="#39474A" strokeWidth={0.600} /><path d="M31 17 l-5 9.500 -1.600 -1.100 4.700 -9 Z" fill="#E9F1EF" /><path d="M-2 -4 L8 5" stroke="#1B8C70" strokeWidth={4.600} strokeLinecap="round" /><path d="M-2 -5 L7 3.300" stroke="#55D9B0" strokeWidth={1.300} strokeLinecap="round" /><circle cx={9.600} cy={7.200} r={2.500} fill="#D9A070" stroke="#8E5938" strokeWidth={0.400} /></g></motion.g></g></motion.g>
      <motion.g style={{ opacity: lost }}><g transform={`translate(${snag[0] + 22} ${snag[1] - 20})`}><circle r={10} fill={WARN} stroke={Z} strokeWidth={2} /><path d="M0 -5 V1.500 M0 5 V5.200" stroke={Z} strokeWidth={2.800} strokeLinecap="round" /></g></motion.g>

      <Panel x={308} y={8} w={84} h={58} />
      <text x={319} y={27} fontSize={11.500} fontWeight={500} fill={Z}>{t({ en: "Moisture", id: "Lengas" })}</text><motion.text x={319} y={53} fontSize={20} fontWeight={600} fill={valueFill}>{value}</motion.text>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} y={211} />)}

      <Panel x={8} y={228} w={268} h={94} /><Panel x={286} y={228} w={106} h={94} />
      <rect x={40} y={CY(HIGH)} width={226} height={CY(LOW) - CY(HIGH)} fill={MINT} fillOpacity={0.09} />
      <motion.path d={`M40 ${CY(HIGH)} H266 M40 ${CY(LOW)} H266`} stroke={DRY} strokeWidth={1.300} strokeDasharray="4 4" style={{ opacity: limits }} /><path d={`M${CX(FUZZY)} 240 V300`} stroke={LINE} strokeOpacity={0.35} strokeWidth={1.200} /><text x={CX(FUZZY) - 5} y={242} textAnchor="end" fontSize={10} fill={LINE}>{t({ en: "Limits", id: "Ambang" })}</text><text x={CX(FUZZY) + 5} y={242} fontSize={10} fill={LINE}>Fuzzy</text>
      <text x={34} y={CY(HIGH) + 4} textAnchor="end" fontSize={10.500} fill={DRY}>{HIGH}</text><text x={34} y={CY(LOW) + 4} textAnchor="end" fontSize={10.500} fill={DRY}>{LOW}</text>
      <motion.path d={trace} stroke={Z} strokeWidth={2.200} fill="none" strokeLinejoin="round" /><motion.circle r={5} fill={MINT} stroke={CARD} strokeWidth={1.500} style={{ x: nowX, y: nowY, opacity: plugged }} />
      <motion.g style={{ opacity: lost }}><path d={`M${CX(CUT)} 244 V292`} stroke={WARN} strokeWidth={1.500} strokeDasharray="3 3" /><circle cx={CX(CUT)} cy={CY(LOG[Math.round(CUT * 400)].m)} r={6} fill={WARN} stroke={Z} strokeWidth={1.500} /></motion.g>
      <text x={20} y={314} fontSize={10.500} fill={LINE}>{t({ en: "Pump", id: "Pompa" })}</text><rect x={58} y={306} width={208} height={8} rx={4} fill={Z} fillOpacity={0.12} />
      <clipPath id={`pump${uid}`}><motion.rect x={40} y={300} height={20} width={stripW} /></clipPath><g clipPath={`url(#pump${uid})`}>{strip.map(([a, z]) => <rect key={a} x={CX(a)} y={306} width={CX(z) - CX(a)} height={8} rx={3} fill={WATER} />)}</g>
      <motion.g style={{ opacity: fixed }}><text x={298} y={247} fontSize={11.500} fontWeight={500} fill={Z}>{t({ en: "Pump", id: "Pompa" })}</text>
        <motion.g style={{ opacity: idle }}><text x={298} y={277} fontSize={21} fontWeight={600} fill={LINE}>{t({ en: "Off", id: "Mati" })}</text></motion.g>
        <motion.g style={{ opacity: onText }}><text x={298} y={277} fontSize={21} fontWeight={600} fill={GREEN}>{t({ en: "On", id: "Menyala" })}</text></motion.g></motion.g>
      <motion.g style={{ opacity: smart }}>
        <text x={298} y={247} fontSize={11} fill={LINE}>{t({ en: "Dry", id: "Kering" })}</text><rect x={340} y={240} width={40} height={7} rx={3.500} fill={Z} fillOpacity={0.15} /><motion.rect x={340} y={240} height={7} rx={3.500} width={dryBar} fill={DRY} />
        <text x={298} y={263} fontSize={11} fill={LINE}>{t({ en: "Hot", id: "Panas" })}</text><rect x={340} y={256} width={40} height={7} rx={3.500} fill={Z} fillOpacity={0.15} /><motion.rect x={340} y={256} height={7} rx={3.500} width={hotBar} fill={WARN} />
        <path d="M298 270.500 H380" stroke={LINE} strokeOpacity={0.35} /><motion.g style={{ opacity: chosen }}><motion.text x={298} y={294} fontSize={21} fontWeight={600} fill={GREEN}>{minutes}</motion.text><text x={326} y={293} fontSize={11.500} fill={Z}>{t({ en: "minutes", id: "menit" })}</text></motion.g>
      </motion.g>
      <motion.g style={{ opacity: lost }}><text x={298} y={247} fontSize={11.500} fontWeight={500} fill={Z}>{t({ en: "Pump", id: "Pompa" })}</text></motion.g>
      <motion.g style={{ opacity: lost }}><text x={298} y={271} fontSize={17} fontWeight={600} fill={WARN}>{t({ en: "Safe off", id: "Mati aman" })}</text><text x={298} y={290} fontSize={11.500} fill={Z}>{t({ en: "Check sensor", id: "Periksa sensor" })}</text></motion.g>
      <Example x={381} y={314} />
      </Real>
    </svg>
  );
}
