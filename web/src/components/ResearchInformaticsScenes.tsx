import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { Face, Ground, line, mix, mixPt, Panel, pulse, stride, Tick, WARN, type Clock } from "./academy-scene";
import { Farmer, fringe, Grain, Plot, Pole, Real, RealTree, rnd, Shelf, Tufts, usePaint } from "./field-real";
import { Fog, Still } from "./indoor-real";
import { Surveyor } from "./land-real";
import { Bag, Bricks, Coffee, CoffeeStock, Door, Folk, House, Jute, Pane, SHIRTS } from "./village-real";
import { RealArm, Side } from "./water-real";
import { Alert, Feed, fade, Live, put, Say, Scene } from "./research-scene";

// Agro-informatics research: a cooperative on one database, knowledge that
// stays in the community and air quality early warning. Example values.

// ------------------------------------------------------------ cooperative

const YARD: Pt = [124, 138];
const [YW, YD] = [226, 92];
const TRIPS = 3;
const LEG = 0.3;
const trip = (u: number) => clamp(Math.floor(u / LEG), 0, TRIPS - 1);
const haul = (u: number) => { const g = (u - trip(u) * LEG) / LEG; return { g, x: mix(62, 134, ramp(g, 0.08, 0.42)) - 72 * ramp(g, 0.62, 0.95), full: g > 0.06 && g < 0.5, back: g > 0.6 && g < 0.97 }; };
/** The sack lies across the shoulders until it is on the scale. */
const loaded = (u: number) => u < 0.9 && haul(u).full && haul(u).g < 0.44;
const weighed = (k: number) => k * LEG + 0.5 * LEG;
const wipe = (u: number) => 1 - ramp(u, 0.965, 0.99);
const LOADS = [32, 27, 41];

/** Where the weighed sacks wait beside the cooperative. */
const pile = (k: number): Pt => at(YARD, 199 + k * 11, 85);
/** The porter walks to the scale once a sack is weighed and brings it back. */
const porter = (u: number): [number, number] => { const f = u < 0.9 ? pulse(haul(u).g, 0.44, 0.6, 0.66, 0.85) : 0; return [mix(190 + 11 * (u < 0.9 ? trip(u) : 2), 165, f), mix(78, 83, f)]; };
const GRASS = ["#3F7A35", "#6FA64C", "#A5CB6B"];

/** Platform scale with a post; the display is drawn by the scene. */
function Scale() {
  const paint = usePaint();
  const [x, y] = at(YARD, 156, 62);
  return (
    <>
      <polygon points={poly([at(YARD, 136, 64), at(YARD, 138, 82), at(YARD, 162, 82), at(YARD, 160, 64)])} fill="#06140E" fillOpacity={0.3} />
      <Box at={YARD} x={138} y={62} w={18} d={16} h={3} top="#5D6E6C" left="#4A5A59" right="#33413F" /><Box at={YARD} x={137} y={61} z={3} w={20} d={18} h={2} top="#DDE6E3" left="#A9BBB6" right="#7C918C" />
      <Ground o={at(YARD, 137, 61, 5)}><path d="M3 3 h14 M3 7 h14 M3 11 h14 M3 15 h14" stroke="#9DB1AC" strokeWidth={0.8} strokeDasharray="2 1.500" /></Ground>
      <rect x={x - 1.500} y={y - 36} width={3} height={33} fill={paint("metal")} />
    </>
  );
}

