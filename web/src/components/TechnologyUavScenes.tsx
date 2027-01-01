import type { ReactNode } from "react";
import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, INK, iso, LINE, MINT, poly, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { line, mix, mixPt, Panel, pulse, Tick, useNumber, type Clock } from "./academy-scene";
import { Grain, Real, RealCloud, RealTree } from "./field-real";
import { FarmLand, Surveyor } from "./land-real";
import { Turf } from "./module-real";
import { Vtol, type Pose } from "./vtol-real";

// Drone scenes for /technology: a mapping mission and stitching its photos into
// one map. All values are examples.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ---------------------------------------------------------------- the land

const LAND_W = 190;
const LAND_D = 130;
/** Places children drawn in world units flat on the ground of a scene. */
function Flat({ o, children }: { o: Pt; children: ReactNode }) {
  return <g transform={`matrix(0.866 0.46 -0.866 0.46 ${o[0]} ${o[1]})`}>{children}</g>;
}

const rowsX = (x: number, y: number, w: number, d: number, gap: number) => Array.from({ length: Math.floor((d - 4) / gap) + 1 }, (_, i) => `M${x + 3} ${y + 3 + i * gap} h${w - 6}`).join(" ");
const rowsY = (x: number, y: number, w: number, d: number, gap: number) => Array.from({ length: Math.floor((w - 4) / gap) + 1 }, (_, i) => `M${x + 3 + i * gap} ${y + 3} v${d - 6}`).join(" ");

const CROWNS = [[8, 62], [20, 60], [33, 61], [47, 66], [62, 71], [112, 60], [128, 55], [150, 50], [166, 45], [182, 50]].map(([x, y], i) => ({ x, y: y + (i % 2 ? 7 : -5), r: 3.600 + (i % 3) * 0.900 }));
/** A crop field seen straight from above: soil with a broken line of leaves for every row. */
function Field({ x, y, w, d, soil, leaf, gap, along = "x", seed }: { x: number; y: number; w: number; d: number; soil: string; leaf: [string, string]; gap: number; along?: "x" | "y"; seed: number }) {
  const rows = along === "x" ? rowsX(x, y, w, d, gap) : rowsY(x, y, w, d, gap);
  return (
    <>
      <rect x={x - 1} y={y - 1} width={w + 2} height={d + 2} rx={1} fill="#8A7146" /><rect x={x} y={y} width={w} height={d} fill={soil} />
      <path d={rows} transform="translate(0.9 0.9)" stroke="#1E1208" strokeOpacity={0.35} strokeWidth={gap * 0.5} /><path d={rows} stroke={leaf[0]} strokeWidth={gap * 0.56} strokeDasharray="3.1 0.5 2.3 0.7 3.700 0.4" /><path d={rows} transform="translate(-0.4 -0.4)" stroke={leaf[1]} strokeWidth={gap * 0.24} strokeDasharray="1.400 1.100 2 0.900" />
      <Grain x={x} y={y} w={w} d={d} n={Math.round((w * d) / 46)} tones={[leaf[0], leaf[1], "#3F2A17"]} seed={seed} size={0.6} />
    </>
  );
}
/** The mapped farm as the camera sees it from above, in world units. */
function Land() {
  const river = "M0 66 C40 58 60 72 88 66 S150 40 190 46";
  return (
    <>
      <rect width={LAND_W} height={LAND_D} fill="#6F8F4A" /><Grain w={LAND_W} d={LAND_D} n={260} tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} seed={2} size={0.8} />
      <Field x={5} y={5} w={76} d={50} soil="#7B5D3B" leaf={["#2F7A3C", "#7CC25C"]} gap={5} seed={11} />
      <Field x={95} y={5} w={90} d={31} soil="#4F8F8A" leaf={["#3A8A45", "#9AD56C"]} gap={4.5} along="y" seed={12} />
      <Field x={95} y={58} w={42} d={67} soil="#B08C45" leaf={["#B98F35", "#F0D585"]} gap={4.5} seed={13} />
      <Field x={143} y={58} w={42} d={67} soil="#6E4F32" leaf={["#256B3D", "#86C963"]} gap={6} along="y" seed={14} />
      <Field x={5} y={78} w={76} d={47} soil="#5A9A93" leaf={["#2E7438", "#86C963"]} gap={5} along="y" seed={15} />
      <path d={river} stroke="#6B5A35" strokeWidth={10} fill="none" /><path d={river} stroke="#2F98A3" strokeWidth={7} fill="none" /><path d={river} stroke="#7FD6DC" strokeOpacity={0.5} strokeWidth={2.4} fill="none" /><path d={river} transform="translate(0 1.700)" stroke="#E9FBF8" strokeOpacity={0.55} strokeWidth={0.6} strokeDasharray="6 9 3 11" fill="none" />
      <path d="M88 0 V130" stroke="#8F7650" strokeWidth={8} /><path d="M88 0 V130" stroke="#CDB588" strokeWidth={6} /><path d="M86.300 0 V130 M89.700 0 V130" stroke="#A98D5E" strokeWidth={1.1} strokeDasharray="9 2 4 3" /><path d="M84 60 V73 M92 59 V72" stroke="#E7E1CE" strokeWidth={1.3} />
      {CROWNS.map(({ x, y, r }) => <g key={x}><circle cx={x + 2} cy={y + 2} r={r} fill="#0A1408" fillOpacity={0.4} /><circle cx={x} cy={y} r={r} fill="#24592F" /><circle cx={x - 0.800} cy={y - 0.800} r={r * 0.720} fill="#3F8743" /><circle cx={x - 1.300} cy={y - 1.300} r={r * 0.380} fill="#7CBB5E" /></g>)}
    </>
  );
}

