"use client";

import { useEffect } from "react";

/**
 * A tab opened before a page was published doesn't know its address and shows "not found" without asking the server
 * (rules.speys.site/system → Web siteleri). Ask once: if the page is there now, reload; never twice for one address.
 */
export function RecheckOnce() {
  useEffect(() => {
    const key = `recheck:${location.pathname}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    fetch(location.href, { method: "HEAD", cache: "no-store" })
      .then((res) => {
        if (res.ok) location.reload();
      })
      .catch(() => {});
  }, []);
  return null;
}