export function CooperativeScene() {
  const t = useT();
  const levels = [
    { d: "M262 124 L278 92 H362 L378 124 Z", side: "M378 124 L362 92 L369 88 L387 118 Z", top: "M278 92 L286 88 H369 L362 92 Z", dark: "#1C8D70", light: "#A5F3D7", fill: MINT, ink: "#0B2A22", y: 112, name: t({ en: "Transactions", id: "Transaksi" }), from: 0.2 },
    { d: "M281 86 L297 54 H343 L359 86 Z", side: "M359 86 L343 54 L350 50 L368 80 Z", top: "M297 54 L305 50 H350 L343 54 Z", dark: "#2B8890", light: "#B5E9EC", fill: "#5CC5CB", ink: "#0B2A22", y: 75, name: t({ en: "Reports", id: "Laporan" }), from: 0.47 },
    { d: "M300 48 L320 8 L340 48 Z", side: "M340 48 L320 8 L349 42 Z", top: "", dark: "#AD8430", light: "#F6DD9C", fill: DRY, ink: "#3A2A08", y: 40, name: "", from: 0.78 },
  ];
  const scale = at(YARD, 146, 70);
  const shop = at(YARD, 190, 30, 62);
  return (
    <Scene
      seconds={18} still={0.9}
      label={{
        en: "Example: coffee farmers bring their harvest to the cooperative. Each delivery is weighed and recorded, the records become reports, and the board decides on the same data",
        id: "Contoh: petani kopi membawa panen ke koperasi. Setiap setoran ditimbang dan dicatat, catatan itu menjadi laporan, lalu pengurus memutuskan dari data yang sama",
      }}
      steps={[
        [-0.02, 0.38, { en: "Each delivery is weighed, recorded", id: "Setiap setoran ditimbang dan dicatat" }],
        [0.38, 0.72, { en: "Records become reports", id: "Catatan menjadi laporan" }],
        [0.72, 1.02, { en: "The board decides on shared data", id: "Pengurus memutuskan dari data yang sama" }],
      ]}
    >
      {(c, _live, uid) => (
        <Real uid={uid}>
          <CoffeeStock uid={uid} />
          <Still>
            <Plot o={YARD} w={YW} d={YD} h={13} top="#5C9443" tones={GRASS} />
            <Ground o={YARD}>
              <rect x={3} y={3} width={98} height={60} rx={8} fill="#6B4A2E" fillOpacity={0.75} /><Grain x={5} y={5} w={94} d={56} n={70} tones={["#4A3220", "#9A7450"]} seed={4} />
              <path d="M16 76 H152 L178 60" stroke="#8C7445" strokeWidth={20} fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M16 76 H152 L178 60" stroke="#CDB483" strokeWidth={17} fill="none" strokeLinecap="round" strokeLinejoin="round" /><Grain x={14} y={69} w={140} d={14} n={90} tones={["#A78B58", "#EBD9AE"]} seed={9} />
            </Ground>
            <Tufts o={YARD} spots={fringe(YW, YD, 46)} />
            <RealTree at={at(YARD, 128, 14)} s={0.95} />
            {[[14, 12], [38, 12], [62, 12], [86, 12], [14, 33], [38, 33], [62, 33], [86, 33], [14, 54], [38, 54]].map(([x, y], i) => <Coffee key={`${x}${y}`} uid={uid} p={at(YARD, x, y)} s={0.86} i={i} />)}
            <House o={YARD} x={156} y={8} w={60} d={44} h={34} rise={24} over={5}>
              <Door o={YARD} x={177} y={52} w={17} h={25} open /><Pane o={YARD} x={161} y={52} z={11} w={11} h={12} /><Pane o={YARD} x={200} y={52} z={11} w={11} h={12} />
            </House>
          </Still>
          <Folk c={c} p={at(YARD, 207, 58)} s={0.7} shirt="plum" />
          <Scale />
          <g transform={put([at(YARD, 156, 62)[0], at(YARD, 156, 62)[1] - 42])}><rect x={-21} y={-10} width={42} height={19} rx={3.500} fill="#E3EAE7" stroke="#8CA19C" strokeWidth={0.8} /><rect x={-18} y={-7.500} width={36} height={14} rx={2} fill="#0A1F24" /><Say c={c} f={(u) => { const s = haul(u); return s.g > 0.45 && s.g < 0.61 && u < 0.9 ? `${LOADS[trip(u)]} kg` : "0"; }} x={0} y={4} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={GREEN} /></g>
          <g transform={put(at(YARD, 170, 70), 0.76)}><Surveyor c={c} hat={false} /></g>
          {/* A porter takes each weighed sack to the row beside the door. */}
          <Live c={c} f={(u) => { const p = porter(u); return { transform: put(at(YARD, ...p), 0.8) }; }}><Farmer c={c} arms={false} hat={false} shirt={SHIRTS.clay} swing={stride((u) => porter(u)[0] * 1.2)} /></Live>
          {[0, 1, 2].map((k) => <Live key={k} c={c} f={(u) => {
            const g = (u - k * LEG) / LEG;
            const [x, y] = at(YARD, ...porter(u));
            const p = mixPt(mixPt([scale[0], scale[1] - 5], [x - 1, y - 6], ramp(g, 0.6, 0.66)), pile(k), ramp(g, 0.84, 0.9));
            return { transform: put(p, 0.84), opacity: g > 0.43 ? fade(wipe(u)) : 0 };
          }}><Jute /></Live>)}
          {([-1, 1] as const).map((m) => <RealArm key={m} c={c} s={0.8} bend={m > 0 ? -1 : 1} shirt={SHIRTS.clay} from={(u) => { const [x, y] = at(YARD, ...porter(u)); return [x + m * 5, y - 26]; }} to={(u) => { const [x, y] = at(YARD, ...porter(u)); const g = haul(u).g; return mixPt([x + m * 7, y - 10], [x + m * 7.500, y - 17], u < 0.9 ? pulse(g, 0.58, 0.64, 0.84, 0.9) : 0); }} />)}

          <Live c={c} f={(u) => { const s = haul(u); const face = 1 - 2 * (ramp(s.g, 0.625, 0.66) - ramp(s.g, 0.96, 0.999)); return { transform: `${put(at(YARD, u < 0.9 ? s.x - 8 : 54, 76))} scale(${u < 0.9 ? Math.round(86 * face) / 100 || 0.01 : 0.86} 0.86)` }; }}>
            <Live c={c} f={(u) => ({ opacity: loaded(u) ? 1 : 0 })}><g transform="translate(0 -36) scale(1.75 1.35)"><Bag kind="jute" /></g></Live>
            <Farmer c={c} arms={false} swing={stride((u) => (u < 0.9 ? haul(u).x * 1.2 : 0))} />
            {([-1, 1] as const).map((m) => <RealArm key={m} c={c} bend={m > 0 ? -1 : 1} from={() => [m * 6, -33]} to={(u) => { const g = haul(u).g; const busy = u < 0.9 ? pulse(g, 0.44, 0.48, 0.6, 0.65) : 0; const q: Pt = loaded(u) ? [m * 11, -40] : [m * 8.500, -13]; return mixPt(q, [15, -25 + m * 3], busy); }} />)}
          </Live>

          <Panel x={8} y={8} w={142} h={92} />
          <text x={20} y={27} fontSize={12} fontWeight={600} fill="#FFFFFF">{t({ en: "Deliveries", id: "Setoran kopi" })}</text>
          {LOADS.map((kg, k) => (
            <Live key={kg} c={c} f={(u) => ({ opacity: fade(ramp(u, weighed(k), weighed(k) + 0.03) * wipe(u)) })}>
              <rect x={18} y={35 + k * 20} width={122} height={16} rx={5} fill="#FFFFFF" fillOpacity={0.12} /><text x={26} y={47 + k * 20} fontSize={11} fill={LINE}>{t({ en: "Farmer", id: "Petani" })} {k + 1}</text><text x={132} y={47 + k * 20} textAnchor="end" fontSize={11.500} fontWeight={600} fill={GREEN}>{kg} kg</text>
            </Live>
          ))}
          <Feed c={c} way={(f) => [mix(shop[0], 320, f) + 22 * Math.sin(f * Math.PI), mix(shop[1], 128, f)]} on={(u) => pulse(u, 0.17, 0.2, 0.94, 0.97)} speed={12} />
          <Feed c={c} way={(f) => [mix(346, shop[0] + 26, f) + 46 * Math.sin(f * Math.PI), mix(60, shop[1] + 4, f)]} on={(u) => pulse(u, 0.84, 0.87, 0.94, 0.97)} speed={12} />
          {levels.map((l, k) => {
            const solid = (front: string, side: string, top: string) => <><path d={l.side} fill={side} />{l.top && <path d={l.top} fill={top} />}<path d={l.d} fill={front} /><path d={l.d} fill={`url(#lit${uid})`} /></>;
            return (
              <g key={l.d}>
                <g stroke={LINE} strokeOpacity={0.3} strokeWidth={0.7} strokeLinejoin="round">{solid("#0F4754", "#09323C", "#1A6371")}</g>
                <Live c={c} f={(u) => ({ opacity: fade(ramp(u, l.from, l.from + 0.06) * wipe(u)) })}>{solid(l.fill, l.dark, l.light)}{k < 2 ? <text x={320} y={l.y} textAnchor="middle" fontSize={k ? 11 : 12.500} fontWeight={600} fill={l.ink}>{l.name}</text> : <path d="M313 38 l5 5.500 l10 -12" stroke={l.ink} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />}</Live>
              </g>
            );
          })}
          <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.8, 0.84) * wipe(u)) })}><text x={346} y={26} fontSize={11.5} fontWeight={600} fill={DRY}>{t({ en: "Decision", id: "Putusan" })}</text></Live>
        </Real>
      )}
    </Scene>
  );
}

