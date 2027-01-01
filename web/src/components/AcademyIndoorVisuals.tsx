import { motion, useTransform } from "framer-motion";
import { body } from "../lib/fonts";
import { useLang, useT } from "../lib/i18n";
import { DRY, GREEN, LINE, MINT, r1, ramp, useClock, useLive } from "./academy-art";
import { mix, stride } from "./academy-scene";
import Greenhouse, { inside, YARD } from "./AcademyGreenhouse";
import { fringe, Plot, Real, RealSun, Tufts } from "./field-real";
import { Grower, OVERALL, Salad, SaladStock } from "./indoor-real";
import { EASE } from "./NoteParts";
import { Live, put } from "./research-scene";
import { RealArm } from "./water-real";


// One moving picture per module of the indoor farming syllabus. A clock drives
// each one, so what moves and what is read off always agree. Example values.

// ------------------------------------------------------------------ climate

// A dry-season day in a greenhouse, 06:00 to 18:00. VPD follows from
// temperature and humidity; misting starts when the air becomes too dry.
const HOURS = 12;
const TARGET: [number, number] = [0.8, 1.4];
const climate = (u: number, cooled: boolean) => {
  const sun = Math.sin(Math.PI * u);
  const h = 6 + u * HOURS;
  const mist = cooled ? ramp(h, 8.5, 9.6) * (1 - ramp(h, 14.4, 15.5)) : 0;
  const temp = 22 + 10 * sun - 4 * mist;
  const rh = 90 - 38 * sun + 16 * mist;
  return { temp, rh, mist, vpd: 0.6108 * Math.exp((17.27 * temp) / (temp + 237.3)) * (1 - rh / 100) };
};
const DAY_X = (u: number) => 44 + u * 318;
const DAY_Y = (v: number) => 294 - v * 40;
const curve = (cooled: boolean) =>
  `M${Array.from({ length: 61 }, (_, i) => `${r1(DAY_X(i / 60))} ${r1(DAY_Y(climate(i / 60, cooled).vpd))}`).join(" L")}`;
const FREE_DAY = curve(false);
const COOLED_DAY = curve(true);

/** The grower walks to the sensor, reads it at the start and the end of the misting, and walks back. */
const rounds = (u: number) => mix(mix(136, 92, ramp(u, 0.06, 0.2)), 136, ramp(u, 0.82, 0.96));

