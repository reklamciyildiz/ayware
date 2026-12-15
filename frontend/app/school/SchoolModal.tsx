"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "@/lib/i18n";
import { Modal, backend, field, primaryButton, secondaryButton } from "../purchases/shared";
import { schoolKeys, useSchoolErrorText } from "./shared";

/**
 * Opening a school (Ayware's admins): `start()` shows the window, `modal` is where it goes in the page. Saved, it opens
 * the new school's licence page (what is sold comes first).
 */
export function useNewSchool(): { start: () => void; modal: ReactNode } {
  const t = useTranslations("schools");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  return {
    start: () => setOpen(true),
    modal: open && (
      <SchoolModal
        title={t("list.new")}
        initial={{ name: "", city: "" }}
        onClose={() => setOpen(false)}
        onSave={async (body) => {
          const { id } = await backend<{ id: string }>("POST", "/admin/schools", body);
          void queryClient.invalidateQueries({ queryKey: schoolKeys.list(), exact: true });
          router.push(`/school/licence?id=${encodeURIComponent(id)}`);
        }}
      />
    ),
  };
}

/** A school's name and city: opening one (home page) and changing it (here). */
export function SchoolModal({
  title,
  initial,
  onClose,
  onSave,
}: {
  title: string;
  initial: { name: string; city: string };
  onClose: () => void;
  onSave: (body: { name: string; city: string | null }) => Promise<void>;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [name, setName] = useState(initial.name);
  const [city, setCity] = useState(initial.city);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onSave({ name: name.trim(), city: city.trim() || null });
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={field} autoFocus />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.city")}</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} className={field} />
        </label>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || !name.trim()} className={primaryButton}>
            {t("save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
