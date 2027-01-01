import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { Face, line, mixPt, Panel, pulse, stride, Tick, WARN } from "./academy-scene";
import { Grass, Palm, PalmStock, Sack } from "./estate-real";
import { Farmer, Grain, Real, rnd, usePaint } from "./field-real";
import { Alert, Feed, fade, Live, put, Say, Scene } from "./research-scene";
import { RealArm, Side } from "./water-real";

// Estate research: checking fertiliser before it is spread. Example values.

const UNIT: Pt = [200, 190];
const FUNNEL = at(UNIT, 20, 30, 62);
const PART = 0.485;
const batch = (u: number) => (u < PART ? 0 : 1);
const run = (u: number) => (u - batch(u) * PART) / PART;
/** Share of the promised N, P and K that the sample really holds. */
const FOUND = [[1.0, 0.97, 1.02], [0.94, 0.46, 0.58]];
const WAIT: Pt = [44, 284];
const NEXT: Pt = [24, 260];
const PASSED: Pt = [256, 290];
/** What the granules of each sack look like. */
const GRANULES = ["#E2E7E4", "#D9906C"];
const JAR = at(UNIT, 46, 26, 44);
const TUFTS = Array.from({ length: 34 }, (_, i): Pt => [6 + rnd(i * 2) * 388, 258 + rnd(i * 2 + 1) * 40]);

/** The cabinet of the field unit: screen, keys, printer slot and vents. */
function Unit() {
  const paint = usePaint();
  return (
    <>
      <polygon points={poly([at(UNIT, -8, 70, -6), at(UNIT, 82, 70, -6), at(UNIT, 96, 20, -6), at(UNIT, 30, -6, -6)])} fill="#01090C" fillOpacity={0.3} />
      {[[2, 57], [71, 57], [71, 3]].map(([x, y]) => <Box key={`${x}${y}`} at={UNIT} x={x - 2} y={y - 2} z={-7} w={6} d={6} h={7} top="#26363B" left="#1B282C" right="#10191C" />)}
      <Box at={UNIT} x={0} y={0} w={74} d={60} h={44} top="#F4F8F6" left="#DDE7E3" right="#98ADA8" />
      <Face o={at(UNIT, 0, 60, 44)}>
        <rect width={74} height={44} fill={paint("lit")} /><path d="M0 0.700 H74" stroke="#FFFFFF" strokeWidth={1.400} /><path d="M0 40.500 H74" stroke="#14919B" strokeWidth={3} />
        <rect x={4.500} y={4.500} width={42} height={26} rx={2.500} fill="#25343A" /><rect x={7} y={7} width={37} height={21} rx={1} fill="#07303B" /><path d="M7 7 H30 L20 28 H7 Z" fill="#FFFFFF" fillOpacity={0.07} /><path d="M11 24.500 v-6 M17 24.500 v-10 M23 24.500 v-7" stroke={MINT} strokeWidth={3.200} /><path d="M29 12 h11 M29 16 h11 M29 20 h7" stroke={LINE} strokeWidth={1.200} />
        {[[8, 35], [16, 35], [24, 35]].map(([x, y], k) => <g key={x}><rect x={x - 2.500} y={y - 1.600} width={6} height={3.400} rx={1} fill={["#14919B", "#7C918C", "#7C918C"][k]} /><path d={`M${x - 2} ${y - 1.100} h5`} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={0.6} /></g>)}
        <rect x={50} y={6} width={20} height={7} rx={1.500} fill="#25343A" /><rect x={51.500} y={9} width={17} height={2} fill="#05090A" />
        <circle cx={55} cy={35} r={2} fill={GREEN} /><circle cx={63} cy={35} r={2} fill={DRY} />
        {[[2.500, 2.800], [71.500, 2.800], [2.500, 37], [71.500, 37]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={0.9} fill="#8FA39E" />)}
      </Face>
      <Side p={at(UNIT, 74, 0, 44)}><path d="M0 40.500 H60" stroke="#0B6477" strokeWidth={3} /><path d={[10, 14, 18, 22, 26].map((y) => `M14 ${y} H42`).join("")} stroke="#4F6661" strokeWidth={1.800} strokeLinecap="round" /><path d={[10, 14, 18, 22, 26].map((y) => `M14 ${y + 1.200} H42`).join("")} stroke="#C9D8D4" strokeWidth={0.6} strokeLinecap="round" /></Side>
      <path d={line([at(UNIT, 0, 60, 44), at(UNIT, 0, 0, 44), at(UNIT, 74, 0, 44)])} stroke="#FFFFFF" strokeWidth={1} fill="none" />
    </>
  );
}

