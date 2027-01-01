import type { ReactNode } from "react";
import { useT } from "../lib/i18n";
import { at, clamp, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { line, mix, Panel, pulse } from "./academy-scene";
import { Plot, Real, RealSun, rnd, Tufts } from "./field-real";
import { Still } from "./indoor-real";
import { fade, Live, put, Say, Scene } from "./research-scene";

// Hyperspectral scene for /technology, after the lab's own trial: a Specim IQ
// on a tripod in a chilli garden, with a white reference panel between the
// plants, which grow on silver mulch. The camera stands still, its sensor
// scans inside. 204 bands over 400 to 1,000 nm is its specification; the
// curves are examples.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const LEAF_B = "#FFC857";
const RAINBOW = ["#6B5BE6", "#3E7BF0", "#25B5E8", "#2BD1A6", "#6FDB5C", "#D6DD4C", "#F2B04A", "#EC7A48", "#C8453F", "#7E2633"];

// ------------------------------------------------------------ chilli plant

type Twig = { from: Pt; bend: Pt; to: Pt; w: number };
type Leaf = { p: Pt; turn: number; s: number; tone: number; shape: number; near: number };
type Fruit = { p: Pt; turn: number; s: number; ripe: number; near: number };

/** A chilli plant forks in two again and again; leaves hang and fruits stand at every fork. About 124 high, foot at (0, 0). */
const PLANT = (() => {
  const twigs: Twig[] = [];
  const leaves: Leaf[] = [];
  const fruits: Fruit[] = [];
  let n = 0;
  const r = () => rnd(n++ * 7 + 3);
  const grow = (from: Pt, lean: number, long: number, level: number, near: number) => {
    const a = (lean * Math.PI) / 180;
    const to: Pt = [from[0] + Math.sin(a) * long, from[1] - Math.cos(a) * long];
    const side = (r() - 0.5) * long * 0.3;
    twigs.push({ from, bend: [(from[0] + to[0]) / 2 + Math.cos(a) * side, (from[1] + to[1]) / 2 + Math.sin(a) * side], to, w: [3.4, 2.3, 1.6, 1.1, 0.8, 0.6][level] });
    if (level > 0) {
      const many = level > 2 ? 6 : 3;
      for (let i = 0; i < many; i++) {
        const f = 0.45 + r() * 0.6;
        const q: Pt = [mix(from[0], to[0], f), mix(from[1], to[1], f)];
        const right = (i + (q[0] > 0 ? 1 : 0)) % 2 === 0;
        const droop = -28 + r() * 84;
        const z = clamp(near + (r() - 0.5) * 0.7);
        // Light comes from the upper left; what lies deep inside or low stays dark.
        const lit = clamp(z * 0.6 + (-q[1] - 45) / 190 - q[0] / 170 + (r() - 0.5) * 0.3);
        leaves.push({ p: q, turn: right ? droop : 180 - droop, s: 0.5 + r() * 0.42, tone: Math.min(4, Math.floor(lit * 5)), shape: r() > 0.66 ? 1 : 0, near: z });
      }
      if (level > 1 && r() > 0.52) fruits.push({ p: to, turn: (r() - 0.5) * 50, s: 0.52 + r() * 0.26, ripe: r() > 0.91 ? 2 : r() > 0.8 ? 1 : 0, near: clamp(near + r() * 0.5) });
    }
    if (level === 5) return;
    for (const k of [-1, 1]) grow(to, lean * 0.62 + k * (13 + r() * 13), long * (0.7 + r() * 0.18), level + 1, clamp(near + (r() - 0.5) * 0.55));
  };
  grow([0, 0], 1, 31, 0, 0.5);
  leaves.sort((a, b) => a.near - b.near);
  return { twigs, leaves, fruits };
})();
const TONES = [["#123F22", "#1D5A2E"], ["#1B5A2C", "#2C7A3B"], ["#27743A", "#439A49"], ["#38904A", "#68B556"], ["#55A950", "#A3D873"]];
const RIPE = [["#F3F0A0", "#D3CF55", "#8F9A34"], ["#FFD58A", "#F0A03A", "#B5621A"], ["#FF9A7A", "#DB3A28", "#8C1C14"]];
/** An open leaf and one seen from its side, both with the stalk at (0, 0). */
const LEAF_SHAPES = ["M3 0 Q6 -5.400 12 -4.800 Q18 -3.600 23 1.600 Q17 4.800 11 4.700 Q6 4.300 3 0 Z", "M3 0 Q9 -5 15 -3.200 Q20 -1.200 22.500 3.600 Q16 2.600 11 1.900 Q6 1.600 3 0 Z"];
const LEAF_LIGHT = ["M3 0 Q6 -5.400 12 -4.800 Q18 -3.600 23 1.600 Q12 -1 3 0 Z", "M3 0 Q9 -5 15 -3.200 Q20 -1.200 22.500 3.600 Q14 -0.600 3 0 Z"];

function Branches({ near, every = 1, uid }: { near: [number, number]; every?: number; uid: string }) {
  const at = (z: number) => z >= near[0] && z < near[1];
  return (
    <>
      {PLANT.leaves.map((l, i) => (at(l.near) && i % every === 0 ? <use key={i} href={`#leaf${l.tone}${l.shape}${uid}`} transform={put(l.p, every > 1 ? l.s * 1.5 : l.s, l.turn)} /> : null))}
      {PLANT.fruits.map((f, i) => (at(f.near) ? <use key={`f${i}`} href={`#fruit${f.ripe}${uid}`} transform={put(f.p, f.s, f.turn)} /> : null))}
    </>
  );
}

function ChiliDefs({ uid }: { uid: string }) {
  const twigs = (
    <g fill="none" strokeLinecap="round">
      {PLANT.twigs.map(({ from, bend, to, w }, i) => { const d = `M${from.map(r1).join(" ")} Q${bend.map(r1).join(" ")} ${to.map(r1).join(" ")}`; return <g key={i}><path d={d} stroke="#3E5A2A" strokeWidth={w} />{w > 1 && <path d={d} stroke="#9DB56A" strokeOpacity={0.7} strokeWidth={w * 0.35} transform={`translate(${-w * 0.22} 0)`} />}</g>; })}
    </g>
  );
  return (
    <>
      {TONES.map(([dark, light], i) => [0, 1].map((v) => (
        <g key={`${i}${v}`} id={`leaf${i}${v}${uid}`}><path d="M0 0 L3.500 0" stroke={dark} strokeWidth={0.9} /><path d={LEAF_SHAPES[v]} fill={dark} /><path d={LEAF_LIGHT[v]} fill={light} /><path d={v ? "M3 0 Q14 -0.600 22 3.300" : "M3 0 Q12 -1 22.500 1.500 M8 -0.500 L11.500 -3.800 M12 -0.500 L16 -3 M9 -0.300 L12 3.600 M13.500 0 L16.500 3.200"} stroke="#E2F3BE" strokeOpacity={i > 2 ? 0.5 : 0.25} strokeWidth={0.45} fill="none" /></g>
      )))}
      {RIPE.map(([light, base, dark], i) => (
        <g key={base} id={`fruit${i}${uid}`}><linearGradient id={`skin${i}${uid}`}><stop offset="0" stopColor={base} /><stop offset="0.35" stopColor={light} /><stop offset="0.62" stopColor={base} /><stop offset="1" stopColor={dark} /></linearGradient><path d="M0 5 Q0.600 2.500 0 0" stroke="#5E8A3C" strokeWidth={1.100} fill="none" /><path d="M-2.600 -1 C-3.800 -7 -2.600 -14 0.900 -19 C3 -14 3.900 -7 2.600 -1 Q0 1 -2.600 -1 Z" fill={`url(#skin${i}${uid})`} /><path d="M-1.300 -4 Q-1.600 -9 -0.300 -13" stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth={0.7} strokeLinecap="round" fill="none" /><path d="M-2.900 -1.600 Q0 -3.400 2.900 -1.600 Q2.200 1.300 0 1.500 Q-2.200 1.300 -2.900 -1.600 Z" fill="#4F8A3A" /></g>
      ))}
      <g id={`chili${uid}`}><Branches uid={uid} near={[0, 0.42]} />{twigs}<Branches uid={uid} near={[0.42, 2]} /></g>
      {/* What the camera sees: 60 by 60, with fewer and larger leaves. */}
      <clipPath id={`frame${uid}`}><rect width={60} height={60} /></clipPath>
      <linearGradient id={`air${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#8FC4DB" /><stop offset="1" stopColor="#DDEDEB" /></linearGradient>
      <g id={`photo${uid}`} clipPath={`url(#frame${uid})`}>
        <rect width={60} height={60} fill={`url(#air${uid})`} /><path d="M0 33 Q6 25 13 29 T27 27 T42 29 T60 25 V60 H0 Z" fill="#54875A" /><path d="M0 41 Q10 35 22 39 T44 37 T60 40 V60 H0 Z" fill="#3A6E43" /><path d="M0 51 L60 47 V60 H0 Z" fill="#B9C5C9" /><path d="M0 54 L60 49.500" stroke="#F4F8F9" strokeWidth={0.8} />
        <path d="M50 44 V56" stroke="#A47C46" strokeWidth={1.400} /><rect x={44.500} y={31} width={11} height={14} fill="#C23A31" /><rect x={45.500} y={35} width={9} height={9} fill="#FFFFFF" />
        <g transform="translate(24 57) scale(0.43)"><Branches uid={uid} near={[0, 0.42]} every={3} />{twigs}<Branches uid={uid} near={[0.42, 2]} every={3} /></g>
      </g>
    </>
  );
}

// --------------------------------------------------------------- Specim IQ

/** The camera from the front, 113 wide, centred above its tripod mount at (0, 0). Drawn in the units of the product photo. */
function CameraFront({ uid }: { uid: string }) {
  const g = (name: string) => `url(#${name}${uid})`;
  return (
    <g transform="scale(0.24) translate(-290 -202)">
      <defs>
        <linearGradient id={`shellfront${uid}`} x2="0.15" y2="1"><stop offset="0" stopColor="#565D61" /><stop offset="0.12" stopColor="#2F3437" /><stop offset="0.75" stopColor="#1D2022" /><stop offset="1" stopColor="#0E1011" /></linearGradient>
        <linearGradient id={`shellside${uid}`}><stop offset="0" stopColor="#2A2E31" /><stop offset="0.35" stopColor="#4B5256" /><stop offset="1" stopColor="#22262A" /></linearGradient>
        <linearGradient id={`hide${uid}`} x2="0.3" y2="1"><stop offset="0" stopColor="#2B2F31" /><stop offset="0.3" stopColor="#1A1D1F" /><stop offset="1" stopColor="#0C0E0F" /></linearGradient>
        <linearGradient id={`barrel${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#5B6367" /><stop offset="0.18" stopColor="#2A2E31" /><stop offset="0.6" stopColor="#101213" /><stop offset="0.9" stopColor="#1F2325" /><stop offset="1" stopColor="#3A4043" /></linearGradient>
        <radialGradient id={`rim${uid}`} cx="0.35" cy="0.25" r="0.9"><stop offset="0" stopColor="#4D5458" /><stop offset="0.4" stopColor="#1B1E20" /><stop offset="1" stopColor="#070809" /></radialGradient>
        <radialGradient id={`glass${uid}`} cx="0.42" cy="0.4" r="0.62"><stop offset="0" stopColor="#0A1516" /><stop offset="0.38" stopColor="#123A3A" /><stop offset="0.7" stopColor="#2E7F72" /><stop offset="0.88" stopColor="#4A3F6B" /><stop offset="1" stopColor="#0A0C0D" /></radialGradient>
        <pattern id={`grain${uid}`} width={9} height={8} patternUnits="userSpaceOnUse"><path d="M1 2 q2 -1.600 4 0 M5.500 6 q1.800 -1.500 3.400 0" stroke="#5D666A" strokeOpacity={0.5} strokeWidth={1} fill="none" /><path d="M1 3.400 q2 -1.400 4 0 M5.500 7.300 q1.800 -1.300 3.400 0" stroke="#000000" strokeOpacity={0.6} strokeWidth={1} fill="none" /></pattern>
      </defs>
      <path d="M56 54 Q64 30 102 18 Q130 10 162 12 L430 26 Q452 27 466 40 L500 72 Q515 86 513 108 L505 156 Q501 174 484 180 L426 200 Q408 206 386 205 L84 191 Q52 189 46 164 L43 94 Q46 68 56 54 Z" fill={g("shellfront")} />
      <path d="M430 26 Q452 27 466 40 L500 72 Q515 86 513 108 L505 156 Q501 174 484 180 L426 200 Q441 188 443 168 L451 64 Q451 38 430 26 Z" fill={g("shellside")} />
      <path d="M100 20 Q130 11 162 13 L430 27 Q446 29 457 37" stroke="#9AA5A9" strokeOpacity={0.75} strokeWidth={2.500} fill="none" /><path d="M457 46 L496 80 Q506 90 505 106 L499 150" stroke="#8A9599" strokeOpacity={0.45} strokeWidth={3} fill="none" />
      {[g("hide"), g("grain")].map((fill) => <path key={fill} d="M60 64 Q84 45 120 43 L402 49 Q426 51 425 72 L418 166 Q416 187 396 186 L92 176 Q62 174 58 152 Z" fill={fill} />)}
      <path d="M60 64 Q84 45 120 43 L402 49 Q426 51 425 72 L418 166 Q416 187 396 186 L92 176 Q62 174 58 152 Z" stroke="#000000" strokeOpacity={0.7} strokeWidth={2.500} fill="none" />
      <path d="M282 50 Q302 60 300 82 L294 160 Q292 176 272 182" stroke="#000000" strokeWidth={4} fill="none" /><path d="M286 50 Q306 60 304 82 L298 160 Q296 176 278 183" stroke="#5B6468" strokeOpacity={0.7} strokeWidth={1.800} fill="none" />
      <path d="M118 15 Q134 10 152 12 L155 23 Q136 22 121 27 Z" fill="#E8602A" /><path d="M120 16 Q134 11.500 151 13.500" stroke="#FFB48C" strokeWidth={2} fill="none" />
      <rect x={306} y={38} width={90} height={31} rx={6} fill="#050607" stroke="#F4F7F7" strokeWidth={3} /><text x={351} y={61.500} textAnchor="middle" fontSize={22} fontWeight={700} fill="#FFFFFF" textLength={74} lengthAdjust="spacingAndGlyphs">SPECIM</text>
      {/* Lens: shadow on the body, mount, barrel, ribbed focus ring, front rim and glass. */}
      <ellipse cx={246} cy={128} rx={82} ry={84} fill="#000000" fillOpacity={0.45} />
      <ellipse cx={228} cy={116} rx={80} ry={88} fill={g("barrel")} /><ellipse cx={228} cy={116} rx={80} ry={88} stroke="#6D777B" strokeOpacity={0.6} strokeWidth={2} fill="none" />
      <path d="M222 36 L164 46 V190 L222 197 Q286 186 288 116 Q286 48 222 36 Z" fill={g("barrel")} />
      {Array.from({ length: 15 }, (_, i) => { const a = -1.32 + i * 0.189; return <path key={i} d={`M${r1(188 + Math.cos(a) * 72)} ${r1(117 + Math.sin(a) * 76)} L${r1(206 + Math.cos(a) * 73)} ${r1(117 + Math.sin(a) * 78)}`} stroke={i < 6 ? "#7C878B" : "#3D4548"} strokeWidth={2.400} />; })}
      <path d="M180 42 Q258 56 258 117 Q258 182 180 193" stroke="#000000" strokeWidth={2.500} fill="none" />
      <ellipse cx={164} cy={118} rx={76} ry={73} fill={g("rim")} /><path d="M94 90 Q112 47 164 46 Q206 47 228 84" stroke="#98A3A7" strokeOpacity={0.8} strokeWidth={2.500} fill="none" />
      <ellipse cx={164} cy={118} rx={60} ry={58} fill="#0B0D0E" stroke="#353B3E" strokeWidth={2} /><ellipse cx={164} cy={118} rx={52} ry={50} fill="#050607" stroke="#22272A" strokeWidth={4} /><ellipse cx={165} cy={119} rx={44} ry={43} fill="#0D0F10" stroke="#3B4245" strokeWidth={1.500} />
      <ellipse cx={166} cy={119} rx={37} ry={37} fill={g("glass")} /><ellipse cx={170} cy={123} rx={19} ry={19} stroke="#8FE0CF" strokeOpacity={0.35} strokeWidth={2} fill="none" />
      <path d="M140 108 Q144 91 162 87 Q168 92 158 98 Q148 102 146 112 Z" fill="#F2FFFF" fillOpacity={0.75} /><circle cx={184} cy={140} r={4.500} fill="#C58BE0" fillOpacity={0.55} /><circle cx={177} cy={133} r={2} fill="#FFFFFF" fillOpacity={0.6} />
      <circle cx={160} cy={53} r={6.500} fill="#020303" stroke="#4A5256" strokeWidth={1.600} />
    </g>
  );
}

/** A leg of the tripod: two tubes that slide into each other, with a clamp and a rubber foot. */
function Leg({ from, to, uid }: { from: Pt; to: Pt; uid: string }) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const turn = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI - 90;
  return (
    <g transform={put(from, 1, turn)}>
      <rect x={-1.500} y={long * 0.5} width={3} height={long * 0.48} fill={`url(#tube${uid})`} /><rect x={-2.700} width={5.400} height={long * 0.56} rx={1.400} fill={`url(#tube${uid})`} />
      <rect x={-3.400} y={long * 0.54} width={6.800} height={6} rx={1.500} fill="#15181A" /><rect x={-3.400} y={long * 0.54 + 1} width={4} height={1.200} fill="#7C878B" /><rect x={-3} y={long * 0.16} width={6} height={12} rx={2.400} fill="#111415" /><rect x={-2.400} y={long - 4} width={4.800} height={5} rx={1.800} fill="#0B0D0E" />
    </g>
  );
}

/** The back with its screen, 144 by 72. `children` is drawn on the screen, 86 by 54 from (0, 0). */
function CameraBack({ uid, children }: { uid: string; children: ReactNode }) {
  return (
    <>
      <path d="M11 9 Q14 2 24 1.500 L118 0 Q127 0 131 6 L141 22 Q144 27 143 34 L139 58 Q137 66 128 67 L20 72 Q8 72 5 62 L1 38 Q0 32 3 26 Z" transform="translate(0 4)" fill="#021A20" fillOpacity={0.4} />
      <path d="M11 9 Q14 2 24 1.500 L118 0 Q127 0 131 6 L141 22 Q144 27 143 34 L139 58 Q137 66 128 67 L20 72 Q8 72 5 62 L1 38 Q0 32 3 26 Z" fill={`url(#shellback${uid})`} stroke="#6D777B" strokeWidth={0.7} /><path d="M9 13 Q12 5.500 24 4.500 L117 3 Q125 3 129 9 L138 24 Q140.500 29 139.500 35 L136 56 Q134 63 126 63.500 L21 68.500 Q10 68.500 8 60 L4.500 38 Q4 32 6 27 Z" fill="#1E2123" fillOpacity={0.55} />
      <path d="M110 0.200 L121 0.400 L120 3 L109 2.800 Z" fill="#F26A2E" /><path d="M14 11 Q17 5 25 4.700 L117 3.200 Q125 3.200 128 8" stroke="#6B7478" strokeWidth={0.8} fill="none" />
      <rect x={18} y={6.500} width={92} height={60} rx={3} fill="#0A0C0D" /><g transform="translate(21 9.500)">{children}</g><path d="M62 7 H108 Q109.500 7 109.500 8.500 V34 Z" fill="#FFFFFF" fillOpacity={0.06} /><rect x={18} y={6.500} width={92} height={60} rx={3} stroke="#4A5256" strokeWidth={0.7} fill="none" />
      {[17, 30, 43, 56].map((y) => <circle key={y} cx={11.500} cy={y} r={2.600} fill="#14171A" stroke="#596266" strokeWidth={0.5} />)}
      {[[118, 15], [118, 56], [132, 54]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 2.800} y={y - 2.800} width={5.600} height={5.600} rx={1.600} fill="#14171A" stroke="#7E898D" strokeWidth={0.5} />)}
      {[[0, -7], [0, 7], [-7, 0], [7, 0], [0, 0]].map(([x, y]) => <rect key={`${x} ${y}`} x={126 + x - 2.700} y={35 + y - 2.700} width={5.400} height={5.400} rx={1.800} fill="#14171A" stroke="#596266" strokeWidth={0.5} />)}
    </>
  );
}

// ------------------------------------------------------------------- scene

const O: Pt = [116, 142];
const [W, D] = [140, 118];
const PLANTS: Pt[] = [[30, 88], [96, 88]];
const HEAD: Pt = [190, 98];
/** Feet of the tripod, clods of earth and wrinkles in the plastic, in land units. */
const FEET: Pt[] = [[76, 8], [136, 30], [92, 60]];
const CLODS = range(34).map((i): [number, number, number] => [4 + rnd(i + 50) * (W - 8), 4 + rnd(i + 150) * 58, 0.9 + rnd(i + 250) * 1.7]);
const FOLDS = range(26).map((i): [number, number, number, number] => [5 + rnd(i + 310) * (W - 42), 76 + rnd(i + 410) * 22, 9 + rnd(i + 510) * 20, (rnd(i + 610) - 0.5) * 9]);
const scan = (u: number) => clamp((u - 0.04) / 0.42);
/** The field of view on the plants, in drawing units. */
const VIEW = { x: 10, y: 42, w: 166, h: 172 };
/** Example reflectance: a green bump, a red dip and the steep rise to near infrared. */
const leaf = (x: number, b: boolean) => 0.07 + (b ? 0.17 : 0.14) * Math.exp(-(((x - 0.25) / 0.07) ** 2)) + (b ? 0.5 : 0.72) * ramp(x, b ? 0.44 : 0.47, b ? 0.59 : 0.61) - 0.1 * Math.exp(-(((x - 0.94) / 0.06) ** 2));
const curve = (b: boolean, to: number, [x0, y0]: Pt, w: number, h: number) => line(range(46).map((i): Pt => { const x = (i / 45) * Math.max(0.01, to); return [x0 + x * w, y0 - leaf(x, b) * h]; }));
const drawn = (u: number, b: boolean) => ramp(u, b ? 0.78 : 0.7, b ? 0.88 : 0.8);
const gone = (u: number) => 1 - ramp(u, 0.97, 1);

function Mark({ x, y, name, fill }: { x: number; y: number; name: string; fill: string }) {
  return <><circle cx={x} cy={y} r={8} fill={fill} stroke="#0B2A22" strokeWidth={1.200} /><text x={x} y={y + 3.800} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="#0B2A22">{name}</text></>;
}

export function HyperspectralScene() {
  const t = useT();
  return (
    <Scene
      seconds={18} still={0.92}
      label={{
        en: "Example: a Specim IQ hyperspectral camera on a tripod records chilli plants next to a white reference panel. Its screen fills line by line, every pixel keeps 204 colour bands, and two leaves that look alike turn out to have different curves",
        id: "Contoh: kamera hyperspectral Specim IQ di atas tripod merekam tanaman cabai di samping panel putih. Layarnya terisi baris demi baris, setiap piksel menyimpan 204 pita warna, dan dua daun yang tampak serupa ternyata memiliki kurva berbeda",
      }}
      steps={[
        [-0.02, 0.48, { en: "The camera records line by line", id: "Kamera merekam baris demi baris" }],
        [0.48, 0.68, { en: "Each pixel keeps 204 bands", id: "Tiap piksel menyimpan 204 pita" }],
        [0.68, 1.02, { en: "Leaves look alike, curves differ", id: "Daun serupa, kurvanya berbeda" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <defs>
            <ChiliDefs uid={uid} />
            <linearGradient id={`tube${uid}`}><stop offset="0" stopColor="#1A1D1F" /><stop offset="0.3" stopColor="#78848A" /><stop offset="0.55" stopColor="#2C3235" /><stop offset="1" stopColor="#0C0E0F" /></linearGradient>
            <linearGradient id={`shellback${uid}`} x2="0.2" y2="1"><stop offset="0" stopColor="#5A6266" /><stop offset="0.2" stopColor="#34393C" /><stop offset="1" stopColor="#1A1D1F" /></linearGradient>
            <linearGradient id={`cane${uid}`}><stop offset="0" stopColor="#9C7438" /><stop offset="0.35" stopColor="#E3C288" /><stop offset="1" stopColor="#7A5626" /></linearGradient>
            <linearGradient id={`slope${uid}`} x2="0" y2="1"><stop offset="0" stopColor="#D5DEE1" /><stop offset="0.45" stopColor="#9DABB0" /><stop offset="1" stopColor="#66757A" /></linearGradient>
            <linearGradient id={`bands${uid}`}>{RAINBOW.map((s, i) => <stop key={s} offset={i / 9} stopColor={s} />)}</linearGradient>
            <linearGradient id={`mulch${uid}`} x2="1" y2="1"><stop offset="0" stopColor="#E3EAEC" /><stop offset="0.5" stopColor="#AFBCC0" /><stop offset="1" stopColor="#D2DBDE" /></linearGradient>
            <clipPath id={`seen${uid}`}><Live c={c} as="rect" height={60} f={(u) => ({ width: r1(60 * scan(u)) })} /></clipPath>
          </defs>
          <g transform="translate(112 30) scale(0.75)"><RealSun /></g>
          <Still>
            <Plot o={O} w={W} d={D} h={14} top="#7A5C3E" tones={["#5F452D", "#8F6E4B", "#6B5037"]} />
            {CLODS.map(([x, y, r], k) => { const [a, b] = at(O, x, y); return <g key={k}><ellipse cx={a} cy={b} rx={r} ry={r * 0.6} fill="#4E3823" /><ellipse cx={a - r * 0.2} cy={b - r * 0.25} rx={r * 0.65} ry={r * 0.33} fill="#A07E58" /></g>; })}
            <Tufts o={O} spots={[[8, 8], [34, 18], [62, 6], [134, 52], [12, 44], [132, 112], [60, 114]]} />
            {/* Shadows fall away from the sun, to the lower right. */}
            {FEET.map(([x, y]) => <path key={x} d={line([at(O, x, y), at(O, Math.min(x + 26, W - 2), y + 6)])} stroke="#1E1208" strokeOpacity={0.35} strokeWidth={3} strokeLinecap="round" />)}
            {FEET.map(([x, y]) => <Leg key={x} uid={uid} from={[HEAD[0], HEAD[1] + 15]} to={at(O, x, y)} />)}
            <rect x={HEAD[0] - 2} y={HEAD[1] + 8} width={4} height={44} rx={1.500} fill={`url(#tube${uid})`} /><path d={`M${HEAD[0] - 8} ${HEAD[1] + 13} h16 l-2 8 h-12 Z`} fill="#14171A" stroke="#4A5256" strokeWidth={0.7} />
            <circle cx={HEAD[0]} cy={HEAD[1] + 7} r={6.400} fill="#1D2123" /><circle cx={HEAD[0] - 1.800} cy={HEAD[1] + 5} r={2.400} fill="#8A9599" fillOpacity={0.7} /><rect x={HEAD[0] + 5} y={HEAD[1] + 5} width={7} height={3.600} rx={1.600} fill="#33393C" /><rect x={HEAD[0] - 12} y={HEAD[1] - 2} width={24} height={5} rx={1.500} fill={`url(#shellback${uid})`} />
            {/* The raised bed under silver plastic. */}
            <polygon points={poly([at(O, 2, 112), at(O, W - 2, 112), at(O, W + 2, 116), at(O, 2, 116)])} fill="#2E1E10" fillOpacity={0.5} />
            <path d={`${line([at(O, W - 3, 66), at(O, W - 3, 73, 8), at(O, W - 3, 80, 11), at(O, W - 3, 99, 11), at(O, W - 3, 106, 8), at(O, W - 3, 112)])} Z`} fill="#5E6C71" />
            <polygon points={poly([at(O, 3, 98, 11), at(O, W - 3, 98, 11), at(O, W - 3, 112), at(O, 3, 112)])} fill={`url(#slope${uid})`} />
            <polygon points={poly([at(O, 3, 70, 7), at(O, W - 3, 70, 7), at(O, W - 3, 80, 11), at(O, W - 3, 99, 11), at(O, 3, 99, 11), at(O, 3, 80, 11)])} fill={`url(#mulch${uid})`} />
            {FOLDS.map(([x, y, l, k], i) => <path key={i} d={`M${at(O, x, y, 11).join(" ")} Q${at(O, x + l * 0.5, y + k, 11.5).join(" ")} ${at(O, x + l, y + k * 0.3, 11).join(" ")}`} stroke={i % 2 ? "#6F7E83" : "#FFFFFF"} strokeOpacity={i % 2 ? 0.5 : 0.85} strokeWidth={i % 3 ? 0.7 : 1.300} strokeLinecap="round" fill="none" />)}
            {range(13).map((i) => <path key={i} d={line([at(O, 8 + i * 10 + rnd(i) * 5, 99, 11), at(O, 6 + i * 10 + rnd(i + 30) * 8, 111, 1)])} stroke={i % 2 ? "#F4F8F9" : "#5C6A6F"} strokeOpacity={0.5} strokeWidth={0.8} />)}
          </Still>
          <Live c={c} f={(u) => ({ opacity: fade(0.22 * pulse(u, 0.01, 0.05, 0.46, 0.5)) })}><polygon points={poly([[160, 79], [VIEW.x, VIEW.y], [VIEW.x, VIEW.y + VIEW.h], [VIEW.x + VIEW.w, VIEW.y + VIEW.h]])} fill="#FFF6DA" /></Live>
          <Still>
            {PLANTS.map(([x, y], i) => {
              const p = at(O, x, y, 11);
              return (
                <g key={x}>
                  <ellipse cx={p[0] + 14} cy={p[1] + 7} rx={36} ry={12} fill="#14242A" fillOpacity={0.28} /><ellipse cx={p[0]} cy={p[1]} rx={8.500} ry={4.200} fill="#3A2818" /><ellipse cx={p[0] + 1} cy={p[1] + 1} rx={6} ry={2.500} fill="#6B4E32" />
                  <g transform={put([p[0] + (i ? -6 : 6), p[1] - 1], 1, i ? -1.5 : 1.5)}><rect x={-1.500} y={-116} width={3} height={117} rx={1} fill={`url(#cane${uid})`} />{[-96, -71, -44, -18].map((q) => <path key={q} d={`M-1.900 ${q} h3.800`} stroke="#6B4A1E" strokeWidth={1} />)}</g>
                  <use href={`#chili${uid}`} transform={put(p, i ? 0.98 : 1.04, 0, i === 1)} />
                </g>
              );
            })}
            {(() => { const [x, y] = at(O, 62, 104, 9); return <g transform={put([x, y])}><rect x={-1.300} y={-42} width={2.600} height={42} fill={`url(#cane${uid})`} /><path d="M-12 -65 L12 -59.500 V-30 L-12 -35.500 Z" fill="#9E2A22" transform="translate(1.300 0.900)" /><path d="M-12 -65 L12 -59.500 V-30 L-12 -35.500 Z" fill="#CC4238" /><path d="M-9.500 -55.500 L9.500 -51.200 V-33.500 L-9.500 -37.800 Z" fill="#FFFFFF" /><path d="M-9.500 -37.800 L9.500 -51.200 V-33.500 Z" fill="#DCE5E6" fillOpacity={0.6} /><path d="M-9 -60.500 L0 -58.400" stroke="#FFD9D2" strokeWidth={1.400} /></g>; })()}
          </Still>
          {/* The line that is being read now. */}
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.01, 0.04, 0.46, 0.49)) })}>
            <path d={`M${VIEW.x} ${VIEW.y + 12} v-12 h12 M${VIEW.x + VIEW.w - 12} ${VIEW.y + VIEW.h} h12 v-12 M${VIEW.x} ${VIEW.y + VIEW.h - 12} v12 h12`} stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" />
            <Live c={c} f={(u) => ({ transform: put([VIEW.x + VIEW.w * scan(u), 0]) })}><path d={`M0 ${VIEW.y} v${VIEW.h}`} stroke={MINT} strokeOpacity={0.35} strokeWidth={9} /><path d={`M0 ${VIEW.y} v${VIEW.h}`} stroke="#EFFFF8" strokeWidth={2} /></Live>
          </Live>
          <Still><g transform={put([HEAD[0], HEAD[1] - 3])}><CameraFront uid={uid} /></g></Still>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.69, 0.71, 0.97, 0.99)) })}><Mark x={42} y={92} name="A" fill={MINT} /></Live>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.77, 0.79, 0.97, 0.99)) })}><Mark x={82} y={112} name="B" fill={LEAF_B} /></Live>

          <g transform="translate(250 8)">
            <CameraBack uid={uid}>
              <rect width={54} height={54} fill="#1B2124" />
              <g transform="scale(0.9)"><g clipPath={`url(#seen${uid})`}><use href={`#photo${uid}`} /></g></g>
              <Live c={c} as="rect" y={0} width={1.400} height={54} fill={MINT} f={(u) => ({ x: r1(54 * scan(u)), opacity: scan(u) < 1 ? 1 : 0 })} />
              <rect x={57} width={9} height={7} rx={1} fill="#D9402F" /><path d="M59 5 l2 -2.500 l1.500 1 l2 -2.500" stroke="#FFFFFF" strokeWidth={0.8} fill="none" /><circle cx={72} cy={3.500} r={2} fill="none" stroke="#7E898D" strokeWidth={0.8} /><circle cx={80} cy={3.500} r={2} fill="none" stroke="#7E898D" strokeWidth={0.8} />
              <path d="M57 10 V33 H86" stroke="#596266" strokeWidth={0.8} fill="none" />
              {[false, true].map((b) => <Live key={`${b}`} c={c} as="path" fill="none" stroke={b ? LEAF_B : MINT} strokeWidth={1.400} f={(u) => ({ d: curve(b, drawn(u, b), [58, 32], 27, 24), opacity: drawn(u, b) > 0 ? fade(gone(u)) : 0 })} />)}
              <rect x={57} y={37} width={29} height={5} rx={1} fill="#3D4346" />{[MINT, LEAF_B].map((s, i) => <g key={s}><rect x={57} y={45 + i * 5} width={3} height={3} fill={s} /><rect x={62} y={45.500 + i * 5} width={20 - i * 5} height={2} rx={1} fill="#7E898D" /></g>)}
            </CameraBack>
          </g>

          <Panel x={252} y={90} w={140} h={88} />
          <text x={264} y={107} fontSize={11.5} fill={LINE}>{t({ en: "Data cube", id: "Kubus data" })}</text>
          {/* The picture is the front; its depth is made of colour bands. */}
          <Live c={c} f={(u) => ({ opacity: fade(0.18 + 0.82 * ramp(u, 0.48, 0.55) * gone(u)) })}>
            {range(20).map((i) => <path key={i} d={`M${312 + i * 1.5} ${122 - i * 0.55} v46 M${266 + i * 1.5} ${122 - i * 0.55} h46`} stroke={RAINBOW[Math.floor(i / 2)]} strokeWidth={1.800} />)}
          </Live>
          <rect x={266} y={122} width={46} height={46} fill="#16242A" />
          <g transform="translate(266 122) scale(0.767)"><g clipPath={`url(#seen${uid})`}><use href={`#photo${uid}`} /></g></g>
          <Say c={c} f={(u) => `${Math.round(204 * ramp(u, 0.48, 0.6))}`} x={384} y={146} textAnchor="end" fontSize={19} fontWeight={600} fill={MINT} />
          <text x={384} y={161} textAnchor="end" fontSize={11} fill="#FFFFFF">{t({ en: "bands", id: "pita" })}</text>

          <Panel x={252} y={186} w={140} h={112} />
          {[false, true].map((b) => <g key={`${b}`}><circle cx={b ? 332 : 268} cy={201} r={4} fill={b ? LEAF_B : MINT} /><text x={b ? 340 : 276} y={205} fontSize={11} fill="#FFFFFF">{t({ en: "Leaf", id: "Daun" })} {b ? "B" : "A"}</text></g>)}
          <rect x={264} y={274} width={116} height={5} rx={2.500} fill={`url(#bands${uid})`} />
          <text x={264} y={291} fontSize={10} fill={LINE}>400</text><text x={380} y={291} textAnchor="end" fontSize={10} fill={LINE}>{t({ en: "1,000 nm", id: "1.000 nm" })}</text>
          {[false, true].map((b) => <Live key={`${b}`} c={c} as="path" fill="none" stroke={b ? LEAF_B : MINT} strokeWidth={2.600} strokeLinejoin="round" f={(u) => ({ d: curve(b, drawn(u, b), [264, 272], 116, 68), opacity: drawn(u, b) > 0 ? fade(gone(u)) : 0 })} />)}
        </Real>
      )}
    </Scene>
  );
}
