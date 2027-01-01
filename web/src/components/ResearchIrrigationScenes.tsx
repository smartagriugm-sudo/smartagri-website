import type { Clock } from "./academy-scene";
import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, INK, LINE, MINT, r1, ramp, type Pt } from "./academy-art";
import { line, mix, mixPt, Panel, pulse, stride, Tick } from "./academy-scene";
import { Cabinet, Farmer, Grain, Panels, Pole, Real, RealCloud, RealTree, rnd, usePaint } from "./field-real";
import { CutCanal, Drops, Foam, GateFrame, GateLeaf, Gauge, HandWheel, RealArm, waterZ, wheelAt } from "./water-real";
import { Feed, fade, Live, put, Scene } from "./research-scene";

// Irrigation research: forecasting discharge, moving a gate without a surge and
// keeping what operators know. All values are examples.

const WATER = "#29C7D6";

/** Measuring post: solar panel, cabinet and steel tube. */
const Station = ({ p, h = 46 }: { p: Pt; h?: number }) => <g transform={put(p)}><Pole h={h} w={2.8} /><g transform={`translate(0 ${9 - h})`}><Cabinet w={12} h={15} /></g><Panels q={[[-15, -h - 2], [6, -h - 9], [16, -h - 3], [-5, -h + 5]]} cols={4} rows={2} /></g>;
const BLUE: [string, string] = ["#3F8FB0", "#23617E"];
const WHITE: [string, string] = ["#F3F6F4", "#B9C8C3"];

// --------------------------------------------------------------- forecast

const CUT: Pt = [92, 42];
const now = (u: number) => mix(0.36, 0.78, clamp(u / 0.95));
const STORMS = [[0.16, 0.3], [0.44, 0.46], [0.68, 0.34]];
/** Discharge follows rain with a delay; `known` limits it to rain that has already fallen. */
const flow = (x: number, known = 1) => 0.3 + 0.03 * Math.sin(x * 40) + STORMS.reduce((a, [s, h]) => (s > known || x < s + 0.03 ? a : a + h * ramp(x, s + 0.03, s + 0.11) * Math.exp(-Math.max(0, x - s - 0.11) * 7)), 0);
const FX = (x: number) => 24 + x * 352;
const FY = (v: number) => 288 - v * 76;
const plot = (a: number, b: number, known?: number) => line(Array.from({ length: 40 }, (_, i): Pt => { const x = mix(a, b, i / 39); return [FX(x), FY(flow(x, known))]; }));
const level = (u: number) => clamp(flow(now(u)) * 1.15);
const READER = at(CUT, 88, 64);
const raining = (u: number) => STORMS.reduce((a, [s]) => a + pulse(now(u), s - 0.008, s, s + 0.045, s + 0.06), 0);

