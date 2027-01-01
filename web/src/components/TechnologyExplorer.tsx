import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Pause, Play } from "lucide-react";
import { A, researchPhoto } from "../lib/assets";
import { body, display } from "../lib/fonts";
import { useLang, useT, type Bi } from "../lib/i18n";
import { RESEARCH_AREAS, areaLabel } from "../lib/research";
import { TECHNOLOGIES, technologiesFor, type Technology } from "../lib/technology";
import { TECHNOLOGY_TOPICS, TOPICS, type Topic } from "../lib/technology-story";
import { PausedContext } from "./academy-art";
import { EASE, META } from "./NoteParts";
import TechIcon from "./TechIcon";

// The technology explorer: a map of all technologies on two rings, several
// moving pictures of the chosen one at work with the research behind each, and
// its benefits, uses, connections and research areas below.

const TechnologyScene = lazy(() => import("./TechnologyScenes"));

type Pick = (tech: Technology) => void;

const RING_RADIUS: Record<1 | 2, number> = { 1: 24, 2: 43 };
const RING_NAME: Record<1 | 2, Bi> = {
  1: { en: "Data & intelligence", id: "Data & kecerdasan" },
  2: { en: "Field sensing & actuation", id: "Penginderaan & aktuasi lapangan" },
};
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14919B]";
const CARD =
  "rounded-[28px] border border-[#0B6477]/10 bg-white/90 shadow-[0_30px_80px_-50px_rgba(8,49,58,0.45)] backdrop-blur";

// Node positions on two concentric rings, in percent of the map container.
const POSITIONS: Record<string, { x: number; y: number }> = (() => {
  const positions: Record<string, { x: number; y: number }> = {};
  ([1, 2] as const).forEach((ring) => {
    const ringTechs = TECHNOLOGIES.filter((tech) => tech.ring === ring);
    const radius = RING_RADIUS[ring];
    ringTechs.forEach((tech, i) => {
      // Offset the inner ring half a step so labels don't stack vertically
      const offset = ring === 1 ? Math.PI / ringTechs.length : 0;
      const angle = (i / ringTechs.length) * Math.PI * 2 - Math.PI / 2 + offset;
      positions[tech.id] = {
        x: 50 + radius * Math.cos(angle),
        y: 50 + radius * Math.sin(angle),
      };
    });
  });
  return positions;
})();

/** Technologies joined to this one, whichever of the two names the other. */
const neighbours = (id: string) =>
  TECHNOLOGIES.filter(
    (t) => t.id !== id && (t.related.includes(id) || TECHNOLOGIES.find((x) => x.id === id)?.related.includes(t.id)),
  ).map((t) => t.id);

