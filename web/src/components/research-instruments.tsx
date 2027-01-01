import type { ReactNode } from "react";
import { usePaint } from "./field-real";

// The measuring instruments our studies use, drawn after the real devices.
// Maker logos are left out; only the model name stays on the body.

/** Centre of the lens on top of the F-750, in its own coordinates. */
export const F750_LENS: [number, number] = [99, -9];

/** Felix F-750 Produce Quality Meter, 124 wide and 168 high. The fruit rests on the lens; `screen` is drawn on the LCD (62 x 38). Needs `Real` around it for its paints. */
export function F750({ screen }: { screen: ReactNode }) {
  const paint = usePaint();
  return (
    <>
      <ellipse cx={66} cy={170} rx={82} ry={8} fill="#021A20" fillOpacity={0.45} />
      {/* Hand strap. */}
      <path d="M122 6 Q146 12 145 44 V112 Q144 142 124 156" fill="none" stroke="#0D1316" strokeWidth={11} strokeLinecap="round" /><path d="M126 5 Q148 13 148 44 V112 Q147 138 130 152" fill="none" stroke="#5C6B72" strokeOpacity={0.7} strokeWidth={1.500} strokeLinecap="round" />
      <path d="M143 40 V116" stroke="#2C363B" strokeWidth={7} strokeLinecap="round" /><rect x={132} y={10} width={13} height={10} rx={2.5} transform="rotate(38 138 15)" fill="#3A464C" />
      <rect x={0} y={4} width={124} height={156} fill={paint("shell")} /><rect x={0} y={4} width={124} height={9} fill="#0B1215" fillOpacity={0.16} /><rect x={0} y={150} width={124} height={10} fill="#0B1215" fillOpacity={0.1} /><rect x={6} y={14} width={3} height={136} rx={1.500} fill="#FFFFFF" />
      {/* Screen surround that runs down around the keypad. */}
      <path d="M12 8 H87 V78 A19 19 0 0 1 49 78 V70 Q49 60 39 60 H12 Z" fill="#0B0F11" /><path d="M12 8 H87 V78 A19 19 0 0 1 84 88 V11 H12 Z" fill="#FFFFFF" fillOpacity={0.13} />
      <rect x={15} y={13} width={66} height={42} rx={1.5} fill="#8E9B98" /><rect x={17} y={15} width={62} height={38} fill={paint("lcd")} /><path d="M17 15 H79 V17.500 H19.500 V53 H17 Z" fill="#33413F" fillOpacity={0.35} /><path d="M17 15 H52 L34 53 H17 Z" fill="#FFFFFF" fillOpacity={0.22} />
      <g transform="translate(17 15)">{screen}</g>
      <circle cx={68} cy={79.200} r={16} fill="#000000" /><circle cx={68} cy={78} r={15.500} fill={paint("shell")} /><circle cx={68} cy={78} r={3} fill="#DDE7E4" stroke="#8CA19C" strokeWidth={0.6} />
      {[0, 90, 180, 270].map((a) => <g key={a} transform={`translate(68 78) rotate(${a})`}><path d="M-3.200 -4.500 L-9.200 -10.500 A14 14 0 0 1 9.200 -10.500 L3.200 -4.500 Q0 -6.500 -3.200 -4.500 Z" fill="#2A3237" /><path d="M0 -11.500 l-2.600 3.200 h5.200 Z" fill="#FFFFFF" /></g>)}
      <rect x={50} y={59} width={8} height={8} rx={2.500} fill="#1E8C7C" stroke="#F7FAF9" strokeWidth={1} />
      {/* Blue band with the model name. */}
      <rect x={93} y={4} width={13} height={156} fill="#0B0F11" /><path d="M93 40 Q99.500 48 106 40 V136 Q99.500 128 93 136 Z" fill="#3B55A8" />
      <circle cx={99.500} cy={24} r={4.600} fill="none" stroke="#E6EEEC" strokeWidth={1.100} /><rect x={97.700} y={22.200} width={3.600} height={3.600} rx={0.8} fill="none" stroke="#E6EEEC" strokeWidth={0.9} />
      <text transform="translate(96 56) rotate(90)" fontSize={10.500} fontWeight={600} fill="#FFFFFF" letterSpacing={0.4}>F-750</text>
      <text x={14} y={122} fontSize={9} fontWeight={600} fill="#5E6F73">Produce</text><text x={14} y={133} fontSize={9} fontWeight={600} fill="#5E6F73">Quality Meter</text>
      {/* Ribbed end caps and the lens that looks up. */}
      {[-5, 156].map((y) => <g key={y}><rect x={-5} y={y} width={134} height={12} rx={4} fill={paint("cap")} /><path d={Array.from({ length: 31 }, (_, i) => `M${-1 + i * 4.2} ${y + 2} v8`).join(" ")} stroke="#000000" strokeOpacity={0.55} strokeWidth={1.300} /><path d={Array.from({ length: 31 }, (_, i) => `M${0.2 + i * 4.2} ${y + 2} v8`).join(" ")} stroke="#8796A0" strokeOpacity={0.45} strokeWidth={0.6} /></g>)}
      <path d="M79 -4 V-8 H119 V-4 Z" fill="#0D1316" /><ellipse cx={99} cy={-8} rx={20} ry={4.400} fill="#39464C" /><ellipse cx={99} cy={-8} rx={17} ry={3.600} fill="#0D1316" /><ellipse cx={99} cy={-8.500} rx={13} ry={2.800} fill={paint("glass")} /><ellipse cx={96} cy={-9} rx={6} ry={1.200} fill="#8FD8F0" fillOpacity={0.7} />
    </>
  );
}