export function ForecastScene() {
  const t = useT();
  const NET: Pt[][] = [[[290, 62], [290, 80], [290, 98]], [[322, 54], [322, 71], [322, 89], [322, 106]], [[354, 71], [354, 89]]];
  return (
    <Scene
      seconds={18} still={0.52}
      label={{
        en: "Example: rain raises the discharge of a canal after a delay. A model reads the last 30 days and forecasts the next ones, so planting can follow the water",
        id: "Contoh: hujan menaikkan debit saluran setelah jeda. Model membaca 30 hari terakhir dan memprakirakan hari berikutnya, sehingga waktu tanam dapat mengikuti air",
      }}
      steps={[
        [-0.02, 0.34, { en: "Read rain and discharge, 30 days", id: "Baca hujan dan debit 30 hari" }],
        [0.34, 0.68, { en: "The model forecasts what follows", id: "Model memprakirakan hari berikutnya" }],
        [0.68, 1.02, { en: "Planting is planned on the water", id: "Waktu tanam mengikuti air" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <CutCanal c={c} o={CUT} w={150} uid={uid} up={level} speed={7}
            behind={<><RealTree at={at(CUT, 16, 6)} s={0.95} /><RealTree at={at(CUT, 54, 8)} s={0.8} /><RealTree at={at(CUT, 92, 6)} s={0.9} /><Station p={at(CUT, 134, 9)} /><Gauge p={at(CUT, 143, 30, -22)} h={38} /></>}
            over={<Drops c={c} o={CUT} x0={8} x1={92} y0={26} y1={44} z={(u) => waterZ(level(u))} on={raining} />} />
          {/* The observer writes down the level. */}
          <g transform={put(READER, 0.82)}><Farmer c={c} arms={false} hat="helmet" /></g>
          <g transform={put([READER[0] + 9, READER[1] - 19])}><path d="M-5.500 -4 L4 -6.500 L6.500 2.500 L-3 5 Z" fill="#8C6438" /><path d="M-4.300 -3.200 L3.400 -5.200 L5.400 1.800 L-2.300 3.800 Z" fill="#FFFFFF" /><path d="M-3 -1.500 l5 -1.300 M-2.500 0.300 l5 -1.300" stroke="#7E928D" strokeWidth={0.6} /></g>
          <RealArm c={c} s={0.82} from={() => [READER[0] - 5, READER[1] - 27]} to={() => [READER[0] + 5, READER[1] - 15]} />
          <RealArm c={c} s={0.82} from={() => [READER[0] + 5, READER[1] - 27]} bend={-1} to={(u) => [READER[0] + 10 + 2.2 * Math.sin(u * 2 * Math.PI * 22), READER[1] - 21 + 0.9 * Math.sin(u * 2 * Math.PI * 31)]} />
          {Array.from({ length: 16 }, (_, i) => (
            <Live key={i} c={c} as="path" stroke="#C4EEF4" strokeWidth={r1(0.8 + rnd(i) * 0.7)} strokeLinecap="round" f={(u) => { const f = (u * 34 + rnd(i + 50)) % 1; const x = 62 + i * 5.2; const y = 44 + f * (46 + rnd(i + 20) * 26); return { d: `M${r1(x - f * 4)} ${r1(y)} l-0.8 ${r1(6 + rnd(i) * 4)}`, opacity: fade(raining(u) * Math.min(f * 8, (1 - f) * 8, 0.9)) }; }} />
          ))}
          <Live c={c} f={(u) => ({ transform: put([96 + 14 * Math.sin(u * Math.PI * 2), 32], 1.5), opacity: fade(0.35 + 0.65 * raining(u)) })}><RealCloud dark /></Live>

          <Panel x={258} y={12} w={134} h={112} />
          <text x={272} y={32} fontSize={12} fontWeight={600} fill="#FFFFFF">{t({ en: "LSTM model", id: "Model LSTM" })}</text>
          {NET.slice(0, 2).flatMap((col, i) => col.flatMap((a) => NET[i + 1].map((b) => <path key={`${a}${b}`} d={`M${a.join(" ")} L${b.join(" ")}`} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={0.9} />)))}
          {NET.map((col, i) => col.map((p, j) => <Live key={`${i}${j}`} c={c} as="circle" cx={p[0]} cy={p[1]} f={(u) => { const g = Math.max(0, Math.sin(u * 76 - i * 1.3 - j * 0.35)); return { r: r1(4 + g * 1.8), fill: g > 0.5 ? GREEN : "#FFFFFF" }; }} />))}
          <Feed c={c} way={(f) => [mix(216, 280, f), mix(66, 80, f) - 10 * Math.sin(f * Math.PI)]} on={() => 1} />

          <Panel x={8} y={186} w={384} h={114} />
          <text x={22} y={205} fontSize={12} fontWeight={500} fill="#FFFFFF">{t({ en: "Primary canal discharge", id: "Debit saluran primer" })}</text>
          <Live c={c} as="rect" y={212} height={78} rx={6} fill="#FFFFFF" f={(u) => ({ x: r1(FX(now(u) - 0.3)), width: r1(0.3 * 352), opacity: fade(0.07 + 0.09 * pulse(u, 0, 0.03, 0.32, 0.36)) })} />
          <Live c={c} f={(u) => ({ transform: put([FX(now(u) - 0.15), 223]) })}><text textAnchor="middle" fontSize={10.5} fill={LINE}>{t({ en: "last 30 days", id: "30 hari terakhir" })}</text></Live>
          <path d="M24 290 H376" stroke={LINE} strokeOpacity={0.35} />
          {STORMS.map(([s, h]) => <Live key={s} c={c} as="rect" x={r1(FX(s) - 3)} width={9} rx={2} fill={WATER} f={(u) => { const f = ramp(now(u), s - 0.005, s + 0.05); return { y: r1(290 - h * 46 * f), height: r1(h * 46 * f) }; }} />)}
          <Live c={c} as="path" fill="none" stroke="#FFFFFF" strokeWidth={2.6} strokeLinejoin="round" f={(u) => ({ d: plot(0, now(u)) })} />
          <Live c={c} as="path" fill="none" stroke={GREEN} strokeWidth={3} strokeDasharray="1 6" strokeLinecap="round" f={(u) => ({ d: plot(now(u), now(u) + 0.2, now(u)) })} />
          <Live c={c} as="circle" r={5.5} fill={GREEN} stroke="#FFFFFF" strokeWidth={2} f={(u) => ({ cx: r1(FX(now(u))), cy: r1(FY(flow(now(u)))) })} />
          <g fontSize={11} fill={LINE}><path d="M238 201 h14" stroke="#FFFFFF" strokeWidth={2.6} /><text x={257} y={205}>{t({ en: "Measured", id: "Terukur" })}</text><path d="M316 201 h14" stroke={GREEN} strokeWidth={3} strokeDasharray="1 5" strokeLinecap="round" /><text x={335} y={205}>{t({ en: "Forecast", id: "Prakiraan" })}</text></g>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.69, 0.73, 0.97, 0.99)) })}>
            <rect x={258} y={134} width={134} height={42} rx={12} fill="#FFFFFF" /><Tick x={276} y={155} r={8.5} />
            <text x={292} y={151} fontSize={11.5} fontWeight={600} fill={INK}>{t({ en: "Enough water", id: "Air mencukupi" })}</text><text x={292} y={166} fontSize={11} fill="#0B6477">{t({ en: "to start planting", id: "untuk mulai tanam" })}</text>
          </Live>
        </Real>
      )}
    </Scene>
  );
}

