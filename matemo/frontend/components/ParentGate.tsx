"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Sheet";
import { t } from "@/lib/i18n";

/**
 * The grown-up's door before a purchase (Google Play's Families policy and Apple's Kids category ask for one): the birth
 * year of someone 18 or older. Not a sum: in a maths app the child would solve it.
 */
export const isAdultYear = (year: number, now = new Date()) => Number.isInteger(year) && year >= 1900 && now.getFullYear() - year >= 18;

export function ParentGate({ open, onClose, onPass }: { open: boolean; onClose: () => void; onPass: () => void }) {
  const [year, setYear] = useState("");
  const [wrong, setWrong] = useState(false);
  const close = () => {
    setYear("");
    setWrong(false);
    onClose();
  };
  const submit = () => {
    if (!isAdultYear(Number(year))) {
      setWrong(true);
      return;
    }
    setYear("");
    setWrong(false);
    onPass();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("gate.title")}
      actions={
        <>
          <Button onClick={submit} disabled={year.length !== 4}>
            {t("gate.go")}
          </Button>
          <Button kind="quiet" onClick={close}>
            {t("gate.cancel")}
          </Button>
        </>
      }
    >
      <label className="block">
        <span className="block text-sm font-bold">{t("gate.ask")}</span>
        <input
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={year}
          onChange={(e) => {
            setYear(e.target.value.replace(/\D/g, "").slice(0, 4));
            setWrong(false);
          }}
          onKeyDown={(e) => e.key === "Enter" && year.length === 4 && submit()}
          className="mt-2 h-14 w-full rounded-2xl border border-line bg-tone px-4 text-center text-2xl font-black tracking-[0.3em] text-ink tabular-nums outline-none focus:border-accent"
          aria-invalid={wrong}
        />
      </label>
      {wrong && <p className="mt-2 text-sm font-bold text-[#fca5a5]">{t("gate.wrong")}</p>}
    </Dialog>
  );
}
