import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, RotateCcw, Sprout } from "lucide-react";
import { body, display } from "../lib/fonts";
import { useLang, useT } from "../lib/i18n";
import { technologiesFor, type Technology } from "../lib/technology";
import { PEOPLE, QUESTIONS, STAGES } from "../lib/technology-flow";
import { EASE } from "./NoteParts";
import TechIcon from "./TechIcon";

// The whole stack as a flow in four stages. Choosing a question lights up the
// technologies that answer it, one stage after the other, and then rests.

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14919B]";
/** Seconds between one stage lighting up and the next. */
const STEP = 0.45;

type Wire = { key: string; d: string; stage: number };

/** Curves between the lit technologies of neighbouring stages, measured from the page. Only where the stages stand side by side. */
function useWires(path: string[]) {
  const board = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  const [wires, setWires] = useState<Wire[]>([]);
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      const wide = window.matchMedia("(min-width: 1280px)").matches;
      const box = (id: string) => rows.current.get(id)?.getBoundingClientRect();
      const next: Wire[] = [];
      if (wide)
        STAGES.slice(0, -1).forEach((s, i) => {
          for (const a of s.items.filter((x) => path.includes(x)))
            for (const b of STAGES[i + 1].items.filter((x) => path.includes(x))) {
              const [p, q] = [box(a), box(b)];
              if (!p || !q) continue;
              const [x1, y1, x2, y2] = [p.right - o.left, p.top + p.height / 2 - o.top, q.left - o.left, q.top + q.height / 2 - o.top].map(Math.round);
              const m = (x1 + x2) / 2;
              next.push({ key: `${a}-${b}`, d: `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2}`, stage: i });
            }
        });
      setWires(next);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [path]);
  const row = (id: string) => (el: HTMLElement | null) => {
    if (el) rows.current.set(id, el);
    else rows.current.delete(id);
  };
  return { board, row, wires };
}

