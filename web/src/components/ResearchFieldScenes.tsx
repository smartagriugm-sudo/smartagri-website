import { useT } from "../lib/i18n";
import { at, clamp, DRY, GREEN, INK, LINE, MINT, poly, r1, ramp, type Pt } from "./academy-art";
import { Ground, line, mix, mixPt, Panel, pulse, Tick, useNumber, WARN, type Clock } from "./academy-scene";
import { Munia, TractorBody, Wake, type Drive } from "./field-parts";
import { BirdCam, Cabinet, Farmer, Finger, Forearm, fringe, Grown, Plot, Pole, Real, RealSalak, RealTree, SALAK, Satellite, Shelf, Tufts } from "./field-real";
import { F750, F750_LENS } from "./research-instruments";
import { Alert, Chip, fade, Live, put, Say, Scene } from "./research-scene";

// Open field research: tractor guidance, bird deterrence and reading a fruit
// without cutting it. All values are examples.

// ---------------------------------------------------------------- tractor

const SOIL: Pt = [150, 82];
const [SW, SD] = [250, 150];
const LANES = 5;
const TURN = 0.93 / LANES;
const [XA, XB] = [26, 224];
/** The strip that is tilled; the tractor turns on the headland outside it. */
const [TA, TB] = [50, 200];
const TOOL = 24;
const BITE = 12.5;
const laneY = (k: number) => 22 + k * 26;
/** By hand the first two lanes wander; guided lanes do not. */
const drift = (k: number, x: number) => (k < 2 ? 7 * Math.sin(x / 15 + k * 2.3) * pulse(x, TA - 16, TA + 16, TB - 16, TB + 16) : 0);
const place = (u: number) => {
  const k = clamp(Math.floor(u / TURN), 0, LANES - 1);
  let g = u / TURN - k;
  // The last pass rolls to a stop.
  if (k === LANES - 1 && g > 0.74) g = 0.74 + 0.06 * (1 - Math.exp(-(g - 0.74) / 0.06));
  const go = k % 2 ? -1 : 1;
  const [from, to] = go > 0 ? [XA, XB] : [XB, XA];
  if (g <= 0.82) {
    const x = mix(from, to, g / 0.82);
    const slope = (drift(k, x + 0.5) - drift(k, x - 0.5));
    return { k, go, x, y: laneY(k) + drift(k, x), a: (go > 0 ? 0 : Math.PI) + Math.atan(slope), lift: 0 };
  }
  const h = (g - 0.82) / 0.18;
  return { k, go, x: to + go * 13 * Math.sin(h * Math.PI), y: laneY(k) + 13 * (1 - Math.cos(h * Math.PI)), a: go > 0 ? h * Math.PI : Math.PI * (1 - h), lift: 5 * Math.sin(h * Math.PI) ** 0.5 };
};
const drive = (u: number): Drive => {
  const p = place(u);
  const inside = ramp(p.go * (p.x - p.go * TOOL - (p.go > 0 ? TA : TB)), -10, 0);
  return { x: p.x, y: p.y, a: p.a, steer: clamp((place(Math.min(1, u + 0.008)).a - p.a) * 1.1, -0.6, 0.6), roll: (u / TURN) * 240, lift: Math.max(p.lift, 5 * (1 - inside)) };
};
/** How far the tiller has come on lane `k`, as an x. */
const tilled = (u: number, k: number) => {
  const p = place(u);
  const go = k % 2 ? -1 : 1;
  const [from, to] = go > 0 ? [TA, TB] : [TB, TA];
  return k < p.k ? to : k > p.k ? from : clamp(p.x - go * TOOL, TA, TB);
};
const track = (u: number, ks: number[], off = 0) => ks.map((k) => {
  const from = k % 2 ? TB : TA;
  const to = tilled(u, k);
  if (Math.abs(to - from) < 1) return "";
  return line(Array.from({ length: 26 }, (_, i): Pt => { const x = mix(from, to, i / 25); return [x, laneY(k) + drift(k, x) + off]; }));
}).join(" ") || "M0 0";
/** Soil beside the wandering passes that the tiller never touched; `by` is the pass that leaves it behind. */
const MISSED = [1, 2].flatMap((by) => Array.from({ length: 50 }, (_, i) => TA + i * 3).map((x) => ({ by, x, top: laneY(by - 1) + drift(by - 1, x) + BITE, end: laneY(by) + drift(by, x) - BITE }))).filter((q) => q.end - q.top > 2.5);
const WORST = MISSED.filter((q) => q.by === 1).reduce((m, q) => (q.end - q.top > m.end - m.top ? q : m));
const gone = (u: number) => 1 - ramp(u, 0.965, 0.99);

