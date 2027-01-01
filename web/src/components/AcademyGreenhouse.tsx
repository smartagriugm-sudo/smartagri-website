import type { ReactNode } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { Box, GREEN, INK, iso, MINT, poly, r1, type Pt } from "./academy-art";
import { Lettuce } from "./AcademyIndoorParts";

// The greenhouse of the climate module: an arched span with gutters, a door
// and an exhaust fan in the gable, two beds, a hanging sensor and a mist line.
// Drawn from the back wall forward, so the plants stand inside the glass.

const AT: Pt = [106, 51];
const W = 156;
const D = 92;
const WALL = 32;
const RIDGE = 66;
const MID = D / 2;
const RIBS = [0, 39, 78, 117, W];
const NOZZLES = [20, 59, 98, 137];

const h = (x: number, y: number, z = 0): Pt => {
  const [sx, sy] = iso(x, y, z);
  return [r1(AT[0] + sx), r1(AT[1] + sy)];
};
const line = (...pts: Pt[]) => `M${pts.map((p) => p.join(" ")).join(" L")}`;
const roof = (y: number) => WALL + (RIDGE - WALL) * (1 - Math.abs((2 * y) / D - 1) ** 1.9);
/** Points along the roof arch at `x`, from one eave towards the other. */
const arch = (x: number, from: number, to: number): Pt[] =>
  Array.from({ length: 13 }, (_, i) => {
    const y = from + ((to - from) * i) / 12;
    return h(x, y, roof(y));
  });
const skin = (from: number, to: number, a = 0, b = W) => poly([...arch(a, from, to), ...arch(b, from, to).reverse()]);

// Falling drops: spread by a fixed pattern, so server and client agree.
const DROPS = NOZZLES.flatMap((x, n) =>
  Array.from({ length: 7 }, (_, i) => ({ x, n, dx: (((i * 5 + n * 3) % 7) - 3) * 5.6, dy: ((i * 3 + n) % 5) * 2.2, delay: ((i * 4 + n * 2) % 7) * 0.2 })),
);

/** Where the land around the greenhouse starts and how large it is, for a scene that draws its own. */
export const YARD = { at: h(-7, -7, -5), w: W + 14, d: D + 14 };
/** A point inside, measured from the far corner. */
export const inside = h;

interface Props {
  mist: MotionValue<number>;
  live: boolean;
  uid: string;
  /** Draws the land under the greenhouse instead of the plain slab and its shrubs. */
  yard?: ReactNode;
  /** Draws a plant instead of the simple lettuce. */
  plant?: (p: Pt, i: number) => ReactNode;
  /** Stands in the aisle, between the two beds. */
  aisle?: ReactNode;
}

