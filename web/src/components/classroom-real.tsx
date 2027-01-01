import type { ReactNode } from "react";
import { at, Box, r1, type Pt } from "./field-real-base";
import { Ground, line, type Clock } from "./academy-scene";
import { Farmer, Grain, rnd, usePaint } from "./field-real";

// People and furniture for indoor sessions, in the same light and detail as the
// field drawings. Everything here belongs inside `Real`.

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const HAIR = "#2A1D16";

export type Look = { shirt?: [string, string]; scarf?: [string, string]; back?: boolean; coat?: boolean };

/** Somebody 51 high who is not in the field: bare head or headscarf, seen from the front or from behind. */
export function Human({ c, shirt = ["#3CCB9F", "#1B8C70"], scarf, back, coat, swing }: Look & { c: Clock; swing?: (u: number) => number }) {
  const own: [string, string] = coat ? ["#FBFCFA", "#BFCBC7"] : shirt;
  return (
    <>
      <Farmer c={c} swing={swing} shirt={own} hat={false} />
      {coat && <><path d="M-6.600 -20 L-7.800 -8.500 Q0 -6 7.400 -8.500 L6.400 -20 Q0 -17.500 -6.600 -20 Z" fill={own[0]} /><path d="M1.500 -18.500 L2 -7.300 Q5 -7.500 7.400 -8.500 L6.400 -20 Q4 -18.800 1.500 -18.500 Z" fill={own[1]} /><path d="M0 -36 V-7.500 M-2.600 -36 L0 -30 L2.600 -36 M-5.500 -15.500 h3.600 M2.400 -15.500 h3" stroke="#8FA09B" strokeWidth={0.6} fill="none" /></>}
      {back && (
        <>
          <path d="M-6.500 -18 Q-6 -26 -7.400 -32 Q-6 -36.400 -2 -37 H2 Q6.500 -36.400 7.400 -32 Q6 -26 6.300 -18 Q0 -16 -6.500 -18 Z" fill={own[0]} />
          <path d="M1.800 -37 Q6.500 -36.400 7.400 -32 Q6 -26 6.300 -18 Q4 -17 1.800 -16.700 Q4.300 -27 1.800 -37 Z" fill={own[1]} />
          <path d="M-5.800 -31.500 Q0 -29.800 5.800 -31.500 M-2.500 -25 q-1 4 -0.400 7 M2.400 -24 q1 3 0.600 6" stroke="#0A1D22" strokeOpacity={0.22} strokeWidth={0.6} fill="none" />
        </>
      )}
      {scarf ? (
        <>
          <path fillRule="evenodd" d={`M-6 -43 Q-6.700 -51.300 0 -51.300 Q6.700 -51.300 6 -43 Q7.200 -36.500 6 -32.800 Q0 -29.600 -6 -32.800 Q-7.200 -36.500 -6 -43 Z${back ? "" : " M-3.700 -43 Q-3.500 -38.700 0 -38.500 Q3.500 -38.700 3.700 -43 Q3.400 -47.200 0 -47.200 Q-3.400 -47.200 -3.700 -43 Z"}`} fill={scarf[0]} />
          <path d={back ? "M1.500 -51.200 Q6.700 -51 6 -43 Q7.200 -36.500 6 -32.800 Q4 -31.700 1.800 -31.300 Q4.600 -41 1.500 -51.200 Z" : "M2.800 -50.500 Q6.500 -49.500 6 -43 Q7.200 -36.500 6 -32.800 Q4 -31.700 1.500 -31.300 Q4.200 -35 3.600 -40.500 Q4.300 -46 2.800 -50.500 Z"} fill={scarf[1]} fillOpacity={0.7} />
          <path d={back ? "M-3.500 -49.500 Q-5 -42 -4 -33 M0 -51 Q-0.800 -42 0 -31.500" : "M-4.300 -37.500 Q0 -33.800 4.300 -37.500 M-5 -34.500 Q0 -31.800 4.600 -35.200"} stroke={scarf[1]} strokeWidth={0.7} fill="none" />
        </>
      ) : back ? (
        <><path d="M-5.200 -42 Q-6.200 -50.300 0 -50.300 Q6.200 -50.300 5.200 -42 Q4.400 -38.400 0 -38 Q-4.400 -38.400 -5.200 -42 Z" fill={HAIR} /><path d="M-3.600 -47.500 Q-1.500 -49.300 1 -49" stroke="#6B5140" strokeWidth={0.9} strokeLinecap="round" fill="none" /></>
      ) : null}
    </>
  );
}

