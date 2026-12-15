import messages from "@/locales/tr.json";

/**
 * The panel's words. Turkish only for now (Ayware's team); the pages ask by namespace and key as Speys Business does
 * (the purchases pages came from there), so a second language is one more file. A missing key comes back as itself.
 */

type Vars = Record<string, string | number>;

const LOCALE = "tr-TR";
export const localeTag = () => LOCALE;

function lookup(path: string): string | null {
  let node: unknown = messages;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object" || !(part in node)) return null;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : null;
}

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : text);

export function translate(path: string, vars?: Vars): string {
  const text = lookup(path);
  return text === null ? path : fill(text, vars);
}

/** `t("key")` within a namespace (`panel`, `appPurchases`). */
export function useTranslations(namespace: string) {
  return (key: string, vars?: Vars) => translate(`${namespace}.${key}`, vars);
}
