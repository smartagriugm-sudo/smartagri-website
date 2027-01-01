import { useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { MotionConfig, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { accent, body, display } from "../lib/fonts";
import { TECHNOLOGIES, technologiesFor, type Technology } from "../lib/technology";
import { headLang, useLang, useT } from "../lib/i18n";
import SiteHeader from "../components/SiteHeader";
import Footer from "../components/Footer";
import AmbientWash from "../components/AmbientWash";
import CallToAction from "../components/CallToAction";
import { MaskLine } from "../components/NoteParts";
import TechnologyExplorer from "../components/TechnologyExplorer";
import TechnologyFlow from "../components/TechnologyFlow";

export const Route = createFileRoute("/technology")({
  component: TechnologyPage,
  head: ({ matches }) => {
    const l = headLang(matches);
    return {
      meta: [
        { title: l === "id" ? "Teknologi | smartagri" : "Technology | smartagri" },
        {
          name: "description",
          content:
            l === "id"
              ? "Jelajahi teknologi inti di balik smartagri: dari jaringan sensor IoT dan platform UAV hingga machine learning dan sistem pendukung keputusan, serta keterkaitan di antara semuanya."
              : "Explore the core technologies behind smartagri: from IoT sensor networks and UAV platforms to machine learning and decision support, and how they interconnect.",
        },
      ],
    };
  },
});

// The technology stack as an interactive map with a moving picture of the
// chosen technology at work (components/TechnologyExplorer.tsx), then all of
// them as one flow from measuring to acting (components/TechnologyFlow.tsx),
// then the landing CTA.

function TechnologyPage() {
  const t = useT();
  const techs = technologiesFor(useLang());
  // Keep the id, so the panel follows a language switch.
  const [activeId, setActiveId] = useState<string>(TECHNOLOGIES[0].id);
  const active = techs.find((x) => x.id === activeId) ?? techs[0];
  const setActive = (x: Technology) => setActiveId(x.id);
  const explorer = useRef<HTMLDivElement>(null);

  const pick = (x: Technology) => {
    setActive(x);
    const el = explorer.current;
    if (el)
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - 100,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  };

  return (
    <MotionConfig reducedMotion="user">
      <main>
        <SiteHeader />
        <div className="relative overflow-clip bg-white">
          <AmbientWash count={5} />
          <div className="relative">
            {/* Masthead */}
            <section className="mx-auto max-w-[1360px] px-6 pt-12 md:px-12 md:pt-20">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <motion.h1
                  initial="hidden"
                  animate="show"
                  className="text-[44px] font-semibold leading-[1.0] tracking-[-0.04em] text-neutral-900 sm:text-6xl md:text-[80px]"
                  style={display}
                >
                  <MaskLine delay={0}>{t({ en: "Explore our", id: "Jelajahi" })}</MaskLine>
                  <MaskLine delay={0.12}>
                    <span style={accent}>{t({ en: "core technologies.", id: "teknologi inti kami." })}</span>
                  </MaskLine>
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.6, ease: "easeOut" }}
                  className="max-w-[460px] text-base leading-relaxed text-neutral-600 md:text-lg"
                  style={body}
                >
                  {t({
                    en: `${TECHNOLOGIES.length} technologies in two rings: field sensing and actuation on the outside, data and intelligence at the core. Choose one to watch it at work and see what it connects to.`,
                    id: `${TECHNOLOGIES.length} teknologi dalam dua lingkaran: penginderaan dan aktuasi lapangan di luar, data dan kecerdasan di inti. Pilih salah satu untuk melihat cara kerjanya dan keterkaitannya.`,
                  })}
                </motion.p>
              </div>
            </section>

            {/* Explorer: map, moving picture and details */}
            <section
              ref={explorer}
              className="mx-auto max-w-[1360px] px-6 pb-20 pt-12 md:px-12 md:pb-28 md:pt-14"
            >
              <TechnologyExplorer active={active} onSelect={setActive} onJump={pick} />
            </section>

            {/* The whole stack, from measuring to acting. */}
            <section className="border-t border-[#0B6477]/10 bg-[#F3F7F6]/70">
              <div className="mx-auto max-w-[1360px] px-6 py-20 md:px-12 md:py-28">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <motion.h2
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.6 }}
                    className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-neutral-900 md:text-5xl"
                    style={display}
                  >
                    <MaskLine delay={0}>{t({ en: "The full", id: "Seluruh" })}</MaskLine>
                    <MaskLine delay={0.1}>
                      <span style={accent}>{t({ en: "stack.", id: "teknologi kami." })}</span>
                    </MaskLine>
                  </motion.h2>
                  <p
                    className="max-w-[440px] text-base leading-relaxed text-neutral-500 md:text-lg"
                    style={body}
                  >
                    {t({
                      en: "No technology works alone. Pick a question from the field and follow it from the first reading to the action.",
                      id: "Tidak ada teknologi yang bekerja sendiri. Pilih satu pertanyaan dari lapangan dan ikuti jalannya dari pengukuran sampai tindakan.",
                    })}
                  </p>
                </div>

                <TechnologyFlow onPick={pick} />

                <div className="mt-12">
                  <Link
                    to="/research"
                    className="group inline-flex items-center gap-2 border-b border-[#0B6477]/30 pb-1.5 text-sm font-medium uppercase tracking-[0.08em] text-[#0B6477] transition-colors hover:border-[#0B6477]"
                    style={body}
                  >
                    {t({ en: "See where they are used", id: "Lihat penerapannya" })}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            </section>

            <CallToAction />
          </div>
        </div>
        <Footer />
      </main>
    </MotionConfig>
  );
}