/** Floor of large tiles with soft light from the left. */
export function Tiles({ o, w, d, size = 28 }: { o: Pt; w: number; d: number; size?: number }) {
  const paint = usePaint();
  return (
    <>
      <ellipse cx={at(o, w / 2, d / 2)[0]} cy={at(o, w / 2, d / 2)[1] + 12} rx={(w + d) * 0.5} ry={(w + d) * 0.28} fill={paint("shade")} fillOpacity={0.5} />
      <Box at={o} x={0} y={0} z={-6} w={w} d={d} h={6} top="#E3E8E3" left="#B5C0BB" right="#8FA09A" />
      <Ground o={o}>
        {range(Math.ceil(w / size) * Math.ceil(d / size)).map((i) => { const k = Math.ceil(w / size); const [x, y] = [(i % k) * size, Math.floor(i / k) * size]; return <rect key={i} x={x} y={y} width={Math.min(size, w - x)} height={Math.min(size, d - y)} fill={rnd(i + 3) > 0.5 ? "#EDF1EC" : "#D9E0DB"} fillOpacity={0.35 + rnd(i) * 0.5} />; })}
        <path d={range(Math.ceil(w / size) - 1).map((i) => `M${(i + 1) * size} 0 V${d}`).join("") + range(Math.ceil(d / size) - 1).map((i) => `M0 ${(i + 1) * size} H${w}`).join("")} stroke="#A9B7B1" strokeWidth={0.8} />
        <Grain w={w} d={d} n={Math.round((w * d) / 420)} tones={["#B9C4BE", "#FFFFFF"]} seed={6} size={0.7} /><rect width={w} height={d} fill={paint("lit")} />
      </Ground>
    </>
  );
}

const TOPS = { wood: ["#D2A46C", "#A97A43", "#7C562C", "#8A5C30"], lab: ["#F4F7F5", "#CBD5D1", "#97A8A2", "#D5DEDA"] } as const;
/** Table on steel legs; `children` lie on it, drawn in its own floor coordinates. */
export function Table({ o, x, y, w, d, h = 28, kind = "wood", children }: { o: Pt; x: number; y: number; w: number; d: number; h?: number; kind?: keyof typeof TOPS; children?: ReactNode }) {
  const paint = usePaint();
  const [top, left, right, grain] = TOPS[kind];
  const leg = (a: number, b: number) => <Box key={`${a}${b}`} at={o} x={a} y={b} w={2.600} d={2.600} h={h - 3} top="#DDE6E3" left="#B9C7C3" right="#768A85" />;
  return (
    <>
      <Ground o={o}><rect x={x + 3} y={y + 5} width={w} height={d} rx={4} fill="#0A1D22" fillOpacity={0.2} /></Ground>
      {leg(x + w - 5, y + 2)}{leg(x + 2, y + d - 5)}{leg(x + w - 5, y + d - 5)}
      <Box at={o} x={x} y={y} z={h - 3.500} w={w} d={d} h={3.500} top={top} left={left} right={right} />
      <Ground o={[o[0], o[1] - h]}>
        <path d={range(Math.round(d / 4)).map((i) => `M${r1(x + rnd(i + x) * w * 0.3)} ${r1(y + 2 + i * 4)} h${r1(w * (0.3 + rnd(i * 3) * 0.38))}`).join("")} stroke={grain} strokeOpacity={kind === "wood" ? 0.38 : 0.5} strokeWidth={0.7} strokeLinecap="round" />
        <rect x={x} y={y} width={w} height={d} fill={paint("lit")} />{children}
      </Ground>
      <path d={line([at(o, x, y + d, h), at(o, x + w, y + d, h), at(o, x + w, y, h)])} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
    </>
  );
}

/** Open notebook with a pen, flat on a table; (x, y) is its corner. */
export const Notebook = ({ x, y, tone = "#14919B" }: { x: number; y: number; tone?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-0.800} y={-0.800} width={11.600} height={15.600} rx={0.800} fill={tone} /><rect width={10} height={14} fill="#FDFDF8" /><path d="M0 7 H10" stroke="#B9C4BE" strokeWidth={0.7} /><path d="M1.500 2 V5.500 M3.300 1.600 V5 M5.100 2 V5.600 M1.500 9 V12.500 M3.300 8.800 V12" stroke="#7B8C90" strokeWidth={0.6} /><path d="M12 3 L9 11" stroke="#1D2F36" strokeWidth={1.100} strokeLinecap="round" />
  </g>
);

/** White mug standing at `p`. */
export const Mug = ({ p, s = 1 }: { p: Pt; s?: number }) => (
  <g transform={`translate(${p[0]} ${p[1]}) scale(${s})`}>
    <ellipse cx={1} rx={5} ry={2} fill="#0A1D22" fillOpacity={0.25} /><path d="M3 -5.500 q3.600 0 3 2.600 q-0.600 1.600 -3 1.400" stroke="#DCE6E3" strokeWidth={1.200} fill="none" /><path d="M-3.400 -7 V-0.500 Q0 1.600 3.400 -0.500 V-7 Z" fill="#F7FAF8" /><path d="M1 -7 V0.700 Q2.600 0.300 3.400 -0.500 V-7 Z" fill="#B7C6C1" /><ellipse cy={-7} rx={3.400} ry={1.400} fill="#FFFFFF" /><ellipse cy={-6.800} rx={2.600} ry={0.950} fill="#5A3A22" />
  </g>
);
