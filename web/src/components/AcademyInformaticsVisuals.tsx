import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { Farmer, fringe, Grain, Plot, Real, RealTree, Tufts } from "./field-real";
import { Fog, Still } from "./indoor-real";
import { RICE_TONES, RIPE_TONES, Rows } from "./land-real";
import { fade, Live, put } from "./research-scene";
import { Bag, Door, Folk, House, Pane, SHIRTS } from "./village-real";
import { RealArm } from "./water-real";
import { useT } from "../lib/i18n";
import { at, Box, clamp, DRY, GREEN, INK, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { CARD, Face, Ground, line, mix, mixPt, Panel, pulse, Step, stride, Tick, type Clock, WARN } from "./academy-scene";


// One moving picture per module of the agro-informatics syllabus. Each follows
// a piece of data through a real object, computed from one clock. All values
// are examples.

const RESET: [number, number] = [0.97, 0.99];
const arc = (a: Pt, b: Pt, f: number, h: number): Pt => { const p = mixPt(a, b, f); return [p[0], p[1] - h * 4 * f * (1 - f)]; };

// ------------------------------------------------------------ traceability

// One batch of rice drives from the field to the shop. Each stop writes a
// record sealed with a code made from its own text and the code before it, so
// changing an old record breaks the chain.
const ROUTE: Pt = [96, 24];
const seal = (text: string) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h & 0xffff).toString(16).padStart(4, "0"); };
const FACTS = ["farm:1000", "mill:640", "store:640", "shop:128x5"];
const SEALS = FACTS.reduce<string[]>((a, f) => [...a, seal(f + (a[a.length - 1] ?? ""))], []);
const FORGED = seal("mill:700" + SEALS[0]);
const HALT = [22, 92, 162, 226];
const REACH = [0.03, 0.17, 0.31, 0.45];
const wrote = (k: number) => REACH[k] + 0.03;
const drive = (u: number) => REACH.reduce((p, r, k) => (k ? mix(p, HALT[k], ramp(u, REACH[k - 1] + 0.06, r)) : p), HALT[0]);
const SCAN = 0.56;
const FAKE = 0.76;

/** Five sacks on the bed of the truck. */
const Load = ({ kind }: { kind: "paddy" | "rice" }) => <>{[[8, 4, 9], [18, 4, 9], [8, 12, 9], [18, 12, 9], [13, 8, 16]].map(([x, y, z]) => <g key={`${x}${y}`} transform={put(at([0, 0], x, y, z), 0.8)}><Bag kind={kind} /></g>)}</>;

