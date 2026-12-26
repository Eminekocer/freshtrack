import assert from "node:assert/strict";
import { test } from "node:test";
import { dayFull, dayLong, fromDay, toDay, weekday } from "../src/lib/date.ts";
import { gramsIn, productDefaults } from "../src/data/defaults.ts";
import { CATEGORIES, DEMO_PRODUCTS, type Category } from "../src/data/market.ts";
import { barcodeBars, cleanBarcode, isBarcode, newProductFrom, storeBarcode } from "../src/lib/barcode.ts";
import { cropOf } from "../src/lib/crop.ts";
import { discounted, money, number, ofThem, parseNumber, searchKey, weight } from "../src/lib/format.ts";
import { poisson, random } from "../src/lib/random.ts";

test("tarih", () => {
  const d = toDay(2026, 12, 22);
  assert.equal(dayLong(d), "22 Aralık Salı");
  assert.equal(dayFull(d + 14), "5 Ocak 2027");
  assert.equal(weekday(toDay(1970, 1, 1)), 3);
  assert.deepEqual(fromDay(toDay(2028, 2, 29)), { year: 2028, month: 2, day: 29 });
  // Yaz saati geçişinde gün kaymaz.
  assert.equal(toDay(2027, 3, 29) - toDay(2027, 3, 28), 1);
});

test("sayı ve para", () => {
  assert.equal(number(1234567.891, 2), "1.234.567,89");
  assert.equal(number(-0.4), "0");
  assert.equal(money(48), "48\u00a0TL");
  assert.equal(money(28.8), "28,80\u00a0TL");
  assert.equal(money(discounted(48, 40)), "28,80\u00a0TL");
  assert.equal(discounted(92, 70), 27.6);
  assert.equal(weight(0.85), "850\u00a0g");
  assert.equal(weight(12.44), "12,4\u00a0kg");
  assert.equal(weight(1240), "1.240\u00a0kg");
  assert.equal(weight(0), "0\u00a0kg");
});

test("elle yazılan sayı", () => {
  assert.deepEqual(["45,90", "45.9", " 12 ", "0", "", "abc", "-3", "1,2,3"].map(parseNumber), [45.9, 45.9, 12, 0, 0, 0, 0, 0]);
});

test("barkod", () => {
  assert.ok(isBarcode("4006381333931") && isBarcode("96385074"));
  assert.ok(!["4006381333932", "400638133393", "96385075", "abc", ""].some(isBarcode));
  // Aynı barkod kimi telefonda 12, kimisinde 13 haneli gelir.
  assert.equal(cleanBarcode("036000291452"), "0036000291452");
  assert.ok(isBarcode(cleanBarcode("036000291452")));
  assert.equal(cleanBarcode("96385074"), "96385074");
  const own = [1, 37, 38, 4000].map(storeBarcode);
  assert.ok(own.every(isBarcode));
  assert.ok(DEMO_PRODUCTS.every((p) => isBarcode(p.barcode)));
  assert.equal(new Set(DEMO_PRODUCTS.map((p) => p.barcode)).size, DEMO_PRODUCTS.length);
  assert.deepEqual([barcodeBars("4006381333931").length, barcodeBars("96385074").length], [95, 67]);
  assert.equal(barcodeBars("96385074"), "1010001011010111101111010110111010101001110111001010001001011100101");
});

test("aramadan yeni ürüne geçiş", () => {
  assert.deepEqual([" 96385074 ", "036000291452", "keçi peyniri", "123", " "].map(newProductFrom), [{ barcode: "96385074" }, { barcode: "0036000291452" }, { name: "keçi peyniri" }, { name: "123" }, {}]);
});