// ----------------------------------------------------------------- mission

const SKY: Pt = [160, 92];
const PAD: Pt = [170, 104];
const LINES_Y = [104, 79, 54, 29];
/** Survey path at even steps: straight lines joined by half circles, then home. */
const ROUTE: Pt[] = (() => {
  const raw: Pt[] = [PAD];
  LINES_Y.forEach((y, i) => {
    const west = i % 2 === 0;
    raw.push([west ? 150 : 34, y], [west ? 34 : 150, y]);
    if (i < 3) for (let k = 1; k < 10; k++) {
      const a = (k / 10) * Math.PI;
      raw.push([(west ? 34 : 150) + (west ? -1 : 1) * Math.sin(a) * 13, y - 12.5 + Math.cos(a) * 12.5]);
    }
  });
  for (let k = 1; k <= 14; k++) {
    const a = (k / 14) * 1.35 * Math.PI - Math.PI / 2;
    raw.push([152 + Math.cos(a) * 18 + (k / 14) * 12, 47 + Math.sin(a) * 18 + (k / 14) * 8]);
  }
  raw.push([158, 84], PAD);
  const out: Pt[] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const n = Math.max(1, Math.round(Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]) / 2));
    for (let k = 1; k <= n; k++) out.push(mixPt(raw[i - 1], raw[i], k / n));
  }
  return out;
})();
/** Heading along the route without jumps, averaged over a few steps. */
const TURNS: number[] = (() => {
  const raw: number[] = [];
  for (let i = 0; i < ROUTE.length; i++) {
    const [a, b] = [ROUTE[Math.max(0, i - 3)], ROUTE[Math.min(ROUTE.length - 1, i + 3)]];
    let h = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const last = raw[i - 1] ?? Math.PI;
    while (h - last > Math.PI) h -= 2 * Math.PI;
    while (h - last < -Math.PI) h += 2 * Math.PI;
    raw.push(h);
  }
  return raw;
})();
const LAST = ROUTE.length - 1;
const HOME = Math.PI + 2 * Math.PI * Math.round((TURNS[LAST] - Math.PI) / (2 * Math.PI));
const sail = (u: number) => { const f = clamp((u - 0.27) / 0.55); return LAST * (0.6 * f + 0.4 * f * f * (3 - 2 * f)); };
const climb = (u: number) => ramp(u, 0.18, 0.27) * (1 - ramp(u, 0.83, 0.93));
const fly = (u: number): Pose => {
  const f = sail(u);
  const i = Math.min(LAST - 1, Math.floor(f));
  const [x, y] = mixPt(ROUTE[i], ROUTE[i + 1], f - i);
  return { p: [x, y, 3 + 66 * climb(u)], heading: mix(mix(TURNS[i], TURNS[i + 1], f - i), HOME, ramp(u, 0.82, 0.88)), cruise: ramp(u, 0.26, 0.31) * (1 - ramp(u, 0.78, 0.83)) };
};
const PHOTO_X = [34, 57, 80, 104, 127, 150];
const PHOTOS = LINES_Y.flatMap((y, i) => (i % 2 ? PHOTO_X : [...PHOTO_X].reverse()).map((x) => {
  const step = ROUTE.findIndex(([a, b]) => Math.abs(b - y) < 0.1 && Math.abs(a - x) < 1.1);
  return { x, y, step };
}));
const taken = (u: number) => (u > 0.985 ? 0 : PHOTOS.filter((q) => sail(u) >= q.step).length);
const print = (x: number, y: number) => poly([at(SKY, x - 27, y - 25, 1), at(SKY, x + 27, y - 25, 1), at(SKY, x + 27, y + 25, 1), at(SKY, x - 27, y + 25, 1)]);
/** Ground size of one pixel in cm, for a 4.5 µm pixel behind a 35 mm lens. */
const gsd = (height: number) => (height * 100 * 0.0045) / 35;

