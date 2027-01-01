import { useRef } from "react";
import { motion, useMotionValueEvent, useTransform } from "framer-motion";
import { at, clamp, poly, type Pt } from "./academy-art";
import { line, type Clock } from "./academy-scene";
import { lit } from "./field-real-base";

// The survey aircraft as a solid: a tilt-rotor VTOL after the Trinity Pro, with
// a low tailplane and a third rotor on top of the fin. Light falls on it from
// the upper left and it leans into its turns.

type V3 = [number, number, number];
export interface Pose { p: V3; heading: number; cruise: number }

const SEEN: V3 = [1, 1, 0.92];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const LIGHT = unit([0.18, 0.5, 0.95]);
const centre = (pts: V3[]): V3 => [0, 1, 2].map((k) => pts.reduce((m, p) => m + p[k], 0) / pts.length) as V3;

type Side = { pts: V3[]; n: V3; fill: string };
type Part = { mid: V3; bias: number; sides: Side[] };
/** A side whose direction points away from `inside`. */
const side = (pts: V3[], inside: V3, fill: string): Side => {
  const [a, b, c] = [pts[0], pts[1], pts[2]];
  const [u, v]: V3[] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
  const n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  const m = centre(pts);
  return { pts, n: dot(n, [m[0] - inside[0], m[1] - inside[1], m[2] - inside[2]]) < 0 ? [-n[0], -n[1], -n[2]] : n, fill };
};
const part = (sides: Side[], bias = 0): Part => ({ mid: centre(sides.map((s) => centre(s.pts))), bias, sides });
/** Rings of an ellipse along x, joined into a smooth body: [x, half width, half height, centre z]. */
const loft = (rings: [number, number, number, number][], y: number, n: number, fill: (ring: number, k: number) => string, bias = 0) => {
  const ring = ([x, w, h, z]: [number, number, number, number]) => Array.from({ length: n }, (_, k): V3 => { const a = ((k + 0.5) / n) * Math.PI * 2; return [x, y + Math.cos(a) * w, z + Math.sin(a) * h]; });
  return part(rings.slice(1).flatMap((r, i) => { const [a, b] = [ring(rings[i]), ring(r)]; const inside: V3 = [(rings[i][0] + r[0]) / 2, y, (rings[i][3] + r[3]) / 2]; return a.map((p, k) => side([p, a[(k + 1) % n], b[(k + 1) % n], b[k]], inside, fill(i, k))); }), bias);
};
const [WHITE, PALE, TEAL, DARK, TIP] = ["#F4F8F7", "#CBD8D5", "#14919B", "#1E3A43", "#45DFB1"];
/** Half a wing between sections [y, leading edge, trailing edge, z]; the last quarter of the chord is the control surface. */
const panel = (s: 1 | -1, cuts: [number, number, number, number][], tip: string, thick = 1) =>
  part(cuts.slice(1).flatMap((b, i) => {
    const a = cuts[i];
    const p = ([y, le, te, z]: [number, number, number, number], f: number, up: number): V3 => [le + (te - le) * f, y * s, z + up];
    const last = i === cuts.length - 2;
    const inside: V3 = [(a[1] + a[2]) / 2, ((a[0] + b[0]) / 2) * s, (a[3] + b[3]) / 2];
    return [
      side([p(a, 0, 0), p(b, 0, 0), p(b, 0.72, thick), p(a, 0.72, thick)], inside, last ? tip : WHITE),
      side([p(a, 0.72, thick), p(b, 0.72, thick), p(b, 1, 0.2), p(a, 1, 0.2)], inside, last ? tip : PALE),
      side([p(a, 0, 0), p(b, 0, 0), p(b, 1, -0.6), p(a, 1, -0.6)], [inside[0], inside[1], inside[2] + 3], "#9DB4AF"),
      side([p(a, 1, 0.2), p(b, 1, 0.2), p(b, 1, -0.6), p(a, 1, -0.6)], inside, PALE),
    ];
  }));
const PARTS: Part[] = [
  loft([[20, 0.3, 0.3, 0.4], [17.5, 1.7, 1.5, 0.5], [13, 2.9, 2.5, 0.8], [5, 3.6, 3.3, 1], [-4, 3, 2.9, 1.2], [-12, 1.7, 1.8, 1.7], [-23, 0.8, 0.9, 2.2]], 0, 12, (i, k) => (i < 2 ? TEAL : k > 6 && k < 11 ? "#A7BDB8" : i === 2 && k > 1 && k < 4 ? "#DDE7E4" : WHITE)),
  ...([1, -1] as const).map((s) => panel(s, [[2.5, 8, -5, 3.2], [14, 6.4, -4, 3.8], [27, 4.2, -2.4, 4.8], [32, 1.6, -2.6, 7]], TIP)),
  ...([1, -1] as const).map((s) => loft([[11.5, 0.3, 0.3, 4.6], [10, 1.5, 1.5, 4.6], [2, 1.6, 1.6, 4.4], [-6, 0.4, 0.4, 4.2]], 14 * s, 8, (i) => (i ? TEAL : DARK), 4)),
  ...([1, -1] as const).map((s) => panel(s, [[0.6, -16, -21.5, 2.6], [8, -17.5, -21.5, 2.7], [11, -19, -21.8, 2.9]], TIP, 0.7)),
  part([1, -1].map((s) => side([[-15.5, 0.5 * s, 2.5], [-22.5, 0.5 * s, 2.5], [-25, 0.4 * s, 14.5], [-19.5, 0.4 * s, 14.5]], [-20, 0, 8], TEAL)).concat(side([[-15.5, 0.5, 2.5], [-15.5, -0.5, 2.5], [-19.5, -0.4, 14.5], [-19.5, 0.4, 14.5]], [-20, 0, 8], "#2CB3B8")), 2),
  loft([[-11.5, 0.3, 0.3, 15], [-13, 1.3, 1.3, 15], [-20, 1.4, 1.4, 14.8], [-26, 0.3, 0.3, 14.6]], 0, 8, (i) => (i ? WHITE : DARK), 5),
];
const HUBS: V3[] = [[11.4, 14, 4.6], [11.4, -14, 4.6], [-11.4, 0, 15]];
const SLOTS = 130;

