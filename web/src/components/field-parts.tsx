import { useRef } from "react";
import { useMotionValueEvent } from "framer-motion";
import { at, DRY, poly, r1, ramp, type Pt } from "./academy-art";
import { line, type Clock } from "./academy-scene";
import { lit } from "./field-real-base";
import { usePaint } from "./field-real";
import { fade, Live } from "./research-scene";

// Moving parts of the open field drawings that need real geometry: a tractor
// that can face any way, and a sprinkler whose jets turn.

type V3 = [number, number, number];
type Face = { pts: V3[]; fill: string };

/** Place and heading on the land; `steer` turns the front wheels, `roll` is the way travelled and `lift` raises the tiller. */
export type Drive = { x: number; y: number; a: number; steer: number; roll: number; lift: number };

/** A flat detail on a solid: shown when its side `n` can be seen. */
type Mark = { pts: V3[]; n: V3; fill: string };
/** A shape pushed along one axis from `from` to `to`; `shape` holds the other two coordinates, in order. */
type Solid = { axis: 0 | 1 | 2; shape: [number, number][]; from: number; to: number; fill: string; marks?: Mark[]; tool?: boolean; bias?: number };

const box = (x: number, y: number, z: number, w: number, d: number, h: number, fill: string, more: Partial<Solid> = {}): Solid => ({ axis: 1, shape: [[x, z], [x + w, z], [x + w, z + h], [x, z + h]], from: y, to: y + d, fill, ...more });
const disc = (x: number, y: number, r: number, n = 10): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
const front = (x: number, y0: number, z0: number, y1: number, z1: number, fill: string, dir = 1): Mark => ({ pts: [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], n: [dir, 0, 0], fill });
/** The same detail on both long sides, `y` from the middle. */
const sides = (y: number, pts: [number, number][], fill: string): Mark[] => [1, -1].map((s) => ({ pts: pts.map(([x, z]): V3 => [x, y * s, z]), n: [0, s, 0], fill }));
const slot = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

