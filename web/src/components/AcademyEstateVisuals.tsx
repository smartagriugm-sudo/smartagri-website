import { useTransform, motion } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, clamp, DRY, INK, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { Ground, line, mix, mixPt, Panel, pulse, stride, Tick, type Clock } from "./academy-scene";
import { Bunch, Palm, PalmStock, SolarPost } from "./estate-real";
import { Cut, Farmer, fringe, Grain, Plot, Real, RealCloud, rnd, Tufts, usePaint } from "./field-real";
import { Feed, fade, Live, put } from "./research-scene";
import { Vtol, type Pose } from "./vtol-real";
import { RealArm } from "./water-real";


// The estate pictures shared by the academy and the research page: water in
// the soil, a block seen from the air and a fertiliser dose. Example values.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ------------------------------------------------------------------- soil

// Rain wets the surface at once, the root zone later and the deep layer least.
const [L, R, TOP] = [16, 286, 104];
const LAYERS = [
  { y: 104, h: 30, label: "0–10 cm", front: "#6E4E31", side: "#4C3521", tones: ["#4A321E", "#94704A"], base: 0.25, level: (u: number) => 0.25 + 0.7 * (ramp(u, 0.1, 0.26) - ramp(u, 0.34, 0.97)), reach: (u: number) => ramp(u, 0.09, 0.2) },
  { y: 134, h: 82, label: "10–42 cm", front: "#8F5E3A", side: "#633F26", tones: ["#6E4427", "#B98556"], base: 0.36, level: (u: number) => 0.36 + 0.42 * (ramp(u, 0.2, 0.48) - ramp(u, 0.56, 0.98)), reach: (u: number) => ramp(u, 0.19, 0.48) },
  { y: 216, h: 56, label: "42–68 cm", front: "#A4784C", side: "#735230", tones: ["#825B36", "#CDA274"], base: 0.55, level: (u: number) => 0.55 + 0.12 * (ramp(u, 0.47, 0.68) - ramp(u, 0.78, 0.99)), reach: (u: number) => ramp(u, 0.47, 0.7) },
];
/** Oil palm roots: no taproot, but a dense bundle that spreads out from the foot, each with finer side roots. */
const ROOTS = range(30).map((i) => {
  const a = ((i + 0.5) / 30 - 0.5) * 2.75 + (rnd(i + 3) - 0.5) * 0.1;
  const len = 64 + rnd(i + 40) * 52 + Math.abs(a) * 10;
  const pts = range(9).map((k): Pt => { const t = k / 8; const g = a * (1 - t * 0.22); return [107 + Math.sin(a) * 7 + Math.sin(g) * len * t + Math.sin(t * 9 + i) * 2.4 * t, 106 + Math.max(2, Math.cos(g) * len * t * 1.05 + 20 * t * t) + Math.cos(t * 8 + i * 2) * 1.6 * t]; }).filter(([x]) => x > L + 6);
  const side = pts.slice(2).map(([x, y], k) => { const s = k % 2 ? 1 : -1; const q = Math.min(7 + rnd(i * 9 + k) * 11, s < 0 ? x - L - 2 : 99); return `M${r1(x)} ${r1(y)}q${r1(s * q * 0.5)} ${r1(q * 0.15)} ${r1(s * q)} ${r1(q * 0.6)}`; }).join("");
  return { pts, side, w: r1(1.1 + rnd(i + 70) * 1.1), tone: ["#E9D3A6", "#CFAF7D", "#B8925F"][i % 3] };
});
const sideOf = (y: number, h: number): Pt[] => [[R, y], [R + 32, y - 24], [R + 32, y + h - 24], [R, y + h]];
const STONES = range(20).map((i) => ({ x: L + 10 + rnd(i * 4 + 200) * 250, y: 150 + rnd(i * 4 + 201) * 112, r: 1.6 + rnd(i * 4 + 202) * 3.2, t: (i * 37) % 180 })).filter(({ x }) => Math.abs(x - 236) > 12);

