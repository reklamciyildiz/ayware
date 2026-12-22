"use client";

import { GRADES, setGrade } from "@/lib/profile";
import { t } from "@/lib/i18n";
import { Sheet } from "./Sheet";

/**
 * The grade as eight squares of the exercise book, the chosen one with the accent's mark under its number.
 * Opens by itself on the first visit: every game's questions depend on it.
 */
export function GradeSheet({ open, onClose, grade }: { open: boolean; onClose: () => void; grade: number | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={t("grade.question")}>
      <p className="text-ink-soft">{t("grade.hint")}</p>
      <div className="mt-5 grid grid-cols-4 gap-2.5">
        {GRADES.map((g) => {
          const chosen = g === grade;
          return (
            <button
              key={g}
              type="button"
              aria-pressed={chosen}
              aria-label={t("grade.label", { grade: g })}
              onClick={() => {
                setGrade(g);
                onClose();
              }}
              className={`press relative flex aspect-square flex-col items-center justify-center rounded-2xl border text-3xl font-bold ${
                chosen ? "border-white/15 bg-chosen text-ink" : "border-line text-ink-soft"
              }`}
            >
              {g}
              {chosen && <span className="absolute bottom-2.5 h-1 w-6 rounded-full bg-accent" />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** The grade in a header: its name and a down mark; a tap opens the sheet. */
export function GradeChip({ grade, onClick }: { grade: number | null; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-tone px-3 font-bold whitespace-nowrap text-ink"
    >
      {grade ? t("grade.label", { grade }) : t("grade.pick")}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  );
}