function Photo({ clock, q }: { clock: Clock; q: (typeof PHOTOS)[number] }) {
  const fill = useTransform(clock, (u) => {
    const d = sail(u) - q.step;
    return (d < 0 ? 0 : 0.17 + 0.5 * Math.exp(-d / 5)) * (1 - ramp(u, 0.965, 0.985));
  });
  const edge = useTransform(fill, (v) => Math.min(0.75, v * 2.6));
  return <motion.polygon points={print(q.x, q.y)} fill="#CFFBEF" stroke="#FFFFFF" strokeWidth={0.9} style={{ fillOpacity: fill, strokeOpacity: edge }} />;
}

function Check({ clock, x, a, name, children }: { clock: Clock; x: number; a: number; name: string; children: ReactNode }) {
  const on = useTransform(clock, (u) => ramp(u, a, a + 0.02) * (1 - ramp(u, 0.985, 1)));
  const scale = useTransform(clock, (u) => ramp(u, a, a + 0.02) + 0.3 * pulse(u, a, a + 0.015, a + 0.015, a + 0.04));
  return (
    <g transform={`translate(${x} 262)`}>
      <Panel x={0} y={0} w={72} h={58} />
      <motion.rect width={72} height={58} rx={14} fill={MINT} fillOpacity={0.1} stroke={MINT} strokeWidth={1.8} style={{ opacity: on }} />
      <g transform="translate(24 21)" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{children}</g>
      <motion.g style={{ opacity: on }}><g transform="translate(54 19)"><motion.g style={{ scale }}><Tick x={0} y={0} r={8} /></motion.g></g></motion.g>
      <text x={36} y={48} textAnchor="middle" fontSize={11.5} fontWeight={500} fill="#FFFFFF">{name}</text>
    </g>
  );
}

