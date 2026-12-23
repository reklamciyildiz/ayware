import { describe, expect, test } from "bun:test";

/**
 * The ad `video/videolar/007-oruntu-totem` was recorded on these five tasks (Hareketli Totemler, 3rd grade, Orta, seed
 * 1); the finger taps them by place. A change to the game that alters them silently breaks the ad: re-record it
 * (ayware/video/README.md) and update this list with it.
 */
const KAYIT = [{"is":"complete","soru":"Sıradaki taşı seç.","sira":["Büyük sol","Küçük aşağı","Büyük sağ","Küçük yukarı","Büyük sol","Küçük aşağı"],"secenekler":["Büyük sol","Büyük aşağı","Büyük sağ","Küçük sağ"],"cevap":[2]},{"is":"place","soru":"Boş yuvaya gelecek taşı seç.","sira":["Büyük sol","Küçük aşağı","Büyük sağ","Küçük yukarı","Büyük sol","Küçük aşağı","Büyük sağ"],"secenekler":["Küçük yukarı","Büyük aşağı","Küçük sol","Küçük aşağı"],"cevap":[3]},{"is":"order","soru":"Üç taşı doğru sırayla seç.","sira":["Büyük aşağı","Küçük sol","Büyük yukarı","Küçük sağ","Büyük aşağı","Küçük sol"],"secenekler":["Küçük sağ","Büyük aşağı","Büyük yukarı"],"cevap":[2,0,1]},{"is":"rule","soru":"Bu örüntü hangi kurala uyuyor?","sira":["Büyük aşağı","Küçük sağ","Büyük yukarı","Küçük sol","Büyük aşağı","Küçük sağ"],"secenekler":["Yönler her adımda sola döner; boyut 2 taşta bir tekrar eder","Ok her adımda yarım tur döner; boyut 2 taşta bir tekrar eder","Yönler her adımda sağa döner; boyut 2 taşta bir tekrar eder","Yönler her adımda sola döner; boyut 3 taşta bir tekrar eder"],"cevap":[0]},{"is":"spot","soru":"Kuralı bozan taşa dokun.","sira":["Büyük sol","Küçük yukarı","Büyük yukarı","Küçük aşağı","Büyük sol","Küçük yukarı","Büyük sağ"],"secenekler":[],"cevap":[2]}];

describe("Örüntü Ormanı reklamı: totemler", () => {
  test("the recorded tasks still come from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/007-oruntu-totem/senaryo.mjs";
    const { sorular } = await import(yol);
    expect(sorular).toEqual(KAYIT);
  });
});