function TechMap({ active, onSelect, moving }: { active: Technology; onSelect: Pick; moving: boolean }) {
  const t = useT();
  const techs = technologiesFor(useLang());
  const from = POSITIONS[active.id];
  const linked = neighbours(active.id);
  const spin = moving ? "" : "[animation-play-state:paused]";

  return (
    <div className="relative aspect-square w-full select-none">
      {/* Orbit guides, turning very slowly. */}
      <div className={`absolute inset-[7%] animate-[spin_120s_linear_infinite] rounded-full border border-dashed border-[#0B6477]/25 motion-reduce:animate-none ${spin}`} />
      <div className={`absolute inset-[26%] animate-[spin_90s_linear_infinite_reverse] rounded-full border border-dashed border-[#0B6477]/25 motion-reduce:animate-none ${spin}`} />

      {/* Links from the active node, with readings flowing along them. */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
        <AnimatePresence>
          {linked.map((id, i) => {
            const to = POSITIONS[id];
            return (
              <motion.g key={`${active.id}-${id}`} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <motion.path
                  d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                  stroke="#14919B"
                  strokeWidth={0.35}
                  strokeLinecap="round"
                  fill="none"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.55 }}
                  transition={{ pathLength: { delay: i * 0.05, duration: 0.4, ease: "easeOut" }, opacity: { duration: 0.2 } }}
                />
                {moving && (
                  <motion.circle
                    r={0.9}
                    fill="#45DFB1"
                    initial={{ cx: from.x, cy: from.y, opacity: 0 }}
                    animate={{ cx: [from.x, to.x], cy: [from.y, to.y], opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 1.6, delay: 0.4 + i * 0.15, repeat: Infinity, repeatDelay: 0.4, ease: "easeInOut" }}
                  />
                )}
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>

      {/* Centre: the smartagri mark. */}
      <span className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl bg-[#08313A] shadow-lg sm:h-16 sm:w-16 sm:rounded-2xl">
        <img src={A.iconWhite} alt="" className="h-5 w-auto sm:h-8" />
      </span>

      {techs.map((tech) => {
        const { x, y } = POSITIONS[tech.id];
        const isActive = tech.id === active.id;
        const isLinked = linked.includes(tech.id);
        return (
          <button
            key={tech.id}
            type="button"
            onClick={() => onSelect(tech)}
            className={`group absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full sm:h-14 sm:w-14 ${isActive ? "z-10" : ""} ${FOCUS}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            aria-label={tech.label}
            aria-pressed={isActive}
          >
            <span
              className={`grid h-full w-full place-items-center rounded-full border-2 transition-[background-color,border-color,color,scale,box-shadow] duration-300 ${
                isActive
                  ? "scale-110 border-[#08313A] bg-[#08313A] text-[#45DFB1] shadow-lg shadow-[#08313A]/30"
                  : isLinked
                    ? "border-[#14919B] bg-white text-[#0B6477] group-hover:bg-[#45DFB1]/25"
                    : "border-[#0B6477]/15 bg-white text-neutral-500 group-hover:border-[#14919B] group-hover:text-[#0B6477]"
              }`}
            >
              <TechIcon tech={tech} play={isActive && moving ? "loop" : false} className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            {/* Too narrow for names on a phone: the stepper below names the active one. */}
            <span
              className={`absolute left-1/2 top-full mt-2 hidden w-max max-w-[96px] -translate-x-1/2 rounded-md bg-white/85 px-1 text-center text-[12px] leading-tight transition-colors duration-300 sm:block ${
                isActive ? "font-semibold text-[#08313A]" : isLinked ? "font-medium text-[#0B6477]" : "text-neutral-500 group-hover:text-[#0B6477]"
              }`}
              style={body}
            >
              {tech.label}
            </span>
          </button>
        );
      })}
      <span className="sr-only">{t({ en: "Technology map", id: "Peta teknologi" })}</span>
    </div>
  );
}

/** Previous and next, for going through all technologies in order. */
function Stepper({ active, onSelect }: { active: Technology; onSelect: Pick }) {
  const t = useT();
  const techs = technologiesFor(useLang());
  const i = techs.findIndex((x) => x.id === active.id);
  const go = (d: number) => onSelect(techs[(i + d + techs.length) % techs.length]);
  const button = `grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-[#0B6477]/20 bg-white text-[#0B6477] transition-colors hover:border-[#14919B] hover:bg-[#45DFB1]/10 ${FOCUS}`;
  return (
    <div className="border-t border-[#0B6477]/10 pt-6" style={body}>
      <div className="flex items-center justify-between gap-3">
      <button type="button" onClick={() => go(-1)} className={button} aria-label={t({ en: "Previous technology", id: "Teknologi sebelumnya" })}>
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
      </button>
      <div className="text-center" aria-live="polite">
        <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-neutral-900 md:text-[28px]" style={display}>{active.label}</h2>
        <p className="mt-1.5 text-[14px] text-[#0B6477]">
          {t(RING_NAME[active.ring])} · <span className="tabular-nums">{i + 1} {t({ en: "of", id: "dari" })} {techs.length}</span>
        </p>
      </div>
      <button type="button" onClick={() => go(1)} className={button} aria-label={t({ en: "Next technology", id: "Teknologi berikutnya" })}>
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </button>
      </div>
      <p className="mx-auto mt-4 min-h-[72px] max-w-[440px] text-balance text-center text-base leading-relaxed text-neutral-600 sm:min-h-[52px]">{active.tagline}</p>
    </div>
  );
}

/** The topic with the most text, which decides the height of the panel. */
const longest = (tech: Technology, t: (text: Bi) => string): Topic =>
  TECHNOLOGY_TOPICS[tech.id].map((id): Topic => TOPICS[id]).reduce((a, b) => (t(b.how).length + t(b.proof).length > t(a.how).length + t(a.proof).length ? b : a));

function StoryText({ topic }: { topic: Topic }) {
  const t = useT();
  const area = RESEARCH_AREAS.find((a) => a.slug === topic.area);
  const lang = useLang();
  return (
    <>
      {area && <p className={`text-[#0B6477] ${META}`} style={body}>{areaLabel(area.label, lang)}</p>}
      <h3 className="mt-2 text-2xl font-semibold leading-tight tracking-[-0.025em] text-neutral-900 md:text-[28px]" style={display}>
        {t(topic.title)}
      </h3>
      <p className="mt-3 text-base leading-relaxed text-neutral-600" style={body}>{t(topic.how)}</p>
      <Link
        to={topic.note ? "/field-notes/$slug" : "/research/$slug"}
        params={{ slug: topic.note ?? topic.area }}
        className={`group mt-auto flex items-start gap-3 rounded-lg pt-6 text-[15px] font-medium leading-snug text-[#0B6477] ${FOCUS}`}
        style={body}
      >
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#45DFB1] text-[#0B2A22]">
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
        <span className="flex-1 pt-0.5 decoration-[#14919B]/50 underline-offset-4 group-hover:underline">{t(topic.proof)}</span>
        <ArrowUpRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 transition-[rotate] duration-300 group-hover:rotate-45" />
      </Link>
    </>
  );
}

function Details({ tech, onJump }: { tech: Technology; onJump: Pick }) {
  const t = useT();
  const lang = useLang();
  const techs = technologiesFor(lang);
  const title = (text: Bi) => (
    <h3 className="mb-4 text-[15px] font-semibold text-neutral-900" style={display}>{t(text)}</h3>
  );
  return (
    <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1.1fr] lg:gap-12">
      <div>
        {title({ en: "About this technology", id: "Tentang teknologi ini" })}
        <p className="text-[15px] leading-relaxed text-neutral-600" style={body}>{tech.description}</p>
        <ul className="mt-4 flex flex-col gap-2.5" style={body}>
          {tech.benefits.map((b) => (
            <li key={b} className="flex gap-2.5 text-[15px] leading-snug text-neutral-800">
              <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#14919B]" />
              {b}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-8">
        <div>
          {title({ en: "Where it is used", id: "Penerapan umum" })}
          <ul className="flex flex-wrap gap-2" style={body}>
            {tech.applications.map((app) => (
              <li key={app} className="rounded-full bg-[#F3F7F6] px-3 py-1.5 text-[14px] text-[#0B6477]">{app}</li>
            ))}
          </ul>
        </div>
        <div>
          {title({ en: "Works together with", id: "Bekerja bersama" })}
          <div className="flex flex-wrap gap-2">
            {neighbours(tech.id).map((id) => {
              const rel = techs.find((x) => x.id === id);
              return rel && <ChipButton key={id} tech={rel} onClick={() => onJump(rel)} />;
            })}
          </div>
        </div>
      </div>
      <div className="md:col-span-2 lg:col-span-1">
        {title({ en: "Research areas that use it", id: "Bidang riset yang memakainya" })}
        <div className="flex flex-col gap-2">
          {tech.areas.map((label) => {
            const area = RESEARCH_AREAS.find((a) => a.label === label);
            return (
              area && (
                <Link
                  key={label}
                  to="/research/$slug"
                  params={{ slug: area.slug }}
                  className={`group flex items-center gap-4 rounded-xl border border-[#0B6477]/10 bg-[#F3F7F6]/70 p-2 pr-4 transition-colors hover:border-[#0B6477]/30 hover:bg-white ${FOCUS}`}
                  style={body}
                >
                  <span className="h-14 w-20 shrink-0 overflow-hidden rounded-lg">
                    <img
                      src={researchPhoto[area.slug]}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </span>
                  <span className="flex-1 text-[15px] font-medium text-neutral-800">{areaLabel(label, lang)}</span>
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-[#0B6477] transition-[rotate] duration-300 group-hover:rotate-45" />
                </Link>
              )
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Chip of a connected technology whose icon moves while hovered.
function ChipButton({ tech, onClick }: { tech: Technology; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border border-[#0B6477]/20 bg-white px-3 text-[14px] text-neutral-700 transition-colors hover:border-[#08313A] hover:bg-[#08313A] hover:text-white ${FOCUS}`}
      style={body}
    >
      <TechIcon tech={tech} play={hover ? "loop" : false} className="h-4 w-4" />
      {tech.label}
    </button>
  );
}

export default function TechnologyExplorer({ active, onSelect, onJump }: {
  active: Technology;
  onSelect: Pick;
  /** Selects and brings the explorer back into view. */
  onJump: Pick;
}) {
  const t = useT();
  const techs = technologiesFor(useLang());
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const topics = TECHNOLOGY_TOPICS[active.id];
  // A choice only counts for the technology it was made on; another one starts at its first picture.
  const [choice, setChoice] = useState({ tech: active.id, topic: topics[0] });
  const topicId = choice.tech === active.id ? choice.topic : topics[0];
  const swap = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0 },
    transition: { duration: 0.25, ease: EASE },
  };

  return (
    <PausedContext.Provider value={paused}>
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2" data-paused={paused}>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.7, ease: EASE }}
          className={`flex flex-col gap-6 p-5 sm:p-8 ${CARD}`}
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-neutral-600" style={body}>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border-[3px] border-[#14919B]" />
              {t({ en: "Inner ring: data & intelligence", id: "Lingkaran dalam: data & kecerdasan" })}
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-dashed border-[#14919B]" />
              {t({ en: "Outer ring: field sensing & actuation", id: "Lingkaran luar: penginderaan & aktuasi lapangan" })}
            </li>
          </ul>
          <div className="mx-auto my-auto w-full max-w-[600px]">
            <TechMap active={active} onSelect={onSelect} moving={!paused && !reduced} />
          </div>
          <Stepper active={active} onSelect={onSelect} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.7, ease: EASE }}
          className={`grid grid-cols-1 overflow-clip lg:grid-cols-2 xl:flex xl:flex-col ${CARD}`}
        >
          <div data-header-theme="dark" className="relative bg-[#08313A] p-4 sm:p-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(20,145,155,0.35),transparent_60%)]" />
            <div className="relative mx-auto aspect-[400/330] w-full max-w-[520px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={topicId} {...swap} className="overflow-hidden rounded-2xl">
                  <Suspense fallback={null}>
                    <TechnologyScene topic={topicId} />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
            <div role="group" aria-label={t({ en: "Research topics", id: "Topik riset" })} className="relative mt-5 flex flex-wrap content-start gap-2 sm:min-h-[88px]">
              {topics.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChoice({ tech: active.id, topic: id })}
                  aria-pressed={id === topicId}
                  className={`min-h-10 rounded-lg border px-3 text-[14px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#45DFB1] ${
                    id === topicId ? "border-[#45DFB1] bg-[#45DFB1] text-[#0B2A22]" : "border-white/20 text-white/85 hover:border-[#45DFB1] hover:bg-white/10 hover:text-white"
                  }`}
                  style={body}
                >
                  {t(TOPICS[id].title)}
                </button>
              ))}
            </div>
            <div className="relative mt-4 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
              <p className="text-[13px] leading-snug text-white/75" style={body}>
                {t({ en: "Numbers in the picture are examples.", id: "Angka pada ilustrasi hanya contoh." })}
              </p>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg border border-white/25 px-4 text-[14px] font-medium text-white transition-colors hover:border-[#45DFB1] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#45DFB1] motion-reduce:hidden"
                style={body}
              >
                {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
                {paused ? t({ en: "Play", id: "Putar" }) : t({ en: "Pause", id: "Jeda" })}
              </button>
            </div>
          </div>

          {/* Every text is laid out invisibly in the same cell, so the panel keeps the height of the longest one. */}
          <div className="grid flex-1 p-6 sm:p-8">
            {techs.map((x) => (
              <div key={x.id} aria-hidden="true" className="invisible flex flex-col [grid-area:1/1]">
                <StoryText topic={longest(x, t)} />
              </div>
            ))}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${active.id}-${topicId}`} {...swap} className="flex flex-col [grid-area:1/1]">
                <StoryText topic={TOPICS[topicId]} />
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        <div className={`p-6 sm:p-8 lg:p-10 xl:col-span-2 ${CARD}`}>
          <Details tech={active} onJump={onJump} />
        </div>
      </div>
    </PausedContext.Provider>
  );
}
