import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { body, display } from "../../lib/fonts";
import { useT } from "../../lib/i18n";
import { DANGER_SOLID, PRIMARY, SECONDARY } from "./parts";

export type Question = { title: string; text: string; action: string; danger?: boolean };

/** `ask` opens a dialog and answers true when the person confirms. Render `dialog`. */
export function useConfirm() {
  const [open, setOpen] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
  const ask = useCallback((q: Question) => new Promise<boolean>((answer) => setOpen({ ...q, answer })), []);
  const dialog = open && (
    <ConfirmDialog
      question={open}
      onAnswer={(yes) => {
        setOpen(null);
        open.answer(yes);
      }}
    />
  );
  return { ask, dialog };
}

function ConfirmDialog({ question, onAnswer }: { question: Question; onAnswer: (yes: boolean) => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const el = ref.current;
    el?.showModal();
    // Closing before React removes it gives the focus back to the button that opened it.
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
      // The panel fills the dialog, so a click on the dialog itself is on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onAnswer(false)}
      className="m-auto w-[min(440px,calc(100vw-32px))] overscroll-contain rounded-2xl border border-[#0B6477]/12 bg-white p-0 shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-[#08313A]/50"
    >
      <div className="p-6">
        <h2 id={`${id}-title`} className="text-lg font-semibold tracking-[-0.02em] text-neutral-900" style={display}>
          {question.title}
        </h2>
        <p id={`${id}-text`} className="mt-2 text-[15px] leading-relaxed text-neutral-600" style={body}>
          {question.text}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2" style={body}>
          {/* First, so it has the focus: Enter by mistake changes nothing. */}
          <button type="button" onClick={() => onAnswer(false)} className={SECONDARY}>
            {t({ en: "Cancel", id: "Batal" })}
          </button>
          <button type="button" onClick={() => onAnswer(true)} className={question.danger ? DANGER_SOLID : PRIMARY}>
            {question.action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
