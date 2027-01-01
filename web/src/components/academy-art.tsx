import { createContext, useContext, useEffect, useId, useRef, type RefObject } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, type MotionValue } from "framer-motion";

// Shared pieces for the academy drawings: projection, solids, the oil palm and
// the drone. Everything is drawn in code, so it stays sharp and can move.

export const MINT = "#45DFB1";
export const GREEN = "#80ED99";
export const LINE = "#CFE9E4";
export const DRY = "#EBC063";
export const INK = "#08313A";

export type Pt = [number, number];
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const poly = (pts: Pt[]) => pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");

/** Offset on screen of a step in the world: x to the lower right, y to the lower left, z up. */
export const iso = (x: number, y: number, z = 0): Pt => [(x - y) * 0.866, (x + y) * 0.46 - z];

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** Smooth 0 to 1 as `v` goes from `a` to `b`. */
export const ramp = (v: number, a: number, b: number) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Screen position of a world point, for a drawing whose origin sits at `o`. */
export const at = (o: Pt, x: number, y: number, z = 0): Pt => {
  const [sx, sy] = iso(x, y, z);
  return [r1(o[0] + sx), r1(o[1] + sy)];
};

/** Points along a cubic curve, for things that travel along a drawn line. */
export function along(a: Pt, b: Pt, c: Pt, d: Pt, n = 16): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const f = (k: 0 | 1) => r1(u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
    xs.push(f(0));
    ys.push(f(1));
  }
  return { xs, ys };
}

/** A box seen from its two near sides; `at` is the screen position of the world origin. */
export function Box({ at, x, y, z = 0, w, d, h, top, left, right }: {
  at: Pt; x: number; y: number; z?: number; w: number; d: number; h: number; top: string; left: string; right: string;
}) {
  const p = (a: number, b: number, c: number): Pt => {
    const [sx, sy] = iso(a, b, c);
    return [at[0] + sx, at[1] + sy];
  };
  return (
    <>
      <polygon points={poly([p(x, y + d, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x, y + d, z + h)])} fill={left} />
      <polygon points={poly([p(x + w, y + d, z), p(x + w, y, z), p(x + w, y, z + h), p(x + w, y + d, z + h)])} fill={right} />
      <polygon points={poly([p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h)])} fill={top} />
    </>
  );
}

// ------------------------------------------------------------------ palm

const FRONDS = Array.from({ length: 13 }, (_, i) => {
  const a = ((i * 360) / 13 + 8) * (Math.PI / 180);
  const len = 17 + (i % 3) * 2;
  const cx = Math.cos(a);
  const cy = Math.sin(a);
  const tip: Pt = [cx * len, -26 + cy * len * 0.5 + 7];
  const mid: Pt = [cx * len * 0.52, -26 + cy * len * 0.26 - 8];
  return {
    front: cy,
    d: `M0 -26 Q${r1(mid[0])} ${r1(mid[1])} ${r1(tip[0])} ${r1(tip[1])} Q${r1(mid[0] + cx)} ${r1(mid[1] + 5)} 0 -24 Z`,
    rib: `M0 -25.5 Q${r1(mid[0])} ${r1(mid[1] + 2.2)} ${r1(tip[0] * 0.9)} ${r1(tip[1] - 1.4)}`,
  };
}).sort((a, b) => a.front - b.front);

/** The palm as a reusable definition; its leaves take the `color` of each use. */
export function PalmDef({ id }: { id: string }) {
  return (
    <g id={id}>
      <path d="M-2.6 0 C-2 -8 -1.9 -16 -1.6 -26 H1.6 C1.9 -16 2 -8 2.8 0 Q0 1.6 -2.6 0 Z" fill="#8A7256" />
      <path d="M0.4 0.8 C0.7 -8 0.6 -16 0.4 -26 H1.6 C1.9 -16 2 -8 2.8 0 Z" fill="#5C4B3A" />
      <path d="M-2.3 -4 L2.4 -3 M-2.1 -8 L2.1 -7 M-2 -12 L2 -11 M-1.9 -16 L1.9 -15 M-1.8 -20 L1.8 -19" stroke="#4A3C2F" strokeWidth={0.6} />
      {FRONDS.map((f) => (
        <g key={f.d}>
          <path d={f.d} fill="currentColor" />
          <path d={f.d} fill="#063A3E" fillOpacity={f.front < -0.35 ? 0.42 : f.front < 0.35 ? 0.2 : 0} />
          <path d={f.rib} fill="none" stroke="#063A3E" strokeOpacity={0.35} strokeWidth={0.5} />
        </g>
      ))}
      <path d="M0 -26 Q-3 -38 -9 -41 Q-2 -40 1 -26 Z M0 -26 Q3 -39 8 -43 Q4 -37 1 -26 Z M-0.6 -26 Q-1 -38 0.6 -45 Q2 -37 0.8 -26 Z" fill="currentColor" />
      <circle cx={-2.4} cy={-23} r={1.9} fill="#C96F3B" />
      <circle cx={2.2} cy={-22.4} r={1.7} fill="#A9562F" />
    </g>
  );
}