// ------------------------------------------------------------------- gate

const hand = (u: number) => clamp((u - 0.1) / 0.36);
const auto = (u: number) => clamp((u - 0.56) / 0.36);
const surge = (s: number) => (s <= 0 ? 0 : 1 - Math.exp(-3.4 * s) * Math.cos(15 * s));
const calm = (s: number) => (s <= 0 ? 0 : 1 - Math.exp(-7 * s) * (1 + 7 * s));
const isHand = (u: number) => u < 0.5;
const drained = (u: number) => (isHand(u) ? 1 - ramp(u, 0.465, 0.5) : 1 - ramp(u, 0.965, 1));
/** Downstream level at a distance from the gate: the change arrives later further away. */
const depth = (u: number, far: number) => (isHand(u) ? surge(hand(u) - far * 0.1) : calm(auto(u) - far * 0.06)) * drained(u);
const opening = (u: number) => (isHand(u) ? 24 * ramp(u, 0.085, 0.11) * drained(u) : 24 * (Math.floor(ramp(u, 0.55, 0.78) * 6) / 6) * drained(u));
const GX = 150;
const surfaceY = (u: number, x: number) => 142 - 22 * depth(u, (x - GX) / 240);
const SEE = 322;

/** Evening sky, hills, trees and the far bank. */
function GateBackdrop({ c }: { c: Clock }) {
  const paint = usePaint();
  return (
    <>
      <rect x={8} y={10} width={384} height={176} rx={16} fill={paint("dusk")} />
      <Live c={c} f={(u) => ({ transform: put([236 + 9 * Math.sin(u * Math.PI * 2), 34], 0.8), opacity: 0.5 })}><RealCloud /></Live><Live c={c} f={(u) => ({ transform: put([62 - 7 * Math.sin(u * Math.PI * 2), 32], 0.62), opacity: 0.35 })}><RealCloud /></Live>
      <path d="M8 84 Q46 58 88 74 Q128 46 176 70 Q226 54 262 74 Q312 50 352 70 Q376 62 392 70 V104 H8 Z" fill="#2B6F72" /><path d="M8 92 Q66 74 120 86 Q190 72 250 88 Q320 74 392 86 V108 H8 Z" fill="#1F5A55" />
      {[24, 196, 222, 252, 286, 300, 344, 376].map((x, i) => <RealTree key={x} at={[x, 101 + (i % 3)]} s={0.62 + rnd(i) * 0.3} />)}
      <rect x={8} y={99} width={384} height={48} fill="#5E8044" /><Grain x={10} y={99} w={380} d={44} n={200} tones={["#47642F", "#8FB05E", "#3C5628"]} seed={5} /><path d="M8 112 H392 V168 H8 Z" fill={paint("concrete")} /><path d={Array.from({ length: 12 }, (_, i) => `M${30 + i * 32} 112 V168`).join("")} stroke="#74837D" strokeWidth={0.9} /><path d="M8 112 H392 V168 H8 Z" fill="#0A2B33" fillOpacity={0.45} /><path d="M8 112.500 H392" stroke="#D5DDD8" strokeWidth={1.800} />
    </>
  );
}