export function SoilVisual() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const c = useClock(live, 18, 0.5);
  const rain = (u: number) => pulse(u, 0.05, 0.1, 0.27, 0.33);
  const cloud = (u: number) => pulse(u, 0, 0.07, 0.33, 0.45);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Soil profile under an oil palm: rain wets the surface quickly, the root zone later and the deep layer least. Three sensors on one probe follow the water down",
      id: "Profil tanah di bawah pohon sawit: hujan cepat membasahi permukaan, lalu zona akar, dan paling sedikit mengubah lapisan dalam. Tiga sensor pada satu batang mengikuti turunnya air",
    })}>
      <Real uid={uid}>
        <PalmStock uid={uid} />
        {[[56, 24, 1.5], [196, 20, 1.9]].map(([x, y, s], k) => <Live key={x} c={c} f={(u) => ({ transform: put([x - 26 * (1 - ramp(u, 0, 0.1)) + 30 * ramp(u, 0.3, 0.46) + k, y], s), opacity: fade(cloud(u)) })}><RealCloud dark /></Live>)}
        {LAYERS.map((l, i) => (
          <g key={l.y}>
            <rect x={L} y={l.y} width={R - L} height={l.h} fill={l.front} /><polygon points={poly(sideOf(l.y, l.h))} fill={l.side} />
            <Grain x={L + 1} y={l.y + 1} w={R - L - 2} d={l.h - 2} n={60 + l.h * 2} tones={l.tones} seed={i + 3} />
            <g transform={`matrix(1 -0.75 0 1 ${R} ${l.y})`}><Grain x={1} y={1} w={30} d={l.h - 2} n={14 + Math.round(l.h / 3)} tones={l.tones} seed={i + 9} /></g>
          </g>
        ))}
        {/* One horizon passes into the next without a straight line. */}
        {LAYERS.slice(1).map((l, i) => <path key={l.y} d={`M${L} ${l.y + 1}${range(18).map((k) => `L${L + (k + 1) * 15} ${r1(l.y + (rnd(k + i * 30) - 0.5) * 9)}`).join("")}V${l.y - 3}H${L}Z`} fill={LAYERS[i].front} />)}
        <g transform={`translate(${L} 272)`}><rect width={R - L} height={40} fill="#565B58" /><Cut w={R - L} h={40} seed={4} kind="soil" /><rect width={R - L} height={40} fill="#3B4443" fillOpacity={0.72} /><Grain w={R - L} d={40} n={110} tones={["#2A3131", "#7E8884"]} seed={21} /><path d="M0 12 L34 4 L70 17 L110 5 L152 19 L198 7 L236 18 L270 8 M34 4 L46 40 M110 5 L96 40 M152 19 L166 40 M198 7 L212 40 M70 17 L64 40" fill="none" stroke="#1F2626" strokeWidth={1.4} /><path d="M1 13 L35 5 L71 18 L111 6 L153 20 L199 8 L237 19" fill="none" stroke="#98A39E" strokeOpacity={0.5} strokeWidth={0.8} /></g>
        <polygon points={poly(sideOf(272, 40))} fill="#2A3030" />
        {STONES.map((q) => <g key={`${q.x}`} transform={`translate(${r1(q.x)} ${r1(q.y)}) rotate(${q.t})`}><ellipse rx={r1(q.r * 1.4)} ry={r1(q.r)} fill="#6F6150" /><ellipse cx={-0.5} cy={-0.5} rx={r1(q.r)} ry={r1(q.r * 0.65)} fill="#B3A48B" /></g>)}

        {/* Water moves down: the wet front first, then the moisture left behind. */}
        {LAYERS.map((l, i) => {
          const wet = (u: number) => fade((l.level(u) - l.base) * (i === 2 ? 2.4 : 0.95));
          const foot = (u: number) => l.y + l.h * l.reach(u);
          return (
            <g key={l.y}>
              <Live c={c} as="path" fill="#123A4A" f={(u) => { const y = foot(u); const k = Math.min(1, l.reach(u) * 4) * (1 - ramp(l.reach(u), 0.9, 1)); return { d: `M${L} ${l.y} V${r1(y)}${range(18).map((n) => `L${L + (n + 1) * 15} ${r1(Math.min(l.y + l.h, y + (rnd(n + i * 20) - 0.5) * 16 * k))}`).join("")} V${l.y} Z`, opacity: wet(u) }; }} />
              <Live c={c} as="polygon" fill="#0C2C39" f={(u) => ({ points: poly(sideOf(l.y, l.h * l.reach(u))), opacity: wet(u) })} />
            </g>
          );
        })}
        {range(26).map((i) => { const x = L + 8 + rnd(i + 300) * 256; const from = 0.13 + rnd(i + 340) * 0.14; return <Live key={i} c={c} as="path" d="M0 -3.4 Q2.400 0.300 0 1.800 Q-2.400 0.300 0 -3.400 Z" fill="#8FE3F0" f={(u) => { const f = clamp((u - from) / 0.42); return { transform: put([x + 3 * Math.sin(f * 9 + i), TOP + 3 + 142 * (1 - (1 - f) ** 1.7) * (0.6 + rnd(i + 380) * 0.4)], r1(1.1 - f * 0.45)), opacity: fade(0.85 * Math.min(f * 12, 1) * (1 - ramp(f, 0.55, 1))) }; }} />; })}

        {ROOTS.map((q, i) => <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={q.side} stroke={q.tone} strokeOpacity={0.55} strokeWidth={0.6} /><path d={line(q.pts)} stroke="#3A2414" strokeOpacity={0.45} strokeWidth={q.w + 1} /><path d={line(q.pts)} stroke={q.tone} strokeWidth={q.w} /></g>)}
        {/* Once the root zone is wet, the palm drinks. */}
        {ROOTS.filter((_, i) => i % 4 === 1).map((q, i) => <Live key={i} c={c} as="circle" r={1.7} fill="#C8F6FF" f={(u) => { const f = (u * 9 + i / 8) % 1; const k = (1 - f) * (q.pts.length - 1); const a = Math.floor(k); const [cx, cy] = mixPt(q.pts[a], q.pts[Math.min(a + 1, q.pts.length - 1)], k - a); return { cx: r1(cx), cy: r1(cy), opacity: fade(pulse(u, 0.38, 0.46, 0.8, 0.9) * Math.min(f, 1 - f) * 6) }; }} />)}
        <path d="M93 106 Q96 118 107 120 Q118 118 121 106 Z" fill="#5A3E28" />

        <polygon points={poly([[L, TOP], [R, TOP], [R + 32, 80], [L + 32, 80]])} fill="#6B8A45" />
        <g transform={`matrix(1 0 1.333 -1 ${L} ${TOP})`}><Grain x={2} y={1} w={266} d={22} n={150} tones={["#4F6E34", "#93B562", "#B9D07F"]} seed={14} /></g>
        <ellipse cx={109} cy={95} rx={44} ry={7.5} fill="#8A6A45" fillOpacity={0.8} />
        {range(46).map((i) => { const x = L + 3 + i * 5.9; return <path key={i} d={`M${r1(x)} ${TOP + 1}q-1 -4 ${r1(-2.5 - rnd(i))} ${r1(-5 - rnd(i + 8) * 3)}M${r1(x)} ${TOP + 1}q0.500 -5 ${r1(rnd(i + 2) * 2)} ${r1(-7 - rnd(i + 5) * 4)}M${r1(x)} ${TOP + 1}q1.500 -3 ${r1(3 + rnd(i + 3))} ${r1(-5 - rnd(i + 6) * 2)}`} stroke={["#5F8A3E", "#8DBB59", "#A9CF70"][i % 3]} strokeWidth={1.1} strokeLinecap="round" fill="none" />; })}
        <Palm uid={uid} p={[107, 98]} s={1.95} i={2} />

        {/* Probe: one tube with a steel collar at every depth that is measured. */}
        <rect x={232.500} y={92} width={7} height={162} rx={3} fill="#1B2A2C" fillOpacity={0.5} /><rect x={233} y={90} width={6} height={162} rx={2.500} fill="#EDF3F1" /><rect x={236.600} y={90} width={2.400} height={160} rx={1.200} fill="#8FA6A1" />
        <path d="M233.300 252 h5.400 l-2.700 7 Z" fill="#6E8580" /><SolarPost p={[236, 96]} h={50} s={1.25} />
        {range(34).map((i) => <Live key={i} c={c} as="path" stroke="#CDEFF6" strokeWidth={r1(0.9 + rnd(i) * 0.9)} strokeLinecap="round" f={(u) => { const f = (u * 26 + rnd(i + 500)) % 1; const x = 24 + rnd(i + 540) * 276; return { d: `M${r1(x - f * 12)} ${r1(32 + f * (54 + rnd(i + 580) * 14))}l-1.800 9`, opacity: fade(rain(u) * Math.min(f * 8, (1 - f) * 8, 0.9)) }; }} />)}
        {range(14).map((i) => <Live key={i} c={c} as="ellipse" fill="none" stroke="#DDF7FB" strokeWidth={0.9} f={(u) => { const f = (u * 30 + rnd(i + 620)) % 1; return { cx: r1(34 + rnd(i + 640) * 250), cy: r1(84 + rnd(i + 660) * 16), rx: r1(1 + f * 6), ry: r1(0.5 + f * 2), opacity: fade(rain(u) * (1 - f) * 0.8) }; }} />)}

        {LAYERS.map((l, i) => {
          const y = l.y + l.h / 2;
          const tone = (u: number) => (l.level(u) < 0.42 ? DRY : MINT);
          return (
            <g key={l.label}>
              {[0, 0.5].map((k) => <Live key={k} c={c} as="ellipse" cx={236} cy={y} fill="none" stroke={MINT} strokeWidth={1.3} f={(u) => { const f = (u * 9 + k + i * 0.2) % 1; return { rx: r1(7 + f * 16), ry: r1(4 + f * 9), opacity: fade(0.75 * (1 - f)) }; }} />)}
              <rect x={231} y={y - 6} width={10} height={12} rx={2} fill="#33464A" /><rect x={231} y={y - 4} width={10} height={2} fill="#DDE8E4" /><rect x={231} y={y + 2} width={10} height={2} fill="#DDE8E4" /><Live c={c} as="circle" cx={236} cy={y} r={2} f={(u) => ({ fill: tone(u) })} />
              <text x={328} y={y - 5} fontSize={13} fontWeight={500} fill="#FFFFFF">{l.label}</text><rect x={328} y={y + 3} width={62} height={7} rx={3.500} fill="#FFFFFF" fillOpacity={0.16} />
              <Live c={c} as="rect" x={328} y={y + 3} height={7} rx={3.500} f={(u) => ({ width: r1(62 * l.level(u)), fill: tone(u) })} />
            </g>
          );
        })}
        <text x={328} y={289} fontSize={13} fill={LINE}>{t({ en: "Hard", id: "Lapisan" })}</text><text x={328} y={305} fontSize={13} fill={LINE}>{t({ en: "layer", id: "keras" })}</text>
      </Real>
    </svg>
  );
}

