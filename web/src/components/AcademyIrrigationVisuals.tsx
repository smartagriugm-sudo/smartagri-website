import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { along, at, clamp, INK, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { Ground, line, mix, mixPt, Panel, pulse, SKIN, stride, Tick, useNumber, type Clock } from "./academy-scene";
import { Farmer, fringe, Grown, Plot, Real, RealTree, Tufts } from "./field-real";
import { Live, put } from "./research-scene";
import { Foam, GateFrame, GateLeaf, HandWheel, Paddy, RealArm, Stream, wheelAt } from "./water-real";


// --------------------------------------------------------------- operation

// Report, check, decision, gate, water: one round of the clock. The worker
// reports from field B, walks to the gate and opens it once it is approved.
const FIELD: Pt = [160, 142];
const F = (x: number, y: number, z = 0) => at(FIELD, x, y, z);
const GATE_X = 162;
const out = (u: number) => 1 - ramp(u, 0.965, 0.995);
const walk = (u: number) => mix(82, 141, ramp(u, 0.2, 0.44)) - 59 * ramp(u, 0.9, 0.99);
const onBank = (u: number) => F(walk(u), 41);
const GATE_A = { o: FIELD, across: "y", pos: 40, a: 46, b: 68, h: 30, rim: 15 } as const;
const GATE_B = { ...GATE_A, a: GATE_X - 11, b: GATE_X + 11 };
const HUB = wheelAt(GATE_B);
const fade01 = (v: number) => r1(clamp(v) * 10) / 10;
const spin = (u: number) => 540 * ramp(u, 0.64, 0.76);
const START = F(82, 41);
const UP = along([START[0] - 8, START[1] - 34], [START[0] - 14, 124], [72, 158], [63, 126]);
const DOWN = along([335, 126], [335, 152], [HUB[0] + 22, 146], [HUB[0], HUB[1] - 8]);
const track = (c: { xs: number[]; ys: number[] }) => line(c.xs.map((x, i): Pt => [x, c.ys[i]]));
const on = (c: { xs: number[]; ys: number[] }, f: number): Pt => {
  const p = clamp(f) * (c.xs.length - 1);
  const i = Math.min(c.xs.length - 2, Math.floor(p));
  return mixPt([c.xs[i], c.ys[i]], [c.xs[i + 1], c.ys[i + 1]], p - i);
};

function Message({ clock, path, a, z }: { clock: Clock; path: (f: number) => Pt; a: number; z: number }) {
  const f = (u: number) => ramp(u, a, z);
  const x = useTransform(clock, (u) => path(f(u))[0]);
  const y = useTransform(clock, (u) => path(f(u))[1]);
  const opacity = useTransform(clock, (u) => pulse(u, a - 0.01, a + 0.01, z - 0.005, z + 0.015));
  return (
    <motion.g style={{ x, y, opacity }}>
      <circle r={9} fill={MINT} fillOpacity={0.3} /><circle r={5} fill="#FFFFFF" stroke={MINT} strokeWidth={2.200} />
    </motion.g>
  );
}

const flood = (u: number) => ramp(u, 0.69, 0.88) * out(u);

/** One row of field B: it greens up when the water has reached it. */
function Row({ clock, y }: { clock: Clock; y: number }) {
  const green = (u: number) => ramp(u, 0.72 + (y - 58) / 480, 0.8 + (y - 58) / 480) * out(u);
  const hills = (kind: "paddy" | "wilt") => [12, 30, 48, 66, 84].map((x) => <Grown key={x} kind={kind} p={F(115 + x + (y % 4 ? 4 : 0), y, 2)} s={1.05} i={x + y} />);
  return <><Live c={clock} f={(u) => ({ opacity: 1 - green(u) })}>{hills("wilt")}</Live><Live c={clock} f={(u) => ({ opacity: green(u) })}>{hills("paddy")}</Live></>;
}

export function OperationVisual() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 14, 0.93);
  const rows = [0, 1, 2].map((k) => useTransform(clock, (u) => ramp(u, 0.17 + k * 0.045, 0.2 + k * 0.045) * out(u)));
  const share = useTransform(clock, (u) => 14 + 46 * ramp(u, 0.38, 0.47) * out(u));
  const other = useTransform(clock, (u) => 66 - 20 * ramp(u, 0.38, 0.47) * out(u));
  const agreed = useTransform(clock, (u) => ramp(u, 0.54, 0.57) * out(u));
  const pop = useTransform(clock, (u) => ramp(u, 0.54, 0.57) + 0.12 * pulse(u, 0.55, 0.57, 0.57, 0.6));
  const glow = [[0.02, 0.32], [0.32, 0.5], [0.5, 0.63]].map(([a, z]) => useTransform(clock, (u) => pulse(u, a, a + 0.02, z - 0.02, z)));
  // A soft tongue of water: the middle runs ahead of the sides.
  const shore = (u: number): Pt[] => {
    const v = flood(u);
    const half = mix(9, 45, ramp(v, 0, 0.55));
    const d = 90 * Math.max(v, 0.01);
    return Array.from({ length: 13 }, (_, i) => {
      const s = i / 6 - 1;
      return F(GATE_X - s * half, 50 + Math.min(90, d + 16 * Math.sin(Math.PI * v) * (1 - s * s)), 2);
    });
  };
  const wet = useTransform(clock, (u) => {
    const half = mix(9, 45, ramp(flood(u), 0, 0.55));
    return poly([F(GATE_X - half, 50, 2), F(GATE_X + half, 50, 2), ...shore(u)]);
  });
  const edge = useTransform(clock, (u) => line(shore(u)));
  const foam = useTransform(clock, (u) => pulse(u, 0.7, 0.73, 0.86, 0.89));
  const wetOn = useTransform(clock, (u) => ramp(u, 0.685, 0.71) * out(u));
  // Hand: at the phone while reporting, at the side while walking, then on the wheel.
  const hand = (u: number): Pt => {
    const [x, y] = onBank(u);
    const ringing = pulse(u, 0, 0.02, 0.19, 0.23) + ramp(u, 0.985, 1);
    const turning = pulse(u, 0.6, 0.64, 0.77, 0.82);
    const a = (spin(u) * Math.PI) / 180;
    const rest: Pt = [x - 9, y - 17];
    return mixPt(mixPt(rest, [x - 9, y - 30], clamp(ringing)), [HUB[0] - 9 + 3 * Math.cos(a), HUB[1] + 2 + 3 * Math.sin(a)], turning);
  };
  const phoneX = useTransform(clock, (u) => hand(u)[0] - 1);
  const phoneY = useTransform(clock, (u) => hand(u)[1] - 5);
  const phone = useTransform(clock, (u) => 1 - ramp(u, 0.2, 0.23) + ramp(u, 0.985, 1));
  const form = [
    [t({ en: "Level", id: "Muka air" }), `${num(0.62, 2)} m`],
    [t({ en: "Gate B", id: "Pintu B" }), t({ en: "closed", id: "tertutup" })],
    [t({ en: "Field B", id: "Petak B" }), t({ en: "dry", id: "kering" })],
  ];
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "A worker reports a dry field to SIPASI, the water share of field B is adjusted, an officer approves, the worker opens the gate and water spreads across the field",
      id: "Petugas melaporkan petak kering ke SIPASI, jatah air petak B disesuaikan, atasan menyetujui, lalu petugas membuka pintu dan air menyebar ke seluruh petak",
    })}>
      <Real uid={uid}>
      <Plot o={F(0, -24)} w={220} d={174} h={15} top="#6F8F4A" tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} />
      <Stream c={clock} o={FIELD} x0={0} x1={220} y0={10} y1={32} dep={5} end={11} n={9} speed={6} />
      {[[24, 1], [62, 0.8], [98, 1.05], [140, 0.85], [204, 1]].map(([x, s]) => <RealTree key={x} at={F(x, -13)} s={s} />)}
      <Paddy c={clock} o={FIELD} x={6} y={46} w={98} d={98} seed={2} wet={() => 1}>{[14, 38, 62, 84].map((y, k) => <Live key={y} c={clock} as="path" d="M0 0 q3 -1.300 6 0 t6 0" stroke="#FFFFFF" strokeWidth={1} strokeLinecap="round" fill="none" f={(u) => { const f = (u * (2 + (k % 2)) + k * 0.27) % 1; return { transform: `translate(${r1(4 + f * 70)} ${y})`, opacity: fade01(Math.min(f, 1 - f) * 5) }; }} />)}</Paddy>
      <Paddy c={clock} o={FIELD} x={113} y={46} w={98} d={98} seed={5} wet={() => 0} />
      {[[57, 1], [GATE_X, 0]].map(([x, open]) => <g key={x}><Ground o={FIELD}><rect x={x - 12} y={33} width={24} height={17} fill="#CDD5CF" /><rect x={x - 9} y={32} width={18} height={19} fill="#4E4430" />{open ? <rect x={x - 9} y={32} width={18} height={19} fill="#58B3B3" /> : <Live c={clock} as="rect" x={x - 9} y={32} width={18} height={19} fill="#58B3B3" f={(u) => ({ opacity: ramp(u, 0.67, 0.72) * out(u) })} />}</Ground></g>)}
      <motion.polygon points={wet} fill="#4FAAAC" style={{ opacity: wetOn }} />
      <Live c={clock} as="path" stroke="#F1FFFC" strokeOpacity={0.6} strokeWidth={1} strokeLinecap="round" fill="none" d={[62, 80, 98, 118, 134].map((y, i) => { const [p, q] = [F(128 + i * 9, y, 2), F(140 + i * 9, y, 2)]; return line([p, q]); }).join("")} f={(u) => ({ opacity: ramp(u, 0.84, 0.9) * out(u) })} />
      <motion.path d={edge} fill="none" stroke="#F1FFFC" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={{ opacity: foam }} />
      <Foam c={clock} o={FIELD} x={42} y0={GATE_X - 9} y1={GATE_X + 9} along="y" reach={26} speed={14} on={(u) => ramp(u, 0.67, 0.72) * out(u)} />
      <Foam c={clock} o={FIELD} x={42} y0={50} y1={64} along="y" reach={14} speed={10} n={6} on={() => 0.6} />
      {[GATE_A, GATE_B].map((g, k) => <g key={k}><GateLeaf c={clock} g={g} lift={k ? (u) => 14 * ramp(u, 0.64, 0.76) * out(u) : () => 14} /><GateFrame g={g} /></g>)}
      <HandWheel c={clock} p={wheelAt(GATE_A)} r={9} turn={() => 0.4} />
      {[58, 76, 94, 112, 130].flatMap((y) => [18, 36, 54, 72, 90].map((x) => <Grown key={`${x}${y}`} kind="paddy" p={F(x + (y % 4 ? 4 : 0), y, 2)} s={1.05} i={x + y} />))}
      {[58, 76, 94, 112, 130].map((y) => <Row key={y} clock={clock} y={y} />)}
      <Tufts o={F(0, -24)} spots={fringe(220, 174, 30, 12).filter(([, y]) => y < 28 || y > 62)} />
      <Live c={clock} f={(u) => ({ transform: put(onBank(u)) })}><Farmer c={clock} arms={false} hat="helmet" swing={stride(walk)} /></Live>
      <HandWheel c={clock} p={HUB} r={11} turn={(u) => (spin(u) * Math.PI) / 180} />
      <motion.g style={{ x: phoneX, y: phoneY, opacity: phone }}><rect x={-3.600} y={-6} width={7.200} height={12} rx={1.400} fill="#14272D" stroke="#C6CFC9" strokeWidth={0.8} /><rect x={-2.500} y={-4.600} width={5} height={8.400} rx={0.5} fill={MINT} /><path d="M-1.500 -2.500 h3 M-1.500 -0.500 h3" stroke="#FFFFFF" strokeWidth={0.7} /></motion.g>
      <RealArm c={clock} from={(u) => { const [x, y] = onBank(u); return [x + 6, y - 33]; }} to={(u) => { const [x, y] = onBank(u); return [x + 9, y - 17]; }} bend={-1} />
      <RealArm c={clock} s={1.15} from={(u) => { const [x, y] = onBank(u); return [x - 6, y - 33]; }} to={hand} />
      </Real>
      <g fontSize={13} fontWeight={600} textAnchor="middle">
        {([["A", 55], ["B", GATE_X]] as const).map(([n, x]) => {
          const [a, b] = F(x, 142, 1);
          return <g key={n}><circle cx={a} cy={b} r={10.5} fill="#FFFFFF" /><text x={a} y={b + 4.6} fill={INK}>{n}</text></g>;
        })}
      </g>

      {/* Report, system and decision, joined to the field at both ends. */}
      <path d={`${track(UP)} ${track(DOWN)} M118 66 H144 M252 66 H278`} fill="none" stroke={MINT} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" />
      <Panel x={8} y={8} w={110} h={112} />
      <text x={18} y={29} fontSize={12} fontWeight={600} fill="#FFFFFF">{t({ en: "Sample report", id: "Contoh laporan" })}</text>
      {form.map(([a, b], k) => (
        <g key={a}>
          <rect x={17} y={38 + k * 26} width={92} height={21} rx={6} fill="#FFFFFF" fillOpacity={0.1} />
          <text x={22} y={52.5 + k * 26} fontSize={10} fill={LINE}>{a}</text>
          <motion.text x={105} y={52.5 + k * 26} textAnchor="end" fontSize={11} fontWeight={600} fill="#FFFFFF" style={{ opacity: rows[k] }}>{b}</motion.text>
        </g>
      ))}
      <Panel x={144} y={8} w={108} h={112} />
      <text x={156} y={29} fontSize={12.5} fontWeight={600} fill="#FFFFFF">SIPASI</text>
      <text x={156} y={48} fontSize={11} fill={LINE}>{t({ en: "Water share", id: "Pembagian air" })}</text>
      {([["A", other, "#29C7D6"], ["B", share, MINT]] as const).map(([n, w, c], k) => (
        <g key={n}>
          <text x={156} y={70 + k * 26} fontSize={12} fontWeight={600} fill="#FFFFFF">{n}</text>
          <rect x={172} y={60 + k * 26} width={68} height={12} rx={4} fill="#FFFFFF" fillOpacity={0.12} />
          <motion.rect x={172} y={60 + k * 26} height={12} rx={4} fill={c} width={w} />
        </g>
      ))}
      <rect x={278} y={13} width={114} height={112} rx={14} fill="#021A20" fillOpacity={0.4} />
      <rect x={278} y={8} width={114} height={112} rx={14} fill="#FFFFFF" />
      <text x={290} y={29} fontSize={12.5} fontWeight={600} fill={INK}>{t({ en: "Decision", id: "Keputusan" })}</text>
      <g transform="translate(335 78)">
        <circle cy={-22} r={9} fill={SKIN} /><path d="M-9.5 -24 Q0 -41 9.5 -24 Z M-13 -24 H13" fill="#0B6477" stroke="#0B6477" strokeWidth={2} strokeLinecap="round" />
        <path d="M-17 6 Q-17 -11 0 -11 Q17 -11 17 6 Z" fill="#14919B" />
      </g>
      <motion.g style={{ opacity: agreed }}>
        <g transform="translate(360 66)"><motion.g style={{ scale: pop }}><Tick x={0} y={0} r={11} /></motion.g></g>
        <rect x={288} y={91} width={94} height={21} rx={10.5} fill={MINT} />
        <text x={335} y={105.5} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0B2A22">{t({ en: "Open gate B", id: "Buka pintu B" })}</text>
      </motion.g>
      {[[8, 110], [144, 108], [278, 114]].map(([x, w], k) => <motion.rect key={x} x={x} y={8} width={w} height={112} rx={14} fill="none" stroke={MINT} strokeWidth={2.400} style={{ opacity: glow[k] }} />)}
      <Message clock={clock} path={(f) => on(UP, f)} a={0.06} z={0.17} />
      <Message clock={clock} path={(f) => [mix(118, 144, f), 66]} a={0.31} z={0.37} />
      <Message clock={clock} path={(f) => [mix(252, 278, f), 66]} a={0.47} z={0.53} />
      <Message clock={clock} path={(f) => on(DOWN, f)} a={0.57} z={0.64} />
    </svg>
  );
}
