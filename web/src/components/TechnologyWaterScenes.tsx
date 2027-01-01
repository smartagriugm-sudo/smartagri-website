import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, INK, LINE, MINT, poly, Pulse, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, Ground, line, mix, mixPt, Panel, pulse, stride, Tick, type Clock } from "./academy-scene";
import { Cut, Farmer, fringe, Grain, Panels, Plot, Real, RealCloud, RealSun, RealTree, Tufts } from "./field-real";
import { Gauge, Paddy, RealArm } from "./water-real";

// Water scenes for /technology: looking after a field station and choosing a
// planting date. All values are examples.

const WATER = "#19B4BF";
// ------------------------------------------------------------- instruments

// Three common faults. The worker walks to each instrument, cleans it with a
// long brush, and its data returns to normal from that moment.
const local = (u: number, k: number) => clamp((u * 0.97 - k * 0.32) / 0.32);
const FIXED = 0.52;
const GROUND = 146;
const STAND = [99, 90, 226];
const manAt = (u: number) => [0, 1, 2].reduce((x, k) => mix(x, STAND[k], ramp(local(u, k), 0, 0.22)), STAND[2]);
const engage = (u: number, k: number) => pulse(local(u, k), 0.2, 0.28, FIXED, 0.6);
const handAt = (u: number): Pt => {
  const e = [0, 1, 2].map((k) => engage(u, k));
  return [manAt(u) + 9 + e[0] * 7 - e[1] * 18, GROUND - 26 - e[1] * 6];
};
const tipAt = (u: number): Pt => {
  const x = manAt(u);
  const w = (k: number) => Math.sin(local(u, k) * 62);
  const goal: Pt[] = [[130 + 22 * w(0), 71 - 9 * w(0)], [54 + 6 * w(1), 78], [292 + 8 * w(2) - 26 * ramp(local(u, 2), 0.42, FIXED), 163]];
  return goal.reduce<Pt>((p, g, k) => mixPt(p, g, engage(u, k)), [x + 14, 72]);
};
const POLE = 78;
const CARD_X = (k: number) => 8 + k * 131;
const TX = (v: number) => 12 + v * 98;
const wave = (v: number) => 34 - 13 * Math.sin(v * 7 + 0.6);
const seg = (a: number, z: number) => line(Array.from({ length: 13 }, (_, i): Pt => { const v = a + ((z - a) * i) / 12; return [TX(v), wave(v)]; }));
const JUMPY = line([[0, 0], [0.06, 0], [0.1, -24], [0.14, 0], [0.22, 0], [0.26, 14], [0.3, 0], [0.38, -20], [0.42, 0], [0.5, 0]].map(([v, e]): Pt => [TX(v), clamp(wave(v) + e, 6, 54)]));