export function MissionScene() {
  const t = useT();
  const num = useNumber();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 20, 0.6);
  const { shade, craft } = Vtol({ clock, o: SKY, pose: fly, spin: (u) => (u > 0.13 && u < 0.955 ? u * 1500 : 0) });
  const metres = (u: number) => 100 * climb(u);
  const height = useTransform(clock, (u) => `${Math.round(metres(u))} m`);
  const detail = useTransform(clock, (u) => (metres(u) < 20 ? "-" : `${num(gsd(metres(u)), 1)} cm`));
  const count = useTransform(clock, (u) => `${taken(u)}`);
  const bar = useTransform(clock, (u) => (taken(u) / PHOTOS.length) * 56);
  const beam = useTransform(clock, (u) => {
    const { p } = fly(u);
    const c = at(SKY, p[0], p[1], p[2]);
    const g = ([[-27, 25], [-27, -25], [27, -25], [27, 25]] as Pt[]).map(([a, b]) => at(SKY, p[0] + a, p[1] + b, 1));
    return `${line([c, g[0], g[1]])} Z ${line([c, g[1], g[2]])} Z ${line([c, g[2], g[3]])} Z ${line([c, g[3], g[0]])} Z`;
  });
  const beamOn = useTransform(clock, (u) => pulse(u, 0.29, 0.32, 0.7, 0.73));
  const lapOn = useTransform(clock, (u) => pulse(u, 0.36, 0.4, 0.965, 0.985));
  const dust = useTransform(clock, (u) => pulse(u, 0.16, 0.19, 0.21, 0.25) + pulse(u, 0.87, 0.9, 0.93, 0.96));
  const pad = at(SKY, PAD[0], PAD[1]);
  const man = at(SKY, 142, 122);
  const sock = at(SKY, 184, 66);
  const route = line(ROUTE.filter((_, i) => i < LAST * 0.83).map(([x, y]) => at(SKY, x, y, 69)));
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example: after four checks a VTOL drone takes off vertically, flies in parallel lines and takes 24 overlapping photos from 100 metres before it lands on the same pad",
      id: "Contoh: setelah empat pemeriksaan, drone VTOL lepas landas vertikal, terbang dalam garis sejajar, dan mengambil 24 foto yang saling tumpang tindih dari ketinggian 100 meter sebelum mendarat di tempat semula",
    })}>
      <Real uid={uid}>
      <g transform="translate(50 34) scale(0.8)"><RealCloud /></g><g transform="translate(262 24) scale(0.5)"><RealCloud /></g>
      <Turf o={SKY} w={LAND_W} d={LAND_D} h={12} />
      <FarmLand c={clock} o={SKY} />
      {[[10, 60], [80, 61], [104, 48], [186, 4]].map(([x, y], i) => <RealTree key={x} at={at(SKY, x, y)} s={0.5 + (i % 2) * 0.1} />)}
      {PHOTOS.map((q) => <Photo key={`${q.x}${q.y}`} clock={clock} q={q} />)}
      {/* Take-off pad, windsock and pilot. */}
      <g transform={`translate(${pad.join(" ")})`}><ellipse cx={1} cy={2} rx={22} ry={12} fill="#0A1408" fillOpacity={0.35} /><ellipse rx={21} ry={11.2} fill="#2B383C" stroke="#F2F6F4" strokeWidth={1.3} /><ellipse rx={17.5} ry={9.3} fill="none" stroke="#E8804A" strokeWidth={1.6} /><path d="M-5 -3.500 V3.500 M5 -3.500 V3.500 M-5 0 H5" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" />{[[-19, 3], [19, 3], [-10, -9], [10, -9]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1} fill="#C6D2CE" />)}</g>
      <motion.g style={{ opacity: dust }}>
        {live && [0, 0.35].map((d) => <motion.ellipse key={d} cx={pad[0]} cy={pad[1]} fill="none" stroke="#FFFFFF" strokeWidth={1.4} initial={{ rx: 10, ry: 5, opacity: 0 }} animate={{ rx: [10, 34], ry: [5, 18], opacity: [0.7, 0] }} transition={{ duration: 0.8, delay: d, repeat: Infinity, ease: "easeOut" }} />)}
      </motion.g>
      {shade}
      <path d={`M${sock[0]} ${sock[1]} v-30`} stroke="#6F8782" strokeWidth={2.4} strokeLinecap="round" /><path d={`M${sock[0] - 0.500} ${sock[1]} v-30`} stroke="#F4F8F6" strokeWidth={1.1} strokeLinecap="round" />
      <g transform={`translate(${sock[0]} ${sock[1] - 30})`}>
        <motion.path d="M0 0 L20 3 L20 8 L0 9 Z M4 0.600 L4 8.800 L8 8.600 L8 1.200 Z M12 1.800 V8.400 H16 V2.400 Z" fillRule="evenodd" fill="#E26A33" stroke="#FBE9DD" strokeWidth={0.7} initial={{ skewY: 0 }} animate={live ? { skewY: [0, 12, 3, 14, 0] } : { skewY: 0 }} transition={live ? { duration: 2.600, repeat: Infinity, ease: "easeInOut" } : undefined} style={{ originX: 0, originY: 0 }} />
      </g>
      <g transform={`translate(${man[0]} ${man[1]}) scale(0.8)`}><Surveyor c={clock} /></g>
      <path d={route} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.3} strokeDasharray="3 4" />
      <motion.path d={beam} fill={MINT} fillOpacity={0.1} style={{ opacity: beamOn }} />
      {craft}

      {[{ y: 8, name: t({ en: "Height", id: "Tinggi" }), v: height }, { y: 48, name: t({ en: "One pixel", id: "Satu piksel" }), v: detail }].map((c) => (
        <g key={c.name}>
          <rect x={320} y={c.y} width={72} height={36} rx={9} fill="#0F5563" stroke={LINE} strokeOpacity={0.22} />
          <text x={328} y={c.y + 14} fontSize={10.5} fill={LINE}>{c.name}</text>
          <motion.text x={328} y={c.y + 29} fontSize={12.5} fontWeight={600} fill="#FFFFFF">{c.v}</motion.text>
        </g>
      ))}
      <rect x={320} y={88} width={72} height={42} rx={9} fill={MINT} />
      <text x={328} y={103} fontSize={10.5} fontWeight={500} fill="#0B2A22">{t({ en: "Photos", id: "Foto" })}</text>
      <motion.text x={384} y={103} textAnchor="end" fontSize={12.5} fontWeight={600} fill="#0B2A22">{count}</motion.text>
      <rect x={328} y={114} width={56} height={6} rx={3} fill="#0B2A22" fillOpacity={0.2} /><motion.rect x={328} y={114} height={6} rx={3} fill="#0B2A22" width={bar} />
      <text x={8} y={252} fontSize={11.5} fill={LINE}>{t({ en: "Before flight", id: "Sebelum terbang" })}</text>
      <motion.text x={392} y={252} textAnchor="end" fontSize={11.5} fontWeight={500} fill={GREEN} style={{ opacity: lapOn }}>{t({ en: "Photos overlap", id: "Foto saling tumpang tindih" })}</motion.text>
      <Check clock={clock} x={8} a={0.02} name={t({ en: "Permit", id: "Izin" })}><path d="M-8 -10 H4 L9 -5 V10 H-8 Z M-4 -2 H5 M-4 3 H5" /></Check>
      <Check clock={clock} x={86} a={0.055} name={t({ en: "Wind", id: "Angin" })}><path d="M-10 -4 H4 a4 4 0 1 0 -4 -4 M-10 1 H9 M-10 6 H2 a3.500 3.500 0 1 1 -3.500 3.500" /></Check>
      <Check clock={clock} x={164} a={0.09} name={t({ en: "Battery", id: "Baterai" })}><path d="M-10 -6 H7 V6 H-10 Z M10 -2 V2" /><path d="M-7 -3 H0 V3 H-7 Z" fill={LINE} /></Check>
      <Check clock={clock} x={242} a={0.125} name={t({ en: "Route", id: "Rute" })}><path d="M-9 8 V-8 H-3 V8 H3 V-8 H9 V6" /></Check>
      <Check clock={clock} x={320} a={0.94} name={t({ en: "Landed", id: "Mendarat" })}><path d="M0 -10 V3 M-5 -2 L0 3.500 L5 -2 M-9 9 H9" /></Check>
      </Real>
    </svg>
  );
}

