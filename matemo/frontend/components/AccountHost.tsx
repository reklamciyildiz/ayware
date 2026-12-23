"use client";

import { useEffect } from "react";
import { hasAccountTrace, listenForBrowserReturn, startAccount } from "@/lib/account";
import { accountOffered } from "@/lib/ayware";
import { pupilOnDevice, startSync } from "@/lib/sync";

/**
 * The account's part of opening the app (`lib/account.ts`): Firebase starts only if someone signed in on this device,
 * and on Android the browser's return from Google's sign-in is caught here, whichever page is open. The progress
 * follows the account from here too (`lib/sync.ts`).
 */
export function AccountHost() {
  useEffect(() => {
    if (!accountOffered()) return;
    startSync();
    // A pupil's records are on the device only while it is signed in: Firebase is asked even if its trace is gone.
    if (hasAccountTrace() || pupilOnDevice()) startAccount();
    return listenForBrowserReturn();
  }, []);
  return null;
}