function FaultCard({ clock, k, uid, title, sign, ok }: { clock: Clock; k: number; uid: string; title: string; sign: string; ok: string }) {
  const glow = useTransform(clock, (u) => (local(u, k) > 0 && local(u, k) < 1 ? 1 : 0.25));
  // The faulty record is already there; new data arrives once the part is clean.
  const seen = (u: number) => 0.5 + 0.5 * clamp((local(u, k) - FIXED) / (0.95 - FIXED));
  const width = useTransform(clock, (u) => r1(TX(seen(u)) - 6));
  const head = useTransform(clock, (u) => TX(seen(u)));
  const headY = useTransform(clock, (u) => (k === 1 ? 55 : wave(seen(u))));
  const on = useTransform(clock, (u) => pulse(local(u, k), FIXED - 0.02, FIXED + 0.02, 0.97, 1));
  const good = useTransform(clock, (u) => ramp(local(u, k), FIXED, FIXED + 0.08));
  const bad = useTransform(good, (v) => 1 - v);
  return (
    <g transform={`translate(${CARD_X(k)} 206)`}>
      <Panel x={0} y={0} w={122} h={112} />
      <motion.rect width={122} height={112} rx={14} fill="none" stroke={MINT} strokeWidth={2} style={{ opacity: glow }} />
      <text x={12} y={20} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{title}</text>
      <motion.text x={12} y={102} fontSize={11.5} fill={DRY} style={{ opacity: bad }}>{sign}</motion.text>
      <motion.g style={{ opacity: good }}>
        <path d="M13 97.500 l3 3 l5.500 -6" fill="none" stroke={GREEN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <text x={28} y={102} fontSize={11.5} fill={GREEN}>{ok}</text>
      </motion.g>
      <defs><clipPath id={`f${k}${uid}`}><motion.rect x={6} y={-4} height={66} width={width} /></clipPath></defs>
      <g transform="translate(0 28)">
        <path d="M12 56 H110" stroke={LINE} strokeOpacity={0.35} />
        <g clipPath={`url(#f${k}${uid})`} fill="none" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          {k === 0 && <><path d={`${seg(0, 0.12)} ${seg(0.24, 0.3)} ${seg(0.43, 0.46)}`} stroke={DRY} /><path d={seg(0.54, 1)} stroke={GREEN} /></>}
          {k === 1 && (
            <>
              <path d={`M${TX(0)} 55 H${TX(0.5)}`} stroke={DRY} />
              {[0.56, 0.64, 0.72, 0.8, 0.88, 0.96].map((v, i) => <path key={v} d={`M${TX(v)} 55 v${-[10, 26, 40, 30, 16, 8][i]}`} stroke={GREEN} strokeWidth={5} strokeLinecap="butt" />)}
            </>
          )}
          {k === 2 && <><path d={JUMPY} stroke={DRY} /><path d={seg(0.5, 1)} stroke={GREEN} /></>}
        </g>
        <motion.circle cx={head} cy={headY} r={3.6} fill="#FFFFFF" stroke="#14919B" strokeWidth={1.6} style={{ opacity: on }} />
      </g>
    </g>
  );
}

function Fixed({ clock, k, x, y }: { clock: Clock; k: number; x: number; y: number }) {
  const scale = useTransform(clock, (u) => pulse(local(u, k), FIXED, FIXED + 0.07, 0.95, 1) + 0.25 * pulse(local(u, k), FIXED, FIXED + 0.06, FIXED + 0.06, FIXED + 0.14));
  return <g transform={`translate(${x} ${y})`}><motion.g style={{ scale }}><Tick x={0} y={0} r={10} /></motion.g></g>;
}

export function StationScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 18, 0.985);
  const dirt = (k: number) => (u: number) => 1 - ramp(local(u, k), 0.3, FIXED);
  const dust = useTransform(clock, dirt(0));
  const leaves = useTransform(clock, dirt(1));
  const leafX = useTransform(clock, (u) => -16 * ramp(local(u, 1), 0.34, FIXED));
  const leafY = useTransform(clock, (u) => 34 * ramp(local(u, 1), 0.38, FIXED) ** 2);
  const weed = useTransform(clock, (u) => 1 - ramp(local(u, 2), 0.46, FIXED + 0.03));
  const weedX = useTransform(clock, (u) => -30 * ramp(local(u, 2), 0.4, FIXED));
  const rain = useTransform(clock, (u) => pulse(local(u, 1), FIXED, 0.6, 0.88, 0.98));
  const cloudX = useTransform(clock, (u) => mix(-60, 54, ramp(local(u, 1), 0.24, 0.5)) + 70 * ramp(local(u, 2), 0, 0.6));
  const cloudOn = useTransform(clock, (u) => pulse(local(u, 1), 0.2, 0.4, 0.95, 1));
  const power = useTransform(clock, (u) => ramp(local(u, 0), FIXED, FIXED + 0.06));
  const glint = useTransform(clock, (u) => mix(-60, 90, ramp(local(u, 0), FIXED, 0.8)));
  const alarm = useTransform(clock, (u) => (u >= 1 ? 0 : 1 - ramp(local(u, 2), FIXED, FIXED + 0.05)));
  const manX = useTransform(clock, manAt);
  const pole = useTransform(clock, (u) => {
    const [a, h] = [tipAt(u), handAt(u)];
    const n = Math.hypot(h[0] - a[0], h[1] - a[1]) || 1;
    return line([a, [a[0] + ((h[0] - a[0]) / n) * POLE, a[1] + ((h[1] - a[1]) / n) * POLE]]);
  });
  const tipX = useTransform(clock, (u) => tipAt(u)[0]);
  const tipY = useTransform(clock, (u) => tipAt(u)[1]);
  const PANEL = "M96 78 L150 52 L164 64 L110 91 Z";
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Three common faults at a station: a dusty panel leaves gaps, a blocked rain gauge shows zero and weeds under the level sensor cause jumps. A worker cleans each one and the data returns to normal",
      id: "Tiga gangguan umum di stasiun: panel berdebu membuat data terputus, penakar hujan tersumbat menunjukkan nol, dan gulma di bawah sensor menimbulkan lonjakan. Petugas membersihkannya satu per satu dan data kembali normal",
    })}>
      <Real uid={uid}>
      <defs>
        <clipPath id={`p${uid}`}><path d={PANEL} /></clipPath>
        <clipPath id={`e${uid}`}><path d="M8 152 H224 L248 188 V196 H8 Z" /></clipPath>
        <clipPath id={`k${uid}`}><rect x={8} y={0} width={384} height={196} rx={10} /></clipPath>
        <linearGradient id={`h${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5E8A57" /><stop offset="1" stopColor="#35603F" /></linearGradient>
      </defs>
      <g transform="translate(246 32)"><RealSun /></g>
      <g transform="translate(350 38) scale(0.8)"><RealCloud /></g>
      <g clipPath={`url(#k${uid})`}>
        <path d="M8 118 Q60 92 118 112 T236 104 T392 112 V160 H8 Z" fill={`url(#h${uid})`} />
        <path d="M8 130 Q80 116 150 128 T300 124 T392 130 V160 H8 Z" fill="#4C7A46" /><path d="M8 142 Q90 134 180 141 T392 138 V160 H8 Z" fill="#628C4B" />
        {[[24, 128], [38, 125], [254, 122], [268, 124], [330, 124], [343, 122], [356, 124]].map(([x, y], i) => <RealTree key={x} at={[x, y]} s={0.52 + (i % 2) * 0.1} />)}
        {/* Bank and canal, cut along the front. */}
        <polygon points="8,152 224,152 238,132 8,132" fill="#6F8F4A" /><g transform="translate(8 133)"><Grain w={218} d={18} n={70} size={0.8} tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} seed={5} /></g>
        <polygon points="224,152 238,132 251,154 237,172" fill={`url(#concrete${uid})`} />
        <polygon points="237,172 251,154 392,154 392,172" fill={`url(#pond${uid})`} />
        <g clipPath={`url(#e${uid})`}><rect x={8} y={152} width={240} height={44} fill="#8F6C48" /><g transform="translate(8 152)"><Cut w={240} h={44} seed={9} kind="soil" /></g></g>
        <path d="M8 152.500 H224" stroke="#8FB05E" strokeWidth={2.2} />
        <path d="M237 172 H392 V196 H252 Z" fill={`url(#deep${uid})`} />
        <path d="M223 151 L251 194" stroke="#8F9C96" strokeWidth={5.6} strokeLinecap="round" /><path d="M223.500 150.500 L251.500 193.500" stroke="#DDE2DD" strokeWidth={3.6} strokeLinecap="round" />
        <path d="M239 172 H392" stroke="#D8FBFF" strokeWidth={1.5} />
        {[158, 163, 168, 180, 188].map((y, i) => (
          <motion.path key={y} d={`M${i < 3 ? 254 : 258} ${y} H392`} stroke="#E4FDFF" strokeOpacity={i < 3 ? 0.85 : 0.3} strokeWidth={1.5} strokeDasharray={i % 2 ? "8 22" : "17 13"} strokeLinecap="round" fill="none"
            initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -60 } : { strokeDashoffset: 0 }} transition={live ? { duration: 2.4 + i * 0.4, repeat: Infinity, ease: "linear" } : undefined} />
        ))}
        {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${16 + i * 21} ${i % 2 ? 150 : 138} q-1 -4 -4 -6 m4 6 v-8 m0 8 q1 -4 4 -6`} stroke="#A9C474" strokeWidth={1.1} strokeLinecap="round" fill="none" />)}
      </g>

      {/* Mast with solar panel, logger and the arm that carries the level sensor. */}
      <ellipse cx={190} cy={147} rx={26} ry={6} fill={`url(#shade${uid})`} />
      <path d="M176 139 H200 V147 H176 Z" fill="#B9C2BD" /><path d="M176 139 l3 -2.500 h24 l-3 2.500 Z" fill="#DDE2DD" /><path d="M200 139 l3 -2.500 v8 l-3 2.500 Z" fill="#8D9993" />
      <rect x={184.5} y={28} width={7} height={110} fill={`url(#metal${uid})`} stroke="#5E7275" strokeWidth={0.5} /><path d="M182 137 h12 v-3 h-12 Z" fill="#8CA19C" />
      <path d="M188 28 V14 M182 20 V12 M194 20 V12 M182 18 H194" stroke="#DCE6E3" strokeWidth={1.6} strokeLinecap="round" />
      <Pulse cx={188} cy={14} r={18} live={live} />
      <path d="M185 64 H150 M185 86 L142 72" stroke="#6F8782" strokeWidth={4} /><path d="M185 63.300 H150 M185 85.200 L142 71.200" stroke="#E3EBE8" strokeWidth={1.4} />
      <path d="M96 78 L110 91 L164 64 V68 L110 95.500 L96 82 Z" fill="#8CA19C" />
      <Panels q={[[96, 78], [150, 52], [164, 64], [110, 91]]} cols={6} rows={2} />
      <g clipPath={`url(#p${uid})`}><motion.path d="M100 100 L122 40 H134 L112 100 Z" fill="#FFFFFF" fillOpacity={0.45} style={{ x: glint }} /></g>
      <motion.g style={{ opacity: dust }}>
        <path d={PANEL} fill="#C7AE7E" fillOpacity={0.72} />
        {[[112, 77], [122, 72], [131, 74], [139, 63], [148, 62], [118, 82], [128, 66]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2} fill="#8A7246" />)}
      </motion.g>
      <motion.path d="M150 64 H185 V88" fill="none" stroke={DRY} strokeWidth={2.2} strokeDasharray="4 6" strokeLinecap="round" style={{ opacity: power }}
        initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -20 } : { strokeDashoffset: 0 }} transition={live ? { duration: 0.7, repeat: Infinity, ease: "linear" } : undefined} />
      <rect x={172} y={86} width={32} height={34} rx={2} fill={`url(#shell${uid})`} stroke="#7E928D" strokeWidth={0.7} /><rect x={174} y={88.5} width={28} height={29.5} rx={1} fill="none" stroke="#9DB1AC" strokeWidth={0.7} /><path d="M170.500 86.500 L173 83.500 H205 L206 86.500 Z" fill="#F4F8F6" stroke="#8CA19C" strokeWidth={0.5} /><rect x={186} y={91} width={13} height={9} rx={0.8} fill="#0C2A33" /><path d="M188 97.500 l2.500 -3 2.500 2 3.500 -3.500" stroke="#45DFB1" strokeWidth={0.9} fill="none" /><path d="M200 104 v5" stroke="#5E7275" strokeWidth={1.5} strokeLinecap="round" />
      <circle cx={180} cy={95} r={3} fill="#14B88A" /><motion.circle cx={180} cy={95} r={3} fill="#E08A2E" style={{ opacity: alarm }} />
      <path d="M178 105 H190 M178 110 H187" stroke="#8FB8B1" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M191 72 H300 M191 86 L250 72" stroke="#6F8782" strokeWidth={4} strokeLinecap="round" /><path d="M191 71.300 H300 M191 85.200 L250 71.200" stroke="#F4F8F6" strokeWidth={1.5} strokeLinecap="round" />
      <path d="M288 72 h16 v12 l-4 6 h-8 l-4 -6 Z" fill={`url(#shell${uid})`} stroke="#7E928D" strokeWidth={0.6} /><rect x={287} y={70} width={18} height={4} rx={1} fill="#37474C" /><ellipse cx={296} cy={90} rx={4.5} ry={1.3} fill="#10181B" />
      <polygon points="292,92 300,92 312,163 280,163" fill={MINT} fillOpacity={0.16} />
      {live && [0, 0.7].map((d) => (
        <motion.path key={d} d="M-5 0 Q0 4 5 0" fill="none" stroke={MINT} strokeWidth={2} strokeLinecap="round" initial={{ x: 296, y: 94, opacity: 0, scale: 0.7 }}
          animate={{ y: [94, 159], opacity: [0, 1, 0], scale: [0.7, 2.2] }} transition={{ duration: 1.4, delay: d, repeat: Infinity, ease: "linear" }} />
      ))}
      <motion.g style={{ opacity: weed, x: weedX }}>
        <path d="M274 166 Q284 152 292 163 Q300 148 310 162 Q320 158 322 167 Q298 173 274 166 Z" fill="#3F6B34" /><path d="M278 165 q-2 -9 -7 -12 M286 164 q0 -9 -4 -14 M293 163 q1 -9 5 -13 M300 164 q0 -10 -3 -15 M309 163 q3 -7 8 -9 M314 165 q3 -5 8 -5" stroke="#57753A" strokeWidth={1.6} strokeLinecap="round" fill="none" />
        <path d="M281 164 Q278 152 271 149 M294 162 Q295 148 289 142 M306 162 Q312 150 318 148" stroke="#9CC56A" strokeWidth={1.3} fill="none" strokeLinecap="round" />
      </motion.g>
      <Gauge p={[364, 172]} h={52} w={10} />
      <rect x={358} y={165} width={12} height={7} fill={WATER} fillOpacity={0.6} />
      {/* Rain gauge on its own post, under its own cloud. */}
      <ellipse cx={55} cy={146} rx={18} ry={5} fill={`url(#shade${uid})`} />
      <path d="M46 141 H62 V146.500 H46 Z" fill="#B9C2BD" /><path d="M46 141 l2 -2 h16 l-2 2 Z" fill="#DDE2DD" /><rect x={51.5} y={112} width={5} height={29} fill={`url(#metal${uid})`} />
      <path d="M40 80 H68 L64.500 88 V116 H43.500 V88 Z" fill={`url(#metal${uid})`} stroke="#5E7275" strokeWidth={0.6} /><path d="M43.500 89 h21 M43.500 113 h21" stroke="#7E928D" strokeWidth={0.9} /><rect x={50} y={96} width={8} height={5} rx={0.6} fill="#F4F8F6" stroke="#8CA19C" strokeWidth={0.4} />
      <ellipse cx={54} cy={80} rx={14} ry={4} fill="#22343A" stroke="#F4F8F6" strokeWidth={1.6} /><ellipse cx={54} cy={81} rx={8} ry={2} fill="#0A1418" />
      <motion.g style={{ opacity: cloudOn, x: cloudX, y: 34 }}>
        <RealCloud dark />
      </motion.g>
      <motion.g style={{ opacity: rain }}>
        {[36, 45, 54, 63, 72].map((x, i) => (
          <motion.path key={x} d={`M${x} 46 l-2 8`} stroke="#7DE6EE" strokeWidth={2} strokeLinecap="round" initial={{ y: 0, opacity: 0.8 }}
            animate={live ? { y: [0, i === 0 || i === 4 ? 88 : 28], opacity: [0, 1, 1, 0] } : { y: 0 }} transition={live ? { duration: i === 0 || i === 4 ? 0.95 : 0.45, delay: i * 0.13, repeat: Infinity, ease: "linear" } : undefined} />
        ))}
      </motion.g>
      <motion.g style={{ opacity: leaves, x: leafX, y: leafY }}>
        <path d="M43 80 Q46 70 56 74 Q53 82 43 80 Z" fill="#8DB255" /><path d="M54 80 Q58 69 67 76 Q63 83 54 80 Z" fill="#B58A3C" /><path d="M48 78 Q50 66 58 70" stroke="#6D8B3D" strokeWidth={2} fill="none" />
      </motion.g>

      <motion.g style={{ x: manX, y: GROUND }}><Farmer c={clock} arms={false} hat="helmet" swing={stride(manAt)} /></motion.g>
      <motion.path d={pole} stroke="#8C6438" strokeWidth={2.8} strokeLinecap="round" fill="none" /><motion.path d={pole} stroke="#E0BD86" strokeWidth={1.1} strokeLinecap="round" fill="none" />
      <motion.g style={{ x: tipX, y: tipY }}><rect x={-7} y={-4} width={14} height={5} rx={1.5} fill="#0F6B78" stroke="#07414D" strokeWidth={0.5} /><path d="M-6 1 v4.500 M-4 1 v5 M-2 1 v4.500 M0 1 v5 M2 1 v4.500 M4 1 v5 M6 1 v4.500" stroke="#F4F8F6" strokeWidth={1.2} strokeLinecap="round" /></motion.g>
      <RealArm c={clock} from={(u) => [manAt(u) - 6, GROUND - 32]} to={(u) => { const [x, y] = handAt(u); return [x - 1, y + 5]; }} />
      <RealArm c={clock} bend={-1} from={(u) => [manAt(u) + 6, GROUND - 32]} to={handAt} />
      <Fixed clock={clock} k={0} x={164} y={48} />
      <Fixed clock={clock} k={1} x={80} y={78} />
      <Fixed clock={clock} k={2} x={322} y={148} />

      <FaultCard clock={clock} k={0} uid={uid} ok="Normal" title={t({ en: "Solar panel", id: "Panel surya" })} sign={t({ en: "Gaps in data", id: "Data terputus" })} />
      <FaultCard clock={clock} k={1} uid={uid} ok="Normal" title={t({ en: "Rain gauge", id: "Penakar hujan" })} sign={t({ en: "Always zero", id: "Selalu nol" })} />
      <FaultCard clock={clock} k={2} uid={uid} ok="Normal" title={t({ en: "Level sensor", id: "Sensor muka air" })} sign={t({ en: "Sudden jumps", id: "Data melonjak" })} />
      </Real>
    </svg>
  );
}

