"use client";

import { useEffect, useRef, useState } from "react";
import { useBackLayer } from "@/lib/back-layers";

/**
 * A bottom sheet on the phone, a centred window on a wide screen. It is pulled down from anywhere on it, not only the
 * handle (rules.speys.site/ui → Ayrıntılar); content here is short, so a downward pull always moves the sheet.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const drag = useRef<{ startY: number; pointer: number } | null>(null);

  useEffect(() => {
    if (open) setOffset(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // The phone's back closes it (lib/back-layers.ts).
  useBackLayer(onClose, open);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={title}>
      <button
        type="button"
        aria-label={title}
        tabIndex={-1}
        onClick={onClose}
        className="anim-fade absolute inset-0 bg-black/40"
      />
      <div
        className="anim-sheet safe-bottom relative w-full max-w-md touch-none rounded-t-3xl bg-card text-ink shadow-xl sm:rounded-3xl"
        style={{ transform: `translateY(${offset}px)`, transition: drag.current ? "none" : "transform 180ms ease" }}
        onPointerDown={(e) => {
          drag.current = { startY: e.clientY, pointer: e.pointerId };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.pointer !== e.pointerId) return;
          const dy = e.clientY - d.startY;
          if (dy > 6 && !(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }
          setOffset(Math.max(0, dy));
        }}
        onPointerUp={() => {
          const pulled = offset;
          drag.current = null;
          if (pulled > 90) onClose();
          else setOffset(0);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setOffset(0);
        }}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <h2 className="px-6 pt-4 text-xl font-bold">{title}</h2>
        <div className="px-6 pt-3 pb-6">{children}</div>
      </div>
    </div>
  );
}

/** A short question in the middle of the screen, with its buttons. */
export function Dialog({
  open,
  title,
  children,
  actions,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: React.ReactNode;
  actions: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // The phone's back closes it (lib/back-layers.ts).
  useBackLayer(onClose, open);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" role="dialog" aria-modal aria-label={title}>
      <button type="button" aria-label={title} tabIndex={-1} onClick={onClose} className="anim-fade absolute inset-0 bg-black/50" />
      <div className="anim-pop relative w-full max-w-sm rounded-3xl bg-card p-6 text-ink shadow-xl">
        <h2 className="text-xl font-bold">{title}</h2>
        {children && <div className="mt-2 text-ink-soft">{children}</div>}
        <div className="mt-6 flex flex-col gap-2.5">{actions}</div>
      </div>
    </div>
  );
}

/**
 * A window in the middle of the screen that draws its own card (the Kotlin app's Compose dialogs: the statistics, the
 * avatar workshop, the purchase questions). Closed with the backdrop or Escape; tall content scrolls inside.
 */
export function Popup({
  open = true,
  label,
  onClose,
  children,
  className = "",
}: {
  open?: boolean;
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // The phone's back closes it (lib/back-layers.ts).
  useBackLayer(onClose, open);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" role="dialog" aria-modal aria-label={label}>
      <button type="button" aria-label={label} tabIndex={-1} onClick={onClose} className="anim-fade absolute inset-0 bg-black/55" />
      <div className={`anim-pop relative max-h-[91dvh] w-full max-w-md overflow-y-auto overscroll-contain shadow-2xl ${className}`}>{children}</div>
    </div>
  );
}