// ------------------------------------------------------------- orthomosaic

// Twenty photos carry their own piece of the farm. Shared points pull them
// together, the panel evens out their brightness, and a lens checks the result.
const DESK: Pt = [158, 40];
const TX_N = 5;
const TY_N = 4;
const TW = LAND_W / TX_N;
const TD = LAND_D / TY_N;
const TILES = Array.from({ length: TX_N * TY_N }, (_, i) => {
  const c = i % TX_N;
  const r = Math.floor(i / TX_N);
  const n = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5; return v - Math.floor(v); };
  const [ox, oy] = iso((c - 2) * TW, (r - 1.5) * TD);
  return { i, c, r, dx: ox * 0.34 + (n(12.9) - 0.5) * 26, dy: oy * 0.3 + (n(78.2) - 0.5) * 20 - 6, light: (n(37.7) - 0.5) * 2, lag: ((c + r * 2) / 10) * 0.12 };
});
const apart = (u: number, lag: number) => 1 - ramp(u, 0.1 + lag, 0.24 + lag) * (1 - ramp(u, 0.97, 1));
const uneven = (u: number) => 1 - ramp(u, 0.47, 0.58) * (1 - ramp(u, 0.97, 1));
const shift = (u: number, k: (typeof TILES)[number]): Pt => { const f = apart(u, k.lag); return [k.dx * f, k.dy * f]; };

function PhotoTile({ clock, k, uid }: { clock: Clock; k: (typeof TILES)[number]; uid: string }) {
  const x = useTransform(clock, (u) => shift(u, k)[0]);
  const y = useTransform(clock, (u) => shift(u, k)[1]);
  const tint = useTransform(clock, (u) => Math.abs(k.light) * 0.46 * uneven(u));
  const frame = useTransform(clock, (u) => 0.12 + 0.75 * apart(u, k.lag) - 0.12 * (1 - uneven(u)));
  const depth = useTransform(clock, (u) => 0.4 * apart(u, k.lag));
  const [w, d] = [TW + 0.6, TD + 0.6];
  return (
    <motion.g style={{ x, y }}>
      <motion.g style={{ opacity: depth }}><Flat o={[DESK[0], DESK[1] + 7]}><rect x={k.c * TW} y={k.r * TD} width={TW} height={TD} fill="#021A20" /></Flat></motion.g>
      <Flat o={DESK}>
        <g clipPath={`url(#t${k.i}${uid})`}><use href={`#land${uid}`} /></g>
        <motion.rect x={k.c * TW} y={k.r * TD} width={w} height={d} fill={k.light > 0 ? "#FFFFFF" : "#03242C"} style={{ opacity: tint }} />
        <motion.rect x={k.c * TW} y={k.r * TD} width={TW} height={TD} fill="none" stroke="#FFFFFF" strokeWidth={1.2} style={{ opacity: frame }} />
      </Flat>
    </motion.g>
  );
}

