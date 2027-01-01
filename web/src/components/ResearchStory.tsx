import { useState, type JSX } from "react";
import { motion } from "framer-motion";
import { Check, Pause, Play } from "lucide-react";
import { accent, body, display } from "../lib/fonts";
import { useLang, useT } from "../lib/i18n";
import type { ResearchArea } from "../lib/research";
import { RESEARCH_STORY } from "../lib/research-story";
import { PausedContext } from "./academy-art";
import { DecisionVisual, ImageryVisual, SoilVisual } from "./AcademyEstateVisuals";
import { ControlVisual } from "./AcademyFieldVisuals";
import { ClimateVisual } from "./AcademyIndoorVisuals";
import { TraceVisual } from "./AcademyInformaticsVisuals";
import { OperationVisual } from "./AcademyIrrigationVisuals";
import { CountVisual, IndexVisual } from "./AcademyUavVisuals";
import { EASE, MaskLine } from "./NoteParts";
import { FertilizerScene } from "./ResearchEstateScenes";
import { BirdScene, FruitScene, TractorScene } from "./ResearchFieldScenes";
import { AeroponicScene, PlantSignalScene, TipburnScene } from "./ResearchIndoorScenes";
import { AirScene, CooperativeScene, KnowledgeScene } from "./ResearchInformaticsScenes";
import { ForecastScene, GateScene, OperatorScene } from "./ResearchIrrigationScenes";
import { PlotScene, ZoningScene } from "./ResearchUavScenes";

// "What we do" on a research page: every capability as a moving picture with a
// plain explanation and the work behind it.

/** One scene per capability, in the order of lib/research.ts. */
const SCENES: Record<string, (() => JSX.Element)[]> = {
  "open-field-technology": [ControlVisual, TractorScene, BirdScene, FruitScene],
  "irrigation-modernization": [OperationVisual, ForecastScene, GateScene, OperatorScene],
  "smart-estate-technology": [DecisionVisual, SoilVisual, FertilizerScene, ImageryVisual],
  "smart-uav-technology": [CountVisual, IndexVisual, PlotScene, ZoningScene],
  "indoor-farming-technology": [ClimateVisual, AeroponicScene, PlantSignalScene, TipburnScene],
  "agro-informatics": [CooperativeScene, KnowledgeScene, TraceVisual, AirScene],
};

export default function ResearchStory({ area }: { area: ResearchArea }) {
  const t = useT();
  const lang = useLang();
  const [paused, setPaused] = useState(false);
  const scenes = SCENES[area.slug] ?? [];
  const story = RESEARCH_STORY[area.slug] ?? [];

  return (
    <PausedContext.Provider value={paused}>
      <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <motion.h2
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.6 }}
          className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-neutral-900 md:text-5xl"
          style={display}
        >
          <MaskLine delay={0}>{lang === "id" ? "Riset kami di bidang" : "Our work in"}</MaskLine>
          <MaskLine delay={0.1}>
            <span style={accent}>{lang === "id" ? area.label : area.label.toLowerCase()}.</span>
          </MaskLine>
        </motion.h2>
        <div className="flex max-w-[460px] flex-col items-start gap-4">
          <p className="text-base leading-relaxed text-neutral-600 md:text-lg" style={body}>
            {t({
              en: "Four moving pictures show how it works. The numbers inside them are examples; results from our studies are written below each one.",
              id: "Empat ilustrasi bergerak menunjukkan cara kerjanya. Angka di dalamnya hanya contoh; hasil riset kami tertulis di bawah tiap ilustrasi.",
            })}
          </p>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex min-h-11 items-center gap-2.5 rounded-lg border border-[#0B6477]/20 bg-white px-4 text-[15px] font-medium text-[#0B6477] transition-colors hover:border-[#14919B] hover:bg-[#45DFB1]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14919B] motion-reduce:hidden"
            style={body}
          >
            {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
            {paused ? t({ en: "Play animations", id: "Putar animasi" }) : t({ en: "Pause animations", id: "Jeda animasi" })}
          </button>
        </div>
      </div>

      <ul data-paused={paused} className="mt-12 grid gap-6 lg:grid-cols-2 lg:gap-8">
        {area.capabilities.map((title, i) => {
          const Picture = scenes[i];
          const step = story[i];
          return (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ delay: (i % 2) * 0.08, duration: 0.6, ease: EASE }}
              className="flex flex-col overflow-clip rounded-[28px] border border-[#0B6477]/12 bg-white shadow-[0_30px_80px_-56px_rgba(8,49,58,0.5)]"
            >
              {Picture && (
                <div data-header-theme="dark" className="relative bg-[#08313A] p-4 sm:p-7">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(20,145,155,0.35),transparent_60%)]" />
                  <div className="relative overflow-hidden rounded-2xl">
                    <Picture />
                  </div>
                </div>
              )}
              <div className="flex flex-1 flex-col p-6 md:p-8">
                <h3 className="text-[22px] font-medium leading-snug tracking-[-0.02em] text-neutral-900 md:text-2xl" style={display}>
                  {title}
                </h3>
                {step && (
                  <>
                    <p className="mb-6 mt-3 text-base leading-relaxed text-neutral-600" style={body}>
                      {t(step.how)}
                    </p>
                    <p className="mt-auto flex gap-3 border-t border-[#0B6477]/12 pt-5 text-[15px] font-medium leading-snug text-[#0B6477]" style={body}>
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#45DFB1] text-[#0B2A22]">
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />
                      </span>
                      <span className="pt-0.5">{t(step.proof)}</span>
                    </p>
                  </>
                )}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </PausedContext.Provider>
  );
}