const RUN = 30;
const LOOP = Math.PI * 2;
/** Water level along the lower reach, with small waves on top. */
const swell = (u: number, x: number) => surfaceY(u, x) + (0.5 + 0.9 * (opening(u) / 24)) * Math.sin(x * 0.19 - u * LOOP * 34) + 0.4 * Math.sin(x * 0.43 - u * LOOP * 51);
const still = (u: number, x: number) => 104 + 0.5 * Math.sin(x * 0.2 - u * LOOP * 22);
const edge = (u: number, f: (u: number, x: number) => number, a: number, b: number) => Array.from({ length: RUN + 1 }, (_, i): Pt => { const x = mix(a, b, i / RUN); return [x, f(u, x)]; });

/** Both reaches seen from the side, the jet under the gate and the bed. */
function WaterBody({ c, surface }: { c: Clock; surface: (u: number) => number }) {
  const paint = usePaint();
  const on = (u: number) => opening(u) / 24;
  return (
    <>
      {([[still, 8, GX], [swell, GX, 392]] as const).map(([f, a, b]) => (
        <g key={a}>
          <Live c={c} as="path" fill={paint("deep")} fillOpacity={0.93} f={(u) => ({ d: `${line(edge(u, f, a, b))} V168 H${a} Z` })} />
          <Live c={c} as="path" fill="none" stroke="#BFF1EF" strokeOpacity={0.35} strokeWidth={5} f={(u) => ({ d: line(edge(u, f, a, b).map(([x, y]) => [x, y + 3] as Pt)) })} />
          <Live c={c} as="path" fill="none" stroke="#F2FFFD" strokeWidth={1.500} strokeLinejoin="round" f={(u) => ({ d: line(edge(u, f, a, b)) })} />
        </g>
      ))}
      {/* Fine matter in the water shows where it runs. */}
      {Array.from({ length: 18 }, (_, i) => <Live key={i} c={c} as="path" stroke="#D9F7F3" strokeWidth={r1(0.7 + rnd(i) * 0.8)} strokeLinecap="round" fill="none" f={(u) => { const f = (u * (10 + (i % 4) * 2) + rnd(i + 7)) % 1; const x = 14 + f * 366; const y0 = 116 + rnd(i + 30) * 46; const near = Math.exp(-(((x - GX) / 34) ** 2)); return { d: `M${r1(x)} ${r1(mix(y0, 162, near))} q4 -0.800 ${r1(6 + near * 10)} 0`, opacity: fade((0.12 + 0.6 * on(u)) * Math.min(f, 1 - f) * 8 * (y0 < surface(u) + 6 && x > GX ? 0 : 1)) }; }} />)}
      <Live c={c} as="path" fill={paint("jet")} f={(u) => { const h = opening(u); return { d: `M${GX - 3} ${r1(168 - h)} Q${GX + 42} ${r1(166 - h * 0.9)} ${GX + 96} ${r1(160 - h * 0.35)} Q${GX + 60} 168 ${GX - 3} 167.500 Z`, opacity: fade(0.8 * on(u)) }; }} />
      {Array.from({ length: 16 }, (_, i) => <Live key={i} c={c} as="circle" fill="#FFFFFF" f={(u) => { const f = (u * 26 + i / 16) % 1; const y = 164 - rnd(i + 3) * opening(u) * 0.8; return { cx: r1(GX + 8 + f * (50 + rnd(i) * 50)), cy: r1(mix(y, surfaceY(u, GX + 40) + 5, f ** 1.6)), r: r1(0.8 + rnd(i + 9) * 1.3), opacity: fade(on(u) * 0.85 * Math.min(1, f * 8) * (1 - f)) }; }} />)}
      <path d="M8 168 H392 V172 Q392 186 376 186 H24 Q8 186 8 172 Z" fill="#6B533B" /><path d="M8 168 Q60 165.500 120 168 T240 168 T392 167 V172 H8 Z" fill="#A08A63" /><Grain x={14} y={168} w={372} d={15} n={110} tones={["#4B3724", "#C6AE82", "#8C7250"]} seed={9} size={1.3} />
      {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={r1(20 + i * 27 + rnd(i) * 10)} cy={r1(167 + rnd(i + 5) * 3)} rx={r1(2 + rnd(i + 2) * 3)} ry={r1(1.4 + rnd(i + 8) * 1.4)} fill={i % 3 ? "#8B8F86" : "#B5B3A2"} stroke="#4C4A3E" strokeWidth={0.5} />)}
    </>
  );
}

