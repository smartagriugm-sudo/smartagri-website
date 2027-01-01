import type { ReactNode } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { useLang } from "../lib/i18n";
import { clamp, DRY, INK, LINE, MINT, ramp, r1, type Pt } from "./academy-art";

// Pieces shared by the moving academy scenes: timing helpers, cards, weather,
// trees and the field worker.

export const CARD = "#0C424E";
export const SKIN = "#D9A77C";
export const SOIL_L = "#6B533B";
export const SOIL_R = "#4F3E2C";
export const WARN = "#F0906A";
export type Clock = MotionValue<number>;
export const line = (pts: Pt[]) => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(" L")}`;
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export const mixPt = (a: Pt, b: Pt, f: number): Pt => [mix(a[0], b[0], f), mix(a[1], b[1], f)];
/** 0 to 1 and back again: in between `a` and `b`, out between `c` and `d`. */
export const pulse = (u: number, a: number, b: number, c: number, d: number) => ramp(u, a, b) * (1 - ramp(u, c, d));
export const useNumber = () => {
  const lang = useLang();
  return (v: number, d: number) => (lang === "id" ? v.toFixed(d).replace(".", ",") : v.toFixed(d));
};

export function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <>
      <rect x={x} y={y + 5} width={w} height={h} rx={14} fill="#021A20" fillOpacity={0.4} />
      <rect x={x} y={y} width={w} height={h} rx={14} fill={CARD} stroke={LINE} strokeOpacity={0.22} />
    </>
  );
}

export function Tick({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={MINT} stroke="#FFFFFF" strokeWidth={2} />
      <path d={`M${r1(x - r * 0.45)} ${y} l${r1(r * 0.33)} ${r1(r * 0.34)} l${r1(r * 0.58)} ${r1(-r * 0.68)}`} fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export function Cloud({ x, y, s = 1, fill = "#CFE9E4", o = 0.18 }: { x: number; y: number; s?: number; fill?: string; o?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M-27 8 a9 9 0 0 1 2 -17.500 a13 13 0 0 1 24 -5 a10 10 0 0 1 16 5.500 a8.700 8.700 0 0 1 9 17 Z" fill={fill} fillOpacity={o} />;
}

// ------------------------------------------------------------------ worker

/** Leg swing of somebody whose position follows `x`: it stops when they stop. */
export const stride = (x: (u: number) => number) => (u: number) =>
  Math.sin(x(u) * 0.26) * clamp(Math.abs(x(clamp(u + 0.004)) - x(clamp(u - 0.004))) / 0.9);
export const SHOULDER = -31;

/** A field worker whose feet stand on (0, 0); the arm is drawn by the scene. */
export function Worker({ clock, swing }: { clock: Clock; swing: (u: number) => number }) {
  const legs = useTransform(clock, (u) => {
    const s = swing(u);
    return `M-2.500 -17 L${r1(-2.5 + s * 8)} ${r1(-1.5 - Math.max(0, s) * 2)} M2.500 -17 L${r1(2.5 - s * 8)} ${r1(-1.5 - Math.max(0, -s) * 2)}`;
  });
  const boots = useTransform(clock, (u) => {
    const s = swing(u);
    const a = [-2.5 + s * 8, -1.5 - Math.max(0, s) * 2];
    const b = [2.5 - s * 8, -1.5 - Math.max(0, -s) * 2];
    return `M${r1(a[0])} ${r1(a[1] - 3)} V${r1(a[1])} h1.500 M${r1(b[0])} ${r1(b[1] - 3)} V${r1(b[1])} h1.500`;
  });
  const y = useTransform(clock, (u) => -Math.abs(swing(u)) * 1.3);
  return (
    <>
      <ellipse rx={12} ry={3.4} fill="#021A20" fillOpacity={0.35} />
      <motion.path d={legs} stroke="#0B4A58" strokeWidth={5} strokeLinecap="round" fill="none" />
      <motion.path d={boots} stroke={DRY} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <motion.g style={{ y }}>
        <path d="M-8 -15 Q-9 -34 0 -34.500 Q9 -34 8 -15 Q0 -12.500 -8 -15 Z" fill={MINT} />
        <path d="M2 -34.300 Q9 -33 8 -15 Q5.500 -14 3 -13.700 Q5 -25 2 -34.300 Z" fill="#23A987" />
        <path d="M-8.300 -22 Q0 -19.500 8.300 -22" stroke="#F4FAF7" strokeWidth={2.2} fill="none" />
        <rect x={-2} y={-38} width={4} height={5} fill="#C08F66" />
        <circle cy={-41} r={6} fill={SKIN} />
        <path d="M-7 -43 Q-6 -51.500 0 -51.500 Q6 -51.500 7 -43 Z" fill="#F4F1DE" />
        <path d="M-11 -42.500 Q0 -46.500 11 -42.500 Q0 -39.800 -11 -42.500 Z" fill="#FFFDF0" />
        <path d="M-6.800 -44.300 Q0 -46.500 6.800 -44.300" stroke="#14919B" strokeWidth={1.8} fill="none" />
      </motion.g>
    </>
  );
}

/** Sleeve and hand between two points of the scene. */
export function Arm({ clock, from, to }: { clock: Clock; from: (u: number) => Pt; to: (u: number) => Pt }) {
  const elbow = (u: number): Pt => {
    const [a, b] = [from(u), to(u)];
    return [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) - Math.abs(a[1] - b[1]) * 0.35 + 2];
  };
  const d = useTransform(clock, (u) => `M${from(u).map(r1).join(" ")} Q${elbow(u).map(r1).join(" ")} ${to(u).map(r1).join(" ")}`);
  const cx = useTransform(clock, (u) => to(u)[0]);
  const cy = useTransform(clock, (u) => to(u)[1]);
  return (
    <>
      <motion.path d={d} stroke="#2FC79E" strokeWidth={4.6} strokeLinecap="round" fill="none" />
      <motion.circle cx={cx} cy={cy} r={2.9} fill={SKIN} />
    </>
  );
}

export function Tree({ at: [a, b], s = 1 }: { at: Pt; s?: number }) {
  return (
    <g transform={`translate(${a} ${b}) scale(${s})`}>
      <ellipse rx={10} ry={3} fill="#0B4A48" fillOpacity={0.45} /><path d="M0 0 V-10" stroke="#7A5F42" strokeWidth={3} strokeLinecap="round" />
      <path d="M-10 -12 Q-11 -22 -3 -24 Q1 -31 7 -24 Q13 -20 10 -12 Q4 -6 -3 -8 Q-8 -7 -10 -12 Z" fill="#1F9A78" /><path d="M-7 -15 Q-7 -22 0 -23 Q3 -27 6 -23 Q2 -19 -1 -17 Q-4 -13 -7 -15 Z" fill="#45C795" />
    </g>
  );
}

/** Names the part of the story that is on screen, at the lower left of the scene. */
export function Step({ clock, a, z, n, name, y = 195 }: { clock: Clock; a: number; z: number; n: number; name: string; y?: number }) {
  const opacity = useTransform(clock, (u) => pulse(u, a + 0.002, a + 0.012, z - 0.012, z - 0.001));
  // It slides in, so the change is noticed without looking for it.
  const x = useTransform(clock, (u) => -10 * (1 - ramp(u, a, a + 0.025)));
  return <motion.g style={{ opacity, x }}><circle cx={17} cy={y} r={8} fill={MINT} /><text x={17} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="#0B2A22">{n}</text><text x={31} y={y + 4} fontSize={12} fontWeight={500} fill="#FFFFFF">{name}</text></motion.g>;
}

/** Children drawn flat on the ground, or on the near left side of a solid. */
export const Ground = ({ o, children }: { o: Pt; children: ReactNode }) => <g transform={`matrix(0.866 0.46 -0.866 0.46 ${o[0]} ${o[1]})`}>{children}</g>;
export const Face = ({ o, children }: { o: Pt; children: ReactNode }) => <g transform={`matrix(0.866 0.46 0 1 ${o[0]} ${o[1]})`}>{children}</g>;

export function Plant({ x, y, s = 1, fill = "#4FCF86" }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse rx={6} ry={2.500} fill="#021A20" fillOpacity={0.28} />
      <g className="academy-sway" style={{ animationDelay: `${-((x * 7 + y * 3) % 50) / 10}s` }}><path d="M0 0 V-13" stroke="#2C8F63" strokeWidth={1.800} strokeLinecap="round" />
      <path d="M0 -4 Q-9 -5 -10 -12 Q-3 -12 0 -4 Z M0 -8 Q-7 -11 -6 -17 Q0 -15 0 -8 Z" fill={fill} />
      <path d="M0 -4 Q9 -5 10 -12 Q3 -12 0 -4 Z M0 -8 Q7 -11 6 -18 Q0 -15 0 -8 Z" fill="#1F9A6C" /></g>
    </g>
  );
}