export function TractorScene() {
  const t = useT();
  const num = useNumber();
  const sat = (u: number): Pt => [338 + 3 * Math.sin(u * Math.PI * 4), 30 + 2 * Math.cos(u * Math.PI * 6)];
  const roof = (u: number): Pt => { const p = drive(u); return at(SOIL, p.x - 7.5 * Math.cos(p.a), p.y - 7.5 * Math.sin(p.a), 31); };
  const off = (u: number) => { const p = place(u); return Math.max(2, Math.abs(p.y - laneY(p.k)) * (p.lift ? 0 : 4)); };
  const flagged = (u: number) => pulse(u, TURN * 1.62, TURN * 1.72, TURN * 2, TURN * 2.08);
  const worst = at(SOIL, WORST.x, (WORST.top + WORST.end) / 2);
  return (
    <Scene
      seconds={22} still={0.72}
      label={{
        en: "Example: steered by hand, the tractor wanders and leaves strips untilled. GPS records the track, then auto-steering holds the next passes on a straight line",
        id: "Contoh: saat dikemudikan manual, traktor melenceng dan menyisakan tanah yang tidak terolah. GPS merekam jalurnya, lalu auto-steering menjaga lintasan berikutnya tetap lurus",
      }}
      steps={[
        [-0.02, TURN, { en: "By hand, the passes wander", id: "Kemudi manual: jalur melenceng" }],
        [TURN, TURN * 2, { en: "GPS records where they miss", id: "GPS merekam bagian yang terlewat" }],
        [TURN * 2, 1.02, { en: "Auto-steering holds the line", id: "Auto-steering menjaga jalur lurus" }],
      ]}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <Plot o={SOIL} w={SW} d={SD} top="#B08C5A" tones={["#8A6841", "#CDAE7C", "#9C7A4E", "#6F5233"]} />
          <Ground o={SOIL}>
            <Live c={c} f={(u) => ({ opacity: fade(gone(u)) })}>
              {[[0, 1], [2, 3, 4]].map((ks) => (
                <g key={ks[0]}>
                  {/* Turned soil: a dark bed, ridges left by the tines, and clods that catch the light. */}
                  <Live c={c} as="path" f={(u) => ({ d: track(u, ks) })} fill="none" stroke="#4B3422" strokeWidth={BITE * 2} strokeLinejoin="round" />
                  {[-9, -4.5, 0, 4.5, 9].map((off, k) => <Live key={off} c={c} as="path" f={(u) => ({ d: track(u, ks, off) })} fill="none" stroke={k % 2 ? "#74543A" : "#684A32"} strokeWidth={2.6} strokeDasharray={["5 1.2 2.5 1.8", "3 1.5 6 1", "4 2 2 1.2"][k % 3]} strokeLinejoin="round" />)}
                  {[-10.5, -6, -1.5, 3, 7.5].map((off, k) => <Live key={off} c={c} as="path" f={(u) => ({ d: track(u, ks, off) })} fill="none" stroke={k % 2 ? "#A07B56" : "#2F2014"} strokeWidth={1.7} strokeDasharray={["0.1 7.3", "0.1 5.1 0.1 9.7", "0.1 11.3 0.1 4.1"][k % 3]} strokeLinecap="round" />)}
                </g>
              ))}
              {/* Missed soil lights up as the second pass goes by. */}
              <Live c={c} f={(u) => ({ opacity: fade((0.5 + 0.5 * Math.cos(u * Math.PI * 44) * flagged(u)) * ramp(u, TURN, TURN * 1.1) * 0.95) })}>
                {MISSED.map((q) => <Live key={`${q.by}${q.x}`} c={c} as="rect" x={q.x} y={r1(q.top)} width={3.3} height={r1(q.end - q.top)} fill={WARN} f={(u) => ({ opacity: fade(ramp((q.x - tilled(u, q.by)) * (q.by % 2 ? 1 : -1), 0, 8)) })} />)}
              </Live>
              <Live c={c} as="path" f={(u) => ({ d: track(u, [0, 1]) })} fill="none" stroke={DRY} strokeWidth={2.6} strokeLinejoin="round" />
              <Live c={c} as="path" f={(u) => ({ d: track(u, [2, 3, 4]) })} fill="none" stroke={MINT} strokeWidth={2.6} strokeLinejoin="round" />
              {/* The line auto-steering is going to follow. */}
              {[2, 3, 4].map((k) => <Live key={k} c={c} as="path" fill="none" stroke={GREEN} strokeWidth={2.2} strokeDasharray="6 5" strokeLinecap="round" f={(u) => ({ d: `M${r1(tilled(u, k))} ${laneY(k)} H${k % 2 ? TA : TB}`, opacity: fade(ramp(u, TURN * (k - 0.22), TURN * (k - 0.04)) * (1 - ramp(u, TURN * (k + 0.7), TURN * (k + 0.8)))) })} />)}
            </Live>
          </Ground>
          <Tufts o={SOIL} spots={fringe(SW, SD, 46)} />
          <RealTree at={at(SOIL, 8, 6)} s={0.95} />
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0, 0.025, 0.965, 0.99)) })}>
            <Wake c={c} o={SOIL} pose={drive} on={(u) => pulse(u, 0.005, 0.02, TURN * 4.7, TURN * 4.8)} life={0.04} />
            <TractorBody c={c} o={SOIL} pose={drive} />
          </Live>
          <g transform={put(at(SOIL, 128, 147), 0.68)}><Farmer c={c} swing={() => 0.15} /></g>

          <Live c={c} f={(u) => ({ opacity: fade(flagged(u)), transform: put([worst[0], worst[1] - 30 - 6 * (1 - ramp(u, TURN * 1.62, TURN * 1.74))]) })}>
            <path d="M0 9 L0 26" stroke="#FFFFFF" strokeWidth={1.6} /><Chip x={0} y={0} w={66} text={t({ en: "Missed", id: "Terlewat" })} />
          </Live>

          {/* Position signal, with pulses that run down to the receiver on the roof. */}
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.0, 0.02, 0.95, 0.97)) })}>
            <Live c={c} as="path" fill="none" stroke={LINE} strokeOpacity={0.55} strokeWidth={1.3} strokeDasharray="2 5" strokeLinecap="round" f={(u) => ({ d: line([[sat(u)[0], sat(u)[1] + 16], roof(u)]) })} />
            {[0, 1, 2].map((k) => <Live key={k} c={c} as="circle" r={2.4} fill={GREEN} f={(u) => { const f = (u * 20 + k / 3) % 1; const p = mixPt([sat(u)[0], sat(u)[1] + 16], roof(u), f); return { cx: r1(p[0]), cy: r1(p[1]), opacity: fade(Math.min(f, 1 - f) * 8) }; }} />)}
            <Live c={c} as="ellipse" fill="none" stroke={GREEN} strokeWidth={1.5} f={(u) => { const f = (u * 20) % 1; const [cx, cy] = roof(u); return { cx, cy, rx: r1(4 + f * 12), ry: r1(2 + f * 7), opacity: fade(0.9 * (1 - f)) }; }} />
          </Live>
          <Live c={c} f={(u) => ({ transform: put(sat(u), 1, 3 * Math.sin(u * Math.PI * 4)) })}>
            <Satellite />
          </Live>

          <Panel x={8} y={8} w={126} h={66} />
          <text x={20} y={28} fontSize={12} fill={LINE}>{t({ en: "Off the line", id: "Simpangan jalur" })}</text>
          <Say c={c} f={(u) => `${num(off(u), 0)} cm`} x={20} y={50} fontSize={18} fontWeight={600} fill="#FFFFFF" />
          <rect x={20} y={58} width={102} height={6} rx={3} fill="#FFFFFF" fillOpacity={0.15} />
          <Live c={c} as="rect" x={20} y={58} height={6} rx={3} f={(u) => ({ width: r1(clamp(off(u) / 28, 0.05) * 102), fill: off(u) > 8 ? DRY : MINT })} />
          <g fontSize={11.5} fill={LINE}>
            <path d="M300 272 h16" stroke={DRY} strokeWidth={3} strokeLinecap="round" /><text x={322} y={276}>{t({ en: "By hand", id: "Manual" })}</text>
            <path d="M300 290 h16" stroke={MINT} strokeWidth={3} strokeLinecap="round" /><text x={322} y={294}>Auto-steer</text>
          </g>
        </Real>
      )}
    </Scene>
  );
}