// -------------------------------------------------------------- knowledge

const TOPICS = [
  { fill: "#29C7D6", name: { en: "Water", id: "Air" } },
  { fill: DRY, name: { en: "Soil", id: "Tanah" } },
  { fill: MINT, name: { en: "Crop", id: "Tanaman" } },
];
const shelfY = (k: number) => 121 + k * 49;
// The soil shelf stays thin until somebody with the experience fills it.
const BOOKS = [
  { k: 0, slot: 0, a: 0.04 }, { k: 2, slot: 0, a: 0.08 }, { k: 0, slot: 1, a: 0.12 }, { k: 2, slot: 1, a: 0.16 }, { k: 0, slot: 2, a: 0.2 }, { k: 2, slot: 2, a: 0.24 }, { k: 0, slot: 3, a: 0.28 }, { k: 2, slot: 3, a: 0.3 },
  { k: 1, slot: 0, a: 0.48 }, { k: 1, slot: 1, a: 0.52 }, { k: 1, slot: 2, a: 0.56 }, { k: 1, slot: 3, a: 0.6 },
];
const bookAt = (k: number, slot: number): Pt => [160 + slot * 20, shelfY(k) - 17];

const COVERS: Record<string, [string, string]> = { [TOPICS[0].fill]: ["#1F9FB4", "#0C5668"], [TOPICS[1].fill]: ["#D9A441", "#85591B"], [TOPICS[2].fill]: ["#2FAE86", "#12604A"] };
/** A bound notebook seen from its spine, 17 wide and 34 high. */
function Book({ fill, i = 0 }: { fill: string; i?: number }) {
  const [front, dark] = COVERS[fill];
  const w = 7.6 + (i % 3) * 0.5;
  return (
    <>
      <rect x={-w} y={-15.500 + (i % 3) * 1.300} width={w * 2} height={32 - (i % 3) * 1.300} rx={2} fill={front} /><path d={`M${w * 0.3} ${-15.500 + (i % 3) * 1.300} H${w - 2} q2 0 2 2 V14.500 q0 2 -2 2 H${w * 0.3} Z`} fill={dark} fillOpacity={0.55} /><path d={`M${-w * 0.62} -12 V14`} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1.700} strokeLinecap="round" />
      <path d={`M${-w} -10.500 H${w} M${-w} -8.700 H${w} M${-w} 11.500 H${w}`} stroke="#F6E3A8" strokeOpacity={0.9} strokeWidth={0.8} /><rect x={-w * 0.66} y={-5.500} width={w * 1.32} height={11} rx={1} fill="#F7F1DD" /><path d={`M${-w * 0.4} -2.500 H${w * 0.4} M${-w * 0.4} 0 H${w * 0.4} M${-w * 0.4} 2.500 H${w * 0.1}`} stroke="#5E4A34" strokeWidth={0.9} />
    </>
  );
}

/** Wooden bookcase with three shelves and two doors below. */
function Bookcase({ title }: { title: string }) {
  const paint = usePaint();
  const grain = (x: number, y: number, w: number, h: number, n: number, seed: number) => <path d={Array.from({ length: n }, (_, i) => `M${r1(x + rnd(seed + i * 3) * w)} ${r1(y + rnd(seed + i * 3 + 1) * h * 0.5)} q${r1(rnd(seed + i) * 2 - 1)} ${r1(h * 0.2)} 0 ${r1(h * 0.42)}`).join("")} stroke="#5A3A1C" strokeOpacity={0.4} strokeWidth={0.6} fill="none" />;
  return (
    <>
      <ellipse cx={180} cy={281} rx={108} ry={11} fill={paint("shade")} />
      <path d="M262 62 L272 57 V272 L262 280 Z" fill="#4E3318" /><path d="M90 62 L100 57 H272 L262 62 Z" fill="#D9AE78" />
      <rect x={90} y={62} width={172} height={218} fill={paint("wood")} />{grain(91, 64, 8, 210, 9, 3)}{grain(252, 64, 9, 210, 9, 40)}
      <rect x={100} y={84} width={152} height={144} fill="#3A2716" /><rect x={100} y={84} width={152} height={9} fill="#120A04" fillOpacity={0.35} /><path d={Array.from({ length: 7 }, (_, i) => `M${119 + i * 19} 84 V228`).join("")} stroke="#1E1209" strokeWidth={0.8} /><rect x={100} y={84} width={7} height={144} fill="#120A04" fillOpacity={0.3} />
      <rect x={100} y={66} width={152} height={16} rx={1.500} fill="#6B4522" /><text x={176} y={78} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#F9F1DC">{title}</text>
      {[0, 1].map((k) => <g key={k}><rect x={101 + k * 76} y={233} width={74} height={42} rx={1} fill="#B5844C" stroke="#5E4022" strokeWidth={1} /><rect x={107 + k * 76} y={238} width={62} height={32} fill="#A8783F" stroke="#7D5527" strokeWidth={0.8} /><path d={`M107 270 V238 H169`} transform={`translate(${k * 76} 0)`} stroke="#5E4022" strokeOpacity={0.7} strokeWidth={0.9} fill="none" />{grain(109 + k * 76, 239, 58, 30, 12, 70 + k * 30)}<circle cx={k ? 182 : 170} cy={254} r={2.200} fill={paint("brass")} stroke="#5E4022" strokeWidth={0.4} /></g>)}
    </>
  );
}

