/** A lettuce head standing on (0, 0). */
export function Lettuce({ s = 1, outer = "#2FA37C", inner = "#80ED99" }: { s?: number; outer?: string; inner?: string }) {
  return (
    <g transform={`scale(${s})`}>
      <ellipse cx={1} cy={0.5} rx={11} ry={4} fill="#04242A" fillOpacity={0.35} />
      <path d="M0 0 C-7 1 -14 -3 -13 -9 C-9 -11 -4 -7 0 0 Z M0 0 C7 1 14 -3 13 -9 C9 -11 4 -7 0 0 Z" fill={outer} />
      <path d="M0 0 C-7 -3 -11 -10 -7 -15 C-2 -14 0 -7 0 0 Z M0 0 C7 -3 11 -10 7 -15 C2 -14 0 -7 0 0 Z" fill="#48C48D" />
      <path d="M0 0 C-5 -6 -5 -14 0 -18 C5 -14 5 -6 0 0 Z" fill={inner} />
      <path d="M0 -1 V-14 M-1 -2 L-8 -8 M1 -2 L8 -8" stroke="#0B6477" strokeOpacity={0.4} strokeWidth={0.8} strokeLinecap="round" />
    </g>
  );
}