// ---------------------------------------------------------------- imagery

const [COLS, LINES, CELL] = [10, 8, 21];
const [BW, BD] = [COLS * CELL, LINES * CELL];
const BLOCK: Pt = [186, 124];
const RAMP = ["#E3A63B", "#D8CB55", "#8CC765", "#3FB67E", "#1F8F6B"];
/** How green the block is at a point, in cells: one spot is under stress. */
const green = (c: number, l: number) => clamp(0.3 * Math.hypot(c - 7.1, (l - 4.9) * 1.1) + 0.05 + 0.1 * Math.sin(c * 2.3 + l * 1.7), 0, 0.99 - 0.13 * (1 + Math.sin(c * 1.4 - l)));
const tint = (v: number) => RAMP[Math.min(4, Math.floor(v * 5))];
const CELLS = range(COLS * LINES).map((i) => ({ c: i % COLS, l: Math.floor(i / COLS) }));
const FLY = 88;
/** Two passes with a turn in between, then the aircraft leaves. */
const passAt = (u: number): Pose => {
  const a = clamp((u - 0.03) / 0.2);
  const b = clamp((u - 0.23) / 0.07);
  const d = clamp((u - 0.3) / 0.26);
  const turn = (0.4 * ramp(b, 0, 1) + 0.6 * b) * Math.PI;
  const x = mix(-34, BW + 20, a) + 24 * Math.sin(turn) - d * (BW + 110);
  return { p: [x, BD / 2 - (BD / 4) * Math.cos(turn), FLY], heading: turn, cruise: 1 };
};
/** The moment a cell has been photographed. */
const shotAt = (c: number, l: number) => { const x = (c + 0.5) * CELL; return l < LINES / 2 ? 0.03 + (0.2 * (x + 34)) / (BW + 54) : 0.3 + (0.26 * (BW + 20 - x)) / (BW + 110); };
const LANE = 5 * CELL;

