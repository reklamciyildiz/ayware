"use client";

import { Button } from "./Button";
import SpeysLogo from "./SpeysLogo";

/**
 * "Speys ile giriş", always with Speys' logo (Speys' rule for every Speys sign-in). The one place it is drawn; on top of
 * Google and Apple (plan: `docs/selim/ayware-hesap-plani.md`). Speys only vouches for who it is: the account is Ayware's.
 */
export function SpeysSignInButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Button kind="quiet" disabled={disabled} onClick={onClick} className="gap-3">
      <SpeysLogo size={22} className="shrink-0" />
      {label}
    </Button>
  );
}