const [PAINT, STEEL, PANE, SHINE] = ["#22B58F", "#2C3B40", "#3F7784", "#A9DCE3"];
const SOLIDS: Solid[] = [
  // Tiller: rotor, curved cover and the flap that levels the soil.
  box(-28, -12, 0, 6, 24, 4, "#23292B", { tool: true }),
  { axis: 1, shape: [[-29, 3], [-21, 3], [-21, 6.5], [-23.5, 9], [-26.5, 9], [-29, 6.5]], from: -12.5, to: 12.5, fill: "#D9673F", tool: true, marks: [{ pts: [[-29.05, -9, 4], [-29.05, 9, 4], [-29.05, 9, 5.4], [-29.05, -9, 5.4]], n: [-1, 0, 0], fill: "#F6E3C8" }] },
  box(-31, -12, 0.5, 1.5, 24, 4, "#8D9A98", { tool: true }),
  box(-21, -3, 6, 6, 1.4, 2, STEEL, { tool: true }), box(-21, 1.6, 6, 6, 1.4, 2, STEEL, { tool: true }),
  box(-16, -3.5, 5, 35, 7, 4.5, "#26343A"),
  box(1, -4.4, 8.5, 18, 8.8, 5.5, "#46565A", { marks: sides(4.45, slot(4, 9.5, 8, 13), "#1B282C").concat(sides(4.45, slot(10, 9.5, 16, 13), "#1B282C")) }),
  // Bonnet with grille, lamps and a light stripe.
  { axis: 0, shape: [[-5.4, 13.5], [5.4, 13.5], [5.4, 18], [4.4, 20.4], [2, 21.6], [-2, 21.6], [-4.4, 20.4], [-5.4, 18]], from: 0, to: 20, fill: PAINT, marks: [
    ...sides(5.45, slot(2, 15.4, 18, 16.6), "#EAF7F2"), ...sides(5.45, slot(12, 13.8, 18, 14.9), "#12594A"),
    front(20.05, -3, 13.8, 3, 19.6, "#14211F"), ...[14.8, 16, 17.2, 18.4].map((z) => front(20.1, -2.8, z, 2.8, z + 0.35, "#6E8783")),
    front(20.1, -5, 15.4, -3.3, 18, "#FFF7D2"), front(20.1, 3.3, 15.4, 5, 18, "#FFF7D2"),
  ] },
  box(18.5, -4, 7, 3, 8, 5, "#37474C"),
  { axis: 2, shape: disc(12.5, -3.4, 1.1, 8), from: 20, to: 32, fill: "#56666A", bias: 2 },
  box(-16, -6.4, 9, 16, 12.8, 7.5, "#1C9C7B"),
  // Cab: dark pillars around large panes.
  { axis: 1, shape: [[-15.5, 16.5], [0.5, 16.5], [-2, 29], [-14.5, 29]], from: -6.3, to: 6.3, fill: "#24343A", marks: [
    ...sides(6.35, [[-14.4, 17.4], [-8.4, 17.4], [-8.2, 28], [-13.7, 28]], PANE), ...sides(6.35, [[-7.4, 17.4], [-0.7, 17.4], [-2.8, 28], [-7.2, 28]], PANE),
    ...sides(6.4, [[-6.6, 17.4], [-4.4, 17.4], [-5.2, 28], [-6.9, 28]], SHINE), ...sides(6.4, [[-13.6, 17.4], [-12.6, 17.4], [-12.2, 28], [-13.1, 28]], SHINE),
    { pts: [[0.35, -5.3, 17.4], [0.35, 5.3, 17.4], [-1.75, 5.3, 28], [-1.75, -5.3, 28]], n: [1, 0, 0.2], fill: PANE }, { pts: [[0.4, -4, 17.4], [0.4, -1.4, 17.4], [-1.7, 0.6, 28], [-1.7, -1.6, 28]], n: [1, 0, 0.2], fill: SHINE },
    { pts: [[-15.45, -5.3, 17.4], [-15.45, 5.3, 17.4], [-14.6, 5.3, 28], [-14.6, -5.3, 28]], n: [-1, 0, 0.08], fill: PANE }, { pts: [[-15.5, 1, 17.4], [-15.5, 3.4, 17.4], [-14.65, 2, 28], [-14.65, 0, 28]], n: [-1, 0, 0.08], fill: SHINE },
  ] },
  { axis: 1, shape: [[-16.5, 28.8], [0.3, 28.8], [0.3, 30.4], [-1.5, 32], [-14.8, 32], [-16.5, 30.4]], from: -7.6, to: 7.6, fill: "#F2F7F5", marks: [front(0.35, -6, 29, -3.4, 30.2, "#FFF7D2"), front(0.35, 3.4, 29, 6, 30.2, "#FFF7D2"), front(-16.55, -6, 29, -4, 30.2, "#F0906A", -1), front(-16.55, 4, 29, 6, 30.2, "#F0906A", -1)] },
  { axis: 2, shape: disc(-7.5, 0, 3.6, 12), from: 32, to: 33.6, fill: "#FFFFFF", bias: 3 },
  { axis: 2, shape: disc(-7.5, 0, 2.3, 10), from: 33.6, to: 34.4, fill: "#14919B", bias: 4 },
  // Mudguards follow the rear wheels.
  ...[1, -1].map((s): Solid => { const arc = (r: number) => Array.from({ length: 8 }, (_, i): [number, number] => { const g = 0.25 + (i / 7) * 2.65; return [-9 + Math.cos(g) * r, 9.5 + Math.sin(g) * r]; }); return { axis: 1, shape: [...arc(11.8), ...arc(10.4).reverse()], from: s > 0 ? 6.2 : -13.4, to: s > 0 ? 13.4 : -6.2, fill: PAINT }; }),
];
const WHEELS = [[-9, -10.2, 9.5, 2.9], [-9, 10.2, 9.5, 2.9], [13.5, -8, 6, 2], [13.5, 8, 6, 2]];

const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** Towards the viewer and towards the light. */
const SEEN: V3 = [1, 1, 0.92];
const LIGHT = unit([0.18, 0.55, 0.85]);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Each solid once, with its faces and their directions in the tractor's own space. */
const MODEL = SOLIDS.map((q) => {
  const put3 = (v: number, [a, b]: [number, number]): V3 => (q.axis === 0 ? [v, a, b] : q.axis === 1 ? [a, v, b] : [a, b, v]);
  const mid: [number, number] = [q.shape.reduce((m, p) => m + p[0], 0) / q.shape.length, q.shape.reduce((m, p) => m + p[1], 0) / q.shape.length];
  // Corners run one way round; this finds which, so every side faces out.
  const area = q.shape.reduce((m, [a, b], i) => { const [e, g] = q.shape[(i + 1) % q.shape.length]; return m + a * g - e * b; }, 0);
  const faces: Mark[] = q.shape.map((p, i) => { const r = q.shape[(i + 1) % q.shape.length]; const w = area > 0 ? 1 : -1; return { pts: [put3(q.from, p), put3(q.from, r), put3(q.to, r), put3(q.to, p)], n: unit(put3(0, [(r[1] - p[1]) * w, (p[0] - r[0]) * w])), fill: q.fill }; });
  for (const [v, s] of [[q.from, -1], [q.to, 1]]) faces.push({ pts: q.shape.map((p) => put3(v, p)), n: put3(s, [0, 0]), fill: q.fill });
  return { ...q, mid: put3((q.from + q.to) / 2, mid), faces };
});