const LOOKS: Pt[] = [[88, 46], [140, 90], [181, 14]];
const lookAt = (u: number): Pt => {
  const p = LOOKS.map(([x, y]) => at(DESK, x, y));
  return mixPt(mixPt(mixPt([330, 60], p[0], ramp(u, 0.6, 0.66)), p[1], ramp(u, 0.71, 0.77)), p[2], ramp(u, 0.82, 0.88));
};
const LENS = 27;

function Stage({ clock, x, w, a, z, n, name }: { clock: Clock; x: number; w: number; a: number; z: number; n: number; name: string }) {
  const on = useTransform(clock, (u) => pulse(u, a, a + 0.02, z - 0.02, z));
  return (
    <>
      <motion.rect x={x} y={204} width={w} height={118} rx={14} fill="none" stroke={MINT} strokeWidth={2.2} style={{ opacity: on }} />
      <circle cx={x + 18} cy={221} r={8} fill={MINT} /><text x={x + 18} y={225} textAnchor="middle" fontSize={11} fontWeight={600} fill="#0B2A22">{n}</text>
      <text x={x + 31} y={225.5} fontSize={12} fontWeight={600} fill="#FFFFFF">{name}</text>
    </>
  );
}

function Level({ clock, i, light }: { clock: Clock; i: number; light: number }) {
  const h = (u: number) => 25 + light * 19 * uneven(u);
  const y = useTransform(clock, (u) => 311 - h(u));
  const height = useTransform(clock, h);
  const fill = useTransform(clock, (u) => (uneven(u) < 0.08 ? MINT : DRY));
  return <motion.rect x={190 + i * 8.400} width={5.6} rx={1.5} y={y} height={height} fill={fill} />;
}

function Verdict({ clock, y, a, name, bad }: { clock: Clock; y: number; a: number; name: string; bad?: boolean }) {
  const on = useTransform(clock, (u) => pulse(u, a, a + 0.02, 0.97, 1));
  return (
    <>
      <circle cx={288} cy={y} r={7} fill="#FFFFFF" fillOpacity={0.12} />
      <motion.g style={{ opacity: on }}>
        {bad ? <><circle cx={288} cy={y} r={8} fill={DRY} /><path d={`M288 ${y - 4.500} V${y + 0.800} M288 ${y + 4} v0.100`} stroke={INK} strokeWidth={2.2} strokeLinecap="round" /></> : <Tick x={288} y={y} r={7} />}
      </motion.g>
      <text x={301} y={y + 4} fontSize={11.5} fill="#FFFFFF">{name}</text>
    </>
  );
}

