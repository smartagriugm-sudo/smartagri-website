import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, LINE, poly, r1, ramp, type Pt } from "./academy-art";
import { Ground, line, mix, mixPt, Panel, pulse, stride, WARN, type Clock } from "./academy-scene";
import { Farmer, fringe, Grain, Grown, Plot, Real, RealTree, rnd, Tufts, usePaint } from "./field-real";
import { PALE_TONES, RICE_TONES, Rows, Station, Surveyor } from "./land-real";
import { fade, Live, put, Say, Scene } from "./research-scene";
import { Vtol, type Pose } from "./vtol-real";
import { RealArm } from "./water-real";

// UAV research: rating how plots are managed and zoning a field for fertiliser
// as the rice grows. All values are examples.

const noise = (a: number, b: number) => 0.5 + 0.28 * Math.sin(a * 0.9 + b * 0.5) + 0.22 * Math.sin(b * 1.3 - a * 0.45 + 2);

// ------------------------------------------------------------------ plots

const LAND: Pt = [184, 74];
const [COLS, ROWS, CELL] = [12, 8, 17.6];
const [LW, LD] = [COLS * CELL + 4, ROWS * CELL + 4];
const GRADES = [
  { fill: GREEN, name: { en: "Well managed", id: "Terkelola baik" } },
  { fill: DRY, name: { en: "Fair", id: "Cukup" } },
  { fill: WARN, name: { en: "Needs attention", id: "Perlu perhatian" } },
];
// 93 plots: a grid of 96 without three corners.
const PLOTS = Array.from({ length: COLS * ROWS }, (_, i) => ({ c: i % COLS, r: Math.floor(i / COLS) }))
  .filter(({ c, r }) => !((c === 0 && r === 0) || (c === COLS - 1 && r === ROWS - 1) || (c === COLS - 1 && r === 0)))
  .map(({ c, r }) => { const n = noise(c, r); return { c, r, n, grade: n > 0.5 ? 0 : n > 0.24 ? 1 : 2, strip: Math.min(2, Math.floor(r / 2.7)) }; });
const STRIP = 0.17;
const seen = (q: (typeof PLOTS)[number]) => 0.03 + q.strip * STRIP + (((q.strip % 2 ? COLS - 1 - q.c : q.c) + 1.5) / (COLS + 2)) * STRIP * 0.84;
const graded = (q: (typeof PLOTS)[number]) => 0.66 + (q.c + q.r) * 0.009;
const SIDE = CELL - 2.6;
const plotAt = (q: { c: number; r: number }): Pt => [r1(2 + q.c * CELL + 1.3), r1(2 + q.r * CELL + 1.3)];
const ENDS = (k: number): [number, number] => (k % 2 ? [LW + 22, -22] : [-22, LW + 22]);
const stripY = (k: number) => 24 + k * 48;
const survey = (u: number): Pose => {
  const v = clamp((u - 0.03) / STRIP, 0, 2.999);
  const k = Math.floor(v);
  const g = v - k;
  const [a, b] = ENDS(k);
  const h = k < 2 ? clamp((g - 0.84) / 0.16) : 0;
  const away = ramp(u, 0.53, 0.62);
  const spin = k % 2 ? Math.PI * (1 - h) : Math.PI * h;
  return { p: [mix(a, b, clamp(g / 0.84)) + (k % 2 ? -1 : 1) * Math.sin(h * Math.PI) * 16 + away * 190, mix(stripY(k), stripY(Math.min(2, k + 1)), ramp(h, 0, 1)) - away * 40, 52 + away * 60], heading: spin, cruise: 1 };
};