// ---------------------------------------------------------------- forecast

// One field lives through the season three times, once per planting date. The
// canal follows the supply forecast and the crop dries wherever demand is not met.
const supply = (v: number) => 0.2 + 0.68 * Math.exp(-(((v - 0.47) / 0.24) ** 2));
const SEASON = 0.44;
const demand = (v: number, start: number) => {
  const u = (v - start) / SEASON;
  return 0.6 * ramp(u, 0, 0.1) * (1 - 0.18 * ramp(u, 0.12, 0.3)) * (1 - ramp(u, 0.78, 1));
};
const STARTS = [0.1, 0.27, 0.5];
const FX = (v: number) => 30 + v * 350;
const FY = (v: number) => 300 - v * 112;
const STEPS = Array.from({ length: 91 }, (_, i) => i / 90);
const lack = (start: number, until = 1) => STEPS.reduce((a, v) => a + (v <= until ? Math.max(0, demand(v, start) - supply(v)) : 0), 0);
const WORST = Math.max(...STARTS.map((s) => lack(s)));
const NOW = 0.06;
const spread = (v: number) => 0.02 + 0.15 * clamp((v - NOW) / (1 - NOW));
const AHEAD = STEPS.filter((v) => v >= NOW);
const BAND = poly([
  ...AHEAD.map((v): Pt => [FX(v), FY(supply(v) + spread(v))]),
  ...[...AHEAD].reverse().map((v): Pt => [FX(v), FY(Math.max(0.02, supply(v) - spread(v)))]),
]);
const turn = (u: number) => { const p = Math.min(2.9999, u * 3); return [Math.floor(p), p % 1] as const; };
const startAt = (u: number) => {
  const [i, f] = turn(u);
  return mix(STARTS[(i + 2) % 3], STARTS[i], ramp(f, 0, 0.14));
};
/** Progress through the season of the planting date on show, 0 to 1. */
const season = (u: number) => clamp((turn(u)[1] - 0.17) / 0.7);
const dayAt = (u: number) => startAt(u) + SEASON * season(u);
const fade = (u: number) => pulse(turn(u)[1], 0.12, 0.18, 0.95, 1);
const short = (u: number) => clamp((demand(dayAt(u), startAt(u)) - supply(dayAt(u))) / 0.25);
const PLOT: Pt = [118, 24];
const PADDY: Pt[] = [38, 53, 68, 83, 98].flatMap((y, i) => [16, 31, 46, 61, 76, 91, 106].map((x) => at(PLOT, x + (i % 2) * 5, y, 2.5)));
const rice = (h: number, droop: number) => PADDY.map(([x, y]) => {
  const w = h * (0.36 + droop * 0.3);
  const e = h * (0.78 - droop * 0.42);
  return `M${x} ${y} q${r1(-w * 0.2)} ${r1(-e)} ${r1(-w)} ${r1(-e)} M${x} ${y} v${r1(-h * (1 - droop * 0.25))} M${x} ${y} q${r1(w * 0.2)} ${r1(-e)} ${r1(w)} ${r1(-e)} M${x} ${y} q${r1(-w * 0.1)} ${r1(-h * 0.7)} ${r1(-w * 0.5)} ${r1(-h * 0.94)} M${x} ${y} q${r1(w * 0.1)} ${r1(-h * 0.7)} ${r1(w * 0.5)} ${r1(-h * 0.94)}`;
}).join(" ");

