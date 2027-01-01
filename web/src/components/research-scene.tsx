import { createElement, useRef, type ReactNode, type SVGProps } from "react";
import { motion, useMotionValueEvent, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import type { Bi } from "../lib/i18n-core";
import { at, Box, clamp, LINE, r1, ramp, useClock, useLive, type Pt } from "./academy-art";
import { pulse, type Clock } from "./academy-scene";

// Shared frame for the moving pictures on the research pages. Each scene runs
// on one clock from 0 to 1, tells its story in three named steps and uses the
// same solids, people and colours as the academy drawings.

/** Attributes spelled the same in React and in the DOM, so they can be written straight to the element. */
type Attrs = Partial<Record<"d" | "x" | "y" | "cx" | "cy" | "r" | "rx" | "ry" | "width" | "height" | "opacity" | "transform" | "fill" | "points", string | number>>;
type Tag = "g" | "path" | "rect" | "circle" | "ellipse" | "polygon";

const SPOT = /-?[\d.]+/g;
/** Where an element sits, as far as its attributes say so. */
const spot = (a: Attrs): Pt => {
  if (a.cx !== undefined) return [Number(a.cx), Number(a.cy ?? 0)];
  const [x = 0, y = 0] = String(a.transform ?? "").match(SPOT) ?? [];
  return [Number(x), Number(y)];
};
/** Something that appears at once gets a short fade, unless it is moved at the same moment. What goes at once goes at once, so two texts never overlap. */
function soften(el: SVGElement, was: Attrs, now: Attrs) {
  if (was.opacity === undefined || now.opacity === undefined) return;
  const step = Number(now.opacity) - Number(was.opacity);
  const jump = step > 0.4;
  if (!jump && !el.style.transition) return;
  const [a, b] = [spot(was), spot(now)];
  const moved = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 12;
  if (moved || step < 0) el.style.transition = "";
  else if (jump) el.style.transition = "opacity 240ms ease-out";
}

/** An element whose attributes follow the clock. Only what changed is written, without a React render. */
export function Live({ c, as = "g", f, children, ...rest }: { c: Clock; as?: Tag; f: (u: number) => Attrs; children?: ReactNode } & Omit<SVGProps<SVGElement>, "ref" | "as">) {
  const ref = useRef<SVGElement>(null);
  const last = useRef<Attrs>({});
  useMotionValueEvent(c, "change", (u) => {
    const next = f(u);
    if (ref.current) soften(ref.current, last.current, next);
    for (const k of Object.keys(next) as (keyof Attrs)[]) if (next[k] !== last.current[k]) ref.current?.setAttribute(k, String(next[k]));
    last.current = next;
  });
  return createElement(as, { ...rest, ref, ...f(c.get()) }, children);
}

/** Transform that puts (0, 0) of a drawing at `p`. */
export const put = ([x, y]: Pt, s = 1, turn = 0, flip = false) =>
  `translate(${r1(x)} ${r1(y)})${turn ? ` rotate(${r1(turn)})` : ""}${s !== 1 || flip ? ` scale(${Math.round((flip ? -s : s) * 1000) / 1000} ${Math.round(s * 1000) / 1000})` : ""}`;
export const fade = (v: number) => Math.round(clamp(v) * 100) / 100;

/** Text that follows the clock. */
export function Say({ c, f, ...rest }: { c: Clock; f: (u: number) => string; x: number; y: number; fontSize: number; fill: string; fontWeight?: number; textAnchor?: "start" | "middle" | "end" }) {
  const text = useTransform(c, f);
  return <motion.text {...rest}>{text}</motion.text>;
}

export type Beat = [from: number, to: number, name: Bi];

/** Names the step on screen. It slides in, so the change is noticed without looking for it. */
function Caption({ c, a, z, n, name }: { c: Clock; a: number; z: number; n: number; name: string }) {
  return (
    <Live c={c} f={(u) => ({ opacity: fade(pulse(u, a + 0.004, a + 0.018, z - 0.016, z - 0.002)), transform: put([-8 * (1 - ramp(u, a, a + 0.03)) + 6 * ramp(u, z - 0.016, z), 0]) })}>
      <circle cx={17} cy={316} r={8.500} fill="#45DFB1" /><text x={17} y={320} textAnchor="middle" fontSize={11} fontWeight={600} fill="#0B2A22">{n}</text><text x={32} y={320} fontSize={12} fontWeight={500} fill="#FFFFFF">{name}</text>
    </Live>
  );
}

/** Three bars that fill as the story moves on. */
function Progress({ c, steps }: { c: Clock; steps: Beat[] }) {
  const now = (u: number) => steps.reduce((m, [a], i) => (u >= a ? i : m), 0);
  return (
    <g aria-hidden="true">
      {[0, 1, 2].map((k) => (
        <g key={k} transform={`translate(${332 + k * 21} 314)`}>
          <rect width={18} height={4} rx={2} fill="#FFFFFF" fillOpacity={0.18} />
          <Live c={c} as="rect" height={4} rx={2} fill="#45DFB1" f={(u) => { const i = now(u); const [a, z] = steps[i]; return { width: r1(18 * (i % 3 > k ? 1 : i % 3 < k ? 0 : clamp((u - Math.max(0, a)) / (Math.min(1, z) - Math.max(0, a))))) }; }} />
        </g>
      ))}
    </g>
  );
}

export function Scene({ label, seconds, still, steps, children }: {
  label: Bi;
  seconds: number;
  /** The moment shown when nothing moves. */
  still: number;
  steps: Beat[];
  children: (c: Clock, live: boolean, uid: string) => ReactNode;
}) {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, seconds, still);
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t(label)}>
      {children(clock, live, uid)}
      {steps.map(([a, z, name], i) => <Caption key={i} c={clock} a={a} z={z} n={(i % 3) + 1} name={t(name)} />)}
      <Progress c={clock} steps={steps} />
    </svg>
  );
}