// ------------------------------------------------------------------ birds

const PADDY: Pt = [184, 92];
const [PW, PD] = [204, 138];
const POLE = at(PADDY, 112, 10);
const HEAD: Pt = [POLE[0], POLE[1] - 96];
const SPOTS: [number, number][] = [[38, 62], [96, 92], [122, 50], [160, 108], [52, 118], [180, 48]];
const landing = SPOTS.map(([x, y]) => at(PADDY, x, y, 21));
/** The sound reaches the nearest birds first. */
const FAR = SPOTS.map(([x, y]) => Math.hypot(x - 112, y - 10) / 130);
const ON = 0.575;
const comes = (i: number): [number, number] => [0.005 + i * 0.022, 0.15 + i * 0.022];
const flees = (i: number): [number, number] => { const a = ON + 0.02 + FAR[i] * 0.07; return [a, a + 0.15]; };
// Each bird breaks away from the pole in its own direction.
const AWAY: Pt[] = [[-60, 60], [30, -30], [446, 20], [450, 110], [-60, 150], [440, 60]];
const bend = (a: Pt, b: Pt, c: Pt, f: number): Pt => { const g = 1 - f; return [g * g * a[0] + 2 * g * f * b[0] + f * f * c[0], g * g * a[1] + 2 * g * f * b[1] + f * f * c[1]]; };
/** Short bursts of pecking with pauses between them. */
const peck = (u: number, i: number) => { const f = (u * 7 + i * 0.37) % 1; return f < 0.42 ? Math.abs(Math.sin((f / 0.42) * Math.PI * 3)) : 0; };
/** Small hops to the next ear of rice. */
const hopped = (u: number, i: number): Pt => { const f = (u * 6 + i * 0.29) % 2; const [go, back] = [ramp(f, 0.72, 0.84), ramp(f, 1.72, 1.84)]; return [(go - back) * (i % 2 ? 9 : -9), -7 * (Math.sin(go * Math.PI) + Math.sin(back * Math.PI))]; };
const birdAt = (u: number, i: number): { p: Pt; air: number; side: number } => {
  const home = landing[i];
  const [a, b] = comes(i);
  const [d, e] = flees(i);
  if (u < b) {
    const f = clamp((u - a) / (b - a));
    // Fast in, slow down, settle.
    const g = 1 - (1 - f) ** 2.2;
    return { p: bend([432, 26 + i * 12], [home[0] + 120, home[1] - 78 - i * 5], home, g), air: 1 - ramp(f, 0.9, 1), side: 1 };
  }
  const still = ramp(u, b, b + 0.01) * (1 - ramp(u, ON, ON + 0.01));
  const h = hopped(u, i);
  const spot: Pt = [home[0] + h[0] * still, home[1] + h[1] * still];
  if (u < d) return { p: [spot[0], spot[1] - 5 * pulse(u, d - 0.012, d - 0.006, d - 0.004, d)], air: 0, side: 1 };
  const f = clamp((u - d) / (e - d));
  const side = AWAY[i][0] > home[0] ? -1 : 1;
  return { p: bend(home, [home[0] - side * 18, home[1] - 74], AWAY[i], f ** 1.25), air: ramp(f, 0, 0.05), side };
};
const spotted = (u: number, i: number) => pulse(u, 0.33 + i * 0.035, 0.345 + i * 0.035, ON + 0.005, ON + 0.02);
/** Where the camera looks: it goes from bird to bird. */
const gaze = (u: number): Pt => { let p: Pt = at(PADDY, 190, 20, 18); SPOTS.forEach((_, i) => { p = mixPt(p, landing[i], ramp(u, 0.3 + i * 0.035, 0.33 + i * 0.035)); }); return p; };
const scanning = (u: number) => pulse(u, 0.27, 0.3, 0.55, 0.57);