export function KnowledgeScene() {
  const t = useT();
  const asked = (u: number) => pulse(u, 0.7, 0.72, 0.965, 0.985);
  const lend = (u: number) => ramp(u, 0.77, 0.86);
  return (
    <Scene
      seconds={20} still={0.93}
      label={{
        en: "Example: field notes and experience are sorted by topic on shared shelves. The soil shelf turns out to be empty, an experienced farmer fills it, and a young farmer then finds the answer",
        id: "Contoh: catatan lapangan dan pengalaman disusun per topik di rak bersama. Rak tanah ternyata kosong, petani berpengalaman mengisinya, lalu petani muda menemukan jawabannya",
      }}
      steps={[
        [-0.02, 0.36, { en: "Notes are sorted by topic", id: "Catatan disusun per topik" }],
        [0.36, 0.69, { en: "A gap shows; experience fills it", id: "Celah terlihat, pengalaman mengisinya" }],
        [0.69, 1.02, { en: "Anyone can find the answer", id: "Siapa pun dapat menemukan jawabannya" }],
      ]}
    >
      {(c, _live, uid) => (
        <Real uid={uid}>
          <Still>
            {/* Plank floor. */}
            <path d="M30 262 H368 L396 300 H4 Z" fill={`url(#wood${uid})`} /><path d={Array.from({ length: 11 }, (_, i) => `M${30 + i * 33.800} 262 L${4 + i * 39.200} 300`).join("")} stroke="#6B4522" strokeOpacity={0.7} strokeWidth={0.9} /><path d="M4 300 H396 V304 H4 Z" fill="#5E4022" /><path d="M58 269 H92 M120 292 H160 M214 284 H254 M300 274 H330 M330 294 H376 M22 290 H52" stroke="#6B4522" strokeOpacity={0.6} strokeWidth={0.8} />
            <Bookcase title={t({ en: "Shared knowledge", id: "Pengetahuan bersama" })} />
            {TOPICS.map((q, k) => <g key={q.fill}><Shelf x={98} y={shelfY(k)} w={156} h={3} t={5.500} /><rect x={103} y={shelfY(k) - 25} width={45} height={18} rx={1.500} fill="#FBF6E6" stroke="#B9A67C" strokeWidth={0.7} /><circle cx={125.500} cy={shelfY(k) - 25} r={1.500} fill={q.fill} /><text x={125.500} y={shelfY(k) - 11.500} textAnchor="middle" fontSize={k === 2 ? 9.500 : 11} fontWeight={600} fill={INK}>{t(q.name)}</text></g>)}
          </Still>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.36, 0.39, 0.47, 0.5)) })}><rect x={152} y={shelfY(1) - 35} width={94} height={33} rx={5} fill={WARN} fillOpacity={0.2} stroke={WARN} strokeWidth={2} strokeDasharray="5 4" /><text x={199} y={shelfY(1) - 14} textAnchor="middle" fontSize={12} fontWeight={600} fill="#FFD5C3">{t({ en: "Gap", id: "Celah" })}</text></Live>

          <g transform="translate(50 290) scale(1.5)"><Farmer c={c} arms={false} /><RealArm c={c} from={() => [-6, -33]} to={() => [-9, -13]} /></g>
          {/* A box of field notes stands at the feet. */}
          <g transform="translate(18 292)"><ellipse cx={4} cy={1} rx={24} ry={5} fill={`url(#shade${uid})`} /><path d="M-11 -18 L-7 -27 L-1 -25 L0 -30 L8 -28 L9 -18 Z" fill="#F7F1DD" /><path d="M-5 -23 l5 1.500 M2 -26 l5 1.200 M2 -23 l5 1.200" stroke="#8A7246" strokeWidth={0.8} /><path d="M-15 -19 H13 V0 H-15 Z" fill="#C4955C" /><path d="M13 -19 L19 -23 V-4 L13 0 Z" fill="#8A6236" /><path d="M-15 -19 L-19 -14 H9 L13 -19 Z" fill="#DDB37B" /><path d="M-4 -14 h8" stroke="#6E4E2A" strokeWidth={1.600} strokeLinecap="round" /></g>
          <RealArm c={c} s={1.5} from={() => [59, 241]} to={(u) => { const b = BOOKS.reduce((m, q) => Math.max(m, pulse(u, q.a - 0.018, q.a, q.a + 0.005, q.a + 0.022)), 0); return [mix(70, 83, b), mix(262, 222, b)]; }} />
          {BOOKS.map(({ k, slot, a }, i) => {
            const end = bookAt(k, slot);
            const sent = k === 1 && slot === 3;
            return <Live key={i} c={c} f={(u) => {
              const f = ramp(u, a, a + 0.07);
              const p = mixPt([83, 216], end, f);
              return { transform: put([p[0], p[1] - 40 * Math.sin(f * Math.PI)], 1, (1 - f) * -25), opacity: u > a ? fade(wipe(u) * (sent ? 1 - ramp(u, 0.765, 0.77) : 1)) : 0 };
            }}><Book fill={TOPICS[k].fill} i={i} /></Live>;
          })}

          <g transform="translate(332 290) scale(1.5)">
            <Farmer c={c} arms={false} hat={false} shirt={SHIRTS.sky} />
            <RealArm c={c} from={() => [-6, -33]} to={() => [-11, -22]} shirt={SHIRTS.sky} /><RealArm c={c} bend={-1} from={() => [6, -33]} to={() => [9, -13]} shirt={SHIRTS.sky} />
            <rect x={-17} y={-38} width={10} height={17} rx={1.600} fill="#10191D" stroke="#C9D6D2" strokeWidth={0.7} /><Live c={c} as="rect" x={-16} y={-36.300} width={8} height={13.500} rx={0.6} f={(u) => ({ fill: lend(u) > 0.98 && u < 0.97 ? MINT : "#1C7480" })} /><path d="M-14.500 -33 h5 M-14.500 -30.500 h5 M-14.500 -28 h3" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={0.8} /><circle cx={-8} cy={-23.500} r={2} fill="#DBA377" stroke="#9A6440" strokeWidth={0.4} />
          </g>
          <Live c={c} f={(u) => ({ opacity: fade(asked(u)) })}>
            <path d="M278 116 h106 a10 10 0 0 1 10 10 v40 a10 10 0 0 1 -10 10 h-44 l-8 12 l-4 -12 h-50 a10 10 0 0 1 -10 -10 v-40 a10 10 0 0 1 10 -10 Z" fill="#FFFFFF" />
            <Live c={c} f={(u) => ({ opacity: fade(1 - ramp(u, 0.87, 0.89)) })}><text x={331} y={142} textAnchor="middle" fontSize={11.500} fontWeight={600} fill={INK}>{t({ en: "My soil is acidic.", id: "Tanah saya masam." })}</text><text x={331} y={159} textAnchor="middle" fontSize={11.500} fill="#0B6477">{t({ en: "What helps?", id: "Apa solusinya?" })}</text></Live>
            <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.89, 0.91)) })}><Tick x={290} y={146} r={9} /><text x={306} y={142} fontSize={11.500} fontWeight={600} fill={INK}>{t({ en: "Lime, then", id: "Beri kapur," })}</text><text x={306} y={158} fontSize={11.500} fill="#0B6477">{t({ en: "test again", id: "lalu uji lagi" })}</text></Live>
          </Live>
          <Live c={c} f={(u) => { const f = lend(u); const p = mixPt(bookAt(1, 3), [314, 247], f); return { transform: put([p[0], p[1] - 24 * Math.sin(f * Math.PI)], mix(1.1, 0.4, f), f * 200), opacity: u > 0.765 && f < 0.99 ? 1 : 0 }; }}><Book fill={DRY} /></Live>
        </Real>
      )}
    </Scene>
  );
}