/** Every visible face of the tractor, far ones first. */
function tractorFaces({ x, y, a, steer, roll, lift }: Drive): Face[] {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const spin3 = ([p, q, z]: V3): V3 => [p * c - q * s, p * s + q * c, z];
  const w = (v: V3, up = 0): V3 => { const q = spin3(v); return [x + q[0], y + q[1], q[2] + up]; };
  const light = (n: V3) => 0.6 + 0.52 * Math.max(0, dot(n, LIGHT));
  const out: { key: number; faces: Face[] }[] = MODEL.map((m) => {
    const up = m.tool ? lift : 0;
    const faces: Face[] = [];
    for (const f of m.faces.concat(m.marks ?? [])) { const n = spin3(f.n); if (dot(n, SEEN) > 0.01) faces.push({ pts: f.pts.map((v) => w(v, up)), fill: lit(f.fill, light(n)) }); }
    return { key: dot(spin3(m.mid), SEEN) + (m.bias ?? 0), faces };
  });
  for (const [wx, wy, r, half] of WHEELS) {
    const turn = wx > 0 ? steer : 0;
    const [tc, ts] = [Math.cos(turn), Math.sin(turn)];
    // The side of the wheel that looks at the viewer.
    const near = -Math.sin(a + turn) + Math.cos(a + turn) > 0 ? 1 : -1;
    const bright = light([-Math.sin(a + turn) * near, Math.cos(a + turn) * near, 0]);
    const spin = roll / r;
    const p = (side: number, g: number, k: number): V3 => w([wx + Math.cos(g) * k * tc - side * ts, wy + Math.cos(g) * k * ts + side * tc, r + Math.sin(g) * k]);
    const ring = (side: number, n: number, k: (i: number) => number, turned: number) => Array.from({ length: n }, (_, i) => p(side * near, (i / n) * Math.PI * 2 - turned, k(i)));
    const lug = (i: number) => (i % 3 ? r : r * 0.9);
    out.push({ key: dot(spin3([wx, wy, r]), SEEN), faces: [
      { pts: ring(-half, 27, lug, spin), fill: "#05090A" }, { pts: ring(-half * 0.3, 27, lug, spin + 0.12), fill: "#1B2426" }, { pts: ring(half * 0.5, 27, lug, spin), fill: "#0B1112" }, { pts: ring(half, 27, lug, spin + 0.12), fill: lit("#2B3638", bright) },
      { pts: ring(half + 0.1, 18, () => r * 0.8, 0), fill: lit("#1A2224", bright) }, { pts: ring(half + 0.15, 16, () => r * 0.6, 0), fill: lit(DRY, bright + 0.12) }, { pts: ring(half - 0.4, 16, () => r * 0.5, 0), fill: lit("#B98A2C", bright) },
      ...[0, 1, 2, 3, 4].map((i) => { const g = (i / 5) * Math.PI * 2 - spin; return { pts: [g - 0.3, g + 0.3, g + 0.22, g - 0.22].map((h, k) => p((half - 0.3) * near, h, r * (k < 2 ? 0.42 : 0.26))), fill: "#3E2F12" }; }),
      { pts: ring(half + 0.3, 8, () => r * 0.15, 0), fill: lit("#F4D88A", bright) },
    ] });
  }
  return out.sort((m, n) => m.key - n.key).flatMap((v) => v.faces);
}