function Bird({ c, i }: { c: Clock; i: number }) {
  const beat = (u: number) => {
    const { air } = birdAt(u, i);
    if (air < 0.05) return null;
    // Long glides on the way in, hard strokes while fleeing.
    const glide = u < 0.3 ? 0.35 + 0.65 * Math.max(0, Math.sin(u * 60 + i * 2)) : 1;
    return (Math.sin(u * (u < 0.3 ? 330 : 430) + i) * 13 * glide - 5 * (1 - glide)) * air;
  };
  const pose = (u: number) => {
    const { p, air, side } = birdAt(u, i);
    const q = birdAt(Math.min(1, u + 0.003), i).p;
    // Nose follows the flight path, and lifts just before landing.
    const climb = air > 0.05 && Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) > 0.3 ? clamp(Math.atan2(q[1] - p[1], Math.abs(q[0] - p[0]) + 0.5) * 57, -42, 30) : 0;
    const flare = 24 * pulse(u, comes(i)[1] - 0.03, comes(i)[1] - 0.012, comes(i)[1] - 0.008, comes(i)[1]);
    return `${put(p)} scale(${1.1 * side} 1.1) rotate(${r1(-climb * air + flare - (air < 0.05 ? 20 * peck(u, i) * (1 - ramp(u, ON - 0.01, ON)) : 0))})`;
  };
  return (
    <Live c={c} f={(u) => ({ transform: pose(u) })}><Munia c={c} beat={beat} /></Live>
  );
}