/** Small lorry with a wooden bed. */
function Truck({ clock, uid }: { clock: Clock; uid: string }) {
  const q = (x: number, y: number, z: number) => at([0, 0], x, y, z);
  const spin = (u: number) => Math.round(((drive(u) / 4.2) * 57.3) % 360);
  const wheel = (wx: number) => { const [a, b] = q(wx, 17.500, 4.500); return <g key={wx} transform={`matrix(0.866 0.46 0 1 ${a} ${b})`}><path d="M-6.500 0 A6.500 6.500 0 0 1 6.500 0 Z" fill="#06191F" /><circle r={5.200} fill="#14191B" /><circle r={4} fill="#2C3538" /><circle r={2.900} fill="#C9D4D1" stroke="#7C918C" strokeWidth={0.5} /><Live c={clock} as="path" d="M-2.300 0 H2.300 M0 -2.300 V2.300" stroke="#5D6E6C" strokeWidth={0.8} f={(u) => ({ transform: `rotate(${spin(u)})` })} /><circle r={0.900} fill="#5D6E6C" /></g>; };
  const side = (a: Pt[], fill: string) => <polygon points={poly(a)} fill={fill} />;
  return (
    <Live c={clock} f={(u) => ({ transform: put(at(ROUTE, drive(u), 52)) })}>
      <ellipse cx={q(20, 10, 0)[0]} cy={q(20, 10, 0)[1]} rx={30} ry={15} fill={`url(#shade${uid})`} />
      <Box at={[0, 0]} x={0} y={1} z={4} w={38} d={15} h={3} top="#22343A" left="#1A2A2F" right="#0E1A1E" />
      <Box at={[0, 0]} x={-1} y={0} z={7} w={25} d={17} h={1.500} top="#A8783F" left="#7D5527" right="#5E4022" />
      <Box at={[0, 0]} x={-1} y={0} z={8.500} w={25} d={1} h={7} top="#D9AE78" left="#8C6438" right="#5E4022" />
      <Live c={clock} f={(u) => ({ opacity: fade(pulse(u, 0.035, 0.055, wrote(1) - 0.01, wrote(1) + 0.01)) })}><Load kind="paddy" /></Live><Live c={clock} f={(u) => ({ opacity: fade(pulse(u, wrote(1), wrote(1) + 0.02, wrote(3), wrote(3) + 0.02)) })}><Load kind="rice" /></Live>
      <Box at={[0, 0]} x={-1} y={16} z={8.500} w={25} d={1} h={6} top="#E5BE8A" left="#B5844C" right="#7D5527" /><path d={[10.500, 12.500].map((z) => line([q(-1, 17, z), q(24, 17, z)])).join("") + [1, 8, 15, 22].map((x) => line([q(x, 17, 8.500), q(x, 17, 14.500)])).join("")} stroke="#5E4022" strokeOpacity={0.65} strokeWidth={0.7} />
      {/* Cab with a sloping windscreen. */}
      {side([q(25, 17, 5), q(39, 17, 5), q(39, 17, 14), q(36, 17, 23), q(25, 17, 23)], "#2E9E93")}{side([q(39, 17, 5), q(39, 0, 5), q(39, 0, 14), q(39, 17, 14)], "#12665F")}{side([q(39, 17, 14), q(39, 0, 14), q(36, 0, 23), q(36, 17, 23)], "#1A7B73")}{side([q(25, 0, 23), q(36, 0, 23), q(36, 17, 23), q(25, 17, 23)], "#8FE0D2")}
      {side([q(38.700, 15.500, 14.800), q(38.700, 1.500, 14.800), q(36.400, 1.500, 21.800), q(36.400, 15.500, 21.800)], "#163C48")}{side([q(38.700, 12, 14.800), q(38.700, 8, 14.800), q(36.400, 10, 21.800), q(36.400, 14, 21.800)], "#8FC6CF")}
      {side([q(28, 17, 14), q(37.200, 17, 14), q(35, 17, 21.500), q(28, 17, 21.500)], "#163C48")}{side([q(30, 17, 14), q(32.500, 17, 14), q(34, 17, 21.500), q(31.500, 17, 21.500)], "#8FC6CF")}
      <path d={line([q(27, 17, 6.500), q(27, 17, 22)]) + line([q(25, 17, 12), q(39, 17, 12), q(39, 0, 12)])} stroke="#0B4A44" strokeOpacity={0.6} strokeWidth={0.7} fill="none" /><path d={line([q(29, 17, 11), q(31.500, 17, 11)])} stroke="#E8F1F0" strokeWidth={1} />
      <path d={line([q(39.500, 17, 5.500), q(39.500, 0, 5.500)])} stroke="#C9D4D1" strokeWidth={2} strokeLinecap="round" /><path d={line([q(39.200, 12, 9), q(39.200, 5, 9)])} stroke="#06191F" strokeWidth={2.400} />{[15, 2.500].map((y) => <ellipse key={y} cx={q(39.200, y, 9)[0]} cy={q(39.200, y, 9)[1]} rx={1.300} ry={1.700} fill="#FFF3C4" stroke="#C9D4D1" strokeWidth={0.5} />)}
      {[6, 32].map(wheel)}
    </Live>
  );
}