function Aircraft({ c }: { c: Clock }) {
  const craft = Vtol({ clock: c, o: LAND, pose: survey, spin: (u) => u * 900, size: 0.72 });
  return (
    <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0, 0.03) * (1 - ramp(u, 0.57, 0.62))) })}>
      {craft.shade}
      <Live c={c} as="polygon" fill="#D6FFF0" fillOpacity={0.22} f={(u) => { const { p: [x, y, z] } = survey(u); return { points: poly([at(LAND, x, y, z - 2), at(LAND, x, y - 24), at(LAND, x, y + 24)]), opacity: u < 0.53 ? fade(pulse(x, -2, 8, LW - 8, LW + 2)) : 0 }; }} />
      {craft.craft}
    </Live>
  );
}

/** The paddies before anything is known: water, and rice that is thicker where the plot is kept well. */
function Paddies() {
  const paint = usePaint();
  return (
    <Ground o={LAND}>
      {PLOTS.map((q) => { const [x, y] = plotAt(q); return <g key={`${q.c}-${q.r}`}><rect x={x} y={y} width={SIDE} height={SIDE} fill={paint("pond")} /><path d={`M${x} ${r1(y + SIDE)} V${y} H${r1(x + SIDE)}`} stroke="#2B2010" strokeOpacity={0.5} strokeWidth={1.2} fill="none" /></g>; })}
    </Ground>
  );
}

export function PlotScene() {
  const t = useT();
  const share = GRADES.map((_, g) => PLOTS.filter((q) => q.grade === g).length);
  return (
    <Scene
      seconds={20} still={0.9}
      label={{
        en: "Example: a VTOL drone photographs 93 rice plots, vegetation indices are computed for each of them and a model rates how well each plot is managed",
        id: "Contoh: drone VTOL memotret 93 petak sawah, indeks vegetasi dihitung untuk tiap petak, lalu model menilai seberapa baik petak itu dikelola",
      }}
      steps={[
        [-0.02, 0.36, { en: "The VTOL photographs every plot", id: "VTOL memotret setiap petak" }],
        [0.36, 0.65, { en: "Each plot gets its vegetation index", id: "Indeks vegetasi tiap petak dihitung" }],
        [0.65, 1.02, { en: "The model rates its management", id: "Model menilai pengelolaannya" }],
      ]}
    >
      {(c, _live, uid) => (
        <Real uid={uid}>
          <Plot o={at(LAND, -7, -7)} w={LW + 14} d={LD + 14} h={14} top="#8B7B4B" tones={["#6A5C34", "#8EA657", "#A99A66", "#56702F"]} />
          <Paddies />
          <Ground o={LAND}>
            {PLOTS.map((q) => {
              const [x, y] = plotAt(q);
              const [a, b] = [seen(q), graded(q)];
              const index = ["#1F8F6B", "#2FAE7C", "#56C98A", "#8ADD96"][Math.min(3, Math.floor(q.n * 4))];
              return <Live key={`${q.c}-${q.r}`} c={c} as="rect" x={x} y={y} width={SIDE} height={SIDE} f={(u) => ({ fill: u < a + 0.012 || (u > b && u < b + 0.01) ? "#FFFFFF" : u < b ? index : GRADES[q.grade].fill, opacity: fade(0.88 * pulse(u, a, a + 0.008, 0.965, 0.985)) })} />;
            })}
          </Ground>
          {PLOTS.map((q) => { const [x, y] = plotAt(q); return <Rows key={`${q.c}-${q.r}`} o={LAND} x={x + 0.5} y={y + 1.5} w={SIDE - 1} d={SIDE - 1.5} gap={[3.6, 4.6]} h={3.2 + q.n * 2.4} lean={1.6} stroke={0.7} tones={q.grade === 2 ? PALE_TONES : RICE_TONES} seed={q.c + q.r * 13} />; })}
          <Tufts o={at(LAND, -7, -7)} spots={fringe(LW + 14, LD + 14, 34, 23)} />
          <RealTree at={at(LAND, 6, 6)} s={0.95} /><RealTree at={at(LAND, LW - 8, 5)} s={0.85} />
          <Station p={at(LAND, LW - 2, LD - 13)} s={0.62} />
          <g transform={put(at(LAND, LW - 13, LD - 2), 0.66)}><Surveyor c={c} /></g>
          <Aircraft c={c} />

          <Panel x={274} y={8} w={118} h={66} />
          <text x={286} y={28} fontSize={12} fill={LINE}>{t({ en: "Plots rated", id: "Petak dinilai" })}</text>
          <Say c={c} f={(u) => `${u > 0.985 ? 0 : PLOTS.filter((q) => u > graded(q)).length}`} x={286} y={57} fontSize={24} fontWeight={600} fill="#FFFFFF" /><text x={380} y={56} textAnchor="end" fontSize={12} fill={LINE}>/ {PLOTS.length}</text>

          <Panel x={8} y={254} w={384} h={46} />
          {GRADES.map((g, i) => (
            <g key={g.fill} transform={`translate(${22 + [0, 130, 228][i]} 0)`}>
              <rect y={264} width={11} height={11} rx={3} fill={g.fill} /><text x={17} y={273.500} fontSize={11.5} fill="#FFFFFF">{t(g.name)}</text>
            </g>
          ))}
          <rect x={22} y={283} width={356} height={8} rx={4} fill="#FFFFFF" fillOpacity={0.13} />
          {GRADES.map((g, i) => <Live key={g.fill} c={c} as="rect" y={283} height={8} rx={2} fill={g.fill} x={r1(22 + (share.slice(0, i).reduce((a, b) => a + b, 0) / PLOTS.length) * 356)} f={(u) => ({ width: r1((share[i] / PLOTS.length) * 354 * ramp(u, 0.7 + i * 0.05, 0.8 + i * 0.05) * (1 - ramp(u, 0.975, 0.99))) })} />)}
        </Real>
      )}
    </Scene>
  );
}