export function BirdScene() {
  const t = useT();
  const sound = (u: number) => pulse(u, ON, ON + 0.015, 0.82, 0.86);
  const lens: Pt = [HEAD[0] - 3, HEAD[1] - 1];
  const count = (u: number) => SPOTS.filter((_, i) => u > 0.345 + i * 0.035 && u < mix(...flees(i), 0.6)).length;
  return (
    <Scene
      seconds={18} still={0.53}
      label={{
        en: "Example: birds land on ripe rice, a camera on a pole recognises each of them, and an ultrasonic sound drives them away",
        id: "Contoh: burung hinggap di padi yang menguning, kamera di tiang mengenali setiap burung, lalu suara ultrasonik mengusirnya",
      }}
      steps={[
        [-0.02, 0.29, { en: "Birds land on the ripe rice", id: "Burung hinggap di padi yang menguning" }],
        [0.29, ON, { en: "The camera recognises each bird", id: "Kamera mengenali setiap burung" }],
        [ON, 1.02, { en: "Ultrasonic sound drives them off", id: "Suara ultrasonik mengusirnya" }],
      ]}
    >
      {(c, live, uid) => (
        <Real uid={uid}>
          <defs>
            <linearGradient id={`beam${uid}`} gradientUnits="userSpaceOnUse" x1={HEAD[0]} y1={HEAD[1]} x2={HEAD[0] - 30} y2={HEAD[1] + 130}><stop offset="0" stopColor={MINT} stopOpacity={0.55} /><stop offset="1" stopColor={MINT} stopOpacity={0.12} /></linearGradient>
          </defs>
          <Plot o={PADDY} w={PW} d={PD} top="#6B5A35" tones={["#4F4226", "#8A774A", "#7C8A3E"]} />
          <g transform={put(POLE)}><Pole h={96} w={4} /><g transform="translate(0 -52)"><Cabinet w={15} h={19} /></g><path d="M1 -76 q7 8 2 24" stroke="#101A1D" strokeWidth={1} fill="none" /></g>
          {/* A breeze runs over the field, and a stalk dips when a bird lands on it or leaves. */}
          {Array.from({ length: 7 }, (_, r) => Array.from({ length: 10 }, (_, k) => {
            const [wx, wy] = [12 + k * 20, 14 + r * 19];
            const [x, y] = at(PADDY, wx, wy);
            const near = SPOTS.findIndex(([a, b]) => Math.hypot(a - wx, b - wy) < 13);
            if (near >= 0) return (
              <g key={`${r}${k}`} transform={`translate(${x} ${y})`}>
                <Live c={c} f={(u) => { const ring = (s: number) => (u > s && u < s + 0.09 ? Math.exp(-(u - s) * 45) * Math.cos((u - s) * 300) : 0); return { transform: `rotate(${r1(16 * ring(comes(near)[1] - 0.004) - 14 * ring(flees(near)[0]) + 2 * Math.sin(u * Math.PI * 14 + k))})` }; }}><Grown kind="rice" p={[0, 0]} i={r * 10 + k} sway={false} /></Live>
              </g>
            );
            return <Grown key={`${r}${k}`} kind="rice" p={[x, y]} i={r * 10 + k} sway={live} />;
          }))}

          <Tufts o={PADDY} spots={fringe(PW, PD, 30, 9)} />

          {/* The view of the camera sweeps from bird to bird. */}
          <Live c={c} as="polygon" fill={`url(#beam${uid})`} f={(u) => { const g = gaze(u); const a = Math.atan2(g[1] - lens[1], g[0] - lens[0]); const [nx, ny] = [-Math.sin(a) * 27, Math.cos(a) * 27]; const q: Pt = [g[0] + Math.cos(a) * 16, g[1] + Math.sin(a) * 16]; return { points: poly([lens, [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]]), opacity: fade(scanning(u)) }; }} />

          {SPOTS.map((_, i) => <Bird key={i} c={c} i={i} />)}
          {landing.map((_, i) => (
            <Live key={i} c={c} f={(u) => ({ opacity: fade(spotted(u, i)), transform: put(birdAt(u, i).p, 1 + 0.7 * (1 - ramp(u, 0.33 + i * 0.035, 0.352 + i * 0.035))) })}>
              <path d="M-20 -6 V-13 H-13 M13 -13 H20 V-6 M20 4 V11 H13 M-13 11 H-20 V4" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
              <Live c={c} f={(u) => ({ opacity: fade(ramp(u, 0.35 + i * 0.035, 0.36 + i * 0.035)) })}><rect x={-20} y={-29} width={40} height={14} rx={4} fill="#FFFFFF" /><text y={-18.500} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={INK}>{t({ en: "bird", id: "burung" })}</text></Live>
            </Live>
          ))}

          {/* Sound leaves the speaker as growing rings. */}
          {[0, 1, 2, 3].map((k) => (
            <Live key={k} c={c} as="ellipse" cx={HEAD[0]} cy={HEAD[1] + 17} fill="none" stroke={GREEN} strokeWidth={2.4}
              f={(u) => { const f = ((u - ON) * 12 + 8 - k / 4) % 1; return { rx: r1(8 + f * 150), ry: r1(5 + f * 78), opacity: u - ON > (f - 0.02) / 12 ? fade(sound(u) * (1 - f) ** 1.3) : 0 }; }} />
          ))}
          {/* A few feathers come down after the birds are gone. */}
          {[1, 3, 4].map((i, k) => <Live key={i} c={c} as="path" d="M0 0 Q5 -5 12 -4 Q7 1 0 0 Z" fill="#CDB08A" f={(u) => { const f = ramp(u, flees(i)[0] + 0.02, flees(i)[0] + 0.24); const [x, y] = landing[i]; return { transform: put([x + 11 * Math.sin(f * 11 + k) - 6, y - 44 * (1 - f) + 8], 0.85, 28 * Math.cos(f * 11 + k)), opacity: fade(pulse(f, 0.01, 0.1, 0.86, 1)) }; }} />)}
          <g transform={put(HEAD)}>
            <BirdCam lens={<Live c={c} as="circle" cy={-1} r={1.9} fill={MINT} f={(u) => ({ cx: r1(-4 + scanning(u) * clamp((gaze(u)[0] - HEAD[0]) / 60, -1.500, 1.500)) })} />} turn={(shape) => <Live c={c} f={(u) => ({ transform: `rotate(${r1(scanning(u) * clamp((gaze(u)[0] - HEAD[0]) * -0.07, -12, 12))})` })}>{shape}</Live>} />
            <Live c={c} as="circle" cy={17} fill="#CFE0DC" f={(u) => ({ r: r1(2 + sound(u) * 1.2 * Math.abs(Math.sin(u * 150))) })} />
          </g>

          <Panel x={8} y={8} w={128} h={66} />
          <text x={20} y={28} fontSize={12} fill={LINE}>{t({ en: "Birds found", id: "Burung terdeteksi" })}</text>
          <Live c={c} f={(u) => { const k = (u - 0.345) / 0.035; const near = k >= 0 && k < 6 ? 1 - ramp(k % 1, 0, 0.5) : 0; return { transform: `translate(20 57) scale(${Math.round((1 + 0.22 * near) * 100) / 100})` }; }}><Say c={c} f={(u) => `${count(u)}`} x={0} y={0} fontSize={24} fontWeight={600} fill="#FFFFFF" /></Live>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.35, 0.37, 0.7, 0.73)) })}><Alert x={118} y={50} /></Live>
          <Live c={c} f={(u) => ({ opacity: fade(pulse(u, 0.8, 0.83, 0.97, 0.99)) })}><Tick x={118} y={50} /></Live>
        </Real>
      )}
    </Scene>
  );
}

