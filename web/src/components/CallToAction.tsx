import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  MotionConfig,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { ArrowRight, ArrowUpRight, FlaskConical, Sprout, Users } from "lucide-react";
import { accent, body, display } from "../lib/fonts";
import CtaFieldScene, { type SceneFocus } from "./CtaFieldScene";
import { MaskLine } from "./NoteParts";
import { useT, type Bi } from "../lib/i18n";

// Closing call to action: a dark card with the invitation on the left and a
// living farm on the right (CtaFieldScene) that plays "sense. analyze. grow."
// as one continuous story. The scene leans with the pointer, hovering one of
// the three ways to work with us lights its part, and hovering the main button
// sends a growth wave through the field.

const GREEN = "#80ED99";
const EASE = [0.16, 1, 0.3, 1] as const;

const PATHS: { key: Exclude<SceneFocus, null>; icon: typeof Sprout; label: Bi; to: string; hash?: string }[] = [
  { key: "research", icon: FlaskConical, label: { en: "Partner on research", id: "Bermitra dalam riset" }, to: "/research" },
  { key: "pilot", icon: Sprout, label: { en: "Pilot on your fields", id: "Uji coba di lahan Anda" }, to: "/contact-us", hash: "inquiry" },
  { key: "team", icon: Users, label: { en: "Join the team", id: "Bergabung dengan tim" }, to: "/team" },
];

export default function CallToAction() {
  const [focus, setFocus] = useState<SceneFocus>(null);
  const boostRef = useRef(false);
  const t = useT();
  // Pointer position over the card, -1..1 on each axis, eased.
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 80, damping: 18 });
  const my = useSpring(rawY, { stiffness: 80, damping: 18 });

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    rawX.set(((e.clientX - r.left) / r.width - 0.5) * 2);
    rawY.set(((e.clientY - r.top) / r.height - 0.5) * 2);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section id="contact" className="relative">
        <div className="max-w-[1360px] mx-auto px-6 md:px-12 py-16 md:py-24">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.8, ease: EASE }}
            onPointerMove={onMove}
            onPointerLeave={() => {
              rawX.set(0);
              rawY.set(0);
            }}
            data-header-theme="dark"
            className="relative grid grid-cols-1 items-center gap-10 overflow-clip rounded-[32px] bg-[#08313A] px-6 py-14 md:px-14 md:py-16 lg:grid-cols-[1.04fr_1fr] lg:gap-4"
          >
            {/* Soft drifting light in the card. */}
            <div className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full bg-[#14919B]/30 blur-3xl animate-wash-a" />
            <div className="pointer-events-none absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full bg-[#45DFB1]/20 blur-3xl animate-wash-b" />

            <div className="relative flex flex-col gap-6">
              <motion.h2
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, amount: 0.5 }}
                className="text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-5xl md:text-[58px]"
                style={display}
              >
                <MaskLine delay={0.1}>
                  {t({ en: "Let's grow the future", id: "Mari tumbuhkan masa depan" })}
                </MaskLine>
                <MaskLine delay={0.22}>
                  {t({ en: "of farming", id: "pertanian" })}{" "}
                  <span style={{ ...accent, color: GREEN }}>{t({ en: "together.", id: "bersama." })}</span>
                </MaskLine>
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ delay: 0.35, duration: 0.6, ease: "easeOut" }}
                className="max-w-[520px] text-base leading-relaxed text-white/75 md:text-lg"
                style={body}
              >
                {t({
                  en: "Partner with our researchers, pilot smartagri on your fields, or join the team building data-driven agriculture.",
                  id: "Bermitra dengan peneliti kami, uji coba smartagri di lahan Anda, atau bergabung dengan tim yang membangun pertanian berbasis data.",
                })}
              </motion.p>

              {/* Three ways in; hovering one lights its part of the scene. */}
              <motion.ul
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ delay: 0.45, duration: 0.6, ease: "easeOut" }}
                className="flex flex-wrap gap-2"
              >
                {PATHS.map((p) => (
                  <li key={p.key}>
                    <Link
                      to={p.to}
                      hash={p.hash}
                      onMouseEnter={() => setFocus(p.key)}
                      onMouseLeave={() => setFocus(null)}
                      onFocus={() => setFocus(p.key)}
                      onBlur={() => setFocus(null)}
                      className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/85 transition-colors hover:border-[#45DFB1]/60 hover:bg-[#45DFB1]/10 hover:text-white"
                      style={body}
                    >
                      <p.icon className="h-4 w-4 text-[#45DFB1]" />
                      {t(p.label)}
                      <ArrowUpRight className="h-3.5 w-3.5 text-white/50 transition-[rotate,color] duration-300 group-hover:rotate-45 group-hover:text-[#45DFB1]" />
                    </Link>
                  </li>
                ))}
              </motion.ul>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ delay: 0.55, duration: 0.6, ease: "easeOut" }}
                className="mt-2 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8"
              >
                <Link
                  to="/contact-us"
                  hash="inquiry"
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") boostRef.current = true;
                  }}
                  className="group inline-flex h-12 items-center gap-3 rounded-lg bg-[#45DFB1] px-6 text-sm font-medium uppercase tracking-[0.08em] text-[#0B2A22] shadow-lg transition-colors hover:bg-[#80ED99] md:h-14 md:px-7 md:text-[15px]"
                  style={body}
                >
                  {t({ en: "Start a project", id: "Mulai proyek" })}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/about-us"
                  className="group inline-flex items-center gap-2 border-b border-white/40 pb-1.5 text-sm font-medium uppercase tracking-[0.08em] text-white transition-colors hover:border-[#45DFB1] md:text-[15px]"
                  style={body}
                >
                  {t({ en: "Explore partnerships", id: "Jelajahi kemitraan" })}
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: 0.2, duration: 0.9, ease: EASE }}
              className="relative mx-auto w-full max-w-[660px] lg:-mr-10"
            >
              <CtaFieldScene focus={focus} mx={mx} my={my} boostRef={boostRef} />
            </motion.div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