/** The same block as three cameras see it: the finer the pixel, the clearer the spot. */
function Views({ c }: { c: Clock }) {
  const t = useT();
  const views = [{ name: "Drone", n: [16, 12] }, { name: "WorldView-2", n: [8, 6] }, { name: "Sentinel-2", n: [4, 3] }];
  return (
    <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.55, 0.6, 0.965, 0.985)), transform: put([0, -10 * (1 - ramp(u, 0.55, 0.61))]) })}>
      <Panel x={8} y={8} w={214} h={66} />
      {views.map(({ name, n: [a, b] }, k) => (
        <g key={name} transform={`translate(${18 + k * 68} 17)`}>
          {range(a * b).map((i) => { const [x, y] = [i % a, Math.floor(i / a)]; const v = green(((x + 0.5) / a) * COLS, ((y + 0.5) / b) * LINES); return <Live key={i} c={c} as="rect" x={r1((x * 56) / a)} y={r1((y * 36) / b)} width={r1(56 / a + 0.2)} height={r1(36 / b + 0.2)} fill={tint(k === 2 ? v * 0.9 + 0.08 : v)} f={(u) => ({ opacity: u > 0.57 + k * 0.03 + (i / (a * b)) * 0.04 && u < 0.99 ? 1 : 0.15 })} />; })}
          <rect width={56} height={36} fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.8} /><text x={28} y={49} textAnchor="middle" fontSize={10} fill={LINE}>{k ? name : t({ en: "Drone", id: "Drone" })}</text>
        </g>
      ))}
    </Live>
  );
}

