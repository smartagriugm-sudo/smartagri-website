import { useT } from "../lib/i18n";
import { DRY, LINE, MINT, r1, ramp, type Pt } from "./academy-art";
import { line, mix, Panel, pulse, Tick, useNumber } from "./academy-scene";
import { Real, rnd } from "./field-real";
import { LedBar, SaladStock, Still, Upright } from "./indoor-real";
import { fade, Live, put, Say, Scene } from "./research-scene";

// Reading plants through electricity and light: impedance spectroscopy and
// spectral sensing. Made for /technology; all values are examples.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const BLUE = "#8FD8F0";

/** Half circle of an impedance plot: f 0 is the lowest frequency, on the right. */
const arcAt = (x: number, y: number, w: number, h: number) => (f: number): Pt => [x + (w / 2) * (1 + Math.cos(f * Math.PI)), y - h * Math.sin(f * Math.PI)];
const arcPath = (arc: (f: number) => Pt, to: number, n = 30) => line(range(n + 1).map((i) => arc((i / n) * Math.max(0.001, to))));

/** A pot with its top edge at (0, 0). */
function Pot({ uid, w = 74, h = 40 }: { uid: string; w?: number; h?: number }) {
  const a = w / 2;
  return (
    <>
      <path d={`M${-a} 0 H${a} L${a * 0.82} ${h} H${-a * 0.82} Z`} fill={`url(#shell${uid})`} stroke="#8CA19C" strokeWidth={0.7} /><path d={`M${a * 0.35} 0 H${a} L${a * 0.82} ${h} H${a * 0.28} Z`} fill="#6F8782" fillOpacity={0.3} />
      <ellipse rx={a} ry={a * 0.16} fill="#F7FBFA" stroke="#8CA19C" strokeWidth={0.7} /><ellipse rx={a * 0.9} ry={a * 0.125} fill="#5A4531" />
    </>
  );
}

// ------------------------------------------------- current through tissue

const LENS = { x: 142, y: 152, r: 132 };
const ROWS = [44, 98, 152, 206, 260];
const CELLS = ROWS.flatMap((y, r) => range(5).map((k) => ({ x: 24 + k * 72 - (r % 2 ? 36 : 0), y, seed: r * 9 + k })));
const rise = (u: number) => ramp(u, 0.34, 0.64);
const kilohertz = (u: number) => Math.round(Math.exp(Math.log(101) * rise(u)));