/** A sack carried between a door and the truck. */
function Hop({ clock, a, from, to, rice }: { clock: Clock; a: number; from: Pt; to: Pt; rice?: boolean }) {
  const p = (u: number) => arc(from, to, ramp(u, a, a + 0.024), 15);
  const x = useTransform(clock, (u) => p(u)[0]);
  const y = useTransform(clock, (u) => p(u)[1]);
  const opacity = useTransform(clock, (u) => pulse(u, a - 0.002, a + 0.002, a + 0.021, a + 0.026));
  return <motion.g style={{ x, y, opacity }}><g transform="scale(0.8)"><Bag kind={rice ? "rice" : "paddy"} /></g></motion.g>;
}

const ICONS = ["M0 9 V-3 M0 3 Q-7 2 -8 -5 Q-1 -5 0 3 M0 0 Q7 -1 8 -8 Q1 -8 0 0", "M-8 8 V-2 L-3 -6 V-2 L2 -6 V-2 L8 -6 V8 Z", "M-9 8 V-3 L0 -8 L9 -3 V8 M-5 8 V1 H5 V8", "M-8 -2 L-6 -8 H6 L8 -2 Z M-6 -2 V8 H6 V-2"];

function Record({ clock, k, name, fact, forged }: { clock: Clock; k: number; name: string; fact: string; forged?: string }) {
  const x = 8 + k * 98;
  const on = useTransform(clock, (u) => 0.28 + 0.72 * pulse(u, wrote(k), wrote(k) + 0.02, ...RESET));
  const lit = useTransform(clock, (u) => pulse(u, wrote(k), wrote(k) + 0.01, wrote(k) + 0.05, wrote(k) + 0.08) + pulse(u, SCAN + 0.04 + (3 - k) * 0.03, SCAN + 0.055 + (3 - k) * 0.03, 0.73, 0.75));
  const fake = useTransform(clock, (u) => (forged ? pulse(u, FAKE, FAKE + 0.015, ...RESET) : 0));
  const real = useTransform(fake, (v) => 1 - v);
  return (
    <g>
      <Panel x={x} y={226} w={90} h={96} />
      <motion.rect x={x} y={226} width={90} height={96} rx={14} fill={MINT} fillOpacity={0.12} stroke={MINT} strokeWidth={2} style={{ opacity: lit }} />
      <motion.rect x={x} y={226} width={90} height={96} rx={14} fill={WARN} fillOpacity={0.16} stroke={WARN} strokeWidth={2} style={{ opacity: fake }} />
      <motion.g style={{ opacity: on }}>
        <path transform={`translate(${x + 20} 245)`} d={ICONS[k]} fill="none" stroke={MINT} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <text x={x + 10} y={273} fontSize={11.500} fontWeight={600} fill="#FFFFFF">{name}</text>
        <motion.g style={{ opacity: real }}><text x={x + 10} y={290} fontSize={10.500} fill={LINE}>{fact}</text><text x={x + 10} y={310} fontSize={10.500} fontWeight={600} fill={GREEN}>#{SEALS[k]}</text></motion.g>
        {forged && <motion.g style={{ opacity: fake }}><text x={x + 10} y={290} fontSize={10.500} fontWeight={600} fill={WARN}>{forged}</text><text x={x + 10} y={310} fontSize={10.500} fontWeight={600} fill={WARN}>#{FORGED}</text></motion.g>}
      </motion.g>
    </g>
  );
}

function Link({ clock, k }: { clock: Clock; k: number }) {
  const x = 102 + k * 98;
  const on = useTransform(clock, (u) => pulse(u, wrote(k + 1), wrote(k + 1) + 0.02, ...RESET) * (k === 1 ? 1 - pulse(u, FAKE + 0.03, FAKE + 0.04, ...RESET) : 1));
  const cut = useTransform(clock, (u) => (k === 1 ? pulse(u, FAKE + 0.03, FAKE + 0.045, ...RESET) : 0));
  return (
    <g transform={`translate(${x} 245)`}>
      <motion.g style={{ opacity: on }}><rect x={-12} y={-4.500} width={14} height={9} rx={4.500} fill={CARD} stroke={GREEN} strokeWidth={2.400} /><rect x={-2} y={-4.500} width={14} height={9} rx={4.500} fill="none" stroke={GREEN} strokeWidth={2.400} /></motion.g>
      <motion.g style={{ opacity: cut }}><circle r={10} fill={WARN} stroke="#FFFFFF" strokeWidth={2} /><path d="M-3.500 -3.500 L3.500 3.500 M3.500 -3.500 L-3.500 3.500" stroke="#FFFFFF" strokeWidth={2.400} strokeLinecap="round" /></motion.g>
    </g>
  );
}

function Origin({ clock, k, name }: { clock: Clock; k: number; name: string }) {
  const a = SCAN + 0.045 + (3 - k) * 0.03;
  const opacity = useTransform(clock, (u) => pulse(u, a, a + 0.015, FAKE + 0.03, FAKE + 0.045));
  return <motion.g style={{ opacity }}><Tick x={338} y={36 + (3 - k) * 19} r={6} /><text x={348} y={40 + (3 - k) * 19} fontSize={10.500} fill="#FFFFFF">{name}</text></motion.g>;
}

const QR_EYES: Pt[] = [[0, 0], [6, 0], [0, 6]];
const QR = Array.from({ length: 81 }, (_, i) => [i % 9, Math.floor(i / 9)])
  .filter(([x, y]) => !QR_EYES.some(([a, b]) => x > a - 2 && x < a + 4 && y > b - 2 && y < b + 4) && (x * 7 + y * 5 + x * y) % 3 !== 0)
  .map(([x, y]) => `M${r1(341 + x * 4.2)} ${r1(37 + y * 4.2)}h4.300v4.300h-4.300Z`).join("");

export function TraceVisual() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 24, 0.71);
  const qr = useTransform(clock, (u) => pulse(u, wrote(3), wrote(3) + 0.02, SCAN + 0.03, SCAN + 0.045));
  const ray = useTransform(clock, (u) => 30 + 56 * (0.5 - 0.5 * Math.cos(clamp((u - 0.5) / 0.09) * Math.PI * 4)));
  const alarm = useTransform(clock, (u) => pulse(u, FAKE + 0.035, FAKE + 0.05, ...RESET));
  const buyerAt = (u: number) => 134 + 74 * ramp(u, 0.36, 0.52);
  const buyer = at(ROUTE, 208, 80);
  const scanOn = useTransform(clock, (u) => pulse(u, 0.51, 0.53, 0.73, 0.75));
  // Somebody edits the record of the mill after the fact.
  const hand = (u: number) => ramp(u, FAKE - 0.05, FAKE - 0.012) * (1 - ramp(u, FAKE + 0.025, FAKE + 0.06));
  const penX = useTransform(clock, (u) => mix(250, 176, hand(u)) + 5 * Math.sin(u * 900) * pulse(u, FAKE - 0.014, FAKE - 0.01, FAKE + 0.012, FAKE + 0.02));
  const penY = useTransform(clock, (u) => mix(214, 287, hand(u)));
  const penOn = useTransform(clock, (u) => pulse(u, FAKE - 0.05, FAKE - 0.035, FAKE + 0.04, FAKE + 0.055));
  const waiting = useTransform(clock, (u) => 1 - ramp(u, wrote(3) - 0.01, wrote(3)) * (1 - ramp(u, 0.985, 1)));
  const stops = useTransform(clock, (u) => 40 * clamp(REACH.reduce((a, _, k) => a + ramp(u, wrote(k), wrote(k) + 0.02), 0) / 4));
  const milling = (u: number) => pulse(u, REACH[1] - 0.01, REACH[1] + 0.005, REACH[1] + 0.05, REACH[1] + 0.07);
  const names = [t({ en: "Farmer", id: "Petani" }), t({ en: "Mill", id: "Giling" }), t({ en: "Store", id: "Gudang" }), t({ en: "Shop", id: "Toko" })];
  const facts = [t({ en: "1,000 kg paddy", id: "1.000 kg gabah" }), t({ en: "640 kg rice", id: "640 kg beras" }), t({ en: "640 kg in", id: "640 kg masuk" }), t({ en: "128 x 5 kg", id: "128 x 5 kg" })];
  const steps: [number, number, string][] = [
    [0.005, 0.5, t({ en: "Every stop adds a record", id: "Tiap tempat menambah catatan" })],
    [0.505, 0.75, t({ en: "One scan shows the origin", id: "Sekali pindai, asalnya terlihat" })],
    [0.755, 0.995, t({ en: "An altered record is noticed", id: "Catatan yang diubah ketahuan" })],
  ];
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: a batch of rice moves from farmer to mill, store and shop, and each stop adds a linked record. Scanning the bag shows its origin. When the weight at the mill is changed afterwards, the chain breaks and the change is noticed",
      id: "Contoh: satu batch beras bergerak dari petani ke penggilingan, gudang, dan toko, dan tiap tempat menambah catatan yang saling terkait. Memindai kemasan menampilkan asalnya. Saat berat di penggilingan diubah belakangan, rantainya putus dan perubahannya ketahuan",
    })}>
      <Real uid={uid}>
      <Still>
        <Plot o={ROUTE} w={282} d={100} h={11} top="#5C9443" tones={["#3F7A35", "#6FA64C", "#A5CB6B"]} />
        <Ground o={ROUTE}>
          <rect x={4} y={4} width={62} height={42} rx={2} fill="#7A5F42" /><rect x={7} y={7} width={56} height={36} fill="#A98644" />
          <rect y={48} width={282} height={28} fill="#B7A57C" /><rect y={50} width={282} height={24} fill="#4A565A" /><Grain x={0} y={50} w={282} d={24} n={150} tones={["#2F3A3E", "#78868A"]} seed={12} /><path d="M0 51 H282 M0 73 H282" stroke="#E4E9E6" strokeOpacity={0.6} strokeWidth={1} /><path d="M0 62 H282" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.500} strokeDasharray="8 7" />
          <rect x={4} y={78} width={124} height={19} rx={2} fill="#5A4630" /><rect x={6} y={79.500} width={120} height={16} fill="#5F8A83" />
        </Ground>
        <Rows o={ROUTE} x={8} y={8} w={54} d={34} h={6} tones={RIPE_TONES} seed={3} /><Rows o={ROUTE} x={8} y={81} w={116} d={13} h={5} tones={RICE_TONES} seed={7} />
        <Tufts o={ROUTE} spots={fringe(282, 100, 50).filter(([, y]) => y < 46 || y > 78)} />
        {/* Mill with its dust pipe, store, and shop. */}
        <RealTree at={at(ROUTE, 74, 14)} s={0.8} />
        <House o={ROUTE} x={84} y={8} w={42} d={32} h={25} rise={15} over={3}><Door o={ROUTE} x={97} y={40} w={14} h={18} open /><Pane o={ROUTE} x={115} y={40} z={9} w={8} h={8} /></House>
        {(() => { const [x, y] = at(ROUTE, 117, 24, 34); return <><path d={`M${x - 3} ${y} V${y - 15} H${x + 3} V${y} Q${x} ${y + 2} ${x - 3} ${y} Z`} fill={`url(#metal${uid})`} /><path d={`M${x - 5} ${y - 15} L${x} ${y - 20} L${x + 5} ${y - 15} Z`} fill="#8CA19C" /></>; })()}
        <RealTree at={at(ROUTE, 139, 12)} s={0.75} />
        <House o={ROUTE} x={150} y={6} w={48} d={34} h={27} rise={11} over={3} metal wall={["#DDE6E3", "#9FB0AB"]} roof={["#7FA8AE", "#3F6870"]}><Door o={ROUTE} x={157} y={40} w={15} h={19} open tone="#2B8890" /><Door o={ROUTE} x={178} y={40} w={15} h={19} tone="#2B8890" /></House>
        <RealTree at={at(ROUTE, 209, 16)} s={0.75} />
        <House o={ROUTE} x={220} y={10} w={40} d={30} h={23} rise={13} over={3} wall={["#F7E7C0", "#C9B282"]}><Pane o={ROUTE} x={224} y={40} z={7} w={14} h={10} /><Door o={ROUTE} x={244} y={40} w={10} h={17} open /></House>
        <polygon points={poly([at(ROUTE, 219, 40, 21), at(ROUTE, 261, 40, 21), at(ROUTE, 261, 48, 16), at(ROUTE, 219, 48, 16)])} fill="#F4F1E4" />{[0, 2, 4, 6].map((k) => <polygon key={k} points={poly([at(ROUTE, 219 + k * 6, 40, 21), at(ROUTE, 225 + k * 6, 40, 21), at(ROUTE, 225 + k * 6, 48, 16), at(ROUTE, 219 + k * 6, 48, 16)])} fill="#D8603F" />)}<Face o={at(ROUTE, 219, 48, 16)}>{[0, 1, 2, 3, 4, 5, 6].map((k) => <path key={k} d={`M${k * 6} 0 h6 v2 q-3 2.500 -6 0 Z`} fill={k % 2 ? "#D9D3BE" : "#A84428"} />)}</Face>
      </Still>
      <Fog c={clock} n={8} size={6} on={milling} place={(i, f) => [at(ROUTE, 117, 24, 54)[0] + f * 9 + 2 * Math.sin(i), at(ROUTE, 117, 24, 54)[1] - f * 20]} />
      <Folk c={clock} p={at(ROUTE, 68, 46)} shirt="gold" hat />
      <Folk c={clock} p={at(ROUTE, 136, 46)} shirt="sky" />
      <Folk c={clock} p={at(ROUTE, 206, 46)} shirt="mint" />
      <Folk c={clock} p={at(ROUTE, 271, 46)} shirt="clay" />
      <Truck clock={clock} uid={uid} />
      {([[0.008, 0, 36, false, 1], [0.022, 0, 36, false, 1], [0.034, 0, 36, false, 1], [0.172, 1, 104, false, 0], [0.184, 1, 104, false, 0], [0.202, 1, 104, true, 1], [0.214, 1, 104, true, 1], [0.314, 2, 166, true, 0], [0.338, 2, 166, true, 1], [0.462, 3, 247, true, 0], [0.476, 3, 247, true, 0], [0.49, 3, 247, true, 0]] as [number, number, number, boolean, number][]).map(([a, k, door0, rice, load]) => { const [d, b] = [at(ROUTE, door0, 42, 6), at(ROUTE, HALT[k] + 11, 60, 20)]; return <Hop key={a} clock={clock} a={a} from={load ? d : b} to={load ? b : d} rice={rice} />; })}
      <Live c={clock} f={(u) => ({ transform: put(at(ROUTE, buyerAt(u), 80), 0.68) })}><Farmer c={clock} arms={false} hat={false} shirt={SHIRTS.plum} swing={stride((u) => buyerAt(u))} /><rect x={8} y={-43} width={8} height={13} rx={1.300} fill="#10191D" stroke="#DCE6E3" strokeWidth={0.8} /><RealArm c={clock} from={() => [-6, -33]} to={() => [-9, -13]} shirt={SHIRTS.plum} /><RealArm c={clock} bend={-1} from={() => [6, -33]} to={() => [11, -30]} shirt={SHIRTS.plum} /></Live>
      <Still>{[[150, 92, 0.7], [180, 93, 0.8], [240, 94, 0.72], [270, 90, 0.68]].map(([x, y, s]) => <RealTree key={x} at={at(ROUTE, x, y)} s={s} />)}</Still>
      </Real>

      <motion.path d={`M${buyer[0] + 12} ${buyer[1] - 30} Q300 118 326 84`} stroke={MINT} strokeWidth={1.800} strokeDasharray="2 5" strokeLinecap="round" fill="none" style={{ opacity: scanOn }} />
      <rect x={328} y={12} width={64} height={112} rx={11} fill="#021A20" fillOpacity={0.4} /><rect x={328} y={7} width={64} height={112} rx={11} fill={INK} stroke="#F4FAF7" strokeWidth={2.600} /><path d="M353 113 h14" stroke="#F4FAF7" strokeWidth={2} strokeLinecap="round" />
      <motion.g style={{ opacity: waiting }}>
        <path d="M349 58 Q345 44 351 32 L348 26 H372 L369 32 Q375 44 371 58 Q360 62 349 58 Z" fill="#F4F1DE" /><path d="M364 26 H372 L369 32 Q375 44 371 58 Q367 60 363 60 Q369 44 364 26 Z" fill="#CFC8A6" /><path d="M351 32 H369" stroke="#8A7246" strokeWidth={1.600} />
        <path d="M358 52 V42 M358 47 Q352 46 352 40 Q358 41 358 47 M358 44 Q363 43 364 37 Q358 38 358 44" fill="#1F9A78" stroke="#1F9A78" strokeWidth={1.200} />
        <text x={360} y={80} textAnchor="middle" fontSize={11} fontWeight={600} fill="#FFFFFF">Batch 07</text>
        <rect x={340} y={90} width={40} height={5} rx={2.500} fill="#FFFFFF" fillOpacity={0.18} /><motion.rect x={340} y={90} height={5} rx={2.500} fill={MINT} width={stops} />
      </motion.g>
      <motion.g style={{ opacity: qr }}>
        <rect x={337} y={33} width={46} height={46} rx={4} fill="#FFFFFF" /><path d={QR} fill={INK} />{QR_EYES.map(([x, y]) => <g key={`${x}${y}`} transform={`translate(${341 + x * 4.2} ${37 + y * 4.2})`}><rect x={0.900} y={0.900} width={10.800} height={10.800} rx={1.500} fill="none" stroke={INK} strokeWidth={1.800} /><rect x={4} y={4} width={4.600} height={4.600} fill={INK} /></g>)}
        <motion.g style={{ y: ray }}><path d="M334 0 H386" stroke={MINT} strokeWidth={2.600} strokeLinecap="round" /></motion.g>
      </motion.g>
      {names.map((name, k) => <Origin key={k} clock={clock} k={k} name={name} />)}
      <motion.g style={{ opacity: alarm }}><circle cx={360} cy={47} r={16} fill={WARN} /><path d="M360 38 V49 M360 55 v0.100" stroke="#FFFFFF" strokeWidth={3.600} strokeLinecap="round" /><text x={360} y={81} textAnchor="middle" fontSize={11} fontWeight={600} fill="#FFFFFF">{t({ en: "Does not", id: "Tidak" })}</text><text x={360} y={95} textAnchor="middle" fontSize={11} fontWeight={600} fill="#FFFFFF">{t({ en: "match", id: "cocok" })}</text></motion.g>
      {steps.map(([a, z, name], i) => <Step key={i} clock={clock} a={a} z={z} n={i + 1} name={name} />)}
      <text x={392} y={214} textAnchor="end" fontSize={10.500} fill={LINE} fillOpacity={0.75}>{t({ en: "Example batch", id: "Contoh batch" })}</text>
      {names.map((name, k) => <Record key={k} clock={clock} k={k} name={name} fact={facts[k]} forged={k === 1 ? t({ en: "700 kg rice", id: "700 kg beras" }) : undefined} />)}
      {[0, 1, 2].map((k) => <Link key={k} clock={clock} k={k} />)}
      <motion.g style={{ x: penX, y: penY, opacity: penOn }}><path d="M0 0 L3 -8 L26 -31 L32 -25 L9 -3 Z" fill={DRY} stroke="#FFFFFF" strokeWidth={1.400} strokeLinejoin="round" /><path d="M0 0 L3 -8 L9 -3 Z" fill="#F4F1DE" /><path d="M0 0 L1.300 -3.500 L4 -1.300 Z" fill={INK} /><path d="M22 -27 L28 -21" stroke={WARN} strokeWidth={3} /></motion.g>
    </svg>
  );
}