export function ImageryVisual() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 20, 0.9);
  const craft = Vtol({ clock, o: BLOCK, pose: passAt, spin: (u) => u * 900 });
  const aloft = (u: number) => fade(pulse(u, 0.02, 0.05, 0.5, 0.55));
  const weak = at(BLOCK, 7.1 * CELL, 4.9 * CELL);
  const found = (u: number) => pulse(u, 0.66, 0.72, 0.965, 0.985);
  // Somebody walks in along a lane from the near edge to look at the marked spot.
  const walk = (u: number): Pt => at(BLOCK, mix(BW + 4, 7.6 * CELL, ramp(u, 0.74, 0.86)), LANE);
  const seeing = (u: number) => (u > 0.05 && u < 0.23) || (u > 0.3 && u < 0.54);
  const palms = (from: number, to: number) => CELLS.filter((q) => q.l >= from && q.l < to).sort((a, b) => a.c + a.l - b.c - b.l).map((q) => <Palm key={`${q.c}-${q.l}`} uid={uid} p={at(BLOCK, (q.c + 0.3 + (q.l % 2) * 0.4) * CELL, (q.l + 0.5) * CELL)} s={r1((0.31 + 0.06 * green(q.c, q.l) + rnd(q.c + q.l * 20) * 0.04) * 100) / 100} i={q.c * 3 + q.l} sway={false} kind={green(q.c + 0.5, q.l + 0.5) < 0.42 ? "weak" : "healthy"} />);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: a VTOL aircraft photographs an oil palm block in two passes and the ground takes the colour of its vegetation index. Together with weather data and satellite images, one weak zone is marked and a worker checks it on site",
      id: "Contoh: pesawat VTOL memotret blok sawit dalam dua lintasan dan tanahnya diwarnai menurut indeks vegetasi. Bersama data cuaca dan citra satelit, satu zona lemah ditandai lalu petugas mengeceknya di lapangan",
    })}>
      <Real uid={uid}>
        <PalmStock uid={uid} />
        <Plot o={at(BLOCK, -8, -8)} w={BW + 16} d={BD + 16} h={14} top="#6F8246" tones={["#54672F", "#8FA35A", "#B2BF78", "#43552A"]} />
        <Ground o={BLOCK}>
          {range(LINES + 1).map((l) => <path key={l} d={`M0 ${l * CELL} H${BW}`} stroke="#B39362" strokeOpacity={l === 5 ? 0.9 : 0.32} strokeWidth={l === 5 ? 5 : 2.5} />)}
          {CELLS.map((q) => { const a = shotAt(q.c, q.l); return <Live key={`${q.c}-${q.l}`} c={clock} as="rect" x={q.c * CELL + 0.4} y={q.l * CELL + 0.4} width={CELL - 0.8} height={CELL - 0.8} f={(u) => ({ fill: u > a && u < a + 0.014 ? "#E9FFF6" : tint(green(q.c + 0.5, q.l + 0.5)), opacity: fade(0.94 * pulse(u, a, a + 0.02, 0.965, 0.99)) })} />; })}
        </Ground>
        <Tufts o={at(BLOCK, -8, -8)} spots={fringe(BW + 16, BD + 16, 40, 12)} />
        <Live c={clock} f={(u) => ({ opacity: aloft(u) })}>{craft.shade}</Live>
        {palms(0, 5)}
        <Live c={clock} f={(u) => ({ opacity: fade(found(u)) })}>
          {[0, 0.5].map((k) => <Live key={k} c={clock} as="ellipse" cx={weak[0]} cy={weak[1]} fill="none" stroke="#FFFFFF" strokeWidth={1.5} f={(u) => { const f = (u * 7 + k) % 1; return { rx: r1(8 + f * 44), ry: r1(4 + f * 24), opacity: fade(0.7 * (1 - f)) }; }} />)}
          <ellipse cx={weak[0]} cy={weak[1]} rx={42} ry={23} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="6 5" />
        </Live>
        <Live c={clock} f={(u) => ({ transform: put(walk(u), 0.72), opacity: fade(pulse(u, 0.735, 0.755, 0.965, 0.985)) })}>
          <Farmer c={clock} swing={stride((u) => walk(u)[0] * 1.4)} arms={false} hat="helmet" />
          <RealArm c={clock} from={() => [5.5, -32]} to={(u) => mixPt([8, -15], [3, -24], ramp(u, 0.85, 0.88))} bend={-1} />
          <RealArm c={clock} from={() => [-6, -32]} to={(u) => mixPt([-9, -15], [-20, -34 + 2 * Math.sin(u * 190)], ramp(u, 0.86, 0.9))} />
          <Live c={clock} f={(u) => ({ opacity: fade(ramp(u, 0.85, 0.88)) })}><rect x={-4} y={-31} width={11} height={8} rx={1.2} fill={INK} stroke="#DDE8E4" strokeWidth={0.8} /><path d="M-2 -25 h3 v-3 M2 -25 v-4 M4.500 -25 v-2" stroke={MINT} strokeWidth={1.1} /></Live>
        </Live>
        {palms(5, LINES)}
        <Live c={clock} f={(u) => ({ opacity: aloft(u) })}>
          {/* What the camera sees right now: one strip under the aircraft. */}
          <Live c={clock} as="polygon" fill="#D6FFF0" fillOpacity={0.2} f={(u) => { const { p: [x, y, z] } = passAt(u); return { points: poly([at(BLOCK, x, y, z - 3), at(BLOCK, x, y - BD / 4, 2), at(BLOCK, x, y + BD / 4, 2)]), opacity: seeing(u) && x > 0 && x < BW ? 1 : 0 }; }} />
          <Live c={clock} as="path" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" f={(u) => { const { p: [x, y] } = passAt(u); return { d: line([at(BLOCK, x, y - BD / 4, 2), at(BLOCK, x, y + BD / 4, 2)]), opacity: seeing(u) && x > 0 && x < BW ? 0.9 : 0 }; }} />
          {craft.craft}
        </Live>

        <Views c={clock} />
        {/* Weather joins the image before a zone is called weak. */}
        <Live c={clock} f={(u) => ({ opacity: fade(0.35 + 0.65 * pulse(u, 0.55, 0.6, 0.965, 0.985)) })}>
          <Panel x={270} y={8} w={122} h={62} /><circle cx={292} cy={31} r={7} fill={DRY} /><path d="M292 20 v-3 M292 42 v3 M281 31 h-2 M284 23 l-2 -2 M300 23 l2 -2" stroke={DRY} strokeWidth={1.8} strokeLinecap="round" />
          <text x={310} y={29} fontSize={11.5} fontWeight={600} fill="#FFFFFF">{t({ en: "Weather", id: "Cuaca" })}</text><text x={310} y={44} fontSize={11} fill={LINE}>{t({ en: "Hot, dry", id: "Panas, kering" })}</text><text x={310} y={58} fontSize={10} fill={LINE} fillOpacity={0.8}>{t({ en: "Example", id: "Contoh" })}</text>
        </Live>
        <Feed c={clock} way={(f) => [mix(330, weak[0] + 12, f) + 18 * Math.sin(f * Math.PI), mix(74, weak[1] - 84, f)]} on={(u) => pulse(u, 0.58, 0.61, 0.72, 0.75)} speed={14} />
        <Live c={clock} f={(u) => ({ opacity: fade(found(u)), transform: put([0, -14 * (1 - ramp(u, 0.66, 0.72))]) })}>
          <path d={`M${weak[0]} ${weak[1] - 46} V${weak[1] - 62}`} stroke="#FFFFFF" strokeWidth={1.6} /><rect x={weak[0] - 62} y={weak[1] - 90} width={124} height={29} rx={14.5} fill="#FFFFFF" /><text x={weak[0]} y={weak[1] - 71} textAnchor="middle" fontSize={13.5} fontWeight={600} fill={INK}>{t({ en: "Check on site", id: "Cek di lapangan" })}</text>
        </Live>
        <g fontSize={12} fill={LINE}>{RAMP.map((tone, i) => <rect key={tone} x={12 + i * 20} y={304} width={20} height={8} fill={tone} />)}<text x={12} y={326}>{t({ en: "Weak", id: "Lemah" })}</text><text x={112} y={326} textAnchor="end">{t({ en: "Strong", id: "Baik" })}</text></g>
      </Real>
    </svg>
  );
}

