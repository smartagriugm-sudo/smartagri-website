import { useT } from "../lib/i18n";
import { clamp, DRY, GREEN, LINE, MINT, r1, ramp, type Pt } from "./academy-art";
import { line, mix, Panel, pulse, WARN, type Clock } from "./academy-scene";
import { Real, rnd } from "./field-real";
import { Fog, LedBar, Roots, RootStock, Salad, SaladStock, Still, Upright } from "./indoor-real";
import { Alert, Chip, fade, Live, put, Say, Scene } from "./research-scene";

// Indoor farming research: aeroponics, sensing the plant itself and finding
// tipburn early. All values are examples.

// -------------------------------------------------------------- aeroponics

const HEADS = [52, 98, 144, 190, 236];
/** Where drops hang on the roots after a spell of mist. */
const BEADS = Array.from({ length: 16 }, (_, i): Pt => [(rnd(i * 3 + 5) - 0.5) * 24, 12 + rnd(i * 3 + 6) * 38]);
const grown = (u: number) => ramp(u, 0.02, 0.9) * (1 - ramp(u, 0.96, 1));
const misting = (u: number) => { const f = (u * 5) % 1; return pulse(f, 0.08, 0.2, 0.5, 0.7); };
/** Humidity trails the mist: it climbs while misting and falls slowly after. */
const humid = (u: number) => { const f = (u * 5) % 1; return f < 0.5 ? mix(72, 96, ramp(f, 0.08, 0.5)) : mix(96, 72, ramp(f, 0.55, 1.05)); };