function Option({ clock, k, name }: { clock: Clock; k: number; name: string }) {
  const t = useT();
  const on = useTransform(clock, (u) => (turn(u)[0] === k ? 1 : 0));
  const filled = (u: number) => (u >= 1 ? 1 : turn(u)[0] > k ? 1 : turn(u)[0] < k ? 0 : lack(STARTS[k], dayAt(u)) / Math.max(0.001, lack(STARTS[k])));
  const width = useTransform(clock, (u) => 106 * Math.max(0.03, (lack(STARTS[k]) / WORST) * (turn(u)[0] === k && season(u) === 0 ? 0 : filled(u))));
  const best = useTransform(clock, (u) => (k === 1 ? ramp(u, 0.63, 0.66) * (1 - ramp(u, 0.99, 1)) : 0));
  const y = 8 + k * 47;
  return (
    <g transform={`translate(262 ${y})`}>
      <Panel x={0} y={0} w={130} h={40} />
      <motion.rect width={130} height={40} rx={14} fill={MINT} fillOpacity={0.12} stroke={MINT} strokeWidth={2} style={{ opacity: on }} />
      <text x={12} y={17} fontSize={12} fontWeight={600} fill="#FFFFFF">{name}</text>
      <rect x={12} y={26} width={106} height={6} rx={3} fill="#FFFFFF" fillOpacity={0.15} />
      <motion.rect x={12} y={26} height={6} rx={3} fill={DRY} width={width} />
      {k === 1 && <motion.g style={{ opacity: best }}><Tick x={113} y={13} r={8} /></motion.g>}
      <title>{t({ en: "Water shortage", id: "Kekurangan air" })}</title>
    </g>
  );
}