/** Concrete frame, platform with a railing, leaf and spindle, cut along the middle of the canal. */
function GateWorks({ c }: { c: Clock }) {
  const paint = usePaint();
  return (
    <>
      <path d="M62 88 V168 M106 88 V168" stroke="#8FA09A" strokeWidth={6} /><path d="M60.500 88 V168 M104.500 88 V168" stroke="#DDE4DF" strokeWidth={2} />
      <path d="M52 82 V62 M76 82 V62 M100 82 V62 M52 63 H112 M52 72 H112" stroke="#9FB0AA" strokeWidth={1.800} strokeLinecap="round" fill="none" /><path d="M52 62.400 H112" stroke="#F2F6F3" strokeWidth={0.8} />
      <rect x={48} y={82} width={118} height={7} fill={paint("concrete")} /><path d="M48 82.500 H166" stroke="#FFFFFF" strokeWidth={1.200} />
      <Live c={c} as="path" stroke="#9DB1AC" strokeWidth={3.4} f={(u) => ({ d: `M${GX} 44 V${r1(106 - opening(u))}` })} /><Live c={c} as="path" stroke="#33464B" strokeWidth={3.4} strokeDasharray="0.8 1.4" f={(u) => ({ d: `M${GX} 44 V${r1(106 - opening(u))}` })} />
      <Live c={c} f={(u) => ({ transform: put([GX, 100 - opening(u)]) })}><rect x={-5} width={10} height={68} fill={paint("steel")} stroke="#062C38" strokeWidth={0.8} />{[6, 24, 42, 60].map((y) => <g key={y}><rect x={-7.500} y={y} width={15} height={3} fill="#56B2C2" /><rect x={-7.500} y={y + 3} width={15} height={1.400} fill="#062C38" /></g>)}<path d="M-5 66 H5" stroke="#17222A" strokeWidth={4} /></Live>
      {[-13, 8].map((x) => <g key={x}><rect x={GX + x} y={56} width={5} height={112} fill={paint("metal")} stroke="#6E7E78" strokeWidth={0.5} /><path d={Array.from({ length: 9 }, (_, i) => `M${GX + x + 2.5} ${62 + i * 12}h.1`).join("")} stroke="#56686A" strokeWidth={1.600} strokeLinecap="round" /></g>)}
      <rect x={GX - 18} y={54} width={36} height={6} rx={1} fill={paint("concrete")} /><path d={`M${GX - 6} 54 V50 Q${GX} 47 ${GX + 6} 50 V54 Z`} fill="#35515A" />
    </>
  );
}

/** Radar level sensor on a bracket above the lower reach. */
const LevelSensor = () => {
  const paint = usePaint();
  return (
    <>
      <rect x={SEE - 1.8} y={70} width={3.6} height={98} fill={paint("metal")} /><rect x={SEE - 18} y={76} width={18} height={2.600} fill="#B9C7C3" /><Panels q={[[SEE - 11, 68], [SEE + 8, 61], [SEE + 17, 66], [SEE - 2, 73]]} cols={4} rows={2} />
      <path d={`M${SEE - 21} 75 H${SEE - 9} V81 L${SEE - 11} 86 H${SEE - 19} L${SEE - 21} 81 Z`} fill={paint("shell")} stroke="#9DB1AC" strokeWidth={0.5} /><rect x={SEE - 19} y={85} width={8} height={1.800} fill="#12323B" /><circle cx={SEE - 18} cy={78} r={1.100} fill={MINT} />
    </>
  );
};