export default function TechnologyFlow({ onPick }: { onPick: (t: Technology) => void }) {
  const t = useT();
  const techs = technologiesFor(useLang());
  const [chosen, setChosen] = useState(QUESTIONS[0].id);
  const [hover, setHover] = useState<string | null>(null);
  const question = QUESTIONS.find((q) => q.id === chosen) ?? QUESTIONS[0];
  const { board, row, wires } = useWires(question.path);

  return (
    <div className="mt-12">
      <div role="group" aria-label={t({ en: "Questions from the field", id: "Pertanyaan dari lapangan" })} className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3">
        {QUESTIONS.map((q) => {
          const on = q.id === question.id;
          return (
            <button
              key={q.id}
              type="button"
              aria-pressed={on}
              onClick={() => setChosen(q.id)}
              className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-[15px] font-medium leading-snug sm:px-5 sm:py-3.5 sm:text-[16px] tracking-[-0.01em] transition-colors ${FOCUS} ${
                on ? "border-[#45DFB1] bg-[#45DFB1] text-[#0B2A22]" : "border-[#0B6477]/15 bg-white text-[#0B6477] hover:border-[#14919B] hover:bg-[#F3F7F6]"
              }`}
              style={body}
            >
              {t(q.ask)}
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-[28px] border border-[#0B6477]/10 bg-white p-5 shadow-[0_30px_80px_-50px_rgba(8,49,58,0.45)] sm:p-8 lg:p-10">
        <div ref={board} className="relative grid gap-x-8 gap-y-10 md:grid-cols-2 xl:grid-cols-4 xl:grid-rows-[auto_1fr] xl:gap-x-16 xl:gap-y-8 2xl:gap-x-20">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible xl:block" fill="none">
            {wires.map((w) => (
              <motion.path
                key={`${question.id}-${w.key}`}
                d={w.d}
                stroke="#14919B"
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ pathLength: { delay: w.stage * STEP + 0.15, duration: STEP, ease: "easeInOut" }, opacity: { delay: w.stage * STEP + 0.15, duration: 0.05 } }}
              />
            ))}
          </svg>

          {STAGES.map((stage, i) => (
            <section key={stage.id} className="relative xl:row-span-2 xl:grid xl:grid-rows-subgrid">
              <div>
                <h3 className="flex items-center gap-3 text-xl font-medium tracking-[-0.02em] text-neutral-900" style={display}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0B6477] text-[14px] font-medium tabular-nums text-white" style={body}>{i + 1}</span>
                  {t(stage.name)}
                </h3>
                {/* All answers share one cell, so the height stays the same. */}
                <div className="mt-3 grid text-[15px] leading-relaxed text-neutral-600" style={body}>
                  {QUESTIONS.map((q) => (
                    <p key={q.id} aria-hidden={q.id !== question.id} className={`[grid-area:1/1] transition-opacity duration-300 ${q.id === question.id ? "opacity-100" : "invisible opacity-0"}`}>
                      {t(q.steps[stage.id])}
                    </p>
                  ))}
                </div>
              </div>

              <ul className="mt-5 flex flex-col gap-2.5 xl:mt-0 xl:justify-center">
                {stage.items.map((id) => {
                  const on = question.path.includes(id);
                  const tech = techs.find((x) => x.id === id);
                  const look = `flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-[15px] font-medium leading-snug transition-colors duration-300 ${
                    on ? "border-[#08313A] bg-[#08313A] text-white" : "border-[#0B6477]/12 bg-white text-neutral-600"
                  }`;
                  const badge = `grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors duration-300 ${on ? "bg-[#45DFB1] text-[#08313A]" : "bg-[#F3F7F6] text-[#0B6477]"}`;
                  const style = { ...body, transitionDelay: on ? `${i * STEP}s` : "0s" };
                  return (
                    <li key={id} ref={row(id)}>
                      {tech ? (
                        <button
                          type="button"
                          onClick={() => onPick(tech)}
                          onMouseEnter={() => setHover(id)}
                          onMouseLeave={() => setHover(null)}
                          title={t({ en: "Open on the map", id: "Buka di peta" })}
                          className={`group ${look} ${FOCUS} ${on ? "" : "hover:border-[#14919B] hover:text-[#0B6477]"}`}
                          style={style}
                        >
                          <span className={badge} style={{ transitionDelay: style.transitionDelay }}>
                            <TechIcon tech={tech} play={hover === id ? "loop" : false} className="h-[18px] w-[18px]" />
                          </span>
                          <span className="flex-1">{tech.label}</span>
                          <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-70 transition-[rotate] duration-300 group-hover:rotate-45" />
                        </button>
                      ) : id === PEOPLE ? (
                        <div className={`${look} ${on ? "" : "border-dashed"}`} style={style}>
                          <span className={badge} style={{ transitionDelay: style.transitionDelay }}><Sprout aria-hidden="true" className="h-[18px] w-[18px]" /></span>
                          <span className="flex-1">{t({ en: "Farmers in the field", id: "Petani di lahan" })}</span>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
                {stage.id === "decide" && (
                  <li className="grid rounded-2xl bg-[#E9FBF4] p-4" aria-live="polite">
                    {QUESTIONS.map((q) => (
                      <motion.div
                        key={q.id}
                        aria-hidden={q.id !== question.id}
                        className={`self-center [grid-area:1/1] ${q.id === question.id ? "" : "invisible"}`}
                        initial={false}
                        animate={{ opacity: q.id === question.id ? 1 : 0, y: q.id === question.id ? 0 : 6 }}
                        transition={{ delay: q.id === question.id ? 2 * STEP + 0.2 : 0, duration: q.id === question.id ? 0.4 : 0, ease: EASE }}
                      >
                        <p className="text-[13px] font-medium tracking-[0.03em] text-[#0B6477]" style={body}>{t({ en: "Example decision", id: "Contoh keputusan" })}</p>
                        <p className="mt-1.5 text-lg font-medium leading-snug tracking-[-0.02em] text-[#08313A]" style={display}>{t(q.answer)}</p>
                      </motion.div>
                    ))}
                  </li>
                )}
              </ul>
            </section>
          ))}
        </div>

        <p className="mt-10 flex items-start gap-3 border-t border-[#0B6477]/10 pt-6 text-[15px] leading-relaxed text-neutral-600" style={body}>
          <RotateCcw aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#14919B]" />
          {t({
            en: "Then the field is measured again, which shows whether the decision worked.",
            id: "Setelah itu lahan diukur lagi, sehingga terlihat apakah keputusannya berhasil.",
          })}
        </p>
      </div>
    </div>
  );
}