export default function Greenhouse({ mist, live, uid, yard, plant, aisle }: Props) {
  const lamp = useTransform(mist, (v) => 0.25 + v * 0.75);
  const pad = (m: number, z: number) => poly([h(-m, -m, z), h(W + m, -m, z), h(W + m, D + m, z), h(-m, D + m, z)]);
  const gable = [h(W, D), h(W, D, WALL), ...arch(W, D, 0), h(W, 0)];
  const fan = h(W, MID, 47);
  const sensor = h(78, MID, 27);
  return (
    <g>
      <defs>
        <linearGradient id={`gr${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2FFFB" stopOpacity="0.42" />
          <stop offset="0.5" stopColor="#BFF3EC" stopOpacity="0.2" />
          <stop offset="1" stopColor="#8FE0D8" stopOpacity="0.14" />
        </linearGradient>
        <radialGradient id={`gf${uid}`}>
          <stop offset="0" stopColor="#F0FEFF" stopOpacity="0.6" />
          <stop offset="1" stopColor="#F0FEFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ground, plinth and floor. */}
      {yard ?? <><polygon points={pad(15, -6)} fill="#021A20" fillOpacity={0.4} /><polygon points={pad(9, -5)} fill="#14606B" /></>}
      <Box at={AT} x={-3} y={-3} z={-5} w={W + 6} d={D + 6} h={5} top={yard ? "#C9CFC6" : "#2B7F7B"} left="#8FB8B1" right="#6C9A93" />
      <polygon points={poly([h(0, 39), h(W, 39), h(W, 53), h(0, 53)])} fill="#A9CCC5" />
      {[1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={line(h(i * 19.5, 39), h(i * 19.5, 53))} stroke="#6C9A93" strokeWidth={0.7} />)}

      {/* Far side: back wall, far gable and the arches behind the plants. */}
      <polygon points={poly([h(0, 0), h(W, 0), h(W, 0, WALL), h(0, 0, WALL)])} fill="#9EE5DB" fillOpacity={0.13} />
      <polygon points={poly([h(0, D), h(0, D, WALL), ...arch(0, D, 0), h(0, 0)])} fill="#9EE5DB" fillOpacity={0.12} />
      <polygon points={skin(0, MID)} fill="#9EE5DB" fillOpacity={0.12} />
      <g fill="none" stroke="#9CCFC7" strokeWidth={1} strokeOpacity={0.75}>
        {RIBS.map((x) => <path key={x} d={line(h(x, 0), h(x, 0, WALL), ...arch(x, 0, MID))} />)}
        <path d={`${line(h(0, 0, WALL), h(W, 0, WALL))} ${line(h(0, 0), h(W, 0))} ${line(h(0, 0), h(0, D))}`} />
      </g>

      {/* Beds with their drip lines. */}
      {[7, 55].map((y) => (
        <g key={y}>
          <Box at={AT} x={7} y={y} w={W - 16} d={30} h={8} top="#5B4634" left="#E8F7F3" right="#B9D9D3" />
          {[9, 22].map((dy) => (
            <g key={dy} style={plant && { willChange: "transform" }}>
              <path d={line(h(9, y + dy, 8), h(W - 11, y + dy, 8))} stroke="#19B4BF" strokeWidth={1.2} />
              {[17, 38, 59, 80, 101, 122, 140].map((x, i) => {
                const [px, py] = h(x, y + dy, 8);
                if (plant) return <g key={x}>{plant([px, py], i + dy)}</g>;
                return <g key={x} transform={`translate(${px} ${py})`}><Lettuce s={0.62} /></g>;
              })}
            </g>
          ))}
          {y === 7 && aisle}
        </g>
      ))}

      {/* Mist line, drops, and the haze that settles over the leaves. */}
      <path d={line(h(2, MID, 53), h(W - 2, MID, 53))} stroke="#0AD1C8" strokeWidth={2} strokeLinecap="round" />
      {RIBS.slice(1, -1).map((x) => <path key={x} d={line(h(x, MID, RIDGE), h(x, MID, 53))} stroke="#DDF6EF" strokeWidth={0.9} />)}
      <motion.g style={{ opacity: mist }}>
        {NOZZLES.map((x, i) => {
          const [px, py] = h(x, MID, 51);
          return (
            <g key={x}>
              <motion.ellipse cx={px} cy={py + 27} rx={36} ry={19} fill={`url(#gf${uid})`} initial={{ opacity: 0.75 }}
                animate={live ? { opacity: [0.55, 0.95, 0.55] } : { opacity: 0.75 }}
                transition={live ? { duration: 2.8, delay: i * 0.5, repeat: Infinity, ease: "easeInOut" } : undefined} />
              <path d={`M${px} ${py} Q${px - 9} ${py + 7} ${px - 15} ${py + 17} M${px} ${py} Q${px + 9} ${py + 7} ${px + 15} ${py + 17} M${px} ${py} V${py + 16}`} fill="none" stroke="#F0FEFF" strokeOpacity={0.45} strokeWidth={0.9} strokeDasharray="1 3" strokeLinecap="round" />
            </g>
          );
        })}
        {live && DROPS.map((d) => {
          const [px, py] = h(d.x, MID, 51);
          return (
            <motion.circle key={`${d.n}${d.dx}`} r={1.5} fill="#FFFFFF" initial={{ cx: px, cy: py, opacity: 0 }}
              animate={{ cx: [px, px + d.dx * 0.65, px + d.dx], cy: [py, py + 11, py + 31 + d.dy], opacity: [0, 1, 0.2] }}
              transition={{ duration: 1.4, delay: d.delay, repeat: Infinity, ease: "easeIn" }} />
          );
        })}
      </motion.g>
      {NOZZLES.map((x) => {
        const [px, py] = h(x, MID, 52);
        return <path key={x} d={`M${px - 2.2} ${py - 1} h4.400 l-1.200 3.600 h-2 Z`} fill="#F4FAF7" />;
      })}

      {/* Climate sensor at plant height, in its ventilated shield. */}
      <path d={line(h(78, MID, 53), h(78, MID, 33))} stroke="#F4FAF7" strokeWidth={1} />
      <g transform={`translate(${sensor[0]} ${sensor[1]})`}>
        {[-6, -2.500, 1, 4.500].map((y) => <path key={y} d={`M-5 ${y} Q0 ${y + 3} 5 ${y} V${y + 1.500} Q0 ${y + 4.500} -5 ${y + 1.500} Z`} fill="#FFFFFF" stroke="#8FB8B1" strokeWidth={0.5} />)}
        <circle cy={-8} r={1.7} fill={MINT} />
      </g>

      {/* Near side: long wall, roof skin and gable. */}
      <polygon points={poly([h(0, D), h(W, D), h(W, D, WALL), h(0, D, WALL)])} fill="#C9F7EF" fillOpacity={0.12} />
      <polygon points={poly([h(0, D), h(W, D), h(W, D, 6), h(0, D, 6)])} fill="#DDF6EF" fillOpacity={0.8} />
      <polygon points={skin(D, MID)} fill={`url(#gr${uid})`} />
      {[[9, 19], [24, 28], [88, 98]].map(([a, b]) => <polygon key={a} points={skin(D - 5, MID + 8, a, b)} fill="#FFFFFF" fillOpacity={0.17} />)}
      <polygon points={poly(gable)} fill="#A6E8DE" fillOpacity={0.24} />

      <g fill="none" stroke="#EAF9F5" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
        {RIBS.map((x) => <path key={x} d={line(h(x, D), h(x, D, WALL), ...arch(x, D, MID))} />)}
        <path d={line(...gable, h(W, D))} strokeWidth={2} />
        <path d={line(h(W, D, WALL), h(W, 0, WALL))} strokeWidth={1.3} />
        <path d={line(h(0, 78, roof(78)), h(W, 78, roof(78)))} strokeWidth={0.8} strokeOpacity={0.7} />
        <path d={line(h(0, 62, roof(62)), h(W, 62, roof(62)))} strokeWidth={0.8} strokeOpacity={0.7} />
      </g>
      <path d={line(h(0, MID, RIDGE), h(W, MID, RIDGE))} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
      {/* Gutter and downpipe. */}
      <path d={line(h(-2, D + 2, WALL), h(W + 1, D + 2, WALL))} stroke="#8FB8B1" strokeWidth={3.4} strokeLinecap="round" />
      <path d={line(h(-2, D + 2, WALL + 1), h(W + 1, D + 2, WALL + 1))} stroke="#F4FAF7" strokeWidth={1.4} strokeLinecap="round" />
      <path d={line(h(W + 1, D + 2, WALL), h(W + 1, D + 2, 0))} stroke="#B9D9D3" strokeWidth={2.4} strokeLinecap="round" />

      {/* Double door, controller and exhaust fan in the gable. */}
      <polygon points={poly([h(W, 60), h(W, 60, 27), h(W, 32, 27), h(W, 32)])} fill="#D9FBF3" fillOpacity={0.4} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
      <path d={`${line(h(W, MID), h(W, MID, 27))} ${line(h(W, 60, 10), h(W, 32, 10))}`} stroke="#FFFFFF" strokeWidth={1.2} />
      {[49, 43].map((y) => <path key={y} d={line(h(W, y, 12), h(W, y, 16))} stroke="#0B6477" strokeWidth={1.6} strokeLinecap="round" />)}
      <polygon points={poly([h(W, 78, 13), h(W, 78, 25), h(W, 69, 25), h(W, 69, 13)])} fill="#F4FAF7" stroke="#0B6477" strokeWidth={0.8} />
      <motion.circle cx={h(W, 73.500, 21)[0]} cy={h(W, 73.500, 21)[1]} r={1.8} fill="#14B88A" style={{ opacity: lamp }} />
      <g transform={`matrix(-0.866 0.46 0 -1 ${fan[0]} ${fan[1]})`}>
        <circle r={11.500} fill="#F4FAF7" />
        <circle r={9.500} fill={INK} />
        <motion.g animate={live ? { rotate: 360 } : { rotate: 0 }} transition={live ? { duration: 1.6, repeat: Infinity, ease: "linear" } : undefined}>
          <circle r={9} fill="none" />
          {[0, 90, 180, 270].map((a) => <path key={a} d="M0 0 C2 -3 6 -5 4 -8.500 C1 -9.500 -2 -6 0 0 Z" fill="#9CD8CE" transform={`rotate(${a})`} />)}
        </motion.g>
        <circle r={1.9} fill="#FFFFFF" />
        <path d="M-9.500 0 H9.500 M0 -9.500 V9.500" stroke="#F4FAF7" strokeOpacity={0.45} strokeWidth={0.7} />
      </g>

      {/* A few shrubs outside. */}
      {!yard && [[W + 7, 84], [W + 7, 12], [22, D + 8], [92, D + 8]].map(([x, y]) => {
        const [px, py] = h(x, y, -4);
        return (
          <g key={`${x}${y}`}>
            <ellipse cx={px} cy={py - 2} rx={5.500} ry={4} fill="#1C6F5F" />
            <ellipse cx={px - 1.200} cy={py - 3.600} rx={3.200} ry={2.200} fill={GREEN} fillOpacity={0.75} />
          </g>
        );
      })}
    </g>
  );
}