export function GateScene() {
  const t = useT();
  const CHX = (s: number) => 24 + s * 250;
  const CHY = (v: number) => 284 - v * 42;
  const curve = (f: (s: number) => number, s: number) => line(Array.from({ length: Math.max(2, Math.round(s * 70)) }, (_, i): Pt => [CHX(i / 69), CHY(f(i / 69))]));
  const WHEEL: Pt = [GX, 48];
  const stand = (u: number): Pt => [mix(126, 74, pulse(u, 0.49, 0.56, 0.97, 1)), 82];
  const turning = (u: number) => pulse(u, 0.05, 0.07, 0.12, 0.15);
  return (
    <Scene
      seconds={18} still={0.9}
      label={{
        en: "Example: a gate opened at once by hand sends a surge and the water level swings. A controller that opens it in small steps lets the level settle on target",
        id: "Contoh: pintu air yang dibuka sekaligus dengan tangan menimbulkan lonjakan dan muka air naik turun. Pengendali yang membukanya sedikit demi sedikit membuat muka air tenang pada target",
      }}
      steps={[
        [-0.02, 0.18, { en: "The gate is opened all at once", id: "Pintu dibuka sekaligus" }],
        [0.18, 0.5, { en: "A surge: the level swings", id: "Terjadi lonjakan: muka air naik turun" }],
        [0.5, 1.02, { en: "Small steps: the level settles", id: "Dibuka bertahap: muka air tenang" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <GateBackdrop c={c} />
          <WaterBody c={c} surface={(u) => surfaceY(u, GX)} />
          <GateWorks c={c} />
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.5, 0.54, 0.97, 0.99)) })}>
            <g transform={`translate(${GX + 34} 38)`}><path d="M-18 14 H-11" stroke="#8CA19C" strokeWidth={4} /><Cabinet w={26} h={30} /><path d="M-5 13 l3 -3 3 2 4 -4" stroke={MINT} strokeWidth={1.200} fill="none" /></g>
          </Live>
          <Live c={c} f={(u) => ({ transform: put(stand(u), 0.82) })}><Farmer c={c} arms={false} hat="helmet" swing={stride((u) => stand(u)[0])} /></Live>
          <HandWheel c={c} p={WHEEL} r={15} flat={0.34} turn={(u) => opening(u) * 0.9} />
          {[0, 1].map((k) => <RealArm key={k} c={c} s={0.86} bend={k ? -1 : 1} from={(u) => [stand(u)[0] + 2 + k * 4, stand(u)[1] - 27]} to={(u) => { const a = u * 260 + k * 2.4; const rest: Pt = [stand(u)[0] - 4 + k * 12, 68]; return mixPt(rest, [WHEEL[0] - 9 + 4 * Math.cos(a), WHEEL[1] + 2 + 3 * Math.sin(a)], turning(u)); }} />)}

          {/* Level sensor and target. */}
          <path d={`M${GX + 16} 120 H384`} stroke="#08313A" strokeOpacity={0.6} strokeWidth={4} /><path d={`M${GX + 16} 120 H384`} stroke="#FFD98A" strokeWidth={1.8} strokeDasharray="5 5" /><rect x={340} y={95} width={46} height={17} rx={8.500} fill="#08313A" fillOpacity={0.82} /><text x={363} y={107.500} textAnchor="middle" fontSize={11.5} fontWeight={500} fill="#FFD98A">Target</text>
          <LevelSensor />
          <Live c={c} as="path" stroke={GREEN} strokeWidth={1.6} strokeDasharray="3 3" f={(u) => ({ d: `M${SEE - 15} 86 V${r1(surfaceY(u, SEE - 15))}` })} />
          <Feed c={c} way={(f) => [mix(SEE - 20, GX + 48, f), 74 - 30 * Math.sin(f * Math.PI) - 16 * f]} on={(u) => pulse(u, 0.53, 0.56, 0.96, 0.98)} speed={10} />

          <Panel x={8} y={196} w={384} h={104} />
          <text x={22} y={214} fontSize={12} fontWeight={500} fill="#FFFFFF">{t({ en: "Water level", id: "Muka air" })}</text>
          <path d={`M24 ${CHY(0)} H274`} stroke={LINE} strokeOpacity={0.35} /><path d={`M24 ${CHY(1)} H274`} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.3} strokeDasharray="4 4" /><text x={274} y={297} textAnchor="end" fontSize={10.5} fill={LINE}>{t({ en: "Time", id: "Waktu" })}</text>
          <Live c={c} f={(u) => ({ opacity: fade(1 - ramp(u, 0.97, 0.995)) })}>
            <Live c={c} as="path" fill="none" stroke={DRY} strokeWidth={2.6} strokeLinejoin="round" f={(u) => ({ d: curve(surge, isHand(u) ? hand(u) : 1) })} />
            <Live c={c} as="path" fill="none" stroke={MINT} strokeWidth={3.2} strokeLinejoin="round" f={(u) => ({ d: curve(calm, auto(u)), opacity: isHand(u) ? 0 : 1 })} />
          </Live>
          <g fontSize={12} fill="#FFFFFF"><path d="M290 232 h14" stroke={DRY} strokeWidth={3} strokeLinecap="round" /><text x={311} y={236}>{t({ en: "By hand", id: "Manual" })}</text><path d="M290 256 h14" stroke={MINT} strokeWidth={3} strokeLinecap="round" /><text x={311} y={260}>{t({ en: "Controller", id: "Pengendali" })}</text></g>
        </Real>
      )}
    </Scene>
  );
}

// -------------------------------------------------------------- knowledge

