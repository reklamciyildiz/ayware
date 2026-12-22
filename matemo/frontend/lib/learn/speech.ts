/**
 * Math text read aloud in Turkish: the Kotlin app's TurkishMathSpeech, rule for rule. "3/8" is "sekizde üç", "2,5" is
 * "iki virgül beş", "%25" is "yüzde yirmi beş", "4'er" is "dörder", "12 + 7 = 19" is "on iki artı yedi eşittir on
 * dokuz". A spaced slash ("12 / 4") is a division, a tight one ("3/8") a fraction. Numbers are only read where they
 * stand alone, so "2'de" or "3'er" are not broken. Pure, so it is tested; `lib/narrator.ts` speaks what it returns.
 * (Selim, 7 December 2026: Öğren's narration brought over from Kotlin.)
 */
const UNIT = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const TEN = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const STEP_WORD: Record<string, string> = {
  "2": "ikişer",
  "3": "üçer",
  "4": "dörder",
  "5": "beşer",
  "6": "altışar",
  "7": "yedişer",
  "8": "sekizer",
  "9": "dokuzar",
  "10": "onar",
};

const NUMERIC = /(?<![\p{L}\p{N}])\d{1,7}(?![\p{L}\p{N}])/gu;
const FRACTION = /(?<![\p{L}\p{N}])(\d{1,6})\/(\d{1,6})(?![\p{L}\p{N}])/gu;
const DECIMAL = /(?<![\p{L}\p{N}])(\d{1,6}),(\d{1,5})(?![\p{L}\p{N}])/gu;
const PERCENT = /%\s*(\d{1,6})/gu;
const STEP_SUFFIX = /(?<![\p{L}\p{N}])(2|3|4|5|6|7|8|9|10)['’]?(?:er|şer|ar)(?!\p{L})/gu;

/** A whole number in words, up to 999 999 (larger ones stay digits, as in Kotlin). */
export function numberWords(n: number): string {
  if (n < 0) return "eksi " + numberWords(-n);
  if (n < 10) return UNIT[n];
  const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
  if (n < 100) return join(TEN[Math.floor(n / 10)], n % 10 === 0 ? "" : UNIT[n % 10]);
  if (n < 1000) {
    const h = Math.floor(n / 100);
    return join(h === 1 ? "yüz" : UNIT[h] + " yüz", n % 100 === 0 ? "" : numberWords(n % 100));
  }
  if (n < 1_000_000) {
    const k = Math.floor(n / 1000);
    return join(k === 1 ? "bin" : numberWords(k) + " bin", n % 1000 === 0 ? "" : numberWords(n % 1000));
  }
  return String(n);
}

/** "dörtte", "ikide", "onda": the denominator with the locative suffix by vowel harmony. */
function fractionalLocative(denominator: number): string {
  const stem = numberWords(denominator);
  const last = stem[stem.length - 1];
  if (!last) return stem;
  const vowel = [...stem].reverse().find((c) => "aeıioöuü".includes(c)) ?? "e";
  const front = "eiöü".includes(vowel);
  const hard = "pçtkfhsş".includes(last);
  return stem + (hard ? (front ? "te" : "ta") : front ? "de" : "da");
}

/** The text as it should be spoken. */
export function toSpeech(source: string): string {
  if (!source.trim()) return "";
  let text = source.trim();
  text = text.replace(STEP_SUFFIX, (_, n: string) => STEP_WORD[n]);
  text = text.replace(FRACTION, (whole, p: string, d: string) =>
    Number(d) === 0 ? whole : fractionalLocative(Number(d)) + " " + numberWords(Number(p)),
  );
  text = text.replace(DECIMAL, (_, integer: string, decimals: string) =>
    numberWords(Number(integer)) + " virgül " + [...decimals].map((c) => UNIT[Number(c)]).join(" "),
  );
  text = text.replace(PERCENT, (_, pct: string) => "yüzde " + numberWords(Number(pct)));
  // A spaced slash is a division; a tight 3/8 was a fraction, read above.
  text = text.replace(/(?<=\d)\s+\/\s+(?=\d)/g, " bölü ");
  text = text.replace(/(?<=\d)\s*\+\s*(?=\d)/g, " artı ");
  text = text.replace(/(?<=\d)\s+[-−]\s*(?=\d)/g, " eksi ");
  text = text.replace(/(?<=\d)\^\s*(?=\d)/g, " üzeri ");
  text = text
    .replaceAll("≤", " küçük veya eşittir ")
    .replaceAll("≥", " büyük veya eşittir ")
    .replaceAll("≠", " eşit değildir ")
    .replaceAll("×", " çarpı ")
    .replaceAll("√", " karekök ")
    .replaceAll("÷", " bölü ")
    .replaceAll("→", " sonra ")
    .replaceAll("=", " eşittir ")
    .replaceAll(" + ", " artı ")
    .replaceAll(" − ", " eksi ")
    .replaceAll(" - ", " eksi ")
    .replaceAll("°C", " derece selsiyus");
  // A negative number (-4, −3), leaving hyphenated words alone.
  text = text.replace(/(?<![\p{L}\p{N}])[-−](?=\d)/gu, "eksi ");
  text = text.replace(NUMERIC, (digits) => numberWords(Number(digits)));
  return text.replace(/\s{2,}/g, " ").trim();
}

/**
 * Which voice reads (Kotlin's LessonNarrator): a Turkish one that works offline, Turkey's before other Turkish ones. No
 * cloud voice: a child's lesson text doesn't leave the device, so without an offline Turkish voice there is no
 * narration (-1). Voices are as the browser or the Android plugin list them (`lang` "tr-TR", "tr_TR" or "tr").
 */
export function pickVoice(voices: readonly { lang: string; localService: boolean }[]): number {
  let best = -1;
  let bestScore = -1;
  voices.forEach((voice, i) => {
    const [language, country = ""] = voice.lang.replace("_", "-").toLowerCase().split("-");
    if (language !== "tr" || !voice.localService) return;
    const score = country === "tr" ? 1 : 0;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}