// --------------------------------------------------------------- decision

const bend = (a: Pt, b: Pt, c: Pt, d: Pt) => (f: number): Pt => { const g = 1 - f; return [0, 1].map((k) => g ** 3 * a[k] + 3 * g * g * f * b[k] + 3 * g * f * f * c[k] + f ** 3 * d[k]) as Pt; };
const WAYS = [bend([118, 60], [146, 60], [140, 134], [158, 138]), bend([118, 164], [132, 164], [144, 158], [158, 158]), bend([118, 268], [150, 268], [140, 184], [158, 178]), bend([247, 140], [262, 130], [256, 90], [272, 88]), bend([331, 148], [331, 156], [331, 162], [331, 172])];
const NODES: Pt[][] = [[[170, 132], [170, 148], [170, 164]], [[190, 128], [190, 142], [190, 156], [190, 170]], [[210, 138], [210, 158]], [[230, 148]]];
/** Suggested by the model, and what the agronomist makes of it. */
const DOSES: [string, number, number][] = [["N", 0.7, 0.7], ["P", 0.42, 0.42], ["K", 0.74, 0.9], ["Mg", 0.35, 0.35], ["Ca", 0.5, 0.5], ["B", 0.2, 0.2]];
const thinks = (u: number) => pulse(u, 0.2, 0.26, 0.5, 0.56);
const signed = (u: number) => pulse(u, 0.68, 0.71, 0.965, 0.99);

function LeafAndSoil() {
  const paint = usePaint();
  return (
    <>
      <path d="M8 17 Q34 8 60 -11" stroke="#8FA352" strokeWidth={1.8} fill="none" />
      {range(11).map((i) => { const f = i / 10; const [x, y] = [12 + f * 44, 15.5 - f * 23 - f * (1 - f) * -6]; const l = 11 * Math.sin(Math.PI * (0.25 + f * 0.6)) + 3; return <g key={i} fill={["#4FA548", "#3C8A3E", "#68BA55"][i % 3]}><path d={`M${r1(x)} ${r1(y)}q${r1(l * 0.35)} ${r1(-l * 0.75)} ${r1(l * 0.85)} ${r1(-l)}q${r1(-l * 0.1)} ${r1(l * 0.65)} ${r1(-l * 0.85)} ${r1(l)}Z`} /><path d={`M${r1(x)} ${r1(y)}q${r1(l * 0.75)} ${r1(0)} ${r1(l)} ${r1(l * 0.55)}q${r1(-l * 0.65)} ${r1(0)} ${r1(-l)} ${r1(-l * 0.55)}Z`} /></g>; })}
      <g transform="translate(76 -12)"><rect width={13} height={31} rx={2} fill="#6B4527" /><Grain x={1} y={1} w={11} d={10} n={12} tones={["#3F2815", "#8E6540"]} seed={2} /><rect y={12} width={13} height={19} rx={2} fill="#A56F43" /><Grain x={1} y={13} w={11} d={17} n={16} tones={["#7B4D2A", "#D3A070"]} seed={3} /><rect x={-1.5} y={-3} width={16} height={37} rx={3} fill="#DDF3F2" fillOpacity={0.24} stroke="#E8F7F3" strokeWidth={0.9} /><path d="M1 0 V30" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.4} /><rect x={-2.5} y={-6} width={18} height={5} rx={1.5} fill={paint("metal")} /></g>
    </>
  );
}
function RainGauge({ c }: { c: Clock }) {
  const level = (u: number) => 3 + 15 * (ramp(u, 0.02, 0.5) - ramp(u, 0.94, 0.995));
  return (
    <>
      {[0, 1].map((k) => <g key={k}>{[0.35, 0.6, 0.45, 0.85, 0.7].map((h, i) => <rect key={i} x={2 + i * 7 + k * 0} y={r1(18 - h * 26)} width={4.6} height={r1(h * 26)} rx={1} fill={k ? "#7FE3EE" : "#29A9B8"} fillOpacity={k ? 0.35 : 1} transform={k ? "scale(0.999)" : undefined} />)}</g>)}
      <g transform="translate(64 0)">
        <Live c={c} as="rect" x={-7} width={14} fill="#39B9CC" f={(u) => ({ y: r1(18 - level(u)), height: r1(level(u)) })} /><Live c={c} as="ellipse" rx={7} ry={1.6} fill="#A5EAF2" f={(u) => ({ cy: r1(18 - level(u)), cx: 0 })} />
        <path d="M-8 -6 V19 H8 V-6" fill="#DDF3F2" fillOpacity={0.2} stroke="#E8F7F3" strokeWidth={1.2} /><path d="M-8 14 h4 M-8 9 h3 M-8 4 h4 M-8 -1 h3" stroke="#FFFFFF" strokeWidth={0.8} /><path d="M-12 -14 H12 L3 -6 H-3 Z" fill="#DCE8E5" /><path d="M3 -14 H12 L3 -6 H0 Z" fill="#8FA6A1" /><ellipse cy={-14} rx={12} ry={2.2} fill="#5E7A76" />
        {range(7).map((i) => <Live key={i} c={c} as="path" stroke="#BDEFF6" strokeWidth={1.2} strokeLinecap="round" f={(u) => { const f = (u * 22 + rnd(i + 900)) % 1; return { d: `M${-9 + i * 3} ${r1(-27 + f * 12)}v4`, opacity: fade(pulse(u, 0.02, 0.05, 0.42, 0.5) * Math.min(f * 6, (1 - f) * 6)) }; }} />)}
      </g>
    </>
  );
}