/** Turns the aircraft: first the lean about its long axis, then the heading. */
const turner = (heading: number, lean: number) => {
  const [c, s, k, r] = [Math.cos(heading), Math.sin(heading), Math.cos(lean), Math.sin(lean)];
  return ([a, b, h]: V3): V3 => { const [y, z] = [b * k - h * r, b * r + h * k]; return [a * c - y * s, a * s + y * c, z]; };
};

/** The shadow on the ground and the aircraft in the air, both following `pose`. */
export function Vtol({ clock, o, pose, spin, size = 1 }: { clock: Clock; o: Pt; pose: (u: number) => Pose; spin: (u: number) => number; size?: number }) {
  const lean = (u: number) => {
    const [a, b] = [pose(clamp(u - 0.003)).heading, pose(clamp(u + 0.003)).heading];
    return Math.abs(b - a) > 2 ? 0 : clamp((b - a) * 2.2, -0.55, 0.55) * pose(u).cruise;
  };
  const place = (u: number) => { const { p, heading } = pose(u); const t = turner(heading, lean(u)); return { t, q: (v: V3): Pt => { const [x, y, z] = t(v); return at(o, p[0] + x * size, p[1] + y * size, p[2] + z * size); } }; };
  const faces = (u: number) => {
    const { t, q } = place(u);
    return PARTS.map((m) => ({ key: dot(t(m.mid), SEEN) + m.bias, m })).sort((a, b) => a.key - b.key).flatMap(({ m }) =>
      m.sides.flatMap((f) => { const n = t(f.n); return dot(n, SEEN) > 0.01 ? [{ points: poly(f.pts.map(q)), fill: lit(f.fill, 0.62 + 0.5 * Math.max(0, dot(n, LIGHT))) }] : []; }));
  };
  // Rotor discs lie flat to hover and turn upright to pull the aircraft forward.
  const rim = (u: number, h: V3, a: number, k = 1): Pt => {
    const tilt = (pose(u).cruise * Math.PI) / 2;
    const r = (h[1] ? 8.5 : 7) * k;
    return place(u).q([h[0] + Math.cos(a) * r * Math.cos(tilt), h[1] + Math.sin(a) * r, h[2] + Math.cos(a) * r * Math.sin(tilt)]);
  };
  const discs = HUBS.map((h) => useTransform(clock, (u) => poly(Array.from({ length: 18 }, (_, i) => rim(u, h, (i / 18) * Math.PI * 2)))));
  const blur = useTransform(clock, (u) => HUBS.map((h, i) => [0, Math.PI].map((d) => { const a = spin(u) + i + d; return `${line([rim(u, h, 0, 0), rim(u, h, a - 0.5), rim(u, h, a - 0.25), rim(u, h, a)])} Z`; }).join(" ")).join(" "));
  const blades = useTransform(clock, (u) => HUBS.map((h, i) => { const a = spin(u) + i; return line([rim(u, h, a), rim(u, h, a + Math.PI)]); }).join(" "));
  const shadow = useTransform(clock, (u) => {
    const { p, heading } = pose(u);
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const g = (pts: Pt[]) => `${line(pts.map(([a, b]) => at(o, p[0] + (a * c - b * s) * size, p[1] + (a * s + b * c) * size, 1)))} Z`;
    return `${g([[20, 0], [13, 3], [-23, 1], [-23, -1], [13, -3]])} ${g([[8, 0], [4, 29], [2, 32], [-2, 32], [-5, 0], [-2, -32], [2, -32], [4, -29]])} ${g([[-16, 0], [-19, 11], [-22, 11], [-22, -11], [-19, -11]])}`;
  });
  return {
    shade: <motion.path d={shadow} fill="#021A20" fillOpacity={0.34} />,
    craft: (
      <>
        <Skin c={clock} faces={faces} />
        {discs.map((d, i) => <motion.polygon key={i} points={d} fill="#E8F7F3" fillOpacity={0.14} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.5} />)}
        <motion.path d={blur} fill="#FFFFFF" fillOpacity={0.3} /><motion.path d={blades} stroke="#26424B" strokeWidth={1.4} strokeLinecap="round" />
      </>
    ),
  };
}

/** A fixed set of polygons that takes over the faces that can be seen right now. */
function Skin({ c, faces }: { c: Clock; faces: (u: number) => { points: string; fill: string }[] }) {
  const refs = useRef<(SVGPolygonElement | null)[]>([]);
  useMotionValueEvent(c, "change", (u) => {
    const now = faces(u);
    refs.current.forEach((el, i) => { el?.setAttribute("points", now[i]?.points ?? ""); if (now[i]) { el?.setAttribute("fill", now[i].fill); el?.setAttribute("stroke", now[i].fill); } });
  });
  const first = faces(c.get());
  return <>{Array.from({ length: SLOTS }, (_, i) => <polygon key={i} ref={(el) => { refs.current[i] = el; }} points={first[i]?.points ?? ""} fill={first[i]?.fill} stroke={first[i]?.fill} strokeWidth={0.3} strokeLinejoin="round" />)}</>;
}