// ------------------------------------------------------------------ fruit

const FRUIT = [
  { brix: 12.4, skin: "#8C6B3F", name: { en: "Unripe", id: "Mentah" } },
  { brix: 14.9, skin: "#82552F", name: { en: "Half ripe", id: "Setengah matang" } },
  { brix: 17.2, skin: "#744126", name: { en: "Ripe", id: "Matang" } },
  { brix: 19.1, skin: "#5F3120", name: { en: "Fully ripe", id: "Sangat matang" } },
];
const SPAN = 0.24;
const begin = (k: number) => 0.01 + k * SPAN;
const turnOf = (u: number) => clamp(Math.floor((u - 0.01) / SPAN), 0, 3);
const phase = (u: number, k = turnOf(u)) => (u - begin(k)) / SPAN;
const METER: Pt = [26, 112];
const TRAY = (k: number): Pt => [224 + k * 46, 58];
/** Centre of a fruit that rests on the lens. */
const ON_LENS: Pt = [METER[0] + F750_LENS[0], METER[1] + F750_LENS[1] - 24];
/** 1 while the fingers hold a fruit, 0 while they are open. */
const grip = (u: number) => { const q = phase(u); return Math.max(pulse(q, 0.06, 0.1, 0.25, 0.29), pulse(q, 0.75, 0.79, 0.95, 0.99)) * (1 - ramp(u, 0.965, 0.975)); };
/** A fruit rocks a little when it is put down. */
const settle = (q: number) => { const s = (a: number) => (q > a && q < a + 0.16 ? Math.exp(-(q - a) * 28) * Math.sin((q - a) * 90) : 0); return 9 * (s(0.25) - s(0.95)); };
const lift = (a: Pt, b: Pt, f: number, h: number): Pt => { const p = mixPt(a, b, f); return [p[0], p[1] - h * Math.sin(f * Math.PI)]; };
/** How far a fruit is on its way to the lens: 0 in the tray, 1 on the lens. */
const carried = (u: number, k: number) => pulse(phase(u, k), 0.1, 0.25, 0.8, 0.95);
const fruitAt = (u: number, k: number) => lift(TRAY(k), ON_LENS, carried(u, k), 16);
const handAt = (u: number): Pt => {
  const k = turnOf(u);
  const q = phase(u);
  const from: Pt = k ? TRAY(k - 1) : [300, 14];
  const reach = lift(from, TRAY(k), ramp(q, 0, 0.09), 10);
  const [x, y] = q < 0.09 ? reach : fruitAt(u, k);
  // The hand lets go and waits above while the meter reads.
  const away = pulse(q, 0.25, 0.32, 0.7, 0.78);
  const end = ramp(u, 0.975, 1);
  return [mix(x + 34 * away, 300, end), mix(y - 30 - 20 * away, -16, end)];
};
const light = (u: number) => pulse(phase(u), 0.33, 0.37, 0.58, 0.63);
/** The number runs up to its value as the model finishes. */
const found = (u: number) => FRUIT[turnOf(u)].brix * (1 - (1 - clamp((phase(u) - 0.62) / 0.07)) ** 3);
const known = (u: number) => phase(u) > 0.62 && u < 0.975;
/** Example spectrum: sweeter fruit reflects less around its two dips. */
const reflect = (k: number, x: number) => 0.28 + 0.5 * ramp(x, 0.12, 0.42) - (0.12 + k * 0.06) * Math.exp(-(((x - 0.62) / 0.07) ** 2)) - (0.1 + k * 0.045) * Math.exp(-(((x - 0.86) / 0.08) ** 2));
const spectrum = (k: number, f: number) => line(Array.from({ length: Math.max(2, 41) }, (_, i): Pt => { const x = (i / 40) * f; return [212 + x * 166, 224 - reflect(k, x) * 82]; }));