test("çerçevenin fotoğraftaki yeri", () => {
  const screen = { width: 400, height: 800 }, frame = { x: 50, y: 300, width: 300, height: 100 };
  // Fotoğraf ekranla aynı oranda: düz büyütme.
  assert.deepEqual(cropOf(frame, screen, { width: 1200, height: 2400 }, 0), { originX: 150, originY: 900, width: 900, height: 300 });
  // 3:4 fotoğraf: yanlardan ekrana sığmayan 100'er birim var.
  assert.deepEqual(cropOf(frame, screen, { width: 1800, height: 2400 }, 0), { originX: 450, originY: 900, width: 900, height: 300 });
  // Pay fotoğrafın dışına taşmaz.
  assert.deepEqual(cropOf(frame, screen, { width: 1200, height: 2400 }, 1000), { originX: 0, originY: 0, width: 1200, height: 2400 });
});

test("yeni ürünün yazılmayan bilgileri benzer ürünlerden gelir", () => {
  for (const c of CATEGORIES) {
    const d = productDefaults(c, "");
    assert.ok(d.costShare > 0.3 && d.costShare < 1 && d.weight > 0 && d.shelfLife >= 1 && d.baseRate >= 1, c);
  }
  const cases: [Category, string, number, "SKT" | "TETT"][] = [
    ["Süt ürünleri", "Tam yağlı süt 1 L", 120, "TETT"], ["Süt ürünleri", "Taze kaşar 400 g", 150, "TETT"], ["Süt ürünleri", "Sütlaç", 21, "SKT"], ["Süt ürünleri", "Meyveli Yoğurt 4x100 g", 28, "SKT"],
    ["İçecek", "Ayran 200 ml", 21, "SKT"], ["Şarküteri", "Dana Kangal Sucuk", 90, "TETT"], ["Temel gıda", "Organik yumurta 6'lı", 26, "TETT"],
    // Yumurtaya benzemeyen temel gıda kuru gıdadır; "tavuk" kelimesi onu yumurta yapmaz.
    ["Temel gıda", "Çikolata 36 g", 365, "TETT"], ["Temel gıda", "Tavuk bulyon", 365, "TETT"], ["Temel gıda", "", 365, "TETT"],
  ];
  for (const [category, name, days, type] of cases) {
    const d = productDefaults(category, name);
    assert.deepEqual([d.shelfLife, d.dateType], [days, type], name);
  }
});

test("addaki miktar", () => {
  const cases: [string, number][] = [
    ["Yoğurt 1,5 kg", 1500], ["Çikolata 36 g", 36], ["Süt 1\u00a0L", 1000], ["Kola 33cl", 330], ["Bisküvi 10 x 28 g", 280], ["Meyveli yoğurt 4x100 GR", 400],
    ["Yumurta L boy 15'li", 0], ["10 lu yumurta", 0], ["%3 yağlı süt 200 ml", 200], ["Simit", 0], ["", 0],
  ];
  for (const [name, grams] of cases) assert.equal(gramsIn(name), grams, name);
});

test("sayı ekleri", () => {
  const cases: [number, string][] = [
    [0, "0'ı"], [1, "1'i"], [2, "2'si"], [3, "3'ü"], [4, "4'ü"], [5, "5'i"], [6, "6'sı"], [7, "7'si"], [8, "8'i"], [9, "9'u"], [10, "10'u"], [20, "20'si"],
    [30, "30'u"], [40, "40'ı"], [50, "50'si"], [60, "60'ı"], [70, "70'i"], [80, "80'i"], [90, "90'ı"], [100, "100'ü"], [46, "46'sı"], [1000, "1.000'i"],
  ];
  for (const [n, of] of cases) assert.equal(ofThem(n), of);
});

test("arama anahtarı", () => {
  assert.equal(searchKey("Çeri DOMATES"), "ceri domates");
  assert.equal(searchKey("Ispanak İÇECEK"), "ispanak icecek");
});

test("rastgelelik tekrarlanır ve indirim satışı azaltmaz", () => {
  assert.equal(random(1, 2, 3)(), random(1, 2, 3)());
  assert.notEqual(random(1, 2, 3)(), random(1, 2, 4)());
  const r = random(42);
  let sum = 0;
  for (let i = 0; i < 4000; i++) {
    const u = r(), n = poisson(7, u);
    sum += n;
    assert.ok(poisson(9, u) >= n);
  }
  assert.ok(Math.abs(sum / 4000 - 7) < 0.15, `ortalama ${sum / 4000}`);
});
