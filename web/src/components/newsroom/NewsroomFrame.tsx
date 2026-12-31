import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { newsErrorText, newsMe, type NewsMe } from "../../lib/news-data";
import AmbientWash from "../AmbientWash";
import AuthGate from "../AuthGate";
import Footer from "../Footer";
import SiteHeader from "../SiteHeader";
import { Notice } from "./parts";

// Page shell of the newsroom: sign-in gate, header and footer, and the check that
// the account may write news. RLS (supabase/news.sql) has the last word.
export default function NewsroomFrame({
  quiet = false,
  children,
}: {
  /** Plain ground instead of the site's colour wash, for the writing page. */
  quiet?: boolean;
  children: (me: NewsMe) => ReactNode;
}) {
  return (
    <AuthGate>
      <MotionConfig reducedMotion="user">
        <main>
          <SiteHeader />
          <div className={`relative min-h-[70vh] overflow-clip ${quiet ? "bg-[#F3F7F6]" : "bg-white"}`}>
            {!quiet && <AmbientWash count={2} />}
            <div className="relative">
              <Allowed>{children}</Allowed>
            </div>
          </div>
          <Footer />
        </main>
      </MotionConfig>
    </AuthGate>
  );
}

function Allowed({ children }: { children: (me: NewsMe) => ReactNode }) {
  const t = useT();
  const [me, setMe] = useState<NewsMe | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let active = true;
    newsMe().then(
      (m) => active && setMe(m),
      (e: unknown) => active && setError(e),
    );
    return () => {
      active = false;
    };
  }, []);
  if (me?.writer) return <>{children(me)}</>;
  return (
    <div className="mx-auto max-w-[640px] px-6 py-24">
      {error ? (
        <Notice tone="error">{t(newsErrorText(error))}</Notice>
      ) : me ? (
        <Notice>
          {t({
            en: "Your account does not have newsroom access yet. Ask a lab admin to give you access.",
            id: "Akun Anda belum punya akses ke ruang berita. Minta admin lab untuk memberi akses.",
          })}
        </Notice>
      ) : (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0B6477]" />
      )}
    </div>
  );
}
