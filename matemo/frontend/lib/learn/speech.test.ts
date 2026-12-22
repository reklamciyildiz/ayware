import { describe, expect, test } from "bun:test";
import { numberWords, pickVoice, toSpeech } from "./speech";

describe("numbers in words", () => {
  test("as Kotlin's TurkishMathSpeech.number", () => {
    expect(numberWords(0)).toBe("sıfır");
    expect(numberWords(7)).toBe("yedi");
    expect(numberWords(10)).toBe("on");
    expect(numberWords(19)).toBe("on dokuz");
    expect(numberWords(40)).toBe("kırk");
    expect(numberWords(100)).toBe("yüz");
    expect(numberWords(105)).toBe("yüz beş");
    expect(numberWords(342)).toBe("üç yüz kırk iki");
    expect(numberWords(1000)).toBe("bin");
    expect(numberWords(1001)).toBe("bin bir");
    expect(numberWords(25_430)).toBe("yirmi beş bin dört yüz otuz");
    expect(numberWords(100_000)).toBe("yüz bin");
    expect(numberWords(-4)).toBe("eksi dört");
    expect(numberWords(1_000_000)).toBe("1000000");
  });
});

describe("math read aloud", () => {
  test("operators between numbers", () => {
    expect(toSpeech("12 + 7 = 19")).toBe("on iki artı yedi eşittir on dokuz");
    expect(toSpeech("15 - 6 = 9")).toBe("on beş eksi altı eşittir dokuz");
    expect(toSpeech("3 × 4")).toBe("üç çarpı dört");
    expect(toSpeech("12 ÷ 3")).toBe("on iki bölü üç");
    expect(toSpeech("12 / 4")).toBe("on iki bölü dört");
    expect(toSpeech("2^3")).toBe("iki üzeri üç");
    expect(toSpeech("√49")).toBe("karekök kırk dokuz");
    expect(toSpeech("5 ≤ 7, 9 ≥ 2, 3 ≠ 4")).toBe("beş küçük veya eşittir yedi, dokuz büyük veya eşittir iki, üç eşit değildir dört");
  });

  test("fractions, decimals, percents", () => {
    expect(toSpeech("3/8")).toBe("sekizde üç");
    expect(toSpeech("1/2")).toBe("ikide bir");
    expect(toSpeech("1/4")).toBe("dörtte bir");
    expect(toSpeech("2/3")).toBe("üçte iki");
    expect(toSpeech("7/10")).toBe("onda yedi");
    expect(toSpeech("1/6")).toBe("altıda bir");
    expect(toSpeech("5/0")).toBe("beş/sıfır");
    expect(toSpeech("2,5")).toBe("iki virgül beş");
    expect(toSpeech("0,25")).toBe("sıfır virgül iki beş");
    expect(toSpeech("%25")).toBe("yüzde yirmi beş");
  });

  test("distributive suffixes and suffixed numbers stay words", () => {
    expect(toSpeech("4'er say")).toBe("dörder say");
    expect(toSpeech("2'şer")).toBe("ikişer");
    expect(toSpeech("10'ar")).toBe("onar");
    // "3'te" is a number with its suffix: the number is read, the suffix kept.
    expect(toSpeech("Saat 3'te")).toBe("Saat üç'te");
  });

  test("negative numbers, not hyphenated words", () => {
    expect(toSpeech("-4 ve −3")).toBe("eksi dört ve eksi üç");
    expect(toSpeech("alış-veriş")).toBe("alış-veriş");
    expect(toSpeech("°C")).toBe("derece selsiyus");
  });

  test("blank is blank, spaces squeezed", () => {
    expect(toSpeech("   ")).toBe("");
    expect(toSpeech("Sonuç  →  8")).toBe("Sonuç sonra sekiz");
  });
});

describe("the voice", () => {
  test("an offline Turkish voice, Turkey's first; never a cloud one", () => {
    expect(pickVoice([])).toBe(-1);
    expect(pickVoice([{ lang: "tr-TR", localService: false }])).toBe(-1);
    expect(pickVoice([{ lang: "en-US", localService: true }])).toBe(-1);
    expect(pickVoice([{ lang: "tr", localService: true }, { lang: "tr_TR", localService: true }])).toBe(1);
    expect(pickVoice([{ lang: "en-GB", localService: true }, { lang: "tr-CY", localService: true }])).toBe(1);
  });
});