/** Small white label with a dark text, centred on (x, y). */
export function Chip({ x, y, w, text, fill = "#FFFFFF", ink = "#08313A" }: { x: number; y: number; w: number; text: string; fill?: string; ink?: string }) {
  return (
    <>
      <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} fill={fill} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={ink}>{text}</text>
    </>
  );
}

/** A round warning mark. */
export function Alert({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#F0906A" stroke="#FFFFFF" strokeWidth={2} />
      <path d={`M${x} ${y - r * 0.5} V${y + r * 0.1} M${x} ${y + r * 0.48} v0.2`} stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
    </>
  );
}

/** Slab of land with its two near sides, top corner at `o`. */
export function Slab({ o, w, d, h = 12, top = "#2F9C7F", left = "#6B533B", right = "#4F3E2C" }: { o: Pt; w: number; d: number; h?: number; top?: string; left?: string; right?: string }) {
  const [cx, cy] = at(o, w / 2, d / 2);
  return (
    <>
      <ellipse cx={cx} cy={cy + h + 6} rx={(w + d) * 0.46} ry={(w + d) * 0.25} fill="#021A20" fillOpacity={0.3} />
      <Box at={o} x={0} y={0} z={-h} w={w} d={d} h={h} top={top} left={left} right={right} />
    </>
  );
}

/** Dots that run along a dashed line while `on` is above zero. */
export function Feed({ c, way, on, speed = 8 }: { c: Clock; way: (f: number) => Pt; on: (u: number) => number; speed?: number }) {
  const d = `M${Array.from({ length: 17 }, (_, i) => way(i / 16).map(r1).join(" ")).join(" L")}`;
  return (
    <Live c={c} f={(u) => ({ opacity: fade(on(u)) })}>
      <path d={d} fill="none" stroke={LINE} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />
      {[0, 0.5].map((k) => <Live key={k} c={c} as="circle" r={3} fill="#45DFB1" f={(u) => { const g = (u * speed + k) % 1; const [cx, cy] = way(g); return { cx: r1(cx), cy: r1(cy), opacity: fade(Math.min(g, 1 - g) * 7) }; }} />)}
    </Live>
  );
}
