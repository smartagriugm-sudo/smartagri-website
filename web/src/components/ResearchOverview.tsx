import { useState } from "react";
import { motion, useTransform } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { body, display } from "../lib/fonts";
import { useT } from "../lib/i18n";
import type { Bi } from "../lib/i18n-core";
import type { ResearchArea } from "../lib/research";
import { OVERVIEW_BEATS, RESEARCH_OVERVIEW } from "../lib/research-story";
import { clamp, PausedContext, useClock, useLive } from "./academy-art";
import { pulse, type Clock } from "./academy-scene";
import { EASE, META } from "./NoteParts";
import { OVERVIEW_ART } from "./ResearchOverviewScenes";

// The dark overview band of a research page: what the area is about in words,
// and the same story as one moving landscape with its three beats named below.

const THIRD = 1 / 3;

function Beat({ clock, i, name, text }: { clock: Clock; i: number; name: string; text: string }) {
  const [a, z] = [i * THIRD, (i + 1) * THIRD];
  const opacity = useTransform(clock, (u) => 0.72 + 0.28 * pulse(u, a - 0.01, a + 0.02, z - 0.02, z + 0.01));
  const scaleX = useTransform(clock, (u) => clamp((u - a) / THIRD));
  return (
    <motion.li style={{ opacity }}>
      <div className="h-[3px] overflow-hidden rounded-full bg-white/15">
        <motion.div className="h-full origin-left rounded-full bg-[#45DFB1]" style={{ scaleX }} />
      </div>
      <p className="mt-3 text-[15px] font-medium text-white" style={display}>{name}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-white/80" style={body}>{text}</p>
    </motion.li>
  );
}

function Landscape({ slug, label, steps }: { slug: string; label: Bi; steps: readonly Bi[] }) {
  const t = useT();
  const [ref, live, uid] = useLive();
  const clock = useClock(live, 18, 0.86);
  const Art = OVERVIEW_ART[slug];
  return (
    <>
      <svg ref={ref} viewBox="0 0 560 380" className="block w-full" role="img" aria-label={t(label)} style={body}>
        <Art c={clock} uid={uid} />
      </svg>
      <ol className="mt-5 grid gap-5 sm:grid-cols-3">
        {steps.map((s, i) => <Beat key={i} clock={clock} i={i} name={t(OVERVIEW_BEATS[i])} text={t(s)} />)}
      </ol>
    </>
  );
}

export default function ResearchOverview({ area }: { area: ResearchArea }) {
  const t = useT();
  const [paused, setPaused] = useState(false);
  const story = RESEARCH_OVERVIEW[area.slug];
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.6, ease: EASE }}
      data-header-theme="dark"
      data-paused={paused}
      className="relative grid gap-10 overflow-clip rounded-[32px] bg-[#08313A] px-5 py-12 text-white sm:px-8 md:px-14 md:py-16 lg:grid-cols-12 lg:gap-12"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_35%,rgba(20,145,155,0.4),transparent_55%),radial-gradient(circle_at_6%_6%,rgba(20,145,155,0.32),transparent_32%)]" />
      <div className="relative flex flex-col lg:col-span-5">
        <p className={`flex items-center gap-2 text-[#45DFB1] ${META}`} style={body}>
          <span className="h-1.5 w-1.5 bg-[#45DFB1]" aria-hidden="true" />
          {t({ en: "Overview", id: "Ikhtisar" })}
        </p>
        <p className="mt-6 text-xl font-medium leading-snug tracking-[-0.02em] md:text-[26px]" style={display}>{area.overview}</p>
        <div className="mt-8 border-t border-white/15 pt-6 lg:mt-auto">
          <p className={`text-[#45DFB1] ${META}`} style={body}>{t({ en: "Our approach", id: "Pendekatan kami" })}</p>
          <p className="mt-3 text-[15px] leading-relaxed text-white/80" style={body}>
            {t({
              en: "Every project starts in the field: we sense what is happening, model what it means, and turn the result into decisions farmers and operators can act on.",
              id: "Setiap proyek berawal dari lapangan: kami mengindera apa yang terjadi, memodelkan maknanya, lalu mengubah hasilnya menjadi keputusan yang dapat dijalankan petani dan operator.",
            })}
          </p>
        </div>
      </div>
      {story && (
        <div className="relative lg:col-span-7">
          <PausedContext.Provider value={paused}>
            <Landscape slug={area.slug} label={story.label} steps={story.steps} />
          </PausedContext.Provider>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="mt-6 inline-flex min-h-11 items-center gap-2.5 rounded-lg border border-white/25 px-4 text-[15px] font-medium text-white transition-colors hover:border-[#45DFB1] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#45DFB1] motion-reduce:hidden"
            style={body}
          >
            {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
            {paused ? t({ en: "Play animation", id: "Putar animasi" }) : t({ en: "Pause animation", id: "Jeda animasi" })}
          </button>
        </div>
      )}
    </motion.div>
  );
}
