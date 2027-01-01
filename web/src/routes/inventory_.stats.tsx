import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { MotionConfig, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { accent, body, display } from "../lib/fonts";
import SiteHeader from "../components/SiteHeader";
import Footer from "../components/Footer";
import AmbientWash from "../components/AmbientWash";
import AuthGate from "../components/AuthGate";
import { MaskLine, META } from "../components/NoteParts";
import { supabase } from "../lib/auth/supabase";
import { type Instrument, type UsageLog } from "../lib/inventory";
import { inventoryErrorText } from "../lib/inventory-data";
import { headLang, useLang, useT } from "../lib/i18n";
import StatsView from "../components/inventory/StatsView";

export const Route = createFileRoute("/inventory_/stats")({
  component: StatsPage,
  head: ({ matches }) => ({
    meta: [
      { title: headLang(matches) === "id" ? "Statistik Inventaris | smartagri" : "Inventory Statistics | smartagri" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function StatsPage() {
  return (
    <AuthGate>
      <MotionConfig reducedMotion="user">
        <main>
          <SiteHeader />
          <div className="relative overflow-clip bg-white">
            <AmbientWash count={6} />
            <div className="relative">
              <StatsContent />
            </div>
          </div>
          <Footer />
        </main>
      </MotionConfig>
    </AuthGate>
  );
}

function StatsContent() {
  const t = useT();
  const lang = useLang();
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    if (!supabase) {
      setError(inventoryErrorText("Inventory storage is not configured on this environment.", lang));
      setLoading(false);
      return;
    }
    (async () => {
      const [inst, lg] = await Promise.all([
        supabase.from("instruments").select("*"),
        supabase.from("usage_logs").select("*").limit(20000),
      ]);
      if (!active) return;
      if (inst.error || lg.error) {
        setError(inst.error?.message || lg.error?.message || t({ en: "Failed to load", id: "Gagal memuat" }));
      } else {
        setInstruments((inst.data ?? []) as Instrument[]);
        setLogs((lg.data ?? []) as UsageLog[]);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
    // Runs once; the language only changes the text of an early error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <div className="mx-auto max-w-[1360px] px-6 pb-20 pt-10 md:px-12 md:pb-28 md:pt-12">
        <Link
          to="/inventory"
          className={`group mb-10 inline-flex items-center gap-2 text-neutral-600 hover:text-[#0B6477] ${META}`}
          style={body}
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          {t({ en: "Back to inventory", id: "Kembali ke inventaris" })}
        </Link>

        <div className="mb-12 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className={`flex items-center gap-2 text-[#14919B] ${META}`} style={body}>
              <span className="h-1.5 w-1.5 bg-[#45DFB1]" aria-hidden="true" />
              PUAPT · WGFS
            </p>
            <motion.h1
              initial="hidden"
              animate="show"
              className="mt-5 text-[44px] font-semibold leading-[1.0] tracking-[-0.04em] text-neutral-900 sm:text-6xl md:text-[72px]"
              style={display}
            >
              <MaskLine delay={0}>{t({ en: "Usage", id: "Statistik" })}</MaskLine>
              <MaskLine delay={0.12}>
                <span style={accent}>{t({ en: "statistics.", id: "pemakaian." })}</span>
              </MaskLine>
            </motion.h1>
          </div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6, ease: "easeOut" }}
            className="text-base leading-relaxed text-neutral-600 md:text-lg lg:col-span-4"
            style={body}
          >
            {t({
              en: "How the instruments are being used: this month against the last, what is out right now, and which instruments, labs and people log the most activity.",
              id: "Bagaimana instrumen dipakai: bulan ini dibanding bulan lalu, apa yang sedang dipinjam, serta instrumen, lab, dan orang dengan aktivitas terbanyak.",
            })}
          </motion.p>
        </div>

        {error ? (
          <div className="rounded-[20px] border border-dashed border-[#0B6477]/25 bg-white/70 p-8 text-center text-neutral-500 text-sm" style={body}>
            {error}
          </div>
        ) : (
          <StatsView instruments={instruments} logs={logs} loading={loading} />
        )}
      </div>
    </section>
  );
}