const SLOTS = 190;
/** A tractor with its tiller that follows `pose` through turns. */
export function TractorBody({ c, o, pose }: { c: Clock; o: Pt; pose: (u: number) => Drive }) {
  const refs = useRef<(SVGPolygonElement | null)[]>([]);
  const shadow = (u: number) => { const { x, y, a } = pose(u); const [k, s] = [Math.cos(a), Math.sin(a)]; return poly([[-31, -14], [22, -11], [25, 9], [22, 14], [-28, 17]].map(([p, q]) => at(o, x + p * k - q * s, y + p * s + q * k))); };
  const flat = (f: Face) => poly(f.pts.map((v) => at(o, ...v)));
  useMotionValueEvent(c, "change", (u) => {
    const faces = tractorFaces(pose(u));
    refs.current.forEach((el, i) => {
      el?.setAttribute("points", faces[i] ? flat(faces[i]) : "");
      if (faces[i]) { el?.setAttribute("fill", faces[i].fill); el?.setAttribute("stroke", faces[i].fill); }
    });
  });
  const first = tractorFaces(pose(c.get()));
  return (
    <>
      <Live c={c} as="polygon" fill="#021A20" fillOpacity={0.38} f={(u) => ({ points: shadow(u) })} />
      {Array.from({ length: SLOTS }, (_, i) => <polygon key={i} ref={(el) => { refs.current[i] = el; }} points={first[i] ? flat(first[i]) : ""} fill={first[i]?.fill} stroke={first[i]?.fill} strokeWidth={0.35} strokeLinejoin="round" />)}
    </>
  );
}

/** Soil thrown up behind the tiller and smoke from the exhaust, left where the tractor was. `life` is a share of the loop. */
export function Wake({ c, o, pose, on, life = 0.05 }: { c: Clock; o: Pt; pose: (u: number) => Drive; on: (u: number) => number; life?: number }) {
  const paint = usePaint();
  const n = 11;
  const many = Math.round(1 / life);
  return (
    <>
      {Array.from({ length: n + 4 }, (_, i) => {
        const smoke = i >= n;
        return (
          <Live key={i} c={c} as="circle" fill={paint(smoke ? "smoke" : "puff")} f={(u) => {
            const f = (u * many + i / (smoke ? 4 : n)) % 1;
            const born = Math.max(0, u - f / many);
            const { x, y, a, lift } = pose(born);
            const [lx, ly, z] = smoke ? [10, -2.4, 26] : [-27, ((i * 7) % 9) * 2.6 - 10, 3];
            const [px, py] = at(o, x + lx * Math.cos(a) - ly * Math.sin(a), y + lx * Math.sin(a) + ly * Math.cos(a), z + f * (smoke ? 20 : 8 + (i % 3) * 4));
            return { cx: px, cy: py, r: r1(smoke ? 1.8 + f * 6 : 2.4 + f * 8), opacity: fade(on(born) * (smoke ? 0.4 : 0.6 * (1 - lift / 5)) * (1 - f) * ramp(f, 0, 0.12)) };
          }} />
        );
      })}
    </>
  );
}