export function TissueScene() {
  const t = useT();
  const arc = arcAt(302, 176, 78, 40);
  return (
    <Scene
      seconds={18} still={0.8}
      label={{
        en: "Example: lettuce tissue seen from close by between two needles. A slow current flows around the cells, a fast one passes straight through them, and together they draw an arc that a circuit model can describe",
        id: "Contoh: jaringan selada dilihat dari dekat di antara dua jarum. Arus berfrekuensi rendah mengalir di sela sel, arus berfrekuensi tinggi menembusnya, dan keduanya membentuk busur yang dapat dijelaskan model rangkaian",
      }}
      steps={[
        [-0.02, 0.34, { en: "Slow current goes around the cells", id: "Frekuensi rendah lewat di sela sel" }],
        [0.34, 0.66, { en: "Fast current passes through them", id: "Frekuensi tinggi menembus sel" }],
        [0.66, 1.02, { en: "A circuit model describes the arc", id: "Model rangkaian menjelaskan busurnya" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <defs>
            <clipPath id={`lens${uid}`}><circle cx={LENS.x} cy={LENS.y} r={LENS.r} /></clipPath>
            <radialGradient id={`tissue${uid}`} cx="0.35" cy="0.3" r="0.85"><stop offset="0" stopColor="#B9E88C" /><stop offset="0.6" stopColor="#6DBB55" /><stop offset="1" stopColor="#357F3E" /></radialGradient>
            <radialGradient id={`lensrim${uid}`}><stop offset="0.84" stopColor="#01090C" stopOpacity={0} /><stop offset="1" stopColor="#01090C" stopOpacity={0.5} /></radialGradient>
          </defs>
          <circle cx={LENS.x + 2} cy={LENS.y + 6} r={LENS.r + 4} fill="#01090C" fillOpacity={0.35} />
          <g clipPath={`url(#lens${uid})`}>
            <rect width={290} height={300} fill="#DDEFC0" />
            <Still>
              {CELLS.map(({ x, y, seed }) => (
                <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
                  <rect x={-31} y={-22} width={62} height={44} rx={14} fill={`url(#tissue${uid})`} stroke="#2B6B36" strokeWidth={1.6} /><rect x={-27.500} y={-18.500} width={55} height={37} rx={11} fill="none" stroke="#E8F8C8" strokeOpacity={0.6} strokeWidth={1} />
                  <ellipse cx={4} cy={2} rx={17} ry={10} fill="#D9F2C4" fillOpacity={0.5} />
                  {range(9).map((i) => { const a = (i / 9) * 6.283 + rnd(seed + i); return <g key={i} transform={`translate(${r1(22 * Math.cos(a))} ${r1(13.500 * Math.sin(a))}) rotate(${Math.round(rnd(seed * 7 + i) * 180)})`}><ellipse rx={3.800} ry={2.300} fill="#1F7A34" /><path d="M-2 -0.500 H1.800" stroke="#9BDD7A" strokeWidth={0.7} /></g>; })}
                  <circle cx={-12} cy={-5} r={4.500} fill="#C7B6E6" stroke="#7D67AC" strokeWidth={0.8} /><circle cx={-12.800} cy={-5.800} r={1.400} fill="#7D67AC" />
                </g>
              ))}
            </Still>
            {/* Around the cells: through the gaps between two rows. */}
            {range(4).map((r) => (
              <Live key={r} c={c} f={(u) => ({ opacity: fade(1 - 0.8 * rise(u)) })}>
                <path d={`M28 ${ROWS[r] + 27} H258`} stroke="#0B6477" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
                {range(4).map((k) => <Live key={k} c={c} as="circle" cy={ROWS[r] + 27} r={4.200} fill="#0AD1C8" stroke="#08313A" strokeWidth={1.400} f={(u) => { const f = (u * 9 + k / 4 + r * 0.13) % 1; return { cx: r1(28 + f * 230), opacity: fade(Math.min(f, 1 - f) * 9) }; }} />)}
              </Live>
            ))}
            {/* Through the cells: straight over their centres. */}
            {ROWS.slice(1, 4).map((y, r) => (
              <Live key={y} c={c} f={(u) => ({ opacity: fade(rise(u)) })}>
                <path d={`M28 ${y} H258`} stroke="#FFFFFF" strokeWidth={3.400} strokeOpacity={0.7} />
                {range(6).map((k) => <Live key={k} c={c} as="circle" cy={y} r={4.600} fill="#FFD36B" stroke="#6F4A12" strokeWidth={1.400} f={(u) => { const f = (u * 22 + k / 6 + r * 0.1) % 1; return { cx: r1(28 + f * 230), opacity: fade(Math.min(f, 1 - f) * 9) }; }} />)}
              </Live>
            ))}
            {[24, 260].map((x) => <g key={x}><rect x={x - 6} y={10} width={12} height={284} rx={5} fill={`url(#metal${uid})`} stroke="#33474B" strokeWidth={0.9} /><path d={`M${x - 2.500} 14 V290`} stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.400} /></g>)}
            <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill={`url(#lensrim${uid})`} />
          </g>
          <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="none" stroke="#22343A" strokeWidth={8} /><circle cx={LENS.x} cy={LENS.y} r={LENS.r + 1} fill="none" stroke="#CFE0DC" strokeWidth={2.400} />

          <Panel x={288} y={10} w={104} h={74} />
          <text x={300} y={31} fontSize={11.5} fill={LINE}>{t({ en: "Frequency", id: "Frekuensi" })}</text>
          <Say c={c} f={(u) => `${kilohertz(u)}`} x={300} y={62} fontSize={25} fontWeight={600} fill="#FFFFFF" /><text x={380} y={61} textAnchor="end" fontSize={12} fill={LINE}>kHz</text>
          <Panel x={288} y={96} w={104} h={104} />
          <text x={300} y={117} fontSize={11.5} fill={LINE}>{t({ en: "Impedance", id: "Impedansi" })}</text>
          <path d="M298 177 H384" stroke={LINE} strokeOpacity={0.4} />
          <Live c={c} as="path" fill="none" stroke={DRY} strokeWidth={3} strokeLinecap="round" f={(u) => ({ d: arcPath(arc, rise(u)) })} />
          <Live c={c} as="path" fill="none" stroke="#FFFFFF" strokeWidth={1.600} strokeDasharray="3 4" f={(u) => ({ d: arcPath(arcAt(302, 172, 78, 40), ramp(u, 0.69, 0.82)), opacity: u > 0.69 ? 1 : 0 })} />
          <Live c={c} as="circle" r={5} fill={DRY} stroke="#FFFFFF" strokeWidth={2} f={(u) => { const [cx, cy] = arc(rise(u)); return { cx: r1(cx), cy: r1(cy) }; }} />
          <Live c={c} f={(u) => ({ opacity: fade(0.35 + 0.65 * ramp(u, 0.7, 0.76)) })}>
            <Panel x={288} y={212} w={104} h={80} />
            <text x={300} y={232} fontSize={11.5} fill={LINE}>{t({ en: "Circuit", id: "Rangkaian" })}</text>
            <g fill="none" stroke="#FFFFFF" strokeWidth={1.800} strokeLinejoin="round"><path d="M298 263 H304 l2 -4 l4 8 l4 -8 l4 8 l2 -4 H330 M330 250 V276 M330 250 H336 l2 -4 l4 8 l4 -8 l4 8 l2 -4 H366 M330 276 H345 M345 269 V283 M350 269 V283 M350 276 H366 M366 250 V276 M366 263 H382" /></g>
          </Live>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.82, 0.85, 0.98, 1)) })}><Tick x={380} y={228} /></Live>
        </Real>
      )}
    </Scene>
  );
}

