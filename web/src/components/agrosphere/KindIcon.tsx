import type { ReactElement, SVGProps } from "react";
import type { AgroApp } from "../../lib/agrosphere";

// One drawn mark per agrosphere dashboard kind, so a Greenhouse, an Open Field, the
// Indoor facility and the Plant Factory can be told apart at a glance on the launcher,
// in a dashboard's corner and on its site header. Drawn on lucide's 24px grid with a
// round stroke in currentColor, so they sit beside lucide icons and take their colour.

type Props = SVGProps<SVGSVGElement> & { kind: AgroApp };

export function KindIcon({ kind, strokeWidth = 1.8, ...props }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {PATHS[kind]}
    </svg>
  );
}

const PATHS: Record<AgroApp, ReactElement> = {
  // A glasshouse: a pitched roof with its glazing bars, and a seedling inside.
  greenhouse: (
    <>
      <path d="M3 20.5h18" />
      <path d="M4.5 20.5V10L12 4l7.5 6v10.5" />
      <path d="M4.5 10h15" />
      <path d="M12 20.5v-5" />
      <path d="M12 15.5c0-1.9 1.3-3 3.2-3 0 1.9-1.3 3-3.2 3Z" />
      <path d="M12 17c0-1.5-1-2.4-2.6-2.4 0 1.5 1 2.4 2.6 2.4Z" />
    </>
  ),
  // An open field: the sun over crop rows running to the horizon.
  "open-field": (
    <>
      <circle cx="17" cy="6.5" r="2.5" />
      <path d="M2.5 13h19" />
      <path d="M3.5 20.5 8 13" />
      <path d="M9.5 20.5 10.7 13" />
      <path d="M14.5 20.5 13.3 13" />
      <path d="M20.5 20.5 16 13" />
    </>
  ),
  // The indoor facility: a growing rack, two shelves of plants under their lights.
  indoor: (
    <>
      <path d="M4 3.5v17M20 3.5v17" />
      <path d="M4 12h16M4 20.5h16" />
      <path d="M7 5.5h10M7 14h10" />
      <path d="M8.5 12V9.8M12 12V9M15.5 12V9.8" />
      <path d="M8.5 20.5v-2.2M12 20.5v-3M15.5 20.5v-2.2" />
    </>
  ),
  // The plant factory: a sawtooth-roofed building with a leaf on its tower.
  "plant-factory": (
    <>
      <path d="M2.5 20.5h19" />
      <path d="M4 20.5V11l5 3v-3l5 3V6.5h5.5v14" />
      <path d="M16.75 6.5c0-2.2 1.4-3.5 3.5-3.5 0 2.2-1.4 3.5-3.5 3.5Z" />
      <path d="M7 17.5h1.5M11.5 17.5H13" />
    </>
  ),
};
