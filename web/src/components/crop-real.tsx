import { CropShape } from "./field-real";
import { r1, type Pt } from "./field-real-base";

// The leafy crop of the field drawings in two states that can fade into each
// other: watered, and short of water. Everything here belongs inside `Real`.

/** Put this once inside `Real`; `Crop` then draws from it. */
export const CropStock = ({ uid }: { uid: string }) => (
  <defs>{[0, 1].map((v) => <g key={v} id={`parch${v}${uid}`}><g transform="scale(1.06 0.78)"><CropShape v={v} tones={["#8C7A35", "#E0CC74", "#6F5427", "#B9974A", "#8A7A3C"]} /></g></g>)}</defs>
);
export const Crop = ({ uid, p = [0, 0], s = 1, i = 0, dry = false, sway = false }: { uid: string; p?: Pt; s?: number; i?: number; dry?: boolean; sway?: boolean }) => (
  <g transform={`translate(${r1(p[0])} ${r1(p[1])}) scale(${i % 3 === 1 ? -s : s} ${s})`}><use href={`#${dry ? "parch" : "crop"}${i % 2}${uid}`} className={sway ? "academy-sway" : undefined} style={sway ? { animationDelay: `${-((i * 7) % 50) / 10}s` } : undefined} /></g>
);