/** A scaly-breasted munia seen from the side, head to the left. `beat` gives the lift of the wing tips, or null while the wings are folded. */
export function Munia({ c, beat }: { c: Clock; beat: (u: number) => number | null }) {
  const paint = usePaint();
  /** An open wing: a straight leading edge and a trailing edge of separate feathers. */
  const wing = (u: number, side: number, part: number) => {
    const w = beat(u);
    if (w === null) return "M0 0";
    const tip: Pt = [3 + side * 4, -w * 1.15 - 2];
    const [a, b]: Pt[] = [[-4.5, -3.2], [6.5, -0.6]];
    const cut = Array.from({ length: 7 }, (_, i): Pt => { const f = i / 6; const out = (i % 2 ? 0.4 : 1.7) * (1 - f * 0.4); return [tip[0] + (b[0] - tip[0]) * f + 1.5 * out, tip[1] + (b[1] - tip[1]) * f]; });
    if (part) return `M${a.join(" ")} Q${r1(a[0] - 1)} ${r1(tip[1] * 0.55)} ${r1((tip[0] + a[0]) / 2)} ${r1(tip[1] * 0.62)} L${r1(b[0] * 0.6)} ${r1(tip[1] * 0.16)} Z`;
    return `M${a.join(" ")} Q${r1(a[0] - 1.5)} ${r1(tip[1] * 0.7)} ${r1(tip[0])} ${r1(tip[1])} ${cut.map((p) => `L${r1(p[0])} ${r1(p[1])}`).join(" ")} Z`;
  };
  const folded = (u: number) => ({ opacity: beat(u) === null ? 1 : 0 });
  return (
    <>
      <Live c={c} as="path" f={(u) => ({ d: wing(u, 1, 0) })} fill="#4A3120" />
      <Live c={c} f={folded}><path d="M-1 5.500 L-1.500 9.500 M1.500 5.500 L2 9.500" stroke="#6E6A66" strokeWidth={0.8} strokeLinecap="round" /></Live>
      <path d="M6 -2 L17.500 1.200 L16.800 3 L6 3 Z" fill="#5C3E26" /><path d="M8 0 L17 2" stroke="#A87F55" strokeWidth={0.5} />
      <path d="M-11 -5 C-10.500 -9 -6.500 -9.800 -4 -8 C0 -6.800 5 -4.400 8.500 -1 C7.500 4 2 7 -3 6 C-8 5 -11.500 0 -11 -5 Z" fill={paint("feather")} />
      <path d="M-9.700 -1.800 C-8.600 3.400 -4 6.600 0.500 6 C4 5.500 6.700 3.400 8 0.600 C3 2.400 -3.500 1.400 -6 -3.200 Z" fill={paint("breast")} />
      <path d="M-7 1 q0.900 1.100 1.900 0.200 M-4.500 2.600 q0.900 1.100 1.900 0.200 M-5.800 3.400 q0.900 1.100 1.900 0.200 M-2 3.300 q0.900 1.100 1.900 0.200 M-3.200 4.700 q0.900 1.100 1.900 0.200 M0.600 3.700 q0.900 1.100 1.900 0.100" stroke="#6B4A30" strokeWidth={0.55} fill="none" />
      <path d="M-10.700 -6.700 Q-14 -6 -15.200 -3.700 Q-12.500 -2.700 -10.600 -3.200 Z" fill="#55646C" /><path d="M-10.700 -6.700 Q-14 -6 -15.200 -3.700 L-11 -4.900 Z" fill="#9FB0B8" />
      <circle cx={-8.300} cy={-5.800} r={1.150} fill="#120B07" /><circle cx={-8.650} cy={-6.200} r={0.380} fill="#FFFFFF" />
      <Live c={c} f={folded}><path d="M-4.500 -4.500 Q3 -6 12.500 0.800 Q4 3 -2 1 Q-5.500 -1 -4.500 -4.500 Z" fill="#6A482D" /><path d="M-2 -1 Q5 -1 11.500 0.800 M-3 -2.700 Q4 -3.200 9.500 -0.400" stroke="#B48C62" strokeWidth={0.55} fill="none" /></Live>
      <Live c={c} as="path" f={(u) => ({ d: wing(u, -1, 0) })} fill="#6A482D" stroke="#3E2918" strokeWidth={0.3} /><Live c={c} as="path" f={(u) => ({ d: wing(u, -1, 1) })} fill="#9A724A" />
    </>
  );
}

/** Three jets that turn around a sprinkler head; the drops fall behind the turn. */
export function Rotor({ c, o, x, y, z = 25, r, on, turns }: { c: Clock; o: Pt; x: number; y: number; z?: number; r: number; on: (u: number) => number; turns: number }) {
  const point = (u: number, k: number, f: number): Pt => {
    const a = u * turns * Math.PI * 2 + (k * Math.PI * 2) / 3 - f * 0.75;
    return at(o, x + Math.cos(a) * r * f, y + Math.sin(a) * r * f, z * (1 - f) + r * 1.1 * f * (1 - f));
  };
  return (
    <Live c={c} f={(u) => ({ opacity: fade(on(u)) })}>
      {[0, 1, 2].map((k) => (
        <g key={k}>
          {[0, 0.5].map((h) => <Live key={h} c={c} as="ellipse" fill="none" stroke="#CFF5F8" strokeWidth={1.2} f={(u) => { const f = (u * turns * 3 + h) % 1; const [cx, cy] = point(u - f / (turns * 3), k, 1); return { cx, cy, rx: r1(1.5 + f * 7), ry: r1(0.8 + f * 3.6), opacity: fade(0.8 * (1 - f)) }; }} />)}
          <Live c={c} as="path" fill="none" stroke="#9BE7F2" strokeOpacity={0.4} strokeWidth={1.6} strokeLinecap="round" f={(u) => ({ d: line(Array.from({ length: 11 }, (_, i) => point(u, k, i / 10))) })} />
          <Live c={c} as="path" fill="none" stroke="#D6FBFF" strokeWidth={2.5} strokeLinecap="round" f={(u) => ({ d: Array.from({ length: 7 }, (_, i) => `M${point(u, k, (i / 7 + u * turns * 2.5) % 1).join(" ")} h0.01`).join(" ") })} />
        </g>
      ))}
    </Live>
  );
}