// ---------------------------------------------------------------- zoning

const RICE: Pt = [158, 150];
const LIFT = 98;
const [GC, GR, GS] = [11, 7, 17];
const [GW, GD] = [GC * GS, GR * GS];
const LIMITS = [0.3, 0.48, 0.68];
const GRID = Array.from({ length: GC * GR }, (_, i) => ({ c: i % GC, r: Math.floor(i / GC) })).map((q) => ({ ...q, n: noise(q.c * 0.8 + 1, q.r * 0.9) }));
const PART = 0.325;
const stage = (u: number) => clamp(Math.floor(u / PART), 0, 2);
const into = (u: number) => (u - stage(u) * PART) / PART;
const tall = (u: number) => [0.42, 0.72, 1.05][stage(u)] - (stage(u) ? [0, 0.3, 0.33][stage(u)] * (1 - ramp(into(u), 0, 0.2)) : 0);
/** The survey crosses the field from the near edge to the far one; the map appears under it. */
const sweep = (u: number) => clamp((into(u) - 0.06) / 0.3);
const cross = (u: number): Pose => ({ p: [GW / 2, mix(GD + 46, -46, clamp((into(u) - 0.01) / 0.4)), LIFT + 27], heading: -Math.PI / 2, cruise: 1 });
/** Somebody walks through the middle of the field and feeds only the marked cells. */
const LANE = 3.5 * GS + 7;
const sower = (u: number): Pt => [mix(GW + 2, 2, clamp((into(u) - 0.46) / 0.46)), LANE];
const fedAt = (q: { c: number }) => 0.46 + 0.46 * (1 - (q.c + 0.5) / GC);

function Mapper({ c }: { c: Clock }) {
  const craft = Vtol({ clock: c, o: RICE, pose: cross, spin: (u) => u * 900, size: 0.72 });
  return (
    <Live c={c} f={(u) => ({ opacity: fade(pulse(into(u), 0.015, 0.05, 0.37, 0.41)) })}>
      <Live c={c} as="polygon" fill="#D6FFF0" fillOpacity={0.2} f={(u) => { const { p: [x, y, z] } = cross(u); const g = clamp((1 - sweep(u)) * GD, 0, GD); return { points: poly([at(RICE, x, y, z - 2), at(RICE, -3, g, LIFT), at(RICE, GW + 3, g, LIFT)]), opacity: fade(pulse(into(u), 0.05, 0.08, 0.34, 0.37)) }; }} />
      {craft.craft}
    </Live>
  );
}

