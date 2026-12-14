import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth/auth";
import { body } from "../lib/fonts";
import { useT } from "../lib/i18n";
import SiteHeader from "./SiteHeader";

// Gate for the signed-in tools (inventory, kanban, account). When auth is not
// configured the page is open; otherwise a visitor without a session is sent
// to sign in, and an account that is not onboarded or not yet approved is sent
// to /welcome. Both bring the visitor back here afterwards. `allowPending`
// lets a signed-in account through whatever its status (used by /account).
// `checkingText` and `slowText` replace the wording while access is checked.
// agrosphere pages pass their own `signInPath` and a `frame` for the waiting
// screen, since the smartagri header does not belong there.
export default function AuthGate({
  children,
  allowPending = false,
  checkingText,
  slowText,
  signInPath = "/sign-in",
  frame,
}: {
  children: ReactNode;
  allowPending?: boolean;
  checkingText?: string;
  slowText?: string;
  signInPath?: string;
  frame?: (content: ReactNode) => ReactNode;
}) {
  const t = useT();
  const { user, loading, isConfigured, account, accountLoading } = useAuth();
  const router = useRouter();
  const signedOut = isConfigured && !loading && !user;
  const needsWelcome =
    isConfigured && !allowPending && !!account && (!account.onboarded || account.status !== "active");

  useEffect(() => {
    const here = router.state.location.pathname + router.state.location.searchStr;
    if (signedOut) window.location.assign(`${signInPath}?redirect=${encodeURIComponent(here)}`);
    else if (needsWelcome) window.location.assign(`/welcome?redirect=${encodeURIComponent(here)}`);
  }, [signedOut, needsWelcome, router, signInPath]);

  const waiting = isConfigured && (loading || !user || (!allowPending && (accountLoading || needsWelcome)));
  const checking = loading || accountLoading;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting || !checking || !slowText) return;
    const t = window.setTimeout(() => setSlow(true), 6000);
    return () => {
      window.clearTimeout(t);
      setSlow(false);
    };
  }, [waiting, checking, slowText]);

  if (waiting) {
    const content = (
      <div className="flex flex-col items-center gap-3 text-neutral-500">
        <Loader2 className="h-6 w-6 animate-spin text-[#0B6477]" />
        <p className="text-sm" style={body}>
          {checking
            ? slow
              ? slowText
              : (checkingText ?? t({ en: "Checking access...", id: "Memeriksa akses..." }))
            : signedOut
              ? t({ en: "Redirecting to sign in...", id: "Mengalihkan ke halaman masuk..." })
              : t({ en: "Redirecting...", id: "Mengalihkan..." })}
        </p>
      </div>
    );
    if (frame) return <>{frame(content)}</>;
    return (
      <main>
        <SiteHeader />
        <section className="flex min-h-[calc(100vh-76px)] items-center justify-center bg-white">{content}</section>
      </main>
    );
  }
  return <>{children}</>;
}