const DITCH: Pt = [140, 158];
const DW = 188;
const HINTS = [
  { at: [36, 42] as Pt, row: 44, share: 0.9, fill: MINT, name: { en: "Farmers' requests", id: "Permintaan petani" } },
  { at: [80, 42] as Pt, row: 72, share: 0.74, fill: "#5CC5CB", name: { en: "State of the river", id: "Kondisi sungai" } },
  { at: [124, 42] as Pt, row: 100, share: 0.38, fill: DRY, name: { en: "Yesterday's rain", id: "Hujan kemarin" } },
];
const Hint = ({ k }: { k: number }) =>
  k === 0 ? <><circle cy={-5} r={4.500} fill="#D9A77C" /><path d="M-8 9 Q-8 0 0 0 Q8 0 8 9 Z" fill="#0B6477" /><path d="M-8 -5.500 H8 M-4.500 -6 Q0 -13 4.500 -6" stroke="#CDBF86" strokeWidth={2} fill="#E9DFB4" strokeLinecap="round" /></>
    : k === 1 ? <path d="M-11 -4 q3.700 -5 7.300 0 t7.300 0 t7.300 0 M-11 3 q3.700 -5 7.300 0 t7.300 0 t7.300 0" stroke="#14919B" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      : <><path d="M-8 1 a5 5 0 0 1 1 -9 a7 7 0 0 1 13 0 a4.700 4.700 0 0 1 1 9 Z" fill="#7F9CA4" /><path d="M-4 5 l-2 5 M1 5 l-2 5 M6 5 l-2 5" stroke="#14919B" strokeWidth={2} strokeLinecap="round" /></>;

const G = 102;
const GATE = { o: DITCH, across: "x", pos: G, a: 20, b: 50, sill: -21, rim: 4 } as const;
const HUB = wheelAt(GATE, 1);