// -------------------------------------------------------------------- air

const SHED: Pt = [132, 74];
const [HW, HD, HH] = [142, 86, 60];
const LIMIT = 0.55;
const smoky = (u: number) => 0.14 + 0.72 * ramp(u, 0.08, 0.42) - 0.7 * ramp(u, 0.6, 0.9);
const alarmAt = 0.315;
const vent = (u: number) => pulse(u, 0.56, 0.6, 0.96, 0.99);
const airState = (u: number) => (smoky(u) > LIMIT ? 2 : smoky(u) > 0.34 ? 1 : 0);

/** Workshop with walls of woven bamboo on a concrete floor. */
function Shed() {
  const paint = usePaint();
  const weave = (w: number) => <>
    <rect width={w} height={HH} fill="#CDAE74" />
    {["#E9D19C", "#9C7A42"].map((tone, k) => <path key={tone} d={Array.from({ length: Math.floor(w / 4) * 13 }, (_, i) => { const [a, b] = [Math.floor(i / 13), i % 13]; return (a + b) % 2 === k ? (k ? `M${a * 4 + 2} ${b * 4 + 0.5}v3.200` : `M${a * 4 + 0.4} ${b * 4 + 2}h3.200`) : ""; }).join("")} stroke={tone} strokeOpacity={0.75} strokeWidth={1.500} />)}
    <rect y={HH - 9} width={w} height={9} fill="#A79D8C" /><path d={`M0 ${HH - 9} H${w}`} stroke="#6B6252" strokeWidth={0.8} />
    {[0, w / 2 - 1.500, w - 3].map((x) => <rect key={x} x={x} width={3} height={HH} fill="#7A5430" />)}<rect width={w} height={3.500} fill="#8A6238" />
  </>;
  return (
    <>
      <ellipse cx={at(SHED, HW / 2, HD / 2)[0]} cy={at(SHED, HW / 2, HD / 2)[1] + 12} rx={(HW + HD) * 0.5} ry={(HW + HD) * 0.28} fill={paint("shade")} />
      <Box at={SHED} x={0} y={0} z={-8} w={HW} d={HD} h={8} top="#A9AFA8" left="#8C938D" right="#626A65" />
      <Ground o={SHED}><Grain w={HW} d={HD} n={120} tones={["#8A918B", "#C9CEC7"]} seed={6} /><path d="M0 43 H142 M47 0 V86 M95 0 V86" stroke="#7D857F" strokeWidth={0.7} /><path d="M52 62 q18 -9 34 0 q8 9 -8 13 q-28 5 -26 -13 Z" fill="#DDEBEA" fillOpacity={0.28} /></Ground>
      <Side p={at(SHED, 0, 0, HH)}>{weave(HD)}</Side><Face o={at(SHED, 0, 0, HH)}>{weave(HW)}<rect width={HW} height={HH} fill="#2A1A08" fillOpacity={0.16} /></Face>
      <path d={line([at(SHED, 0, HD, HH), at(SHED, 0, 0, HH), at(SHED, HW, 0, HH)])} stroke="#5E4022" strokeWidth={4} fill="none" strokeLinejoin="round" /><path d={line([at(SHED, 0, HD, HH), at(SHED, 0, 0, HH), at(SHED, HW, 0, HH)])} transform="translate(0 -1)" stroke="#B98B57" strokeWidth={1.300} fill="none" strokeLinejoin="round" />
    </>
  );
}
/** Firewood waiting beside the stove. */
const Logs = () => <>{([[50, 62, 0], [50, 69, 0], [50, 65.500, 4.500]] as [number, number, number][]).map(([x, y, z]) => { const [a, b] = [at(SHED, x - 22, y, z + 2.600), at(SHED, x, y, z + 2.600)]; return <g key={`${y}${z}`}><path d={line([a, b])} stroke="#5E4022" strokeWidth={5.400} strokeLinecap="round" /><path d={line([a, b])} transform="translate(-0.500 -1.200)" stroke="#8C6438" strokeWidth={2.200} strokeLinecap="round" /><ellipse cx={b[0] + 0.8} cy={b[1]} rx={2.300} ry={2.800} fill="#DDB37B" stroke="#8A6236" strokeWidth={0.5} /><ellipse cx={b[0] + 0.8} cy={b[1]} rx={1} ry={1.300} fill="none" stroke="#A8783F" strokeWidth={0.5} /></g>; })}</>;
/** Table with pressed tofu on banana leaves. */
function TofuTable() {
  const paint = usePaint();
  const [x, y] = at(SHED, 112, 62);
  return (
    <>
      <ellipse cx={x} cy={y} rx={42} ry={18} fill={paint("shade")} />
      {[[94, 52], [130, 52], [94, 72], [130, 72]].map(([a, b]) => <Box key={`${a}${b}`} at={SHED} x={a - 1} y={b - 1} w={3} d={3} h={11} top="#8C6438" left="#8C6438" right="#5E4022" />)}
      <Box at={SHED} x={91} y={49} z={11} w={42} d={26} h={2.500} top="#C99C64" left="#8C6438" right="#5E4022" />
      <Ground o={at(SHED, 91, 49, 13.500)}><path d="M1 6 H41 M1 13 H41 M1 20 H41" stroke="#8C6438" strokeWidth={0.6} /><path d="M2 2 Q20 -1 40 3 L39 23 Q20 27 3 23 Z" fill="#3F8A48" /><path d="M3 12 H39 M8 3 l-3 9 M16 2 l-3 10 M24 2 l-3 10 M32 2 l-3 10" stroke="#7FC06A" strokeWidth={0.6} /></Ground>
      {[[95, 53], [108, 53], [121, 53], [95, 64], [108, 64], [121, 64]].map(([a, b]) => <g key={`${a}${b}`}><Box at={SHED} x={a} y={b} z={13.500} w={9} d={7} h={5} top="#FFFCEF" left="#EFE5C6" right="#CFC19A" /><Ground o={at(SHED, a, b, 18.500)}><path d="M1 1 H8 M1 3.500 H8 M1 6 H8 M2.500 0.500 V6.500 M6 0.500 V6.500" stroke="#E3D7B2" strokeWidth={0.5} /></Ground></g>)}
    </>
  );
}