export function DecisionVisual() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const c = useClock(live, 16, 0.85);
  const glow = (i: number, j: number) => (u: number) => { const f = (u * 12 - i * 0.16 - j * 0.05 + 4) % 1; return thinks(u) * Math.max(0, 1 - Math.abs(f - 0.3) * 5); };
  const inputs = [
    { y: 28, text: t({ en: "Leaf & soil", id: "Daun & tanah" }), art: <LeafAndSoil /> },
    { y: 132, text: t({ en: "Rainfall", id: "Curah hujan" }), art: <RainGauge c={c} /> },
    { y: 236, text: t({ en: "Yield", id: "Produksi" }), art: <g transform="translate(47 2) scale(1.22 1.2)"><Bunch /></g> },
  ];
  const pen = (u: number): Pt => mixPt([322, 100], [318 + 5 * Math.sin(u * 130), 97 + 2 * Math.cos(u * 170)], pulse(u, 0.57, 0.6, 0.68, 0.71));
  const learnt = useTransform(c, (u) => line(range(24).map((i): Pt => [164 + i * 3.1, 196 - 14 * (1 - Math.exp(-i / 6)) - 1.5 * Math.sin(i * 1.7) * Math.exp(-i / 8)]).slice(0, 2 + Math.round(22 * ramp(u, 0.2, 0.5) * (1 - ramp(u, 0.965, 0.99))))));
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Estate records on leaves, soil, rainfall and yield go into a model. An agronomist checks its suggestion and changes it where needed before it becomes a dose of six nutrients",
      id: "Catatan kebun tentang daun, tanah, curah hujan, dan produksi menjadi masukan model. Agronom memeriksa sarannya dan mengubah bila perlu sebelum menjadi dosis enam unsur hara",
    })}>
      <Real uid={uid}>
        {WAYS.map((way, i) => <path key={i} d={line(range(17).map((k) => way(k / 16)))} fill="none" stroke={MINT} strokeOpacity={0.4} strokeWidth={1.8} />)}
        {WAYS.flatMap((way, i) => range(3).map((k) => { const [a, z] = [[0.02, 0.32], [0.02, 0.32], [0.02, 0.32], [0.48, 0.58], [0.5, 0.6]][i]; return <Live key={`${i}${k}`} c={c} as="circle" r={3.2} fill={i > 2 ? "#FFFFFF" : MINT} f={(u) => { const f = ((u * (i > 2 ? 24 : 14) + k / 3 + i * 0.13) % 1) ** 1; const [cx, cy] = way(f); return { cx: r1(cx), cy: r1(cy), opacity: fade(pulse(u, a, a + 0.03, z - 0.03, z) * Math.min(f, 1 - f) * 8) }; }} />; }))}

        {inputs.map((x) => (
          <g key={x.text}>
            <rect x={10} y={x.y + 5} width={108} height={66} rx={14} fill="#021A20" fillOpacity={0.5} /><rect x={10} y={x.y} width={108} height={66} rx={14} fill="#0F5563" stroke={LINE} strokeOpacity={0.25} /><rect x={10} y={x.y} width={108} height={66} rx={14} fill={`url(#lit${uid})`} />
            <g transform={`translate(17 ${x.y + 20})`}>{x.art}</g><text x={64} y={x.y + 58} textAnchor="middle" fontSize={13} fontWeight={500} fill="#FFFFFF">{x.text}</text>
          </g>
        ))}

        {/* The model runs on a computer: layers light up one after another, then the error curve flattens. */}
        <ellipse cx={203} cy={238} rx={46} ry={8} fill="#01090C" fillOpacity={0.45} /><path d="M193 208 H213 L217 232 H189 Z" fill={`url(#metal${uid})`} /><path d="M172 234 Q203 226 234 234 Q234 239 203 239 Q172 239 172 234 Z" fill="#C7D5D1" /><path d="M172 235 Q203 240 234 235 Q233 240 203 240.500 Q173 240 172 235 Z" fill="#7C918C" />
        <rect x={156} y={112} width={94} height={100} rx={7} fill="#DDE7E4" /><path d="M243 112 a7 7 0 0 1 7 7 V205 a7 7 0 0 1 -7 7 H238 V112 Z" fill="#93A8A3" /><rect x={159.500} y={115.500} width={87} height={87} rx={3.500} fill="#06222B" /><circle cx={203} cy={207.500} r={1.600} fill={MINT} />
        {NODES.slice(0, -1).flatMap((col, i) => col.flatMap((a) => NODES[i + 1].map((b) => <path key={`${a}${b}`} d={line([a, b])} stroke="#6FC6C9" strokeOpacity={0.4} strokeWidth={0.8} />)))}
        {NODES.map((col, i) => col.map((n, j) => <g key={`${i}${j}`}><circle cx={n[0]} cy={n[1]} r={3.8} fill="#1F7F8A" stroke="#8FDDE0" strokeWidth={0.8} /><Live c={c} as="circle" cx={n[0]} cy={n[1]} r={3.800} fill="#B9FFDA" f={(u) => ({ opacity: fade(glow(i, j)(u)) })} /></g>))}
        <path d="M164 199 H240" stroke="#6FC6C9" strokeOpacity={0.5} strokeWidth={0.8} /><motion.path d={learnt} stroke={MINT} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <path d="M159.500 119 a3.500 3.500 0 0 1 3.500 -3.500 H206 L178 202.500 H159.500 Z" fill="#FFFFFF" fillOpacity={0.05} /><text x={203} y={258} textAnchor="middle" fontSize={14} fontWeight={600} fill="#FFFFFF">Model</text>

        {/* A person decides. */}
        <rect x={272} y={33} width={118} height={116} rx={16} fill="#021A20" fillOpacity={0.5} /><rect x={272} y={28} width={118} height={116} rx={16} fill="#EAF4F1" />
        <clipPath id={`desk${uid}`}><rect x={272} y={28} width={118} height={78} rx={16} /></clipPath>
        <g clipPath={`url(#desk${uid})`}>
          <g transform="translate(337 130) scale(1.9)"><Farmer c={c} arms={false} hat="helmet" /></g>
          <rect x={272} y={98} width={118} height={10} fill={`url(#wood${uid})`} />
          <g transform="translate(313 97) rotate(-7)"><path d="M-15 3 L-10 -9 H16 L19 3 Z" fill="#1F3138" /><path d="M-12.500 1.500 L-8.500 -7.500 H14.500 L17 1.500 Z" fill="#F7FBF9" /><path d="M-7 -5 h9 M-8 -2.500 h12 M-9 0 h8" stroke="#0B6477" strokeWidth={1} /></g>
          <RealArm c={c} s={1.9} from={() => [349, 69]} to={() => [334, 97]} bend={1} />
          <RealArm c={c} s={1.9} from={() => [325, 69]} to={(u) => [pen(u)[0] + 2, pen(u)[1] - 3]} bend={1} />
          <Live c={c} as="path" stroke="#14252B" strokeWidth={2} strokeLinecap="round" f={(u) => { const [x, y] = pen(u); return { d: `M${r1(x - 2)} ${r1(y)}l7 -12` }; }} />
        </g>
        <text x={331} y={122} textAnchor="middle" fontSize={13} fontWeight={600} fill={INK}>{t({ en: "Agronomist", id: "Agronom" })}</text><text x={331} y={137} textAnchor="middle" fontSize={12} fill="#0B6477">{t({ en: "checks first", id: "memeriksa dulu" })}</text>
        <Live c={c} f={(u) => ({ opacity: fade(signed(u)), transform: put([376, 42], 0.5 + 0.5 * signed(u) + 0.25 * pulse(u, 0.68, 0.7, 0.71, 0.74)) })}><Tick x={0} y={0} r={11} /></Live>

        <rect x={272} y={177} width={118} height={130} rx={16} fill="#021A20" fillOpacity={0.5} /><rect x={272} y={172} width={118} height={130} rx={16} fill={MINT} /><text x={331} y={191} textAnchor="middle" fontSize={13} fontWeight={600} fill="#0B2A22">{t({ en: "Dose per block", id: "Dosis per blok" })}</text>
        {DOSES.map(([n, v, w], i) => (
          <g key={n}>
            <text x={284} y={211 + i * 16} fontSize={12} fontWeight={500} fill="#0B2A22">{n}</text><rect x={306} y={202.500 + i * 16} width={72} height={9} rx={4.500} fill="#0B6477" fillOpacity={0.18} />
<Live c={c} as="rect" x={306.600} y={203.100 + i * 16} height={7.800} rx={3.900} fill="#FFFFFF" fillOpacity={0.35} stroke="#0B6477" strokeWidth={1.200} strokeDasharray="3 2" f={(u) => ({ width: r1(71 * (v + (w - v) * ramp(u, 0.61, 0.66))), opacity: fade(pulse(u, 0.55, 0.58, 0.965, 0.99)) })} />
            <Live c={c} as="rect" x={306} y={202.500 + i * 16} height={9} rx={4.500} fill="#0B6477" f={(u) => ({ width: r1(72 * w * ramp(u, 0.72 + i * 0.012, 0.8 + i * 0.012) * (1 - ramp(u, 0.965, 0.99))) })} />
          </g>
        ))}
      </Real>
    </svg>
  );
}