export function OperatorScene() {
  const t = useT();
  const move = (u: number, k: number) => ramp(u, 0.3 + k * 0.07, 0.4 + k * 0.07);
  const gate = (u: number) => pulse(u, 0.14, 0.24, 0.28, 0.34) + pulse(u, 0.78, 0.88, 0.97, 1);
  const first = (u: number): Pt => at(DITCH, mix(93, 22, pulse(u, 0.56, 0.68, 0.97, 1)), 64);
  const second = (u: number): Pt => at(DITCH, mix(176, 129, pulse(u, 0.6, 0.72, 0.97, 1)), 62);
  const gz = (u: number) => 17 * gate(u);
  const spin = (u: number) => gate(u) * 9;
  const holdA = (u: number) => pulse(u, 0.09, 0.13, 0.35, 0.39);
  const holdB = (u: number) => pulse(u, 0.73, 0.77, 0.9, 0.94);
  return (
    <Scene
      seconds={18} still={0.9}
      label={{
        en: "Example: an experienced operator weighs farmers' requests, the river and yesterday's rain. Each factor is measured and put on a dashboard, and a new operator opens the gate with the same insight",
        id: "Contoh: operator berpengalaman menimbang permintaan petani, kondisi sungai, dan hujan kemarin. Tiap faktor diukur dan ditampilkan di dashboard, lalu operator baru membuka pintu air dengan pertimbangan yang sama",
      }}
      steps={[
        [-0.02, 0.3, { en: "An operator decides from experience", id: "Operator memutuskan dari pengalaman" }],
        [0.3, 0.6, { en: "Each factor is measured", id: "Pengaruh tiap faktor diukur" }],
        [0.6, 1.02, { en: "A new operator can use it too", id: "Operator baru dapat memakainya" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <CutCanal c={c} o={DITCH} w={DW} uid={uid} split={G} up={(u) => 0.9 - 0.14 * gate(u)} down={(u) => 0.18 + 0.58 * gate(u)}
            behind={<>{[[20, 8], [58, 6], [134, 7], [168, 9]].map(([x, y], i) => <RealTree key={x} at={at(DITCH, x, y)} s={0.8 + (i % 2) * 0.18} />)}<Gauge p={at(DITCH, 78, 27, -22)} h={30} w={6} /></>}
            gate={<GateLeaf c={c} g={GATE} lift={gz} />}
            over={<Foam c={c} o={DITCH} x={G + 2} y0={26} y1={46} z={(u) => waterZ(0.18 + 0.58 * gate(u))} on={gate} />} />
          <GateFrame g={GATE} where={1} />
          <HandWheel c={c} p={HUB} r={11} turn={spin} />
          <Live c={c} f={(u) => ({ transform: put(first(u), 0.84) })}><Farmer c={c} arms={false} shirt={BLUE} swing={stride((u) => first(u)[0])} /></Live>
          {[0, 1].map((k) => <RealArm key={k} c={c} s={0.84} shirt={BLUE} bend={k ? -1 : 1} from={(u) => [first(u)[0] - 5 + k * 9, first(u)[1] - 27]} to={(u) => mixPt([first(u)[0] - 6 + k * 12, first(u)[1] - 13], [HUB[0] - 8 + 3 * Math.cos(spin(u) * 2 + k * 2), HUB[1] + 1 + 3 * Math.sin(spin(u) * 2 + k * 2)], holdA(u))} />)}
          <Live c={c} f={(u) => ({ transform: put(second(u), 0.84) })}><Farmer c={c} arms={false} shirt={WHITE} hat="helmet" swing={stride((u) => second(u)[0])} /></Live>
          <Live c={c} f={(u) => ({ transform: put([second(u)[0] + 9, second(u)[1] - 19]) })}><path d="M-5.500 -5 L5 -7 L7 4 L-3.500 6.500 Z" fill={INK} stroke="#DDE9E6" strokeWidth={0.8} /><path d="M-3.500 -3.500 L3.800 -5 L5.300 3 L-2.200 4.700 Z" fill="#0E5363" /><path d="M-0.800 3 l-0.600 -3 M1.300 2.500 l-1 -5 M3.300 2 l-0.500 -3" stroke={MINT} strokeWidth={1.300} /></Live>
          <RealArm c={c} s={0.84} shirt={WHITE} from={(u) => [second(u)[0] + 5, second(u)[1] - 27]} to={(u) => [second(u)[0] + 9, second(u)[1] - 14]} bend={-1} />
          <RealArm c={c} s={0.9} shirt={WHITE} from={(u) => [second(u)[0] - 5, second(u)[1] - 27]} to={(u) => mixPt([second(u)[0] - 7, second(u)[1] - 12], [HUB[0] + 6 + 3 * Math.cos(spin(u) * 2), HUB[1] + 2 + 2.5 * Math.sin(spin(u) * 2)], holdB(u))} />

          <Live c={c} f={(u) => ({ opacity: fade(1 - 0.72 * pulse(u, 0.56, 0.6, 0.97, 0.99)) })}>
            <rect x={8} y={12} width={146} height={64} rx={22} fill="#FFFFFF" /><Live c={c} f={(u) => ({ opacity: fade(1 - pulse(u, 0.52, 0.57, 0.97, 0.99)) })}><circle cx={120} cy={88} r={7} fill="#FFFFFF" /><circle cx={134} cy={106} r={4.500} fill="#FFFFFF" /></Live>
          </Live>
          <Panel x={208} y={12} w={184} h={110} />
          <text x={222} y={31} fontSize={12} fontWeight={600} fill="#FFFFFF">{t({ en: "What weighs in", id: "Yang memengaruhi" })}</text>
          {HINTS.map((h, k) => (
            <g key={h.row}>
              <text x={248} y={h.row + 7} fontSize={11.5} fill={LINE}>{t(h.name)}</text><rect x={248} y={h.row + 12} width={130} height={7} rx={3.5} fill="#FFFFFF" fillOpacity={0.15} />
              <Live c={c} as="rect" x={248} y={h.row + 12} height={7} rx={3.5} fill={h.fill} f={(u) => ({ width: r1(130 * h.share * ramp(u, 0.4 + k * 0.07, 0.5 + k * 0.07) * (1 - ramp(u, 0.97, 0.995))) })} />
              <g transform={put(h.at)}><Hint k={k} /></g>
              <Live c={c} f={(u) => { const f = move(u, k) * (1 - ramp(u, 0.97, 0.98)); const p = mixPt(h.at, [229, h.row + 9], f); return { transform: put([p[0], p[1] - 26 * Math.sin(f * Math.PI)], mix(1, 0.8, f)), opacity: f > 0 ? 1 : 0 }; }}><circle r={12.500} fill="#FFFFFF" /><Hint k={k} /></Live>
            </g>
          ))}
          <Feed c={c} way={(f) => [mix(300, at(DITCH, 129, 62)[0] + 10, f), mix(126, at(DITCH, 129, 62)[1] - 30, f)]} on={(u) => pulse(u, 0.66, 0.7, 0.96, 0.98)} speed={10} />
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.87, 0.89, 0.97, 0.99)) })}><Tick x={HUB[0]} y={HUB[1] - 18} /></Live>
        </Real>
      )}
    </Scene>
  );
}