export function AirScene() {
  const t = useT();
  const [AX, AY] = [(u: number) => 24 + u * 266, (v: number) => 290 - v * 62];
  const go = (u: number) => pulse(u, 0.44, 0.54, 0.9, 0.98);
  const walk = (u: number): Pt => at(SHED, mix(62, 94, go(u)), mix(40, 15, go(u)));
  const stir = (u: number) => 1 - clamp(go(u) * 12);
  const ring = (u: number): Pt => [pot[0] + 5 + 6 * Math.cos(u * Math.PI * 2 * 14), pot[1] - 3 + 2.400 * Math.sin(u * Math.PI * 2 * 14)];
  const button = at(SHED, 98, 0, 22);
  const fan = at(SHED, 116, 0, 44);
  const pot = at(SHED, 30, 34, 22);
  const states = [{ en: "Good", id: "Baik" }, { en: "Moderate", id: "Sedang" }, { en: "Unhealthy", id: "Tidak sehat" }];
  const lamp = ["#45DFB1", DRY, WARN];
  return (
    <Scene
      seconds={18} still={0.5}
      label={{
        en: "Example: smoke from a tofu boiler builds up in a workshop. When PM2.5 passes the limit, a three-colour light turns red and a phone gets a warning. A worker switches on the fan and the air clears",
        id: "Contoh: asap tungku tahu menumpuk di ruang produksi. Saat PM2.5 melewati batas, lampu tiga warna menjadi merah dan ponsel menerima peringatan. Pekerja menyalakan kipas dan udara kembali bersih",
      }}
      steps={[
        [-0.02, alarmAt, { en: "Cooking tofu fills the room with smoke", id: "Asap memasak tahu memenuhi ruangan" }],
        [alarmAt, 0.58, { en: "The sensor warns in time", id: "Sensor memberi peringatan dini" }],
        [0.58, 1.02, { en: "Fan on, the air clears", id: "Kipas menyala, udara kembali bersih" }],
      ]}
    >
      {(c, _live, uid) => (
        <Real uid={uid}>
          <defs><radialGradient id={`soot${uid}`}><stop offset="0" stopColor="#8C918F" stopOpacity={0.85} /><stop offset="0.6" stopColor="#A3A8A5" stopOpacity={0.42} /><stop offset="1" stopColor="#B4B9B6" stopOpacity={0} /></radialGradient><radialGradient id={`glow${uid}`}><stop offset="0" stopColor="#FFB04A" stopOpacity={0.75} /><stop offset="1" stopColor="#FF7A2A" stopOpacity={0} /></radialGradient></defs>
          <Still><Shed /></Still>

          {/* Exhaust fan in the far wall, with its switch. */}
          <g transform={`matrix(0.866 0.46 0 1 ${fan[0]} ${fan[1]})`}><rect x={-15} y={-15} width={30} height={30} rx={1.500} fill="#C9D4D1" stroke="#7C918C" strokeWidth={0.8} /><circle r={13} fill="#0B1B20" stroke="#8CA19C" strokeWidth={1.400} /><Live c={c} as="path" fill="#B7C7C3" d="M0 0 C-3 -5 -3 -10 1 -12 C5 -9 3 -4 0 0 Z M0 0 C5 -1 10 2 10 7 C5 8 2 4 0 0 Z M0 0 C-2 5 -7 8 -11 5 C-9 1 -4 0 0 0 Z" f={(u) => ({ transform: `rotate(${Math.round((u > 0.56 && u < 0.99 ? (u - 0.56) * 11000 : 0) % 360)})` })} /><circle r={2.600} fill="#E8EFED" stroke="#7C918C" strokeWidth={0.6} /><path d="M0 -13 V13 M-13 0 H13" stroke="#DCE6E3" strokeOpacity={0.75} strokeWidth={0.7} /><circle r={8} fill="none" stroke="#DCE6E3" strokeOpacity={0.75} strokeWidth={0.7} />{[[-12.800, -12.800], [12.800, -12.800], [-12.800, 12.800], [12.800, 12.800]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={0.9} fill="#6D817C" />)}</g>
          <g transform={`matrix(0.866 0.46 0 1 ${button[0]} ${button[1]})`}><rect x={-3.500} y={-5} width={7} height={10} rx={1} fill="#F2F6F4" stroke="#7C918C" strokeWidth={0.6} /><Live c={c} as="circle" r={2} f={(u) => ({ fill: vent(u) > 0.5 ? "#2FC48E" : "#C8503C" })} /></g>

          {/* Brick stove with its fire, the pan of soy milk, and firewood. */}
          <ellipse cx={at(SHED, 33, 38)[0]} cy={at(SHED, 33, 38)[1]} rx={42} ry={20} fill={`url(#shade${uid})`} />
          <Box at={SHED} x={14} y={18} w={34} d={32} h={20} top="#9A8F84" left="#B4603F" right="#7E3A26" /><Face o={at(SHED, 14, 50, 20)}><Bricks w={34} h={20} /></Face><Side p={at(SHED, 48, 18, 20)}><Bricks w={32} h={20} dark={0.32} /></Side>
          <g transform={`matrix(0.866 0.46 0 1 ${at(SHED, 31, 50).join(" ")})`}><path d="M-10 0 V-7 Q-10 -15 0 -15 Q10 -15 10 -7 V0 Z" fill="#6E3521" /><path d="M-8 0 V-7 Q-8 -13 0 -13 Q8 -13 8 -7 V0 Z" fill="#170A05" /><path d="M-7 -1 L5 -3.500 M-5 -3.500 L7 -1" stroke="#5A3A22" strokeWidth={2.400} strokeLinecap="round" />
            {([["#E8602A", 1], ["#FFB347", 0.66], ["#FFF0B0", 0.32]] as [string, number][]).map(([tone, s], i) => <Live key={tone} c={c} as="path" fill={tone} f={(u) => { const q = Math.sin(u * Math.PI * 2 * 31 + i) * 1.300; return { d: `M${r1(-6 * s)} -1 Q${r1(-7 * s)} ${r1(-5 * s + q * 0.5)} ${r1(-2.500 * s)} ${r1(-10 * s - q)} Q${r1(-1 * s)} ${r1(-6 * s)} ${r1(1.500 * s)} ${r1(-11 * s + q)} Q${r1(3 * s)} ${r1(-6 * s)} ${r1(5 * s)} ${r1(-7 * s - q)} Q${r1(7 * s)} -3 ${r1(6 * s)} -1 Z` }; }} />)}</g>
          <ellipse cx={at(SHED, 31, 58)[0]} cy={at(SHED, 31, 58)[1]} rx={19} ry={10} fill={`url(#glow${uid})`} />
          <path d={`M${pot[0] - 20} ${pot[1] - 4} Q${pot[0] - 18} ${pot[1] + 8} ${pot[0]} ${pot[1] + 9} Q${pot[0] + 18} ${pot[1] + 8} ${pot[0] + 20} ${pot[1] - 4} Z`} fill={`url(#metal${uid})`} /><ellipse cx={pot[0]} cy={pot[1] - 4} rx={20} ry={10} fill="#EEF4F2" /><ellipse cx={pot[0]} cy={pot[1] - 3.600} rx={18} ry={8.700} fill="#6D817C" /><ellipse cx={pot[0]} cy={pot[1] - 2.600} rx={16.800} ry={7.500} fill="#FBF4DE" /><path d={Array.from({ length: 16 }, (_, i) => `M${r1(pot[0] + Math.cos(i * 2.4) * Math.sqrt(i / 16) * 14)} ${r1(pot[1] - 2.600 + Math.sin(i * 2.4) * Math.sqrt(i / 16) * 5.800)}h.1`).join("")} stroke="#FFFFFF" strokeWidth={3.200} strokeLinecap="round" /><path d={`M${pot[0] - 13} ${pot[1] - 1} q6 4.500 14 4.500`} stroke="#D9CBA0" strokeWidth={0.9} fill="none" />
          <Fog c={c} n={7} size={9} on={() => 0.7} place={(i, f) => [pot[0] - 9 + ((i * 7) % 19) + 3 * Math.sin(f * 5 + i), pot[1] - 6 - f * 26]} />
          <Logs />


          {/* Sensor and warning light. */}
          <g transform={`matrix(0.866 0.46 0 1 ${at(SHED, 70, 0, 38).join(" ")})`}><rect x={-8} y={-10} width={18} height={24} rx={2} fill="#06191F" fillOpacity={0.3} /><rect x={-9} y={-12} width={18} height={24} rx={2} fill={`url(#shell${uid})`} stroke="#8CA19C" strokeWidth={0.6} /><path d="M-5.500 -8 h11 M-5.500 -5.500 h11 M-5.500 -3 h11 M-5.500 -0.500 h11" stroke="#33474B" strokeWidth={1.100} /><rect x={-6} y={3} width={8} height={5} rx={0.8} fill="#12323B" /><circle cx={5.500} cy={5.500} r={1.400} fill="#14B88A" /></g>
          <g transform={put(at(SHED, 9, 79))}><Pole h={46} w={3.200} /><rect x={-7.500} y={-79} width={15} height={37} rx={3.500} fill={`url(#cap${uid})`} stroke="#9DB1AC" strokeWidth={0.8} />{[2, 1, 0].map((k, i) => <g key={k}><circle cy={-71.500 + i * 11.500} r={4.700} fill="#0A0E10" /><Live c={c} as="circle" cy={-71.500 + i * 11.500} r={4.200} fill={lamp[k]} f={(u) => ({ opacity: airState(u) === k ? 1 : 0.16 })} /><path d={`M-5.400 ${-72.500 + i * 11.500} A5.400 5.400 0 0 1 5.400 ${-72.500 + i * 11.500}`} stroke="#5A6A6E" strokeWidth={1.300} fill="none" /><circle cx={-1.500} cy={-73 + i * 11.500} r={0.9} fill="#FFFFFF" fillOpacity={0.6} /></g>)}<Live c={c} as="circle" cy={-71.500} fill="none" stroke={WARN} strokeWidth={2} f={(u) => { const f = (u * 20) % 1; return { r: r1(6 + f * 16), opacity: airState(u) === 2 ? fade(1 - f) : 0 }; }} /></g>


          {/* Smoke rises from the boiler, hangs under the roof, then leaves through the fan. */}
          {Array.from({ length: 30 }, (_, i) => {
            const rest: Pt = at(SHED, 16 + ((i * 37) % 112), 8 + ((i * 23) % 58), 34 + ((i * 11) % 26));
            const born = 0.04 + (i / 30) * 0.36;
            const out = 0.6 + ((i * 7) % 30) / 30 * 0.26;
            return <Live key={i} c={c} as="circle" fill={`url(#soot${uid})`} f={(u) => {
              const a = ramp(u, born, born + 0.12);
              const b = ramp(u, out, out + 0.09);
              const p = mixPt(mixPt([pot[0] - 8, pot[1] + 2], rest, a), fan, b);
              return { cx: r1(p[0] + Math.sin(u * 22 + i) * 4 * a * (1 - b)), cy: r1(p[1] + Math.cos(u * 18 + i) * 2.5 * a), r: r1((8 + a * 15) * (1 - 0.6 * b)), opacity: fade(u < born ? 0 : 0.62 * ramp(a, 0, 0.3) * (1 - ramp(b, 0.75, 1))) };
            }} />;
          })}
          <Live c={c} f={(u) => ({ transform: put(walk(u), 0.86) })}><Farmer c={c} arms={false} hat={false} shirt={SHIRTS.mint} swing={stride((u) => walk(u)[0] * 1.3)} /><path d="M-5.500 -31 Q0 -29 5.500 -31 L6.500 -11 Q0 -9 -6.500 -11 Z" fill="#F4F1E4" /><path d="M2 -30 Q4 -30.300 5.500 -31 L6.500 -11 Q4 -10 2 -9.800 Z" fill="#B9B5A0" /></Live>
          <Live c={c} as="path" stroke="#A8783F" strokeWidth={2} strokeLinecap="round" fill="none" f={(u) => { const [x, y] = walk(u); const q = ring(u); return { d: line([[x - 5, y - 27], q]), opacity: fade(stir(u)) }; }} />
          <RealArm c={c} s={0.86} from={(u) => { const [x, y] = walk(u); return [x - 5, y - 28]; }} to={(u) => { const [x, y] = walk(u); const q = ring(u); return mixPt([x - 7.500, y - 11], mixPt([x - 5, y - 27], q, 0.3), stir(u)); }} />
          <RealArm c={c} s={0.86} bend={-1} from={(u) => { const [x, y] = walk(u); return [x + 5, y - 28]; }} to={(u) => { const [x, y] = walk(u); return mixPt(mixPt([x + 7.500, y - 11], [x - 4, y - 24], stir(u)), button, pulse(u, 0.535, 0.555, 0.58, 0.6)); }} />
          <TofuTable />

          {[0, 1, 2].map((k) => <Live key={k} c={c} as="path" stroke="#D6FBFF" strokeWidth={2} fill="none" strokeLinecap="round" f={(u) => { const f = (u * 24 + k / 3) % 1; return { d: `M${r1(fan[0] + 12 + f * 26)} ${r1(fan[1] - 20 - f * 16 + k * 7)} q6 -6 12 -4`, opacity: fade(vent(u) * Math.sin(f * Math.PI)) }; }} />)}

          <Panel x={296} y={12} w={96} h={100} />
          <text x={308} y={32} fontSize={12} fill={LINE}>PM2.5</text>
          <Say c={c} f={(u) => t(states[airState(u)])} x={308} y={54} fontSize={14} fontWeight={600} fill="#FFFFFF" />
          {lamp.map((l, k) => <Live key={l} c={c} as="rect" x={308 + k * 25} y={64} width={22} height={8} rx={4} fill={l} f={(u) => ({ opacity: airState(u) === k ? 1 : 0.25 })} />)}
          <Say c={c} f={(u) => (vent(u) > 0.5 ? t({ en: "Fan on", id: "Kipas menyala" }) : t({ en: "Fan off", id: "Kipas mati" }))} x={308} y={97} fontSize={11.5} fill={LINE} />
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, alarmAt + 0.02, alarmAt + 0.05, 0.64, 0.68)) })}>
            <rect x={318} y={122} width={52} height={82} rx={9} fill={INK} stroke="#F4FAF7" strokeWidth={2.400} /><rect x={324} y={130} width={40} height={62} rx={4} fill="#14606B" /><Alert x={344} y={150} r={11} /><text x={344} y={179} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="#FFFFFF">{t({ en: "Warning", id: "Awas" })}</text>
          </Live>

          <Panel x={8} y={214} w={384} h={86} />
          <rect x={24} y={AY(1)} width={266} height={AY(LIMIT) - AY(1)} fill={WARN} fillOpacity={0.13} /><path d={`M24 ${AY(LIMIT)} H290`} stroke={WARN} strokeWidth={1.5} strokeDasharray="5 4" /><path d="M24 290 H290" stroke={LINE} strokeOpacity={0.35} />
          <Trace c={c} x={AX} y={AY} />
          <g fontSize={11.5}><text x={302} y={AY(LIMIT) + 4} fill="#FFC9B3">{t({ en: "Limit", id: "Batas" })}</text><text x={302} y={288} fill={LINE}>{t({ en: "Example day", id: "Contoh hari" })}</text></g>
        </Real>
      )}
    </Scene>
  );
}

function Trace({ c, x, y }: { c: Clock; x: (u: number) => number; y: (v: number) => number }) {
  return (
    <>
      <Live c={c} as="path" fill="none" stroke="#FFFFFF" strokeWidth={2.8} strokeLinejoin="round" f={(u) => ({ d: line(Array.from({ length: Math.max(2, Math.round(u * 80)) }, (_, i): Pt => [x(i / 80), y(smoky(i / 80) + 0.025 * Math.sin(i * 1.7))])) })} />
      <Live c={c} as="circle" r={5.500} stroke="#FFFFFF" strokeWidth={2} f={(u) => ({ cx: r1(x(u)), cy: r1(y(smoky(u))), fill: [MINT, DRY, WARN][airState(u)] })} />
    </>
  );
}