/** Where the jaws of the SPAD-502 meet, in its own coordinates. */
export const SPAD_JAW: [number, number] = [80, 30];

/**
 * Konica Minolta SPAD-502, 103 wide and 203 high. The leaf goes between the
 * round back head and the pressing arm in front; `arm` wraps that arm so a
 * scene can move it, and `screen` is drawn on the LCD (40 x 32).
 */
export function Spad502({ leaf, arm, screen }: { leaf: ReactNode; arm: (shape: ReactNode) => ReactNode; screen: ReactNode }) {
  return (
    <>
      <ellipse cx={56} cy={203} rx={58} ry={7} fill="#021A20" fillOpacity={0.45} />
      {/* Back head with its receptor window and depth stop. */}
      <path d="M62 100 V22 A19 19 0 0 1 99 22 V100 Z" fill="#E4E3D6" /><path d="M91 12 Q99 16 99 26 V100 H92 Z" fill="#C6C6B6" />
      <path d="M61 18 A20.500 20.500 0 0 1 101 20 V46 H94 V24 A13.500 13.500 0 0 0 68 14 Z" fill="#8A8378" /><path d="M94 26 H103 V50 H88 V43 H94 Z" fill="#746D63" /><path d="M98.500 29 V41" stroke="#3C3832" strokeWidth={2.400} />
      <circle cx={SPAD_JAW[0]} cy={SPAD_JAW[1]} r={6.500} fill="#26333A" />
      {leaf}
      {/* Body: display, switch and four keys. */}
      <path d="M8 56 Q9 54 13 54 L56 52 V192 L10 182 Q1 180 1 172 V66 Q1 60 8 56 Z" fill="#F1F0E6" /><path d="M8 56 Q9 54 13 54 L56 52 V60 L10 63 Q4 63 1 68 V66 Q1 60 8 56 Z" fill="#FFFFFF" /><path d="M1 166 V172 Q1 180 10 182 L56 192 V186 L12 177 Q3 175 1 166 Z" fill="#CFCEC0" />
      <rect x={6} y={70} width={44} height={36} rx={4} fill="#3B4442" /><rect x={8} y={72} width={40} height={32} rx={2} fill="#A9B8AC" /><path d="M8 72 H30 L18 104 H8 Z" fill="#FFFFFF" fillOpacity={0.14} />
      <g transform="translate(8 72)">{screen}</g>
      <text x={7} y={118} fontSize={9.500} fontWeight={600} fill="#4A5250">SPAD</text>
      <path d="M8 124 H46 Q50 124 50 128 V182 Q50 186 46 185 L9 178 Q5 177 5 173 V127 Q5 124 8 124 Z" fill="#B4BCB4" />
      {[[17, 139], [38, 141], [17, 161], [38, 165]].map(([x, y], i) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={7.600} fill="#4C5B5F" stroke={i ? "#39464A" : "#3E8BD0"} strokeWidth={1.300} /><circle cx={x} cy={y} r={1.500} fill="#D9E2DF" /></g>)}
      {/* Ribbed grip. */}
      <path d="M54 92 H103 V194 Q103 203 92 203 H64 Q55 202 54 194 Z" fill="#F1F0E6" /><path d="M95 90 L103 84 V190 Q101 198 95 198 Z" fill="#7B7A66" />
      <path d="M58 130 Q58 124 62 118 L74 102 Q76 99 80 99 H84 Q88 99 88 104 V190 Q88 198 80 198 H65 Q58 198 58 190 Z" fill="#8B8A74" /><path d={Array.from({ length: 23 }, (_, i) => `M${60 + Math.max(0, 9 - i * 2)} ${112 + i * 3.700} H86`).join(" ")} stroke="#6E6D59" strokeWidth={1.300} />
      <circle cx={57} cy={116} r={7.500} fill="#7ED491" /><path d="M58 113 L45 122 Q42 125 45 127 Q47 128 50 126 L62 119 Z" fill="#9BE8A8" stroke="#5DB873" strokeWidth={0.8} />
      {arm(
        <>
          <path d="M51 24 Q51 13 62 13 H74 Q86 13 86 26 L88 90 Q88 96 80 96 H64 Q57 96 56 90 Z" fill="#F8F7EE" /><path d="M76 13 Q86 14 86 26 L88 90 Q88 96 80 96 H77 L79 30 Q79 18 76 13 Z" fill="#D2D1C3" /><path d="M56 48 Q56 42 62 42 Q69 42 69 50 L70 66 Q70 73 64 73 Q58 73 57 66 Z" fill="#E6E5D8" stroke="#C6C5B6" strokeWidth={1} />
        </>,
      )}
    </>
  );
}