export function AeroponicScene() {
  const t = useT();
  return (
    <Scene
      seconds={22} still={0.75}
      label={{
        en: "Example: lettuce grows under LED light with its roots hanging in the air. An ultrasonic mist maker wets the roots in short pulses, and uses less water than mist nozzles",
        id: "Contoh: selada tumbuh di bawah lampu LED dengan akar menggantung di udara. Pembuat kabut ultrasonik membasahi akar secara berkala dan memakai lebih sedikit air daripada nozel",
      }}
      steps={[
        [-0.02, 0.32, { en: "Roots hang in the air, no soil", id: "Akar menggantung di udara, tanpa tanah" }],
        [0.32, 0.64, { en: "Ultrasonic mist wets the roots", id: "Kabut ultrasonik membasahi akar" }],
        [0.64, 1.02, { en: "The crop grows on less water", id: "Tanaman tumbuh dengan air lebih hemat" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <SaladStock uid={uid} /><RootStock uid={uid} />
          <defs>
            <linearGradient id={`ray${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#FFF1CF" stopOpacity={0.34} /><stop offset="1" stopColor="#FFF1CF" stopOpacity={0.05} /></linearGradient>
            <linearGradient id={`room${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#1C2A2E" /><stop offset="0.6" stopColor="#102127" /><stop offset="1" stopColor="#0B2E36" /></linearGradient>
            <clipPath id={`tub${uid}`}><rect x={30} y={146} width={228} height={138} rx={5} /></clipPath>
          </defs>
          <ellipse cx={144} cy={303} rx={150} ry={8} fill={`url(#shade${uid})`} />
          <Upright x={12} y={8} h={292} /><Upright x={276} y={8} h={292} />
          <path d="M28 27 H260 L268 134 H20 Z" fill={`url(#ray${uid})`} />
          <LedBar x={16} y={14} w={256} />
          <path d="M60 14 V8 M228 14 V8" stroke="#33474B" strokeWidth={2} />

          {/* The chamber, cut open so the roots show: white shell, foam in the wall, dark inside. */}
          <rect x={20} y={140} width={248} height={154} rx={10} fill={`url(#shell${uid})`} stroke="#6F8782" strokeWidth={0.7} /><rect x={25} y={142} width={238} height={147} rx={7} fill="#E9DDB8" /><path d={Array.from({ length: 90 }, (_, i) => { const k = rnd(i + 40) * 3; return i % 3 === 0 ? `M${r1(26 + k)} ${r1(150 + rnd(i) * 134)}h.1` : i % 3 === 1 ? `M${r1(259 + k)} ${r1(150 + rnd(i) * 134)}h.1` : `M${r1(30 + rnd(i) * 228)} ${r1(285 + k)}h.1`; }).join("")} stroke="#B9A873" strokeWidth={1} strokeLinecap="round" />
          <rect x={30} y={146} width={228} height={138} rx={5} fill={`url(#room${uid})`} />
          <g clipPath={`url(#tub${uid})`}>
            <rect x={30} y={262} width={228} height={24} fill={`url(#deep${uid})`} />
            <Live c={c} as="path" fill="none" stroke="#D9FBFF" strokeWidth={1.3} f={(u) => ({ d: line(Array.from({ length: 58 }, (_, i): Pt => { const x = 30 + i * 4; const bump = [98, 190].reduce((m, q) => m + Math.exp(-(((x - q) / 9) ** 2)), 0); return [x, 262 + Math.sin(i * 0.7 + u * Math.PI * 60) * 0.5 - bump * misting(u) * (5 + 2 * Math.sin(u * Math.PI * 2 * 90 + x))]; })) })} />
            {/* Two ultrasonic discs under water: the vibrating plate turns water into fog. */}
            {[98, 190].map((x) => (
              <g key={x}>
                <path d={`M${x + 12} 281 q12 2 20 -3 T${x + 52} 282`} stroke="#0A1215" strokeWidth={1.800} fill="none" />
                <path d={`M${x - 15} 284 V277 Q${x - 15} 274 ${x - 12} 274 H${x + 12} Q${x + 15} 274 ${x + 15} 277 V284 Z`} fill={`url(#metal${uid})`} stroke="#33474B" strokeWidth={0.5} /><ellipse cx={x} cy={274.500} rx={12.500} ry={2.800} fill="#22343A" /><ellipse cx={x} cy={274} rx={8.500} ry={1.800} fill={`url(#brass${uid})`} />
                <Live c={c} as="ellipse" cx={x} cy={274} rx={8.500} ry={1.800} fill="#BFFBFF" f={(u) => ({ opacity: fade(misting(u) * 0.9) })} />
                {[0, 1, 2].map((k) => <Live key={k} c={c} as="ellipse" cx={x} fill="none" stroke="#DFFCFF" strokeWidth={0.8} f={(u) => { const f = (u * 40 + k / 3) % 1; return { cy: r1(273 - f * 9), rx: r1(8 - f * 4), ry: r1(1.7 - f * 0.7), opacity: fade(misting(u) * (1 - f)) }; }} />)}
              </g>
            ))}
            {HEADS.map((x, k) => (
              <Live key={x} c={c} f={(u) => ({ transform: `translate(${x} 146) scale(${r1((0.62 + 0.42 * grown(u)) * 10) / 10} ${Math.round((0.42 + 1.22 * grown(u)) * 100) / 100})` })}>
                <Roots uid={uid} i={k} />
                {/* Drops stay on the roots for a while after the mist stops. */}
                <Live c={c} f={(u) => ({ opacity: fade(Math.max(misting(u - 0.012), misting(u - 0.05) * 0.7)) })}><path d={BEADS.map(([a, b]) => `M${r1(a)} ${r1(b)}h.1`).join("")} stroke="#7FE3F0" strokeWidth={2.300} strokeLinecap="round" /><path d={BEADS.map(([a, b]) => `M${r1(a - 0.5)} ${r1(b - 0.6)}h.1`).join("")} stroke="#FFFFFF" strokeWidth={0.900} strokeLinecap="round" /></Live>
              </Live>
            ))}
            <Fog c={c} n={26} size={19} on={misting} place={(i, f) => [clamp((i % 2 ? 190 : 98) + Math.sin(i * 2.4) * 66 * f + Math.sin(f * 6 + i) * 4, 36, 252), 260 - f * (56 + (i % 5) * 13)]} />
            <path d="M30 146 H258 V152 H30 Z" fill="#000000" fillOpacity={0.4} />
          </g>
          {/* Lid with net cups. */}
          <rect x={16} y={134} width={256} height={12} rx={2.500} fill={`url(#sky${uid})`} stroke="#6F8782" strokeWidth={0.5} /><path d="M18 136 H270" stroke="#FFFFFF" strokeWidth={1.400} /><path d="M18 145 H270" stroke="#7F9691" strokeWidth={1.400} />
          {HEADS.map((x, k) => (
            <g key={x}>
              <ellipse cx={x} cy={135} rx={12} ry={2.600} fill="#0F1B1F" /><path d={`M${x - 9} 146 L${x - 7} 153 H${x + 7} L${x + 9} 146`} fill="#18262B" /><path d={`M${x - 5} 146 V153 M${x} 146 V153 M${x + 5} 146 V153 M${x - 8} 149.500 H${x + 8}`} stroke="#4A5F64" strokeWidth={0.8} />
              <ellipse cx={x} cy={134.500} rx={8} ry={2} fill="#8A7350" />
              <Live c={c} f={(u) => ({ transform: put([x, 134.500], 0.55 + 1.15 * grown(u)) })}><Salad uid={uid} p={[0, 0]} i={k} /></Live>
            </g>
          ))}

          <Panel x={286} y={14} w={106} h={82} />
          <text x={297} y={34} fontSize={11.5} fill={LINE}>{t({ en: "Root-zone", id: "Kelembapan" })}</text><text x={297} y={48} fontSize={11.5} fill={LINE}>{t({ en: "humidity", id: "zona akar" })}</text>
          <Say c={c} f={(u) => `${Math.round(humid(u))}%`} x={297} y={80} fontSize={24} fontWeight={600} fill={GREEN} />
          <Panel x={286} y={108} w={106} h={54} />
          <text x={297} y={128} fontSize={11.5} fill={LINE}>{t({ en: "Mist maker", id: "Pembuat kabut" })}</text>
          <Say c={c} f={(u) => (misting(u) > 0.3 ? t({ en: "On", id: "Menyala" }) : t({ en: "Resting", id: "Jeda" }))} x={297} y={149} fontSize={15} fontWeight={600} fill="#FFFFFF" />
          <Panel x={286} y={174} w={106} h={126} />
          <text x={297} y={194} fontSize={12} fontWeight={600} fill="#FFFFFF">{t({ en: "Water used", id: "Pemakaian air" })}</text>
          <text x={297} y={217} fontSize={11.5} fill={LINE}>{t({ en: "Mist nozzle", id: "Nozel" })}</text><rect x={297} y={223} width={84} height={9} rx={4.5} fill="#FFFFFF" fillOpacity={0.14} /><Live c={c} as="rect" x={297} y={223} height={9} rx={4.5} fill={DRY} f={(u) => ({ width: r1(80 * grown(u)) })} />
          <text x={297} y={253} fontSize={11.5} fill={LINE}>{t({ en: "Ultrasonic", id: "Ultrasonik" })}</text><rect x={297} y={259} width={84} height={9} rx={4.5} fill="#FFFFFF" fillOpacity={0.14} /><Live c={c} as="rect" x={297} y={259} height={9} rx={4.5} fill={MINT} f={(u) => ({ width: r1(50 * grown(u)) })} />
          <text x={297} y={289} fontSize={10.5} fill={LINE}>{t({ en: "Illustration", id: "Ilustrasi" })}</text>
        </Real>
      )}
    </Scene>
  );
}

// ------------------------------------------------------------ plant signal

const BANDS = ["#7B6CF0", "#5B7CF5", "#3E9BEF", "#33BEE0", "#33D0B4", "#4BD98A", "#8ADF66", "#C9DC55", "#F0CB55", "#F2A94F", "#EE8048", "#E05F4B", "#C24A4A", "#9A3D45"];
const REFLECT = [0.16, 0.18, 0.15, 0.2, 0.34, 0.5, 0.46, 0.3, 0.24, 0.2, 0.17, 0.42, 0.72, 0.86];
const BOXES = [10, 106, 202];
const active = (u: number, k: number) => pulse(u, k * 0.325 - 0.01, k * 0.325 + 0.01, k * 0.325 + 0.315, k * 0.325 + 0.335);
const part = (u: number, k: number) => clamp((u - k * 0.325) / 0.3);
const volt = (x: number) => 7 * Math.sin(x * 9) + 4 * Math.sin(x * 23 + 1) + 2 * Math.sin(x * 61) - 15 * Math.exp(-((((x % 2.1) - 1.2) / 0.06) ** 2));

export function PlantSignalScene() {
  const t = useT();
  const LEFT = 206;
  const names = [
    t({ en: "Electrical signal", id: "Sinyal listrik" }),
    t({ en: "Impedance", id: "Impedansi" }),
    t({ en: "Reflected light, 14 bands", id: "Pantulan cahaya, 14 pita" }),
  ];
  const wires: [Pt, Pt, Pt, Pt][] = [[[50, 142], [44, 70], [70, 6], [LEFT, 46]], [[146, 158], [166, 128], [182, 146], [LEFT, 146]], [[153, 46], [212, 60], [160, 238], [LEFT, 240]]];
  const arc = (f: number): Pt => [232 + 62 * (1 - Math.cos(f * Math.PI)), 176 - 38 * Math.sin(f * Math.PI)];
  return (
    <Scene
      seconds={18} still={0.28}
      label={{
        en: "Example: three ways to read one lettuce plant without cutting it. Electrodes pick up its electrical signal, a small current measures its impedance and a light sensor reads what its leaves reflect",
        id: "Contoh: tiga cara membaca satu tanaman selada tanpa memotongnya. Elektroda menangkap sinyal listriknya, arus kecil mengukur impedansinya, dan sensor cahaya membaca pantulan daunnya",
      }}
      steps={[
        [-0.02, 0.325, { en: "Electrodes hear its tiny signals", id: "Elektroda menangkap sinyal halusnya" }],
        [0.325, 0.65, { en: "A small current measures tissue", id: "Arus kecil mengukur jaringannya" }],
        [0.65, 1.02, { en: "Light shows the state of the leaf", id: "Cahaya menunjukkan kondisi daun" }],
      ]}
    >
      {(c, live, uid) => (
        <Real uid={uid}>
          <SaladStock uid={uid} big />
          <defs><linearGradient id={`beam${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#FFF6DA" stopOpacity={0.75} /><stop offset="1" stopColor="#FFF6DA" stopOpacity={0.06} /></linearGradient></defs>
          {/* Steel bench with the pot, a stand for the sensor and a small amplifier. */}
          <path d="M4 284 H198 L190 274 H14 Z" fill="#DCE6E3" /><rect x={4} y={284} width={194} height={7} fill={`url(#concrete${uid})`} /><path d="M4 284 H198" stroke="#FFFFFF" strokeWidth={1} /><path d="M14 291 V302 M188 291 V302" stroke="#7F9691" strokeWidth={5} />
          <path d="M182 280 V22 Q182 15 175 15 H134" stroke="#5F7772" strokeWidth={5} fill="none" /><path d="M181 280 V22 Q181 16 175 16 H134" stroke="#EAF2F0" strokeWidth={1.600} fill="none" /><path d="M170 281 H194 L191 276 H173 Z" fill="#33474B" />
          <ellipse cx={102} cy={282} rx={74} ry={9} fill={`url(#shade${uid})`} />
          <path d="M42 208 H158 L149 278 Q148 284 142 284 H58 Q52 284 51 278 Z" fill={`url(#shell${uid})`} stroke="#8CA19C" strokeWidth={0.7} /><path d="M128 208 H158 L149 278 Q148 284 142 284 H122 Z" fill="#6F8782" fillOpacity={0.3} /><path d="M47 246 Q100 251 153 246 M49 262 Q100 267 151 262" stroke="#9DB1AC" strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
          <ellipse cx={100} cy={208} rx={60} ry={9.500} fill="#F7FBFA" stroke="#8CA19C" strokeWidth={0.7} /><ellipse cx={100} cy={208.500} rx={54} ry={7.500} fill="#5A4531" /><path d={Array.from({ length: 90 }, (_, i) => { const a = rnd(i) * 6.283; const q = Math.sqrt(rnd(i + 200)); return `M${r1(100 + Math.cos(a) * q * 52)} ${r1(208.500 + Math.sin(a) * q * 6.600)}h.1`; }).join("")} stroke="#A98A62" strokeWidth={1.700} strokeLinecap="round" />
          <Live c={c} as="path" d="M112 72 L44 190 H172 L140 72 Z" fill={`url(#beam${uid})`} f={(u) => ({ opacity: fade(0.6 * active(u, 2)) })} />
          <g className={live ? "academy-sway" : undefined}><use href={`#large${uid}`} transform="translate(100 209) scale(6.1)" /></g>

          {/* Leads: each one lights up while its own reading is taken. */}
          {wires.map(([a, b, d, e], k) => { const way = `M${a.join(" ")} C${b.join(" ")} ${d.join(" ")} ${e.join(" ")}`; return <g key={k}><path d={way} fill="none" stroke="#0A1519" strokeWidth={3.600} strokeLinecap="round" /><Live c={c} as="path" d={way} fill="none" stroke={[MINT, DRY, "#8FD8F0"][k]} strokeWidth={2} strokeLinecap="round" f={(u) => ({ opacity: fade(0.45 + 0.55 * active(u, k)) })} /></g>; })}
          {wires.map(([a, b, d, e], k) => [0, 0.5].map((s) => <Live key={`${k}${s}`} c={c} as="circle" r={3.400} fill="#FFFFFF" f={(u) => { const f = (u * 14 + s) % 1; const g = 1 - f; const p = (i: 0 | 1) => g ** 3 * a[i] + 3 * g * g * f * b[i] + 3 * g * f * f * d[i] + f ** 3 * e[i]; return { cx: r1(p(0)), cy: r1(p(1)), opacity: fade(active(u, k) * Math.min(f, g) * 7) }; }} />))}
          {/* Clip electrode with a gel pad on a leaf. */}
          <g transform={`translate(${wires[0][0].join(" ")}) rotate(-24)`}><ellipse cx={0} cy={9} rx={7} ry={3.600} fill="#DCEFF2" fillOpacity={0.85} stroke="#8CA19C" strokeWidth={0.6} /><path d="M-3.500 8 L-4.500 -7 Q0 -10 4.500 -7 L3.500 8 Z" fill={`url(#metal${uid})`} stroke="#33474B" strokeWidth={0.6} /><path d="M-4.500 -7 Q-5 -14 0 -15 Q5 -14 4.500 -7 Z" fill="#1E9A7C" /><circle cy={-2} r={1.500} fill="#33474B" /></g>
          {/* Two needles in the stalk of a leaf for impedance. */}
          <g transform={`translate(${wires[1][0].join(" ")}) rotate(38)`}><path d="M-3.500 0 L-3 15 M3.500 0 L3 15" stroke="#EAF2F0" strokeWidth={1.300} /><path d="M-3 9 V15 M3 9 V15" stroke="#7F9691" strokeWidth={0.6} /><rect x={-7.500} y={-10} width={15} height={11} rx={2} fill="#E3A93C" stroke="#7A5A1E" strokeWidth={0.7} /><rect x={-7.500} y={-10} width={15} height={3} rx={1.500} fill="#FFE2A0" /><path d="M-4 -4.500 H4" stroke="#7A5A1E" strokeWidth={1} /></g>
          {/* Spectral sensor: a small board with a lamp on both sides of the lens. */}
          <g transform="translate(126 58)">
            <path d="M0 -42 V-22" stroke="#5F7772" strokeWidth={4} /><rect x={-27} y={-24} width={54} height={27} rx={4} fill={`url(#shell${uid})`} stroke="#6F8782" strokeWidth={0.7} /><path d="M10 -24 H23 Q27 -24 27 -20 V-1 Q27 3 23 3 H10 Z" fill="#6F8782" fillOpacity={0.25} /><rect x={-20} y={-18} width={25} height={11} rx={1.500} fill="#0E5A48" /><path d="M-17 -15 h5 v5 h4 M-4 -16 v6 h6" stroke="#E8C86A" strokeWidth={0.7} fill="none" /><rect x={-13} y={-15} width={5} height={4} fill="#10181B" />
            <path d="M-21 3 H21 L17 12 H-17 Z" fill="#1B282D" /><ellipse cx={0} cy={12} rx={6.500} ry={2.600} fill={`url(#glass${uid})`} stroke="#8CA19C" strokeWidth={0.7} />{[-12.500, 12.500].map((x) => <g key={x}><ellipse cx={x} cy={11.500} rx={3} ry={1.500} fill="#8A8468" /><Live c={c} as="ellipse" cx={x} cy={11.500} rx={3.600} ry={2} fill="#FFFBE6" f={(u) => ({ opacity: fade(active(u, 2)) })} /></g>)}
          </g>

          {BOXES.map((y, k) => (
            <Live key={y} c={c} f={(u) => ({ opacity: fade(0.5 + 0.5 * active(u, k)) })}>
              <Panel x={LEFT} y={y} w={186} h={86} /><Live c={c} as="rect" x={LEFT} y={y} width={186} height={86} rx={14} fill="none" stroke={MINT} strokeWidth={2.4} f={(u) => ({ opacity: fade(active(u, k)) })} />
              <text x={LEFT + 14} y={y + 20} fontSize={12} fontWeight={600} fill="#FFFFFF">{names[k]}</text>
            </Live>
          ))}
          <path d="M220 58 H380" stroke={LINE} strokeOpacity={0.25} />
          <Live c={c} as="path" fill="none" stroke={MINT} strokeWidth={2.4} strokeLinejoin="round" f={(u) => ({ d: line(Array.from({ length: 81 }, (_, i): Pt => [220 + i * 2, 67 + volt(i / 22 + u * 26)])), opacity: fade(0.45 + 0.55 * active(u, 0)) })} />
          <path d={line(Array.from({ length: 31 }, (_, i) => arc(i / 30)))} fill="none" stroke={DRY} strokeOpacity={0.4} strokeWidth={2} strokeDasharray="3 4" /><path d="M222 177 H376" stroke={LINE} strokeOpacity={0.35} />
          <Live c={c} as="path" fill="none" stroke={DRY} strokeWidth={3} f={(u) => ({ d: line(Array.from({ length: 31 }, (_, i) => arc((i / 30) * Math.max(0.001, u > 0.64 ? 1 : part(u, 1))))), opacity: u > 0.99 ? 0 : 1 })} />
          <Live c={c} as="circle" r={5} fill={DRY} stroke="#FFFFFF" strokeWidth={2} f={(u) => { const [cx, cy] = arc(u > 0.64 ? 1 : part(u, 1)); return { cx: r1(cx), cy: r1(cy), opacity: fade(active(u, 1)) }; }} />
          <text x={378} y={126} textAnchor="end" fontSize={10.5} fill={LINE}>1–101 kHz</text>
          {BANDS.map((b, i) => <Live key={b} c={c} as="rect" x={221 + i * 11.4} width={8.4} rx={2} fill={b} f={(u) => { const h = 48 * REFLECT[i] * (0.25 + 0.75 * ramp(part(u, 2), i * 0.045, i * 0.045 + 0.2) * (1 - ramp(u, 0.975, 1))); return { y: r1(280 - h), height: r1(h) }; }} />)}
        </Real>
      )}
    </Scene>
  );
}

// ---------------------------------------------------------------- tipburn

const TRAY = { c: 4, r: 4, dx: 62, dy: 66, x: 46, y: 52 };
const SICK = [6, 13];
const COUNT = TRAY.c * TRAY.r;
const spot = (i: number): Pt => { const r = Math.floor(i / TRAY.c); const k = i % TRAY.c; return [TRAY.x + (r % 2 ? TRAY.c - 1 - k : k) * TRAY.dx, TRAY.y + r * TRAY.dy]; };
const stepAt = (u: number) => clamp((u - 0.02) / 0.8, 0, 0.9999) * COUNT;
const camera = (u: number): Pt => {
  const s = stepAt(u);
  const i = Math.floor(s);
  const f = ramp(s - i, 0.55, 1);
  const [a, b] = [spot(i), spot(Math.min(COUNT - 1, i + 1))];
  const home = ramp(u, 0.94, 1);
  return [mix(mix(a[0], b[0], f), spot(0)[0], home), mix(mix(a[1], b[1], f), spot(0)[1], home)];
};
const checked = (u: number, i: number) => ramp(stepAt(u), i + 0.3, i + 0.45) * (1 - ramp(u, 0.94, 0.97));
function Mark({ c, i, text }: { c: Clock; i: number; text: string }) {
  const [x, y] = spot(i);
  const bad = SICK.includes(i);
  return (
    <Live c={c} f={(u) => ({ opacity: fade(checked(u, i)) })}>
      <rect x={x - 28} y={y - 28} width={56} height={56} rx={7} fill="none" stroke={bad ? WARN : "#FFFFFF"} strokeOpacity={bad ? 1 : 0.75} strokeWidth={bad ? 3 : 1.6} />
      {bad && <Chip x={x} y={y - 27} w={54} text={text} fill={WARN} ink="#2B0F05" />}
    </Live>
  );
}

export function TipburnScene() {
  const t = useT();
  return (
    <Scene
      seconds={20} still={0.9}
      label={{
        en: "Example: a camera on rails checks sixteen lettuce heads from above. A model finds brown leaf edges on two of them, an early sign of tipburn",
        id: "Contoh: kamera di atas rel memeriksa enam belas selada dari atas. Model menemukan tepi daun cokelat pada dua tanaman, tanda awal tipburn",
      }}
      steps={[
        [-0.02, 0.33, { en: "The camera visits every plant", id: "Kamera mendatangi setiap tanaman" }],
        [0.33, 0.72, { en: "The model looks for brown edges", id: "Model mencari tepi daun cokelat" }],
        [0.72, 1.02, { en: "Two plants flagged early", id: "Dua tanaman ditandai lebih awal" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <SaladStock uid={uid} big />
          <defs><pattern id={`foam${uid}`} width={9} height={9} patternUnits="userSpaceOnUse"><path d="M1 2h.1M6 5h.1M3 8h.1M8 1h.1" stroke="#B9CBC7" strokeWidth={1} strokeLinecap="round" /></pattern></defs>
          {/* A white raft on the nutrient solution, seen from above. */}
          <rect x={5} y={13} width={270} height={292} rx={10} fill={`url(#shade${uid})`} />
          <rect x={8} y={10} width={262} height={290} rx={9} fill={`url(#metal${uid})`} stroke="#4E635E" strokeWidth={0.7} /><rect x={14} y={16} width={250} height={278} rx={4} fill={`url(#deep${uid})`} />
          <rect x={18} y={20} width={242} height={270} rx={3} fill="#EDF4F2" /><rect x={18} y={20} width={242} height={270} rx={3} fill={`url(#foam${uid})`} /><path d="M18 155 H260" stroke="#9DB1AC" strokeWidth={1.400} /><path d="M18 156.300 H260" stroke="#FFFFFF" strokeWidth={1} /><path d="M19 289 V21 H259" stroke="#FFFFFF" strokeWidth={1.600} fill="none" />
          <Still>{Array.from({ length: COUNT }, (_, i) => { const [x, y] = spot(i); return <g key={i} transform={`translate(${x} ${y})`}><ellipse cx={5} cy={7} rx={33} ry={32} fill={`url(#shade${uid})`} /><circle r={10} fill="#22343A" /><use href={`#${SICK.includes(i) ? "burnt" : "flat"}${uid}`} transform={`rotate(${i * 37}) scale(${1.82 + ((i * 7) % 4) * 0.06})`} /></g>; })}</Still>
          {Array.from({ length: COUNT }, (_, i) => <Mark key={i} c={c} i={i} text="Tipburn" />)}
          {/* Gantry: a beam on two toothed rails, with the camera and its ring light. */}
          {[10, 268].map((x) => <g key={x}><rect x={x - 4} y={14} width={8} height={282} rx={2} fill={`url(#metal${uid})`} stroke="#33474B" strokeWidth={0.6} /><path d={`M${x} 18 V292`} stroke="#22343A" strokeWidth={2.400} strokeDasharray="1.500 1.500" /></g>)}
          <Live c={c} f={(u) => ({ transform: put([0, camera(u)[1]]) })}>
            <rect x={4} y={-31} width={270} height={12} rx={2} fill="#01090C" fillOpacity={0.3} /><rect x={4} y={-40} width={270} height={12} rx={2} fill={`url(#sky${uid})`} stroke="#4E635E" strokeWidth={0.7} /><path d="M6 -38 H272" stroke="#FFFFFF" strokeWidth={1.300} /><path d="M6 -33 H272" stroke="#22343A" strokeWidth={2} strokeDasharray="1.500 1.500" />
            {[10, 268].map((x) => <g key={x}><rect x={x - 9} y={-45} width={18} height={22} rx={3} fill="#1F7F84" stroke="#0A2E36" strokeWidth={0.8} /><path d={`M${x - 7} -43 H${x + 7}`} stroke="#8FE0D8" strokeWidth={1} /><circle cx={x} cy={-34} r={5} fill={`url(#metal${uid})`} stroke="#22343A" strokeWidth={0.6} /><circle cx={x} cy={-34} r={1.500} fill="#22343A" /></g>)}
          </Live>
          <Live c={c} f={(u) => ({ transform: put(camera(u)) })}>
            <path d="M-10 -26 L-27 26 H27 L10 -26 Z" fill="#FFF8E0" fillOpacity={0.2} /><path d="M-27 -16 V-27 H-16 M16 -27 H27 V-16 M27 16 V27 H16 M-16 27 H-27 V16" stroke="#FFFFFF" strokeWidth={4} strokeOpacity={0.6} fill="none" strokeLinecap="round" /><path d="M-27 -16 V-27 H-16 M16 -27 H27 V-16 M27 16 V27 H16 M-16 27 H-27 V16" stroke="#0B7A66" strokeWidth={2.400} fill="none" strokeLinecap="round" />
            <rect x={-17} y={-48} width={34} height={27} rx={4} fill="#01090C" fillOpacity={0.35} transform="translate(2 4)" /><rect x={-17} y={-48} width={34} height={27} rx={4} fill="#26353B" stroke="#8CA19C" strokeWidth={0.7} /><path d="M-14 -46 H14" stroke="#7F9691" strokeWidth={1} />
            <circle cy={-34} r={10.500} fill={`url(#bell${uid})`} /><circle cy={-34} r={8.800} fill="none" stroke="#FFF7D6" strokeWidth={2} strokeDasharray="0.1 3.900" strokeLinecap="round" /><circle cy={-34} r={6.200} fill={`url(#glass${uid})`} stroke="#0A1519" strokeWidth={1} /><circle cx={-2} cy={-36} r={1.400} fill="#FFFFFF" fillOpacity={0.9} /><circle cx={13.500} cy={-25} r={1.200} fill={MINT} />
          </Live>

          <Panel x={284} y={10} w={108} h={74} />
          <text x={296} y={30} fontSize={11.5} fill={LINE}>{t({ en: "Checked", id: "Diperiksa" })}</text>
          <Say c={c} f={(u) => `${Array.from({ length: COUNT }, (_, i) => i).filter((i) => checked(u, i) > 0.5).length}`} x={296} y={64} fontSize={25} fontWeight={600} fill="#FFFFFF" /><text x={380} y={63} textAnchor="end" fontSize={12} fill={LINE}>/ {COUNT}</text>
          <Panel x={284} y={96} w={108} h={204} />
          <text x={296} y={116} fontSize={11.5} fill={LINE}>{t({ en: "Close-up", id: "Dari dekat" })}</text>
          <clipPath id={`view${uid}`}><rect x={294} y={124} width={88} height={88} rx={10} /></clipPath>
          <g clipPath={`url(#view${uid})`}><rect x={294} y={124} width={88} height={88} fill="#EDF4F2" />
            {[false, true].map((s) => <Live key={`${s}`} c={c} f={(u) => ({ opacity: SICK.some((i) => stepAt(u) >= i + 0.1 && checked(u, i) + (stepAt(u) < i + 0.5 ? 1 : 0) > 0) === s ? 1 : 0, transform: put([338 + 4 * Math.sin(u * 12.566), 168 + 3 * Math.cos(u * 12.566)], 3.9, 20) })}><use href={`#${s ? "burnt" : "flat"}${uid}`} /></Live>)}
          </g>
          <text x={296} y={234} fontSize={11.5} fill={LINE}>Tipburn</text>
          <Say c={c} f={(u) => `${SICK.filter((i) => checked(u, i) > 0.5).length}`} x={296} y={262} fontSize={25} fontWeight={600} fill={WARN} /><text x={316} y={261} fontSize={11.5} fill={LINE}>{t({ en: "found", id: "ditemukan" })}</text>
          <text x={296} y={287} fontSize={10.5} fill={LINE}>{t({ en: "Example", id: "Contoh" })}</text>
          <Live c={c} f={(u) => ({ opacity: fade(checked(u, SICK[0])) })}><Alert x={372} y={134} r={8} /></Live>
        </Real>
      )}
    </Scene>
  );
}
