"use client";

import { useEffect, useSyncExternalStore } from "react";
import { X } from "@phosphor-icons/react";
import { useTranslations } from "@/lib/i18n";
import { closeUndoBar, getUndoBar, hasUndo, subscribeUndo, undo } from "@/lib/undo";

/** The bar at the bottom after a removal (lib/undo.ts); once, in the layout. Closes itself after a few seconds. */
export function UndoBar() {
  const t = useTranslations("panel");
  const bar = useSyncExternalStore(subscribeUndo, getUndoBar, () => null);

  useEffect(() => {
    if (!bar || bar.kind === "working") return;
    const timer = window.setTimeout(closeUndoBar, bar.kind === "offer" ? 6000 : 2500);
    return () => window.clearTimeout(timer);
  }, [bar]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey) || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (!hasUndo()) return;
      e.preventDefault();
      void undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!bar) return null;
  const text =
    bar.kind === "offer" || bar.kind === "working" ? bar.entry.message : bar.kind === "done" ? t("undone") : t("undoFailed");
  return (
    <div className="fixed inset-x-0 bottom-20 z-[7000] flex justify-center px-4 md:bottom-5">
      <div role="status" className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface px-4 py-2.5 text-sm text-app-text shadow-2xl">
        <span>{text}</span>
        {(bar.kind === "offer" || bar.kind === "working") && (
          <button
            type="button"
            disabled={bar.kind === "working"}
            onClick={() => bar.kind === "offer" && void undo(bar.entry)}
            className="cursor-pointer font-bold text-brand disabled:opacity-50"
          >
            {t("undo")}
          </button>
        )}
        <button type="button" aria-label={t("close")} onClick={closeUndoBar} className="cursor-pointer text-app-muted">
          <X size={14} weight="bold" />
        </button>
      </div>
    </div>
  );
}