export function ClimateVisual() {
  const t = useT();
  const lang = useLang();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 12, 0.5);
  const num = (v: number, d: number) => (lang === "id" ? v.toFixed(d).replace(".", ",") : v.toFixed(d));
  const temp = useTransform(clock, (u) => `${num(climate(u, true).temp, 0)} °C`);
  const rh = useTransform(clock, (u) => `${num(climate(u, true).rh, 0)}%`);
  const vpd = useTransform(clock, (u) => `${num(climate(u, true).vpd, 2)} kPa`);
  const mist = useTransform(clock, (u) => climate(u, true).mist);
  const cx = useTransform(clock, DAY_X);
  const cy = useTransform(clock, (u) => DAY_Y(climate(u, true).vpd));
  const sunX = useTransform(clock, (u) => 168 + u * 100);
  const sunY = useTransform(clock, (u) => 60 - Math.sin(Math.PI * u) * 36);
  const sun = useTransform(clock, (u) => Math.sin(Math.PI * u));
  const sunGlow = useTransform(sun, (v) => ramp(v, 0, 0.3));
  return (
    <svg ref={ref} viewBox="0 0 400 330" className="w-full" role="img" style={body} aria-label={t({
      en: "Example day in a greenhouse: the air becomes too dry around midday, and misting brings vapour pressure deficit back into the target range",
      id: "Contoh satu hari di greenhouse: udara terlalu kering menjelang siang, lalu pengabutan mengembalikan vapour pressure deficit ke rentang target",
    })}>
      <Real uid={uid}>
      <SaladStock uid={uid} />
      <motion.g style={{ x: sunX, y: sunY, opacity: sunGlow }}><RealSun /></motion.g>
      <Greenhouse mist={mist} live={live} uid={uid}
        yard={<><Plot o={YARD.at} w={YARD.w} d={YARD.d} h={7} top="#6F8A48" tones={["#52702F", "#90AE5A", "#B0C77A", "#435C29"]} /><Tufts o={YARD.at} spots={fringe(YARD.w, YARD.d, 34, 41)} /></>}
        plant={(p, i) => <Salad uid={uid} p={p} s={0.56} i={i} />}
        aisle={
          <Live c={clock} f={(u) => ({ transform: put(inside(rounds(u), 46), 0.46) })}>
            <Grower c={clock} swing={stride((u) => rounds(u) * 2)}>
              <path d="M1 -22 L2.500 -29 H13 L11.500 -22 Z" fill="#14252B" stroke="#DDE8E4" strokeWidth={0.7} /><path d="M3 -23.300 L4 -27.700 H11.500 L10.500 -23.300 Z" fill={MINT} />
              <RealArm c={clock} from={() => [-6, -32]} to={() => [1, -24]} bend={1} shirt={OVERALL} /><RealArm c={clock} from={() => [6, -32]} to={() => [11, -22]} bend={-1} shirt={OVERALL} />
            </Grower>
          </Live>
        } />
      </Real>

      {/* Readings from the same model as the curve. */}
      {[
        { y: 12, name: t({ en: "Temperature", id: "Suhu" }), value: temp },
        { y: 54, name: t({ en: "Humidity", id: "Kelembapan" }), value: rh },
      ].map((x) => (
        <g key={x.name}>
          <rect x={296} y={x.y} width={96} height={37} rx={10} fill="#0F5563" stroke={LINE} strokeOpacity={0.22} />
          <text x={306} y={x.y + 15} fontSize={11.5} fill={LINE}>{x.name}</text>
          <motion.text x={306} y={x.y + 31} fontSize={14.5} fontWeight={600} fill="#FFFFFF">{x.value}</motion.text>
        </g>
      ))}
      <rect x={296} y={96} width={96} height={42} rx={10} fill={MINT} />
      <text x={306} y={112} fontSize={11.5} fontWeight={500} fill="#0B2A22">VPD</text>
      <motion.text x={306} y={130} fontSize={16} fontWeight={600} fill="#0B2A22">{vpd}</motion.text>

      {/* The day as a VPD curve. */}
      <rect x={8} y={182} width={384} height={140} rx={16} fill="#0C424E" stroke={LINE} strokeOpacity={0.18} />
      <rect x={DAY_X(0)} y={DAY_Y(TARGET[1])} width={318} height={DAY_Y(TARGET[0]) - DAY_Y(TARGET[1])} fill={MINT} fillOpacity={0.24} />
      <text x={DAY_X(0.5)} y={DAY_Y(0.4)} textAnchor="middle" fontSize={12} fill={GREEN}>{t({ en: "Example target", id: "Contoh target" })}</text>
      {[0, 1, 2].map((v) => (
        <g key={v}>
          <line x1={DAY_X(0)} x2={DAY_X(1)} y1={DAY_Y(v)} y2={DAY_Y(v)} stroke={LINE} strokeOpacity={v ? 0.12 : 0.4} />
          <text x={36} y={DAY_Y(v) + 4} textAnchor="end" fontSize={11.5} fill={LINE}>{v}</text>
        </g>
      ))}
      {["06", "09", "12", "15", "18"].map((x, i) => (
        <text key={x} x={DAY_X(i / 4)} y={311} textAnchor="middle" fontSize={11.5} fill={LINE}>{x}.00</text>
      ))}
      <path d={FREE_DAY} fill="none" stroke={DRY} strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" />
      <text x={DAY_X(0.68)} y={DAY_Y(2.12)} fontSize={12} fill={DRY}>{t({ en: "Without misting", id: "Tanpa pengabutan" })}</text>
      <motion.path d={COOLED_DAY} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.2, duration: 1.4, ease: EASE }} />
      <motion.circle cx={cx} cy={cy} r={6.5} fill={GREEN} stroke="#FFFFFF" strokeWidth={2.2} />
    </svg>
  );
}