export function FruitScene() {
  const t = useT();
  const num = useNumber();
  return (
    <Scene
      seconds={28} still={0.67}
      label={{
        en: "Example: whole salak fruits are placed one by one on the lens of an F-750 produce quality meter. Light enters the fruit, part of it returns to the lens, and the meter shows a sugar content from 12.4 to 19.1 degrees Brix",
        id: "Contoh: buah salak utuh diletakkan satu per satu di atas lensa F-750 produce quality meter. Cahaya masuk ke buah, sebagian kembali ke lensa, lalu alat menampilkan kadar gula dari 12,4 sampai 19,1 derajat Brix",
      }}
      steps={FRUIT.flatMap((_, k) => {
        const a = begin(k) - (k ? 0 : 0.03);
        return [
          [a, begin(k) + SPAN * 0.31, { en: "Place the whole fruit on the lens", id: "Buah utuh diletakkan di atas lensa" }],
          [begin(k) + SPAN * 0.31, begin(k) + SPAN * 0.62, { en: "Light goes in and comes back", id: "Cahaya masuk ke buah lalu kembali" }],
          [begin(k) + SPAN * 0.62, k === 3 ? 1.02 : begin(k + 1), { en: "The model estimates the sugar", id: "Model memperkirakan kadar gula" }],
        ] as [number, number, { en: string; id: string }][];
      })}
    >
      {(c, _, uid) => (
        <Real uid={uid}>
          <defs><radialGradient id={`glow${uid}`} cx="0.5" cy="1" r="0.95"><stop offset="0" stopColor="#FFF0B0" /><stop offset="0.45" stopColor="#F7A04B" stopOpacity={0.75} /><stop offset="1" stopColor="#F0703A" stopOpacity={0} /></radialGradient></defs>
          {/* Bench for the meter and a tray for the samples. */}
          <Shelf x={-2} y={276} w={194} /><Shelf x={194} y={74} w={198} t={7} />
          {FRUIT.map((q, k) => <Live key={q.brix} c={c} as="ellipse" cx={TRAY(k)[0]} cy={79} fill="#4A3520" f={(u) => { const f = 1 - ramp(carried(u, k), 0, 0.25); return { rx: r1(10 + 7 * f), ry: r1(2 + 2 * f), opacity: fade(0.5 * f) }; }} />)}

          <g transform={put(METER)}>
            <F750 screen={
              <>
                <text x={4} y={9} fontSize={6.500} fontWeight={500} fill="#33413F">{t({ en: "Salak, whole", id: "Salak utuh" })}</text>
                <Live c={c} f={(u) => ({ opacity: known(u) ? 1 : 0 })}><Say c={c} f={(u) => num(found(u), 1)} x={4} y={28} fontSize={17} fontWeight={600} fill="#14201F" /><text x={58} y={28} textAnchor="end" fontSize={7} fontWeight={600} fill="#33413F">°Brix</text></Live>
                <Live c={c} f={(u) => ({ opacity: light(u) > 0.02 && !known(u) ? 1 : 0 })}><text x={4} y={22} fontSize={8} fontWeight={600} fill="#14201F">{t({ en: "Scanning", id: "Memindai" })}</text></Live>
                <Live c={c} f={(u) => ({ opacity: light(u) < 0.02 && !known(u) ? 1 : 0 })}><text x={4} y={22} fontSize={8} fontWeight={600} fill="#14201F">{t({ en: "Ready", id: "Siap" })}</text></Live>
                <rect x={4} y={32} width={54} height={3} rx={1.500} fill="#33413F" fillOpacity={0.2} /><Live c={c} as="rect" x={4} y={32} height={3} rx={1.500} fill="#1E8C7C" f={(u) => ({ width: r1(54 * ramp(phase(u), 0.34, 0.62)) })} />
              </>
            } />
          </g>

          {/* Light from the lens fills the fruit from below, and part of it returns. */}
          {FRUIT.map((q, k) => (
            <Live key={q.brix} c={c} f={(u) => { const [x, y] = fruitAt(u, k); const s = mix(0.72, 0.95, carried(u, k)); const tilt = -7 * Math.sin(carried(u, k) * Math.PI) + (turnOf(u) === k || phase(u, k) < 1.2 ? settle(phase(u, k)) : 0); return { transform: `translate(${r1(x)} ${r1(y + 28 * s)}) rotate(${r1(tilt)}) translate(0 ${r1(-28 * s)}) scale(${Math.round(s * 1000) / 1000})` }; }}>
              <RealSalak skin={q.skin} />
              <Live c={c} as="path" d={SALAK} fill={`url(#glow${uid})`} f={(u) => ({ opacity: turnOf(u) === k ? fade(light(u) * (0.86 + 0.14 * Math.sin(u * 240))) : 0 })} />
            </Live>
          ))}
          {/* Each ray goes up into the flesh, scatters and turns green on its way back to the lens. */}
          {Array.from({ length: 14 }, (_, i) => {
            const a = ((i * 5) % 14 - 6.5) * 0.15;
            const way = (f: number): Pt => { const s = Math.sin(f * Math.PI); return [ON_LENS[0] + s * (Math.sin(a) * (22 - (i % 4) * 4)) + Math.sin(f * Math.PI * 2) * 2.5 * (i % 2 ? 1 : -1), ON_LENS[1] + 25 - s * (22 + (i % 4) * 8)]; };
            return <Live key={i} c={c} as="path" fill="none" strokeWidth={2} strokeLinecap="round" stroke={i % 2 ? GREEN : "#FFF3B8"} f={(u) => { const f = (u * 46 + i / 14) % 1; const on = i % 2 ? ramp(f, 0.42, 0.55) * (1 - ramp(f, 0.9, 1)) : ramp(f, 0, 0.1) * (1 - ramp(f, 0.45, 0.58)); return { d: line([0, 0.03, 0.06, 0.09].map((q) => way(clamp(f - q)))), opacity: fade(light(u) * on) }; }} />;
          })}
          {FRUIT.map((q, k) => (
            <Live key={q.brix} c={c} f={(u) => { const f = ramp(phase(u, k), 0.93, 1); return { opacity: fade(f * (1 - ramp(u, 0.975, 0.99))), transform: put([TRAY(k)[0], 99 + 6 * (1 - f)]) }; }}>
              <rect x={-21} y={-8} width={42} height={16} rx={8} fill="#FFFFFF" /><text y={3.800} textAnchor="middle" fontSize={10.500} fontWeight={600} fill={INK}>{num(q.brix, 1)}</text>
            </Live>
          ))}
          <Live c={c} f={(u) => { const p = handAt(u); const q = handAt(Math.min(1, u + 0.002)); return { transform: put(p, 1, clamp((q[0] - p[0]) * 1.6, -11, 11)) }; }}>
            {/* Thumb and fingers open before they let go. */}
            {([["middle", 8], ["index", -18]] as const).map(([name, open]) => <Live key={name} c={c} f={(u) => ({ transform: `rotate(${r1(open * (1 - grip(u)))} 14 -15)` })}><Finger name={name} far={name === "middle"} /></Live>)}
            <Live c={c} f={(u) => ({ transform: `rotate(${r1(20 * (1 - grip(u)))} 13 -17)` })}><Finger name="thumb" /></Live>
            <Forearm />
          </Live>

          <Panel x={198} y={118} w={194} h={124} />
          <text x={212} y={137} fontSize={12} fontWeight={500} fill="#FFFFFF">{t({ en: "Light that comes back", id: "Cahaya yang kembali" })}</text>
          <path d="M212 224 H378" stroke={LINE} strokeOpacity={0.4} /><text x={378} y={236} textAnchor="end" fontSize={10.500} fill={LINE}>{t({ en: "Wavelength", id: "Panjang gelombang" })}</text>
          {/* Spectra already taken stay visible, so the four fruits can be compared. */}
          {FRUIT.map((q, k) => <Live key={q.brix} c={c} as="path" fill="none" stroke={MINT} strokeWidth={2.800} strokeLinejoin="round" strokeLinecap="round" f={(u) => ({ d: spectrum(k, clamp((phase(u, k) - 0.34) / 0.28)), opacity: phase(u, k) > 0.34 ? fade((turnOf(u) === k ? 1 : 0.28) * (1 - ramp(u, 0.975, 0.99))) : 0 })} />)}
          {/* The point being measured right now. */}
          <Live c={c} as="circle" r={4} fill="#FFFFFF" stroke={MINT} strokeWidth={2} f={(u) => { const f = clamp((phase(u) - 0.34) / 0.28); return { cx: r1(212 + f * 166), cy: r1(224 - reflect(turnOf(u), f) * 82), opacity: fade(pulse(phase(u), 0.34, 0.36, 0.6, 0.64)) }; }} />
          <Panel x={198} y={252} w={194} h={46} />
          <Live c={c} f={(u) => ({ opacity: known(u) ? 1 : 0 })}><Say c={c} f={(u) => `${num(found(u), 1)} °Brix`} x={212} y={272} fontSize={15} fontWeight={600} fill={GREEN} /><Say c={c} f={(u) => t(FRUIT[turnOf(u)].name)} x={212} y={288} fontSize={11.500} fill="#FFFFFF" /></Live>
          <Live c={c} f={(u) => ({ opacity: known(u) ? 0 : 1 })}><text x={212} y={280} fontSize={12} fill={LINE}>{t({ en: "Sugar content", id: "Kadar gula" })}</text></Live>
          <Tick x={320} y={275} r={6.500} /><text x={331} y={279} fontSize={11.500} fill={LINE}>{t({ en: "Not cut", id: "Tetap utuh" })}</text>
        </Real>
      )}
    </Scene>
  );
}