// ----------------------------------------------------------------- effects

export function Pulse({ cx, cy, r = 24, color = MINT, live = true }: { cx: number; cy: number; r?: number; color?: string; live?: boolean }) {
  if (!live) return null;
  return (
    <>
      {[0, 1.2].map((d) => (
        <motion.ellipse
          key={d} cx={cx} cy={cy} fill="none" stroke={color} strokeWidth={1.3}
          initial={{ rx: 3, ry: 2, opacity: 0 }}
          animate={{ rx: [3, r], ry: [2, r * 0.6], opacity: [0.9, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, delay: d, ease: "easeOut" }}
        />
      ))}
    </>
  );
}

/** A survey quadcopter centred on its body. */
export function Drone({ live = true }: { live?: boolean }) {
  const rotors: Pt[] = [iso(-15, -15, 3), iso(15, -15, 3), iso(-15, 15, 3), iso(15, 15, 3)];
  return (
    <g>
      <path d="M-7 4 L-9 12 M7 4 L9 12 M-12 12 H-5 M5 12 H12" stroke={LINE} strokeWidth={1.4} strokeLinecap="round" />
      {rotors.map(([x, y]) => (
        <line key={`a${x}${y}`} x1={0} y1={-1} x2={r1(x)} y2={r1(y + 3)} stroke="#9CC4BE" strokeWidth={2.6} strokeLinecap="round" />
      ))}
      <path d="M-11 -2 L0 -8 L11 -2 V3 L0 9 L-11 3 Z" fill="#0B6477" />
      <path d="M0 4 L11 -2 V3 L0 9 Z" fill="#084B59" />
      <path d="M-11 -2 L0 -8 L11 -2 L0 4 Z" fill="#E8F7F3" />
      <path d="M-4 -2 L0 -4.2 L4 -2 L0 0.2 Z" fill="#14919B" />
      <circle cx={0} cy={9} r={3.2} fill={INK} stroke={LINE} strokeWidth={1} />
      <circle cx={0} cy={9.4} r={1.4} fill={MINT} />
      {rotors.map(([x, y], i) => (
        <g key={`r${x}${y}`} transform={`translate(${r1(x)} ${r1(y)})`}>
          <rect x={-1.6} y={-1} width={3.2} height={5} rx={1} fill={INK} />
          <ellipse rx={11} ry={5} fill={LINE} fillOpacity={0.16} stroke={LINE} strokeOpacity={0.4} strokeWidth={0.7} />
          <motion.line
            y1={0} y2={0} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={1.3} strokeLinecap="round"
            initial={{ x1: -10, x2: 10 }}
            animate={live ? { x1: [-10, 0, 10, 0, -10], x2: [10, 0, -10, 0, 10] } : { x1: -10, x2: 10 }}
            transition={live ? { duration: 0.32, repeat: Infinity, ease: "linear", delay: i * 0.05 } : undefined}
          />
        </g>
      ))}
    </g>
  );
}

// ------------------------------------------------------------------ motion

/** Set to true around drawings that the visitor has paused. */
export const PausedContext = createContext(false);

/** Whether a drawing should move: on screen, not paused, and motion is welcome. */
export function useLive(): [RefObject<SVGSVGElement | null>, boolean, string] {
  const ref = useRef<SVGSVGElement>(null);
  const seen = useInView(ref, { amount: 0.15 });
  const reduced = useReducedMotion();
  const paused = useContext(PausedContext);
  // Swaying plants run in CSS: they stop too while the drawing is off screen.
  useEffect(() => { ref.current?.toggleAttribute("data-away", !seen); }, [seen]);
  return [ref, seen && !reduced && !paused, useId().replace(/[^a-zA-Z0-9]/g, "")];
}

export const forever = (duration: number, delay = 0) => ({ duration, delay, repeat: Infinity, ease: "easeInOut" as const });

/** A looping 0 to 1 clock for drawings computed from a model; `still` is the pose at rest. */
export function useClock(live: boolean, seconds: number, still: number): MotionValue<number> {
  const clock = useMotionValue(still);
  useEffect(() => {
    if (!live) return;
    const run = animate(clock, [0, 1], { duration: seconds, repeat: Infinity, ease: "linear" });
    return () => run.stop();
  }, [clock, live, seconds]);
  return clock;
}