export function PlantingScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 19, 0.62);
  const need = useTransform(clock, (u) => line(STEPS.map((v): Pt => [FX(v), FY(demand(v, startAt(u)))])));
  const gap = useTransform(clock, (u) => {
    const s = startAt(u);
    return `${line([...STEPS.map((v): Pt => [FX(v), FY(Math.max(supply(v), demand(v, s)))]), ...STEPS.map((v): Pt => [FX(v), FY(supply(v))]).reverse()])} Z`;
  });
  const passed = useTransform(clock, (u) => Math.max(0, FX(dayAt(u)) - 30));
  const seedX = useTransform(clock, (u) => FX(startAt(u)));
  const dayX = useTransform(clock, (u) => FX(dayAt(u)));
  const have = useTransform(clock, (u) => FY(supply(dayAt(u))));
  const want = useTransform(clock, (u) => FY(demand(dayAt(u), startAt(u))));
  const on = useTransform(clock, fade);
  // Stress builds while water is short and only partly heals afterwards.
  const stress = (u: number) => clamp(short(u) * 0.75 + (lack(startAt(u), dayAt(u)) / WORST) * 0.6);
  const crop = useTransform(clock, (u) => rice((3 + 13 * ramp(season(u), 0, 0.62)) * (1 - stress(u) * 0.3) * (0.15 + 0.85 * fade(u)), stress(u)));
  const cropColor = useTransform(clock, stress);
  const stroke = useTransform(cropColor, [0, 0.6, 1], ["#9AD56C", "#DDD07A", "#E8C679"]);
  const shadeOf = useTransform(cropColor, [0, 0.6, 1], ["#2E7438", "#7A7A34", "#94702B"]);
  const canal = useTransform(clock, (u) => {
    const h = 6.5 * (0.18 + 0.82 * supply(dayAt(u)));
    return poly([at(PLOT, 0, 11 - h), at(PLOT, 130, 11 - h), at(PLOT, 130, 11 + h), at(PLOT, 0, 11 + h)]);
  });
  const shower = useTransform(clock, (u) => ramp(supply(dayAt(u)), 0.4, 0.75) * fade(u));
  const sun = useTransform(shower, (v) => 1 - v * 0.75);
  const q = (x: number, y: number, w: number, d: number, z = 0) => poly([at(PLOT, x, y, z), at(PLOT, x + w, y, z), at(PLOT, x + w, y + d, z), at(PLOT, x, y + d, z)]);
  const months = t({ en: ["Oct", "Dec", "Feb", "Apr"], id: ["Okt", "Des", "Feb", "Apr"] });
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: the same field is planted on three dates. Planting early or late leaves the crop short of water; planting midway follows the water supply forecast best",
      id: "Contoh: petak yang sama ditanami pada tiga jadwal. Tanam awal atau akhir membuat tanaman kekurangan air, sedangkan tanam tengah paling sesuai dengan prakiraan ketersediaan air",
    })}>
      <Real uid={uid}>
      <defs>
        <clipPath id={`d${uid}`}><motion.rect x={30} y={180} height={121} width={passed} /></clipPath>
      </defs>
      <motion.g style={{ opacity: sun }}><g transform="translate(224 30) scale(0.9)"><RealSun /></g></motion.g>
      <Plot o={PLOT} w={130} d={112} h={11} top="#6F8F4A" tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} /><Tufts o={PLOT} spots={fringe(130, 112, 22, 31)} />
      <polygon points={q(0, 2.5, 130, 17)} fill="#CDD5CF" /><polygon points={q(0, 4.5, 130, 13)} fill="#6B5A35" /><Ground o={PLOT}><Grain y={5} w={130} d={12} n={50} tones={["#4B3822", "#A98A62"]} seed={31} size={0.8} /><path d="M13 2.500 v2 M31 2.500 v2 M49 2.500 v2 M67 2.500 v2 M85 2.500 v2 M103 2.500 v2 M121 2.500 v2 M13 17.500 v2 M31 17.500 v2 M49 17.500 v2 M67 17.500 v2 M85 17.500 v2 M103 17.500 v2 M121 17.500 v2" stroke="#8B9994" strokeWidth={0.8} /></Ground>
      <motion.polygon points={canal} fill={`url(#pond${uid})`} /><path d={line([at(PLOT, 0, 4.5), at(PLOT, 130, 4.5)])} stroke="#06333A" strokeOpacity={0.45} strokeWidth={1.4} />
      {[7, 11, 15].map((y, i) => (
        <motion.path key={y} d={line([at(PLOT, 2, y), at(PLOT, 128, y)])} stroke="#F1FFFC" strokeOpacity={i === 1 ? 0.8 : 0.35} strokeWidth={1.1} strokeDasharray={i === 1 ? "7 19" : "4 22"} strokeLinecap="round" fill="none"
          initial={{ strokeDashoffset: 0 }} animate={live ? { strokeDashoffset: -52 } : { strokeDashoffset: 0 }} transition={live ? { duration: 1.9 + i * 0.3, repeat: Infinity, ease: "linear" } : undefined} />
      ))}
      <Paddy c={clock} o={PLOT} x={4} y={24} w={122} d={84} seed={4} wet={(u) => 1 - short(u) * fade(u)} />
      <motion.path d={crop} fill="none" stroke={shadeOf} strokeWidth={1.5} strokeLinecap="round" /><motion.path d={crop} fill="none" stroke={stroke} strokeWidth={0.7} strokeLinecap="round" transform="translate(-0.4 -0.4)" />
      <motion.g style={{ opacity: shower }}>
        <g transform="translate(64 28)"><RealCloud dark /></g>
        {[40, 54, 68, 82, 47, 75].map((x, i) => (
          <motion.path key={x} d={`M${x} 42 l-2 7`} stroke="#7DE6EE" strokeWidth={1.8} strokeLinecap="round" initial={{ y: 0, opacity: 0.9 }}
            animate={live ? { y: [0, 34], opacity: [0, 1, 0] } : { y: (i % 3) * 9 }} transition={live ? { duration: 0.75, delay: i * 0.13, repeat: Infinity, ease: "linear" } : undefined} />
        ))}
      </motion.g>
      {[t({ en: "Plant early", id: "Tanam awal" }), t({ en: "Plant midway", id: "Tanam tengah" }), t({ en: "Plant late", id: "Tanam akhir" })].map((name, k) => <Option key={name} clock={clock} k={k} name={name} />)}

      <Panel x={8} y={156} w={384} h={166} />
      <g fontSize={10.5} fill="#FFFFFF">
        <path d="M100 172 h15" stroke="#7DE6EE" strokeWidth={3} strokeDasharray="2 5" strokeLinecap="round" /><text x={121} y={175.5}>{t({ en: "Supply forecast", id: "Prakiraan air" })}</text>
        <path d="M212 172 h15" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" /><text x={233} y={175.5}>{t({ en: "Crop demand", id: "Kebutuhan" })}</text>
        <rect x={310} y={168} width={15} height={8} rx={2} fill={DRY} /><text x={330} y={175.5}>{t({ en: "Shortage", id: "Kurang air" })}</text>
      </g>
      {[0.25, 0.5, 0.75].map((v) => <path key={v} d={`M30 ${FY(v)} H380`} stroke={LINE} strokeOpacity={0.1} />)}
      <polygon points={BAND} fill="#29C7D6" fillOpacity={0.24} />
      <motion.path d={gap} fill={DRY} fillOpacity={0.25} />
      <g clipPath={`url(#d${uid})`}><motion.path d={gap} fill={DRY} fillOpacity={0.8} /></g>
      <path d={line(STEPS.filter((v) => v <= NOW + 0.01).map((v): Pt => [FX(v), FY(supply(v))]))} fill="none" stroke="#7DE6EE" strokeWidth={3} strokeLinecap="round" />
      <path d={line(AHEAD.map((v): Pt => [FX(v), FY(supply(v))]))} fill="none" stroke="#7DE6EE" strokeWidth={3} strokeDasharray="2 6" strokeLinecap="round" />
      <motion.path d={need} fill="none" stroke="#FFFFFF" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 300 H380" stroke={LINE} strokeOpacity={0.45} strokeWidth={1.4} />
      <path d={`M${r1(FX(NOW))} 181 V300`} stroke="#FFFFFF" strokeOpacity={0.5} strokeDasharray="3 4" />
      <text x={20} y={175.5} fontSize={10.5} fill={LINE}>{t({ en: "Today", id: "Hari ini" })}</text>
      {months.map((x, i) => <text key={x} x={FX(0.03 + i * 0.265)} y={317} fontSize={11.5} fill={LINE}>{x}</text>)}
      <text x={384} y={317} textAnchor="end" fontSize={10.5} fill={LINE} fillOpacity={0.75}>{t({ en: "Example", id: "Contoh" })}</text>
      <motion.g style={{ opacity: on }}>
        <motion.line x1={dayX} x2={dayX} y1={186} y2={300} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.3} />
        <motion.circle cx={dayX} cy={have} r={5} fill="#7DE6EE" stroke={CARD} strokeWidth={2} />
        <motion.circle cx={dayX} cy={want} r={5} fill="#FFFFFF" stroke={CARD} strokeWidth={2} />
      </motion.g>
      <motion.g style={{ x: seedX, y: 300 }}>
        <circle r={9} fill={MINT} stroke={CARD} strokeWidth={2} />
        <path d="M0 5 V-2 M0 0 C-5 0 -5 -5 -5 -5 C-1 -5 0 -3 0 0 C0 -4 2 -6 5 -6 C5 -2 3 0 0 0" fill={INK} stroke={INK} strokeWidth={1} strokeLinejoin="round" />
      </motion.g>
      </Real>
    </svg>
  );
}
