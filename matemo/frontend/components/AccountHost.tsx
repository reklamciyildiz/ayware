"use client";

import { useEffect } from "react";
import { hasAccountTrace, listenForBrowserReturn, startAccount } from "@/lib/account";
import { accountOffered } from "@/lib/ayware";
import { startSync } from "@/lib/sync";

/**
 * The account's part of opening the app (`lib/account.ts`): Firebase starts only if someone signed in on this device,
 * and on Android the browser's return from Google's sign-in is caught here, whichever page is open. The progress
 * follows the account from here too (`lib/sync.ts`).
 */
export function AccountHost() {
  useEffect(() => {
    if (!accountOffered()) return;
    startSync();
    if (hasAccountTrace()) startAccount();
    return listenForBrowserReturn();
  }, []);
  return null;
}