/** Sack A is pulled to the palms once it has passed. */
const hauled = (u: number) => (u > 0.982 ? 0 : ramp(u, 0.375, 0.45));
const hauling = (u: number) => pulse(u, 0.365, 0.375, 0.45, 0.46);

export function FertilizerScene() {
  const t = useT();
  const bagAt = (u: number, k: number): Pt => {
    return k ? NEXT : mixPt(WAIT, PASSED, hauled(u));
  };
  const scoop = (u: number) => pulse(run(u), 0.11, 0.2, 0.25, 0.34);
  /** The second sample comes from sack B, a few steps further back. */
  const atB = (u: number) => pulse(u, 0.47, 0.53, 0.97, 0.995);
  // The worker carries the sample over, then pulls a good sack away and comes back.
  const stand = (u: number): Pt => {
    const [x, y] = mixPt(mixPt([90, 288], [68, 268], atB(u)), [142, 236], scoop(u));
    return [x + 204 * pulse(u, 0.375, 0.45, 0.46, 0.53), y];
  };
  const shoulder = (u: number, s: 1 | -1 = -1): Pt => [stand(u)[0] + 6 * s, stand(u)[1] - 34];
  /** The scoop dips into the sack, is carried low in front and lifted over the funnel. */
  const spoon = (u: number): Pt => {
    const f = scoop(u);
    const [x, y] = mixPt(mixPt([-36, -39], [20, -28], ramp(f, 0, 0.3)), [FUNNEL[0] - 24 - 142, FUNNEL[1] - 1 - 236], ramp(f, 0.68, 1));
    return [stand(u)[0] + x, stand(u)[1] + y + 4 * pulse(run(u), 0.03, 0.06, 0.07, 0.1)];
  };
  const idle = (u: number) => pulse(u, 0.345, 0.365, 0.53, 0.545);
  const grip = (u: number): Pt => { const b = bagAt(u, 0); return [b[0] + 13, b[1] - 31]; };
  /** As far along the handle of the scoop as the arm reaches. */
  const hand = (u: number): Pt => { const [a, b] = [shoulder(u), spoon(u)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return mixPt(mixPt(mixPt(a, b, Math.min(0.72, 20 / d)), [a[0] - 3, a[1] + 18], idle(u)), grip(u), hauling(u)); };
  const mixing = (u: number) => pulse(run(u), 0.28, 0.32, 0.5, 0.55);
  const reads = (u: number, i: number) => ramp(run(u), 0.5 + i * 0.05, 0.6 + i * 0.05) * (1 - ramp(run(u), 0.97, 1));
  const verdict = (u: number) => pulse(run(u), 0.74, 0.78, 0.95, 0.99);
  return (
    <Scene
      seconds={30} still={0.9}
      label={{
        en: "Example: a worker puts a sample of each fertiliser sack into a field test unit. Sack A holds the N, P and K it promises and goes to the palms. Sack B is short of P and K and is set aside",
        id: "Contoh: petugas memasukkan sampel dari tiap karung pupuk ke unit uji lapangan. Kandungan N, P, dan K karung A sesuai dan dipakai untuk sawit. Karung B kekurangan P dan K sehingga disisihkan",
      }}
      steps={[0, 1].flatMap((k) => [
        [k * PART - (k ? 0 : 0.02), (k + 0.3) * PART, { en: "A sample goes into the test unit", id: "Sampel masuk ke unit uji" }],
        [(k + 0.3) * PART, (k + 0.72) * PART, { en: "Mixed, then N, P and K are read", id: "Diaduk, lalu N, P, K dibaca" }],
        [(k + 0.72) * PART, k ? 1.02 : PART, k ? { en: "Off specification: set aside", id: "Tidak sesuai: karung disisihkan" } : { en: "On specification: ready to spread", id: "Sesuai: siap ditabur" }],
      ] as [number, number, { en: string; id: string }][])}
    >
      {(c, _live, uid) => (
        <Real uid={uid}>
          <PalmStock uid={uid} />
          <defs><linearGradient id={`hill${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#5F8A48" /><stop offset="1" stopColor="#3E6B3C" /></linearGradient><linearGradient id={`near${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#86A955" /><stop offset="1" stopColor="#55793C" /></linearGradient><clipPath id={`lawn${uid}`}><path d="M0 264 Q120 240 230 254 T400 246 V302 H0 Z" /></clipPath></defs>
          <path d="M0 246 Q120 214 230 232 T400 222 V302 H0 Z" fill={`url(#hill${uid})`} />
          {Array.from({ length: 15 }, (_, k) => { const x = 8 + k * 28; return <Palm key={k} uid={uid} p={[x, 246 - 20 * Math.sin((x + 20) / 75) ** 2 + (k % 3) * 4]} s={0.42 + (k % 3) * 0.05} i={k} sway={false} />; })}
          <path d="M0 264 Q120 240 230 254 T400 246 V302 H0 Z" fill={`url(#near${uid})`} /><g clipPath={`url(#lawn${uid})`}><Grain y={244} w={400} d={58} n={190} tones={["#48692F", "#A3C46C", "#3C5C2B"]} seed={6} /></g>
          <Grass spots={TUFTS} />
          {([[340, 250, 1.2], [383, 262, 1.4], [330, 292, 1.5]] as const).map(([x, y, s], k) => <Palm key={x} uid={uid} p={[x, y]} s={s} i={k} />)}

          <Unit />
          <Face o={at(UNIT, 0, 60, 44)}>
            <Live c={c} as="rect" x={53} y={10} width={14} fill="#FFFFFF" f={(u) => ({ height: r1(19 * ramp(run(u), 0.72, 0.8) * (1 - ramp(run(u), 0.97, 1))) })} />
            <Live c={c} as="path" d="M55 14 h10 M55 17 h7 M55 20 h9 M55 23 h6" stroke="#4A6068" strokeWidth={0.9} f={(u) => ({ opacity: fade(pulse(run(u), 0.78, 0.81, 0.965, 0.975)) })} />
          </Face>
          {/* Jar on the left, stand with the stirrer motor behind it, and the NPK probe on its cable. */}
          <g transform={`translate(${JAR[0]} ${JAR[1]})`}>
            <path d="M24 2 V-58" stroke="#5E7A76" strokeWidth={3.600} strokeLinecap="round" /><path d="M23.200 2 V-58" stroke="#DCE8E5" strokeWidth={1.200} strokeLinecap="round" /><path d="M24 -50 H0" stroke="#7C918C" strokeWidth={3} /><ellipse cx={24} cy={2} rx={7} ry={3} fill="#4F6661" />
            <ellipse cy={1} rx={19} ry={8} fill="#01090C" fillOpacity={0.25} />
            <Live c={c} as="path" d="M-14 -1 V-19 H14 V-1 A14 5.500 0 0 1 -14 -1 Z" f={(u) => ({ fill: run(u) > 0.27 ? (batch(u) ? "#C58A6A" : "#D9C27A") : "#8ED5DC", opacity: 0.88 })} />
            <path d="M-14 -19 V-1 A14 5.500 0 0 0 -8 3.600 V-19 Z" fill="#FFFFFF" fillOpacity={0.18} /><ellipse cy={-19} rx={14} ry={5} fill="#FFFFFF" fillOpacity={0.3} />
            <Live c={c} as="ellipse" cy={-18} fill="#06222B" f={(u) => ({ rx: r1(6 * mixing(u)), ry: r1(2.600 * mixing(u)), opacity: fade(0.35 * mixing(u)) })} />
            <path d="M0 -44 V-7" stroke="#8FA6A1" strokeWidth={2} />
            <Live c={c} as="path" stroke="#33464A" strokeWidth={3} strokeLinecap="round" f={(u) => { const w = 8.500 * Math.cos(u * 500 * (mixing(u) > 0 ? 1 : 0)); return { d: `M${r1(-w)} -6 L${r1(w)} -7` }; }} />
            {[[-6, 0], [5, 0.4], [0, 0.7], [-9, 0.55], [8, 0.15]].map(([bx, k]) => <Live key={bx} c={c} as="circle" cx={bx} fill="#FFFFFF" r={1.300} f={(u) => { const f = (u * 75 + k) % 1; return { cy: r1(-3 - f * 15), opacity: fade(0.8 * mixing(u) * (1 - f)) }; }} />)}
            <Live c={c} f={(u) => ({ transform: put([9, -14 * (1 - pulse(run(u), 0.47, 0.5, 0.7, 0.74))]) })}><path d="M-1.600 -14 v6 M0 -14 v7 M1.600 -14 v6" stroke="#DDE8E4" strokeWidth={0.9} /><rect x={-3.500} y={-27} width={7} height={13} rx={1.500} fill="#22343A" /><path d="M-2 -26 V-15" stroke="#6E8580" strokeWidth={1} /><path d="M0 -27 Q3 -38 15 -36" stroke="#14252B" strokeWidth={1.600} fill="none" /></Live>
            <path d="M-15 -31 V-1 A15 6 0 0 0 15 -1 V-31" fill="#CFF6F4" fillOpacity={0.14} stroke="#F2FBF9" strokeWidth={1.200} /><ellipse cy={-31} rx={15} ry={5.500} fill="none" stroke="#F2FBF9" strokeWidth={1.200} /><path d="M-11.500 -25 V-3" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" /><path d="M4 -24 h6 M6 -19 h4 M4 -14 h6 M6 -9 h4" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={0.8} />
            <rect x={-7} y={-60} width={14} height={17} rx={3} fill="#1A939C" /><path d="M2 -60 H4 a3 3 0 0 1 3 3 V-46 a3 3 0 0 1 -3 3 H2 Z" fill="#0B5765" /><path d="M-5 -56 h8 M-5 -53 h8 M-5 -50 h8" stroke="#07414D" strokeWidth={0.9} /><rect x={-4} y={-63} width={8} height={4} rx={1.500} fill="#33464A" />
          </g>
          <g transform={put([FUNNEL[0], FUNNEL[1]])}><path d="M0 12 Q2 24 12 24 H20" stroke="#DFF6F4" strokeOpacity={0.55} strokeWidth={6} fill="none" strokeLinecap="round" /><path d="M-15 -3 H15 L5 11 V17 H-5 V11 Z" fill="#C7D5D1" /><path d="M5 -3 H15 L5 11 V17 H1 V11 Z" fill="#8CA19C" /><path d="M-11 -1 L-3 11" stroke="#FFFFFF" strokeWidth={1.600} strokeLinecap="round" /><ellipse cy={-3} rx={15} ry={5} fill="#EEF4F2" /><ellipse cy={-2.600} rx={12.500} ry={3.800} fill="#4F6661" /></g>
          {[0, 1, 2, 3, 4, 5, 6].map((k) => <Live key={k} c={c} as="circle" r={1.700} f={(u) => { const f = clamp((run(u) - 0.215 - k * 0.006) / 0.07); const way: Pt[] = [[-22, -6], [-5 + k, -4], [0, 10], [12, 24], [22, 24], [26, 32]]; const g = f * 5; const a = Math.min(4, Math.floor(g)); const [x, y] = mixPt(way[a], way[a + 1], g - a); return { cx: r1(FUNNEL[0] + x), cy: r1(FUNNEL[1] + y - (a ? 0 : 8 * Math.sin((g - a) * Math.PI))), fill: GRANULES[batch(u)], opacity: f > 0 && f < 1 ? 1 : 0 }; }} />)}

          {[1, 0].map((k) => (
            <Live key={k} c={c} f={(u) => ({ transform: put(bagAt(u, k)), opacity: k ? 1 : fade(1 - pulse(u, 0.965, 0.98, 0.984, 0.998)) })}>
              <g transform="scale(0.82)"><Sack mark={"AB"[k]} tone={k ? "#B5573A" : "#14919B"} open={GRANULES[k]} /></g>
              <Live c={c} f={(u) => ({ opacity: fade(pulse(u, k * PART + 0.37, k * PART + 0.39, k ? 0.965 : 0.97, 0.985)) })}>{k ? <Alert x={16} y={-40} r={9.500} /> : <Tick x={16} y={-40} r={9.500} />}</Live>
            </Live>
          ))}
          {/* Dust while a sack is pulled over the grass. */}
          {[0, 1, 2, 3].map((k) => <Live key={k} c={c} as="circle" fill={`url(#puff${uid})`} f={(u) => { const f = (u * 40 + k / 4) % 1; const [x, y] = bagAt(u, 0); return { cx: r1(x - 16 - f * 16), cy: r1(y - f * 9), r: r1(3 + f * 8), opacity: fade(0.55 * (1 - f) * pulse(u, 0.38, 0.395, 0.44, 0.455)) }; }} />)}
          <RealArm c={c} s={1.05} from={(u) => shoulder(u, 1)} to={(u) => mixPt([stand(u)[0] + 9, stand(u)[1] - 16], [grip(u)[0] + 2, grip(u)[1] + 4], hauling(u))} bend={-1} />
          <Live c={c} f={(u) => ({ transform: put(stand(u), 1.05) })}><Farmer c={c} arms={false} swing={stride((u) => stand(u)[0])} /></Live>
          <Live c={c} f={(u) => ({ opacity: fade(1 - pulse(u, 0.35, 0.365, 0.53, 0.535)), transform: put(spoon(u)) })}>
            <Live c={c} as="path" stroke="#8A6438" strokeWidth={2.600} strokeLinecap="round" f={(u) => { const [a, b] = [hand(u), spoon(u)]; return { d: `M3 0 L${r1(a[0] - b[0])} ${r1(a[1] - b[1])}` }; }} />
            <path d="M-8 -2 Q-8 5 0 5 Q8 5 8 -2 Z" fill="#9DB1AC" /><path d="M-6 0 Q-5 3.500 0 3.600" stroke="#FFFFFF" strokeWidth={1.100} fill="none" /><ellipse cy={-2} rx={8} ry={2.600} fill="#5E7A76" />
            <Live c={c} f={(u) => ({ opacity: run(u) > 0.07 && run(u) < 0.225 ? 1 : 0 })}>{[0, 1].map((k) => <Live key={k} c={c} f={(u) => ({ opacity: batch(u) === k ? 1 : 0 })}><path d="M-7 -2 Q0 -9 7 -2 Z" fill={GRANULES[k]} /><path d="M-4 -3h.1 M-1 -5h.1 M2 -3.500h.1 M4 -2.800h.1 M0 -2.600h.1" stroke="#6E6A5C" strokeOpacity={0.6} strokeWidth={1.200} strokeLinecap="round" /></Live>)}</Live>
          </Live>
          <RealArm c={c} s={1.05} from={(u) => shoulder(u)} to={hand} />

          <Feed c={c} way={(f) => mixPt([244, 196], [270, 134], f)} on={(u) => pulse(run(u), 0.48, 0.52, 0.94, 0.98)} speed={16} />
          <Panel x={232} y={10} w={160} h={122} />
          <Say c={c} f={(u) => `${t({ en: "Sack", id: "Karung" })} ${"AB"[batch(u)]}`} x={246} y={31} fontSize={13} fontWeight={600} fill="#FFFFFF" />
          <text x={352} y={31} textAnchor="middle" fontSize={10.5} fill={LINE}>{t({ en: "Spec", id: "Spek" })}</text>
          {["N", "P", "K"].map((n, i) => (
            <g key={n}>
              <text x={246} y={53 + i * 19} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{n}</text><rect x={266} y={44 + i * 19} width={112} height={9} rx={4.5} fill="#FFFFFF" fillOpacity={0.14} />
              <Live c={c} as="rect" x={266} y={44 + i * 19} height={9} rx={4.5} f={(u) => { const v = FOUND[batch(u)][i]; return { width: r1(86 * v * reads(u, i)), fill: v > 0.9 ? MINT : WARN }; }} />
              <path d={`M352 ${40 + i * 19} v17`} stroke="#FFFFFF" strokeWidth={2} />
            </g>
          ))}
          <Live c={c} f={(u) => ({ opacity: batch(u) ? 0 : fade(verdict(u)) })}><rect x={246} y={101} width={132} height={22} rx={11} fill={MINT} /><text x={312} y={116} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#0B2A22">{t({ en: "Matches the label", id: "Sesuai label" })}</text></Live>
          <Live c={c} f={(u) => ({ opacity: batch(u) ? fade(verdict(u)) : 0 })}><rect x={246} y={101} width={132} height={22} rx={11} fill={WARN} /><text x={312} y={116} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#2B0F05">{t({ en: "Below the label", id: "Di bawah label" })}</text></Live>
        </Real>
      )}
    </Scene>
  );
}
