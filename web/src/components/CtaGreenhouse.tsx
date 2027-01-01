import type { MotionValue } from "framer-motion";
import { at, Box, poly, r1, type Pt } from "./field-real-base";
import { Ground, line, mix, type Clock } from "./academy-scene";
import { usePaint } from "./field-real";
import { Fog, Salad, SaladStock } from "./indoor-real";
import { fade, Live } from "./research-scene";

// The greenhouse of the closing CTA: a steel arch under glass with lettuce on
// two growing benches. When it gets too hot the roof vent opens, the fan runs
// faster and the mist line starts. Drawn from the back wall forward, so the
// plants stand inside the glass. Belongs inside `Real`.

export const GLASS_W = 116;
export const GLASS_D = 80;
const [W, D, WALL, RIDGE, MID] = [GLASS_W, GLASS_D, 25, 52, GLASS_D / 2];
const RIBS = [0, 29, 58, 87, W];
const NOZZLES = [15, 44, 73, 102];
const roof = (y: number) => WALL + (RIDGE - WALL) * (1 - Math.abs((2 * y) / D - 1) ** 2);

export default function CtaGreenhouse({ o, c, uid, mist, vent, fan }: {
  o: Pt; c: Clock; uid: string;
  /** How hard the mist blows, how far the vent is open, and the angle of the fan. */
  mist: MotionValue<number>; vent: MotionValue<number>; fan: MotionValue<number>;
}) {
  const paint = usePaint();
  const h = (x: number, y: number, z = 0) => at(o, x, y, z);
  const arch = (x: number, from: number, to: number): Pt[] => Array.from({ length: 11 }, (_, i) => { const y = mix(from, to, i / 10); return h(x, y, roof(y)); });
  const skin = (from: number, to: number, a = 0, b = W) => poly([...arch(a, from, to), ...arch(b, from, to).reverse()]);
  const hub = h(W, MID, 37);
  const tube = (d: string, w: number) => <><path d={d} stroke="#5F7772" strokeWidth={w + 0.9} strokeLinejoin="round" fill="none" /><path d={d} stroke="#EAF2F0" strokeWidth={w} strokeLinejoin="round" fill="none" /></>;
  // The vent hangs from the ridge and lifts its lower edge.
  const flap = (open: number, x: number) => h(x, MID + 17, roof(MID + 17) + 1 + open * 24);
  return (
    <>
      <SaladStock uid={uid} />
      <defs>
        <linearGradient id={`pane${uid}`} x2="1" y2="1"><stop offset="0" stopColor="#F4FFFD" stopOpacity={0.5} /><stop offset="0.45" stopColor="#BFE9EA" stopOpacity={0.16} /><stop offset="1" stopColor="#7FC6CC" stopOpacity={0.24} /></linearGradient>
      </defs>
      <ellipse cx={h(W / 2, D / 2)[0]} cy={h(W / 2, D / 2)[1] + 5} rx={118} ry={60} fill={paint("shade")} />
      <Box at={o} x={-4} y={-4} z={-3} w={W + 8} d={D + 8} h={5} top="#C9D2CC" left="#AEBAB4" right="#7F8F89" />
      <Ground o={h(0, 0, 2)}><rect width={W} height={D} fill="#B3BEB8" /><rect y={MID - 6} width={W} height={12} fill="#DCE3DE" /><path d={RIBS.slice(1).map((x) => `M${x} ${MID - 6} v12`).join("")} stroke="#9AA8A1" strokeWidth={0.7} /></Ground>

      {/* Far side: glass, purlins and arches behind the plants. */}
      <polygon points={poly([h(0, 0), h(W, 0), h(W, 0, WALL), h(0, 0, WALL)])} fill="#A9D9DB" fillOpacity={0.2} />
      <polygon points={poly([h(0, D), h(0, D, WALL), ...arch(0, D, 0), h(0, 0)])} fill="#A9D9DB" fillOpacity={0.2} />
      <polygon points={skin(0, MID)} fill="#A9D9DB" fillOpacity={0.16} />
      <path d={RIBS.map((x) => line([h(x, 0), h(x, 0, WALL), ...arch(x, 0, MID)])).join("") + line([h(0, 0, WALL), h(W, 0, WALL)]) + line([h(0, 0), h(0, D)])} stroke="#93A9A4" strokeWidth={1.1} fill="none" />

      {/* Benches: white channels on steel legs, lettuce in two rows. */}
      {[6, 47].map((y) => (
        <g key={y}>
          {[8, 54, 100].map((x) => <Box key={x} at={o} x={x} y={y + 22} z={2} w={2} d={2} h={8} top="#FFFFFF" left="#C7D3D0" right="#7F9691" />)}
          <Box at={o} x={5} y={y} z={9} w={W - 12} d={27} h={4} top="#F7FBFA" left="#DCE6E3" right="#9DB1AC" />
          <path d={[7, 20].map((dy) => line([h(7, y + dy, 13), h(W - 9, y + dy, 13)])).join("")} stroke="#A9BAB6" strokeWidth={2.2} />
          {[7, 20].map((dy, r) => [14, 29, 44, 59, 74, 89, 102].map((x, i) => <Salad key={`${x}${dy}`} uid={uid} p={h(x, y + dy, 13)} s={0.5} i={i + r + y} red={y < 20 && r === 1} />))}
        </g>
      ))}

      {/* Mist line under the ridge; the fog sinks over the leaves. */}
      <path d={line([h(2, MID, 42), h(W - 2, MID, 42)])} stroke="#5F7772" strokeWidth={2} /><path d={line([h(2, MID, 42.5), h(W - 2, MID, 42.5)])} stroke="#DDE9E6" strokeWidth={1} />
      {NOZZLES.map((x) => { const [a, b] = h(x, MID, 41); return <path key={x} d={`M${a - 1.3} ${b} h2.6 l-0.7 2.6 h-1.2 Z`} fill="#C99A3E" />; })}
      <Fog c={c} n={28} size={21} on={() => 2.6 * mist.get()} place={(i, f) => { const [a, b] = h(NOZZLES[i % 4], MID + (i % 2 ? 1 : -1) * f * 30, 40 - f * 24); return [a + ((i % 5) - 2) * 4 * f, b]; }} />

      {/* Near side: wall, roof and gable of glass with the sky in it. */}
      <polygon points={poly([h(0, D), h(W, D), h(W, D, WALL), h(0, D, WALL)])} fill={`url(#pane${uid})`} />
      <polygon points={skin(D, MID)} fill={`url(#pane${uid})`} />
      <polygon points={poly([h(W, D), h(W, D, WALL), ...arch(W, D, 0), h(W, 0)])} fill="#9CCFD3" fillOpacity={0.24} />
      {[8, 66].map((x) => <polygon key={x} points={poly([...arch(x, D, MID + 6), ...arch(x + 13, D, MID + 6).reverse()])} fill="#FFFFFF" fillOpacity={0.2} />)}
      <path d={RIBS.slice(0, -1).map((x) => line([h(x, D), h(x, D, WALL), ...arch(x, D, MID)])).join("")} stroke="#6F8782" strokeWidth={2} strokeLinejoin="round" fill="none" />
      <path d={RIBS.slice(0, -1).map((x) => line([h(x, D), h(x, D, WALL), ...arch(x, D, MID)])).join("")} transform="translate(-0.4 -0.2)" stroke="#F4FAF7" strokeWidth={1.1} strokeLinejoin="round" fill="none" />
      <path d={[D - 10, D - 24].map((y) => line([h(0, y, roof(y)), h(W, y, roof(y))])).join("") + [14.5, 43.5, 72.5, 101.5].map((x) => line([h(x, D), h(x, D, WALL)])).join("")} stroke="#E8F3F0" strokeOpacity={0.6} strokeWidth={0.7} fill="none" />

      {/* Roof vent. */}
      <Live c={c} as="polygon" fill="#0A2E37" points="" f={() => { const k = vent.get(); return { points: poly([h(20, MID + 1, RIDGE), h(96, MID + 1, RIDGE), h(96, MID + 17, roof(MID + 17)), h(20, MID + 17, roof(MID + 17))]), opacity: fade(k * 0.6) }; }} />
      <Live c={c} as="path" stroke="#8CA19C" strokeWidth={1} f={() => { const k = vent.get(); return { d: [30, 58, 86].map((x) => line([h(x, MID + 17, roof(MID + 17)), flap(k, x)])).join("") }; }} />
      <Live c={c} as="polygon" fill="#E6FAF8" fillOpacity={0.62} stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" f={() => { const k = vent.get(); return { points: poly([h(20, MID, RIDGE + 1), h(96, MID, RIDGE + 1), flap(k, 96), flap(k, 20)]) }; }} />

      {tube(line([h(0, MID, RIDGE), h(W, MID, RIDGE)]), 1.8)}
      {tube(line([h(-1, D + 1, WALL), h(W + 1, D + 1, WALL)]), 2.4)}
      {tube(line([h(W, D), h(W, D, WALL), ...arch(W, D, 0), h(W, 0)]), 1.7)}
      <path d={line([h(W, D, WALL), h(W, 0, WALL)])} stroke="#EAF2F0" strokeWidth={1.2} />

      {/* Gable: sliding door, climate controller and exhaust fan. */}
      <polygon points={poly([h(W, 54), h(W, 54, 23), h(W, 28, 23), h(W, 28)])} fill="#D9F1EF" fillOpacity={0.4} stroke="#F4FAF7" strokeWidth={1.4} strokeLinejoin="round" />
      <path d={line([h(W, 41), h(W, 41, 23)]) + line([h(W, 54, 9), h(W, 28, 9)])} stroke="#F4FAF7" strokeWidth={1} /><path d={line([h(W, 43, 10), h(W, 43, 14)]) + line([h(W, 39, 10), h(W, 39, 14)])} stroke="#33474B" strokeWidth={1.3} strokeLinecap="round" />
      <polygon points={poly([h(W, 70, 9), h(W, 70, 20), h(W, 61, 20), h(W, 61, 9)])} fill="#F4F8F7" stroke="#7F9691" strokeWidth={0.6} /><polygon points={poly([h(W, 68, 14), h(W, 68, 18), h(W, 63, 18), h(W, 63, 14)])} fill="#12323B" />
      <Live c={c} as="circle" cx={h(W, 65.5, 11.5)[0]} cy={h(W, 65.5, 11.5)[1]} r={1.3} f={() => ({ fill: mist.get() > 0.05 ? "#80ED99" : "#14919B" })} />
      <g transform={`matrix(-0.866 0.46 0 1 ${hub[0]} ${hub[1]})`}>
        <rect x={-10} y={-10} width={20} height={20} rx={1.5} fill="#E7EEEC" stroke="#7F9691" strokeWidth={0.7} /><circle r={8.6} fill="#10181B" />
        <Live c={c} f={() => ({ transform: `rotate(${r1(fan.get() % 360)})` })}>{[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 Q1 -6 5 -6.8 Q5.5 -2.5 0 0 Z" fill="#B4C6C2" />)}</Live>
        {[3, 5.8, 8.6].map((q) => <circle key={q} r={q} fill="none" stroke="#DCE6E3" strokeWidth={0.6} />)}<circle r={1.8} fill="#EAF2F0" />
      </g>
    </>
  );
}