export function MosaicScene() {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 17, 0.93);
  // Each shared edge is seen in two photos: the same point twice, until they meet.
  const pairs = TILES.flatMap((k) => [
    ...(k.c < TX_N - 1 ? [[k, TILES[k.i + 1], (k.c + 1) * TW, (k.r + 0.5) * TD] as const] : []),
    ...(k.r < TY_N - 1 ? [[k, TILES[k.i + TX_N], (k.c + 0.5) * TW, (k.r + 1) * TD] as const] : []),
  ]);
  const ends = (u: number) => pairs.map(([a, b, x, y]) => { const p = at(DESK, x, y); const [s, e] = [shift(u, a), shift(u, b)]; return [[p[0] + s[0], p[1] + s[1]], [p[0] + e[0], p[1] + e[1]]] as [Pt, Pt]; });
  const ties = useTransform(clock, (u) => ends(u).map((e) => line(e)).join(" "));
  const dots = useTransform(clock, (u) => ends(u).flat().map(([x, y]) => `M${r1(x)} ${r1(y)}h0.01`).join(" "));
  const tieOn = useTransform(clock, (u) => pulse(u, 0.04, 0.08, 0.36, 0.42));
  const cx = useTransform(clock, (u) => lookAt(u)[0]);
  const cy = useTransform(clock, (u) => lookAt(u)[1]);
  const nx = useTransform(cx, (v) => -v);
  const ny = useTransform(cy, (v) => -v);
  const lens = useTransform(clock, (u) => pulse(u, 0.6, 0.63, 0.95, 0.975));
  const flash = useTransform(clock, (u) => pulse(u, 0.43, 0.45, 0.46, 0.5));
  const sweep = useTransform(clock, (u) => 24 + 118 * ramp(u, 0.44, 0.58));
  const found = useTransform(clock, (u) => pulse(u, 0.88, 0.9, 0.97, 1));
  const gap = <path d="M171 0 H190 V17 Q181 21 176 12 Q170 9 171 0 Z" fill="#16262B" stroke={DRY} strokeWidth={1.2} strokeDasharray="3 2" />;
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Photos are pulled together by the points they share, a reflectance panel evens out their brightness, and a lens checks the joins and colour and finds one gap that must be flown again",
      id: "Foto disatukan oleh titik yang sama, panel reflektansi meratakan kecerahannya, lalu kaca pembesar memeriksa sambungan dan warna serta menemukan satu lubang yang perlu diterbangi ulang",
    })}>
      <Real uid={uid}>
      <defs>
        <g id={`land${uid}`}><Land />{gap}</g>
        {TILES.map((k) => <clipPath key={k.i} id={`t${k.i}${uid}`}><rect x={k.c * TW} y={k.r * TD} width={TW + 0.6} height={TD + 0.6} /></clipPath>)}
        <clipPath id={`l${uid}`}><motion.circle cx={cx} cy={cy} r={LENS} /></clipPath>
      </defs>
      <ellipse cx={184} cy={130} rx={186} ry={80} fill={`url(#shade${uid})`} />
      <polygon points={poly([at(DESK, -5, -5, -5), at(DESK, 195, -5, -5), at(DESK, 195, 135, -5), at(DESK, -5, 135, -5)])} fill="#16262B" stroke="#8CA19C" strokeOpacity={0.7} /><polygon points={poly([at(DESK, -5, 135, -5), at(DESK, 195, 135, -5), at(DESK, 195, 135, -9), at(DESK, -5, 135, -9)])} fill="#5E7275" /><polygon points={poly([at(DESK, 195, 135, -5), at(DESK, 195, -5, -5), at(DESK, 195, -5, -9), at(DESK, 195, 135, -9)])} fill="#37474C" />
      {TILES.map((k) => <PhotoTile key={k.i} clock={clock} k={k} uid={uid} />)}
      <motion.g style={{ opacity: tieOn }}>
        <motion.path d={ties} fill="none" stroke="#FFFFFF" strokeWidth={1.4} />
        <motion.path d={dots} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" /><motion.path d={dots} fill="none" stroke={MINT} strokeWidth={4.6} strokeLinecap="round" />
      </motion.g>
      <motion.g style={{ opacity: found }}>
        {live && <motion.g initial={{ opacity: 0.3 }} animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.200, repeat: Infinity }}><Flat o={DESK}>{gap}</Flat></motion.g>}
      </motion.g>
      <motion.g style={{ opacity: lens }}>
        <g clipPath={`url(#l${uid})`}>
          <rect width={400} height={204} fill="#16262B" />
          <motion.g style={{ x: nx, y: ny }}><g transform="scale(2)"><Flat o={DESK}><use href={`#land${uid}`} /></Flat></g></motion.g>
        </g>
        <motion.g style={{ x: cx, y: cy }}>
          <path d={`M${LENS * 0.72} ${LENS * 0.72} l17 17`} stroke="#3A2414" strokeWidth={8} strokeLinecap="round" /><path d={`M${LENS * 0.72} ${LENS * 0.72} l17 17`} stroke="#8C6438" strokeWidth={5.5} strokeLinecap="round" /><path d={`M${LENS * 0.72 - 0.8} ${LENS * 0.72 - 1} l16 16`} stroke="#E0BD86" strokeWidth={1.3} strokeLinecap="round" /><path d={`M${LENS * 0.72 - 2} ${LENS * 0.72 - 2} l5 5`} stroke="#C99A3E" strokeWidth={7} />
          <circle r={LENS + 1} fill="none" stroke="#5E7275" strokeWidth={5} /><circle r={LENS + 0.500} fill="none" stroke="#EEF4F2" strokeWidth={2.6} /><path d={`M-17 -10 A20 20 0 0 1 -6 -19`} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        </motion.g>
      </motion.g>

      <Panel x={8} y={204} w={122} h={118} /><Panel x={139} y={204} w={122} h={118} /><Panel x={270} y={204} w={122} h={118} />
      <Stage clock={clock} x={8} w={122} a={0.03} z={0.42} n={1} name={t({ en: "Match points", id: "Titik sama" })} />
      <Stage clock={clock} x={139} w={122} a={0.42} z={0.6} n={2} name={t({ en: "Calibrate", id: "Kalibrasi" })} />
      <Stage clock={clock} x={270} w={122} a={0.6} z={0.97} n={3} name={t({ en: "Inspect", id: "Periksa" })} />
      {/* Two photos of the same tree, joined by the points they share. */}
      {[[22, 242, -4], [68, 256, 5]].map(([x, y, a], i) => (
        <g key={x} transform={`rotate(${a} ${x + 22} ${y + 18})`}>
          <rect x={x} y={y} width={46} height={38} rx={3} fill="#FFFFFF" /><rect x={x + 2.500} y={y + 2.500} width={41} height={33} fill="#6F8F4A" /><Grain x={x + 2.500} y={y + 2.500} w={41} d={33} n={46} tones={["#55753A", "#8FB05E", "#A9C474", "#47642F"]} seed={i + 4} size={0.8} />
          <path d={i ? `M${x + 9} ${y + 2.500} v33` : `M${x + 34} ${y + 2.500} v33`} stroke="#CDB588" strokeWidth={5} />
          <g transform={`translate(${x + (i ? 22 : 21)} ${y + (i ? 14 : 20)})`}><circle cx={2} cy={2} r={7} fill="#0A1408" fillOpacity={0.4} />{range(9).map((k) => <circle key={k} cx={r1(4.300 * Math.cos(k * 0.7))} cy={r1(4.300 * Math.sin(k * 0.7))} r={3} fill={k % 3 ? "#24592F" : "#2F7A3C"} />)}<circle cx={-1} cy={-1} r={4.3} fill="#3F8743" /><circle cx={-2} cy={-2.200} r={2.3} fill="#7CBB5E" /></g>
        </g>
      ))}
      <path d="M43 262 L90 270 M56 250 L77 262 M56 272 L77 286" stroke="#FFFFFF" strokeWidth={1.4} strokeDasharray="3 3" />
      {[[43, 262], [90, 270], [56, 250], [77, 262], [56, 272], [77, 286]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={2.8} fill={DRY} stroke={INK} strokeWidth={0.8} />)}
      {/* Reflectance panel beside the brightness of ten photos. */}
      <polygon points="150,284 166,276 182,284 166,292" fill="#021A20" fillOpacity={0.4} />
      <rect x={151} y={240} width={30} height={42} rx={3} fill="#22343A" stroke="#8CA19C" strokeWidth={0.8} /><rect x={154} y={243.5} width={24} height={25} rx={1} fill="#F4F8F6" /><rect x={155.5} y={245} width={21} height={22} fill="#A9B0AE" /><path d="M155.500 245 h9 l-9 15 Z" fill="#FFFFFF" fillOpacity={0.18} /><path d="M156 273 h20 M156 277 h12" stroke="#C6D2CE" strokeWidth={1.3} />
      <motion.g style={{ opacity: flash }}><rect x={151} y={240} width={30} height={42} rx={3} fill="#FFFFFF" /><circle cx={166} cy={256} r={24} fill="#FFFFFF" fillOpacity={0.25} /></motion.g>
      {TILES.filter((k) => k.i % 2 === 0).slice(0, 8).map((k, i) => <Level key={k.i} clock={clock} i={i} light={k.light} />)}
      <path d="M186 286 H256" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.2} strokeDasharray="3 3" /><path d="M186 311.500 H256" stroke={LINE} strokeOpacity={0.4} />
      <motion.rect x={151} y={308} height={3} rx={1.5} width={useTransform(sweep, (v) => (v - 24) * 0.254)} fill={MINT} />
      <Verdict clock={clock} y={248} a={0.68} name={t({ en: "Joins", id: "Sambungan" })} />
      <Verdict clock={clock} y={272} a={0.79} name={t({ en: "Colour", id: "Warna" })} />
      <Verdict clock={clock} y={296} a={0.9} name={t({ en: "Gaps", id: "Lubang" })} bad />
      </Real>
    </svg>
  );
}