export function ZoningScene() {
  const t = useT();
  const need = (k: number) => GRID.filter((q) => q.n < LIMITS[k]).length / GRID.length;
  const top = (x: number, y: number) => at(RICE, x, y, LIFT);
  const hills = (c: Clock, from: number, to: number) => GRID.filter((q) => q.r >= from && q.r < to).map((q) => {
    const p = at(RICE, (q.c + 0.5) * GS, (q.r + 0.55) * GS);
    return (
      <g key={`${q.c}-${q.r}`}>
        <Live c={c} as="ellipse" cx={p[0]} cy={p[1]} rx={10.5} ry={5.6} fill={DRY} f={(u) => ({ opacity: q.n < LIMITS[stage(u)] ? fade(0.5 * pulse(into(u), fedAt(q) + 0.035, fedAt(q) + 0.06, 0.93, 1)) : 0 })} />
        {[[-4, -1.5], [4, 1]].map(([dx, dy], k) => <Live key={k} c={c} f={(u) => ({ transform: put([p[0] + dx, p[1] + dy], tall(u) * (0.92 + rnd(q.c * 9 + q.r + k * 50) * 0.2)) })}><Grown kind="paddy" p={[0, 0]} i={q.c + q.r * 3 + k} sway={false} /></Live>)}
      </g>
    );
  });
  return (
    <Scene
      seconds={27} still={0.9}
      label={{
        en: "Example: a grid map floats above a rice field. At planting few cells need fertiliser, at tillering more and at booting most, and fertiliser goes only to those cells",
        id: "Contoh: peta grid melayang di atas sawah. Saat tanam hanya sedikit sel yang membutuhkan pupuk, saat anakan bertambah, saat bunting paling banyak, dan pupuk hanya diberikan ke sel tersebut",
      }}
      steps={[
        [-0.02, PART, { en: "Planting: few cells need fertiliser", id: "Tanam: sedikit sel perlu pupuk" }],
        [PART, PART * 2, { en: "Tillering: the need grows", id: "Anakan: kebutuhan bertambah" }],
        [PART * 2, 1.02, { en: "Booting: most cells need it", id: "Bunting: sebagian besar sel perlu" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <Plot o={at(RICE, -7, -7)} w={GW + 14} d={GD + 14} h={14} top="#8B7B4B" tones={["#6A5C34", "#8EA657", "#A99A66", "#56702F"]} />
          <Ground o={RICE}><rect width={GW} height={GD} fill={`url(#pond${uid})`} /><Grain w={GW} d={GD} n={150} tones={["#8FD0CB", "#2F7F84"]} seed={9} /><path d={`M0 ${GD} V0 H${GW}`} stroke="#2B2010" strokeOpacity={0.5} strokeWidth={2} fill="none" /></Ground>
          {hills(c, 0, 4)}
          <Live c={c} f={(u) => ({ transform: put(at(RICE, ...sower(u)), 0.62), opacity: fade(pulse(into(u), 0.44, 0.47, 0.92, 0.95)) })}>
            <Farmer c={c} arms={false} swing={stride((u) => sower(u)[0] * 1.3)} />
            <path d="M-6 -18 Q-9 -10 -3 -9 H6 Q10 -11 7 -19 Q0 -16 -6 -18 Z" fill="#F1EEDF" /><path d="M2 -17 Q8 -18 7 -19 Q10 -11 6 -9 H1 Z" fill="#B9B294" /><path d="M-5 -34 L6 -18" stroke="#8A6438" strokeWidth={1.400} />
            <RealArm c={c} from={() => [6, -32]} to={() => [5, -18]} bend={-1} /><RealArm c={c} from={() => [-6, -32]} to={(u) => { const f = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 69); return mixPt([-3, -18], [-19, -30], f); }} />
          </Live>
          {/* Granules fly from the hand to the marked cells and sink into the water. */}
          {GRID.flatMap((q) => [0, 1, 2].map((k) => {
            const s = q.c * 31 + q.r * 7 + k * 101;
            const to = at(RICE, (q.c + 0.25 + rnd(s) * 0.5) * GS, (q.r + 0.3 + rnd(s + 1) * 0.5) * GS);
            return <Live key={`f${q.c}-${q.r}-${k}`} c={c} as="circle" r={1.150} fill="#FFF6DC" f={(u) => { const f = (into(u) - fedAt(q) - k * 0.006) / 0.035; if (q.n >= LIMITS[stage(u)] || f <= 0 || f > 1.6) return { opacity: 0 }; const from = at(RICE, sower(u)[0] - 8, LANE, 17); const [cx, cy] = mixPt(from, to, clamp(f)); return { cx: r1(cx), cy: r1(cy - 12 * Math.sin(clamp(f) * Math.PI)), opacity: fade(1 - Math.max(0, f - 1) / 0.6) }; }} />;
          }))}
          {hills(c, 4, GR)}
          <Tufts o={at(RICE, -7, -7)} spots={fringe(GW + 14, GD + 14, 30, 27)} />
          {[[0, 0], [GW, 0], [GW, GD], [0, GD]].map(([x, y]) => <path key={`${x}${y}`} d={line([at(RICE, x, y), top(x, y)])} stroke={LINE} strokeOpacity={0.45} strokeDasharray="2 5" strokeWidth={1.3} />)}
          <polygon points={poly([top(-3, -3), top(GW + 3, -3), top(GW + 3, GD + 3), top(-3, GD + 3)])} fill="#0B4A58" fillOpacity={0.9} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} />
          {GRID.map((q) => {
            const [x, y] = [q.c * GS + 0.9, q.r * GS + 0.9];
            const s = GS - 1.8;
            return <Live key={`m${q.c}-${q.r}`} c={c} as="polygon" points={poly([top(x, y), top(x + s, y), top(x + s, y + s), top(x, y + s)])}
              f={(u) => { const k = stage(u); const done = sweep(u) > (GR - 1 - q.r) / GR; const at = done ? k : k - 1; return { fill: at >= 0 && q.n < LIMITS[at] ? DRY : "#2C9C86" }; }} />;
          })}
          <Live c={c} as="path" stroke="#FFFFFF" strokeWidth={2.400} strokeLinecap="round" f={(u) => { const y = (1 - sweep(u)) * GD; return { d: line([top(-3, y), top(GW + 3, y)]), opacity: fade(pulse(into(u), 0.03, 0.06, 0.35, 0.39)) }; }} />
          <Mapper c={c} />

          <Panel x={8} y={8} w={104} h={56} />
          <text x={20} y={27} fontSize={11.5} fill={LINE}>{t({ en: "Needs fertiliser", id: "Perlu pupuk" })}</text>
          <Say c={c} f={(u) => `${Math.round(mix(stage(u) ? need(stage(u) - 1) : 0, need(stage(u)), ramp(into(u), 0.06, 0.36)) * 100)}%`} x={20} y={53} fontSize={21} fontWeight={600} fill={DRY} />
          <g fontSize={11.5} fill={LINE}><text x={392} y={30} textAnchor="end">{t({ en: "Map from the drone", id: "Peta dari drone" })}</text><text x={392} y={286} textAnchor="end">{t({ en: "The same field", id: "Lahan yang sama" })}</text></g>
          <path d={`M330 36 L${r1(top(GW * 0.72, 0)[0])} ${r1(top(GW * 0.72, 0)[1] - 4)}`} stroke={LINE} strokeOpacity={0.5} /><path d={`M350 270 L${r1(at(RICE, GW, GD * 0.55)[0] + 3)} ${r1(at(RICE, GW, GD * 0.55)[1] + 6)}`} stroke={LINE} strokeOpacity={0.5} />
        </Real>
      )}
    </Scene>
  );
}