// ----------------------------------------------- three plants, three arcs

const PLANTS = [
  { x: 68, color: MINT, w: 104, h: 48, name: { en: "Normal", id: "Normal" } },
  { x: 200, color: DRY, w: 134, h: 56, name: { en: "Low nutrients", id: "Kurang nutrisi" } },
  { x: 332, color: BLUE, w: 168, h: 66, name: { en: "Low water", id: "Kurang air" } },
];
const turn = (k: number) => 0.02 + k * 0.2;
const measured = (u: number, k: number) => ramp(u, turn(k) + 0.06, turn(k) + 0.17);
const busy = (u: number, k: number) => pulse(u, turn(k) + 0.03, turn(k) + 0.06, turn(k) + 0.17, turn(k) + 0.2);

export function StressScene() {
  const t = useT();
  return (
    <Scene
      seconds={18} still={0.9}
      label={{
        en: "Example: three lettuces, one healthy, one short of nutrients and one short of water, are measured in turn with two needles. Each gives an arc of its own, and the arcs differ most at different frequencies",
        id: "Contoh: tiga selada, satu normal, satu kurang nutrisi, dan satu kurang air, diukur bergantian dengan dua jarum. Masing-masing menghasilkan busurnya sendiri, dan perbedaannya muncul pada frekuensi yang berlainan",
      }}
      steps={[
        [-0.02, 0.62, { en: "Each plant is measured in turn", id: "Setiap tanaman diukur bergantian" }],
        [0.62, 0.8, { en: "Every condition draws its own arc", id: "Tiap kondisi punya busur sendiri" }],
        [0.8, 1.02, { en: "Each stress has its own frequency", id: "Tiap cekaman punya frekuensi sendiri" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <SaladStock uid={uid} big />
          <path d="M6 172 H394 L384 163 H16 Z" fill="#DCE6E3" /><rect x={6} y={172} width={388} height={7} fill={`url(#concrete${uid})`} /><path d="M6 172 H394" stroke="#FFFFFF" />
          <Still>
            {PLANTS.map(({ x }, k) => (
              <g key={x}>
                <ellipse cx={x} cy={170} rx={46} ry={6} fill={`url(#shade${uid})`} />
                <g transform={`translate(${x} 130)`}><Pot uid={uid} /></g>
                <use href={`#large${uid}`} transform={`translate(${x} 131) scale(${[3.7, 3.1, 3.7][k]} ${[3.7, 3.1, 2.5][k]})`} style={k === 1 ? { filter: "hue-rotate(-22deg) brightness(1.18) saturate(0.85)" } : k === 2 ? { filter: "saturate(0.7) brightness(0.92)" } : undefined} />
              </g>
            ))}
          </Still>
          {/* The analyser slides along a rail and lowers its two needles. */}
          <rect x={6} y={8} width={388} height={6} rx={2} fill={`url(#sky${uid})`} stroke="#4E635E" strokeWidth={0.6} />
          <Live c={c} f={(u) => { const x = u > 0.96 ? mix(PLANTS[2].x, PLANTS[0].x, ramp(u, 0.96, 1)) : mix(mix(PLANTS[0].x, PLANTS[1].x, ramp(u, turn(1) - 0.02, turn(1) + 0.03)), PLANTS[2].x, ramp(u, turn(2) - 0.02, turn(2) + 0.03)); return { transform: put([x, 0]) }; }}>
            <Live c={c} f={(u) => ({ transform: put([0, 58 * Math.max(busy(u, 0), busy(u, 1), busy(u, 2))]) })}>
              <path d="M-5 18 V52 M5 18 V52" stroke="#33474B" strokeWidth={3.600} /><path d="M-5 18 V60 M5 18 V60" stroke="#EAF2F0" strokeWidth={1.800} strokeLinecap="round" /><rect x={-11} y={18} width={22} height={15} rx={3} fill="#E3A93C" stroke="#7A5A1E" strokeWidth={0.8} /><path d="M-8 21 H8" stroke="#FFE2A0" strokeWidth={1.600} />
            </Live>
            <rect x={-25} y={3} width={50} height={24} rx={4} fill={`url(#shell${uid})`} stroke="#6F8782" strokeWidth={0.8} /><rect x={-19} y={8} width={28} height={13} rx={2} fill="#0C2A33" /><path d="M-16 15 q3 -7 6 0 t6 0 t6 0" stroke={MINT} strokeWidth={1.400} fill="none" /><circle cx={17} cy={14.500} r={2.600} fill={MINT} />
          </Live>
          {PLANTS.map(({ x, color, name }) => <g key={x}><circle cx={x - 44} cy={194} r={5} fill={color} /><text x={x - 34} y={198} fontSize={12} fontWeight={500} fill="#FFFFFF">{t(name)}</text></g>)}

          <Panel x={8} y={208} w={222} h={86} />
          <path d="M20 284 H218" stroke={LINE} strokeOpacity={0.4} />
          {PLANTS.map(({ x, color, w, h }, k) => { const arc = arcAt(26, 283, w, h); return <Live key={x} c={c} as="path" fill="none" stroke={color} strokeWidth={2.800} strokeLinecap="round" f={(u) => ({ d: arcPath(arc, measured(u, k)), opacity: fade(Math.min(1, measured(u, k) * 20) * (1 - ramp(u, 0.975, 1))) })} />; })}
          <text x={218} y={226} textAnchor="end" fontSize={11} fill={LINE}>{t({ en: "Example", id: "Contoh" })}</text>
          <Panel x={242} y={208} w={150} h={86} />
          {[1, 2].map((k) => (
            <Live key={k} c={c} f={(u) => ({ opacity: fade(0.35 + 0.65 * ramp(u, 0.8 + k * 0.02, 0.84 + k * 0.02)) })}>
              <circle cx={258} cy={198 + k * 34} r={5} fill={PLANTS[k].color} /><text x={270} y={202 + k * 34} fontSize={12} fill="#FFFFFF">{t(k === 1 ? { en: "Nutrients", id: "Nutrisi" } : { en: "Water", id: "Air" })}</text>
              <text x={380} y={203 + k * 34} textAnchor="end" fontSize={16} fontWeight={600} fill={PLANTS[k].color}>{k === 1 ? "1 kHz" : "4 kHz"}</text>
            </Live>
          ))}
        </Real>
      )}
    </Scene>
  );
}

// ------------------------------------------- low-cost sensor and reference

const BANDS = ["#7B6CF0", "#5B7CF5", "#3E9BEF", "#33BEE0", "#33D0B4", "#4BD98A", "#8ADF66", "#C9DC55", "#F0CB55", "#F2A94F", "#EE8048", "#E05F4B", "#C24A4A", "#9A3D45"];
const TRUE = [0.2, 0.34, 0.5, 0.42, 0.36, 0.48, 0.6, 0.55, 0.47, 0.58, 0.78, 0.92, 0.66, 0.4];
const CHEAP = TRUE.map((v, i) => v + (rnd(i + 30) - 0.5) * 0.09);
const matched = (u: number, i: number) => ramp(u, 0.33 + i * 0.02, 0.37 + i * 0.02);
const day = (u: number) => 1 + Math.round(13 * ramp(u, 0.7, 0.94));

export function SpectralSensorScene() {
  const t = useT();
  const num = useNumber();
  return (
    <Scene
      seconds={18} still={0.66}
      label={{
        en: "Example: a low-cost sensor with fourteen colour bands hangs beside a reference spectrometer above a lettuce. Their readings are matched band by band, then the low-cost sensor watches the plant for fourteen days",
        id: "Contoh: sensor murah dengan empat belas pita warna digantung di samping spektrometer acuan di atas selada. Pembacaannya dicocokkan pita demi pita, lalu sensor murah itu memantau tanaman selama empat belas hari",
      }}
      steps={[
        [-0.02, 0.33, { en: "Both read the same light", id: "Keduanya membaca cahaya yang sama" }],
        [0.33, 0.68, { en: "Bands are matched one by one", id: "Tiap pita dicocokkan satu per satu" }],
        [0.68, 1.02, { en: "The sensor watches for 14 days", id: "Sensor memantau selama 14 hari" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <SaladStock uid={uid} big />
          {/* Growth chamber. */}
          <rect x={10} y={14} width={222} height={284} rx={10} fill="#01090C" fillOpacity={0.35} /><rect x={8} y={8} width={222} height={284} rx={10} fill={`url(#metal${uid})`} stroke="#4E635E" /><rect x={17} y={17} width={204} height={266} rx={4} fill="#DDE8E5" /><path d="M17 17 H221 L196 42 H42 Z" fill="#F4F9F8" /><path d="M221 17 V283 L196 250 V42 Z" fill="#B5C6C2" /><path d="M17 17 V283 L42 250 V42 Z" fill="#C9D7D3" /><path d="M17 283 H221 L196 250 H42 Z" fill="#9DB1AC" />
          <Upright x={30} y={28} h={248} w={6} /><Upright x={208} y={28} h={248} w={6} /><LedBar x={34} y={30} w={170} />
          <path d="M40 43 L58 240 H180 L198 43 Z" fill="#FFF6DA" fillOpacity={0.34} />
          <ellipse cx={119} cy={266} rx={62} ry={8} fill={`url(#shade${uid})`} /><g transform="translate(119 218)"><Pot uid={uid} w={96} h={48} /></g>
          <Live c={c} f={(u) => ({ transform: put([119, 219], r1(36 + 12 * ramp(u, 0.7, 0.94) * (1 - ramp(u, 0.97, 1))) / 10) })}><use href={`#large${uid}`} /></Live>
          {/* Low-cost board on the left. */}
          <g transform="translate(78 82)"><path d="M0 -38 V-12" stroke="#5F7772" strokeWidth={3.400} /><rect x={-24} y={-14} width={48} height={28} rx={3} fill="#0E6A4C" stroke="#063D2C" /><path d="M-20 -9 h12 v6 h8 M-18 9 h10 v-5 M8 -10 v7 h10 M6 10 h12" stroke="#E8C86A" strokeWidth={0.9} fill="none" /><rect x={-7} y={-6} width={14} height={12} rx={1.500} fill="#10181B" /><circle r={3.400} fill={`url(#glass${uid})`} />{[-18, 18].map((x) => <circle key={x} cx={x} cy={1} r={2.200} fill="#FFFBE6" />)}<Live c={c} as="circle" cx={19} cy={-10} r={2} fill={MINT} f={(u) => ({ opacity: (u * 30) % 1 < 0.5 ? 1 : 0.3 })} /></g>
          {/* Reference instrument on the right leaves once the two agree. */}
          <Live c={c} f={(u) => ({ transform: put([158, 80 - 12 * ramp(u, 0.68, 0.72)]), opacity: fade(1 - ramp(u, 0.68, 0.72) + ramp(u, 0.98, 1)) })}><path d="M0 -36 V-16" stroke="#5F7772" strokeWidth={3.400} /><rect x={-17} y={-22} width={34} height={46} rx={5} fill={`url(#shell${uid})`} stroke="#5F7772" strokeWidth={0.9} /><rect x={-12} y={-17} width={24} height={18} rx={2} fill="#0C2A33" /><path d="M-9 -3 q4 -12 7 -5 t7 -5 t4 9" stroke={BLUE} strokeWidth={1.500} fill="none" /><circle cy={12} r={6.500} fill="#F7FBFA" stroke="#8CA19C" /></Live>
          <text x={78} y={112} textAnchor="middle" fontSize={11} fontWeight={600} fill="#08313A">{t({ en: "Low-cost", id: "Murah" })}</text>
          <Live c={c} f={(u) => ({ opacity: fade(1 - ramp(u, 0.68, 0.7)) })}><text x={158} y={119} textAnchor="middle" fontSize={11} fontWeight={600} fill="#08313A">{t({ en: "Reference", id: "Acuan" })}</text></Live>

          <Panel x={242} y={8} w={150} h={126} />
          <text x={254} y={28} fontSize={11.5} fill={LINE}>{t({ en: "14 bands", id: "14 pita" })}</text>
          {CHEAP.map((v, i) => <Live key={i} c={c} as="rect" x={254 + i * 9.100} width={6.800} rx={2} fill={BANDS[i]} f={(u) => { const h = 78 * v * (0.3 + 0.7 * ramp(u, 0.04 + i * 0.012, 0.1 + i * 0.012)) * (1 - 0.12 * ramp(u, 0.7, 0.94) * (i > 4 && i < 8 ? 1 : 0)); return { y: r1(122 - h), height: r1(h) }; }} />)}
          <Live c={c} as="path" d={line(TRUE.map((v, i): Pt => [257.400 + i * 9.100, 122 - 78 * v]))} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinejoin="round" f={(u) => ({ opacity: fade(ramp(u, 0.14, 0.24) * (1 - ramp(u, 0.68, 0.72))) })} />

          <Live c={c} f={(u) => ({ opacity: u < 0.69 ? 1 : 0 })}>
            <Panel x={242} y={146} w={150} h={148} />
            <text x={254} y={166} fontSize={11.5} fill={LINE}>{t({ en: "Match", id: "Kecocokan" })}</text><path d="M262 176 V278 H380" stroke={LINE} strokeOpacity={0.45} fill="none" />
            <Live c={c} as="path" d="M266 274 L376 180" stroke={MINT} strokeWidth={2.200} f={(u) => ({ opacity: fade(ramp(u, 0.6, 0.64)) })} />
            {TRUE.map((v, i) => <Live key={i} c={c} as="circle" cx={r1(266 + v * 110)} cy={r1(274 - CHEAP[i] * 94)} fill={BANDS[i]} stroke="#FFFFFF" strokeWidth={1.300} f={(u) => ({ r: r1(4.600 * matched(u, i)) })} />)}
            <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.62, 0.65)) })}><text x={380} y={270} textAnchor="end" fontSize={14} fontWeight={600} fill="#FFFFFF">R² {num(0.97, 2)}</text></Live>
          </Live>
          <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.69, 0.72)) })}>
            <Panel x={242} y={146} w={150} h={148} />
            <text x={254} y={166} fontSize={11.5} fill={LINE}>{t({ en: "Day", id: "Hari" })}</text>
            <Say c={c} f={(u) => `${day(u)}`} x={254} y={200} fontSize={27} fontWeight={600} fill="#FFFFFF" /><text x={380} y={199} textAnchor="end" fontSize={12} fill={LINE}>/ 14</text>
            {range(14).map((i) => <g key={i}><rect x={254 + (i % 7) * 18.300} y={220 + Math.floor(i / 7) * 26} width={14} height={18} rx={4} fill="#FFFFFF" fillOpacity={0.14} /><Live c={c} as="rect" x={254 + (i % 7) * 18.300} y={220 + Math.floor(i / 7) * 26} width={14} height={18} rx={4} fill={MINT} f={(u) => ({ opacity: day(u) > i ? 1 : 0 })} /></g>)}
          </Live>
        </Real>
      )}
    </Scene>
  );
}
