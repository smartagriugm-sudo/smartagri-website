import { motion, type TargetAndTransition } from "framer-motion";
import type { Technology } from "../lib/technology";

// One small motion per technology, acting out what it does. Played in a loop
// on the active map node and while a card or chip is hovered, and once when
// the detail panel switches to a technology.
type IconMove = {
  keys: TargetAndTransition;
  duration: number;
  originY?: number;
};
const ICON_MOVES: Record<string, IconMove> = {
  // Antenna broadcasting.
  iot: {
    keys: { scale: [1, 1.18, 1, 1.1, 1], opacity: [1, 0.7, 1, 0.8, 1] },
    duration: 1.4,
  },
  // Drone flying a short pass.
  uav: {
    keys: { x: [0, 3, -2, 0], y: [0, -3, 1, 0], rotate: [0, -10, 6, 0] },
    duration: 1.4,
  },
  // Camera taking a shot.
  multispectral: {
    keys: { scale: [1, 0.85, 1.1, 1], rotate: [0, -6, 4, 0] },
    duration: 0.9,
  },
  // Spectrum bands rising.
  hyperspectral: {
    keys: { y: [0, -3, 0], scaleY: [1, 1.15, 1] },
    duration: 1.1,
    originY: 1,
  },
  // Eye blinking.
  vision: { keys: { scaleY: [1, 1, 0.1, 1, 1] }, duration: 1.6 },
  // Brain thinking.
  ml: {
    keys: { rotate: [0, 8, -8, 4, 0], scale: [1, 1.08, 1.08, 1.04, 1] },
    duration: 1.4,
  },
  // Signal pulsing along.
  eis: {
    keys: { x: [0, 2.5, -2.5, 0], scaleX: [1, 1.15, 1.15, 1] },
    duration: 1.1,
  },
  // Temperature rising.
  "climate-control": {
    keys: { y: [0, -3, 0, -1.5, 0] },
    duration: 1.2,
    originY: 1,
  },
  // Droplets dripping.
  irrigation: {
    keys: { y: [0, -2, 3, 0], scaleY: [1, 1.08, 0.88, 1] },
    duration: 1,
    originY: 1,
  },
  // Map unfolding.
  geospatial: { keys: { scaleX: [1, 0.7, 1.08, 1] }, duration: 1.1 },
  // Cloud drifting past the sun.
  weather: {
    keys: { x: [0, 2.5, -2, 0], rotate: [0, 6, -4, 0] },
    duration: 1.6,
  },
  // Dashboard tiles rearranging.
  dss: {
    keys: { rotate: [0, 90, 90, 0], scale: [1, 0.85, 0.85, 1] },
    duration: 1.4,
  },
};

export default function TechIcon({
  tech,
  play,
  className,
}: {
  tech: Technology;
  /** "loop" keeps moving, "once" plays a single pass, false rests */
  play: "loop" | "once" | false;
  className: string;
}) {
  const move = ICON_MOVES[tech.id];
  const rest = {
    x: 0,
    y: 0,
    rotate: 0,
    scale: 1,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
  };
  return (
    <motion.span
      className="inline-flex"
      style={{ originY: move?.originY ?? 0.5 }}
      animate={play && move ? move.keys : rest}
      transition={
        play && move
          ? {
              duration: move.duration,
              ease: "easeInOut",
              repeat: play === "loop" ? Infinity : 0,
              repeatDelay: 0.5,
            }
          : { duration: 0.3 }
      }
    >
      <tech.icon className={className} />
    </motion.span>
  );
}
