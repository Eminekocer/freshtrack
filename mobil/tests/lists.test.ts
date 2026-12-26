import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { suggestOrder } from "../src/ai/ordering.ts";
import { donatable, donationText } from "../src/data/donation.ts";
import { explainOrder, orderText } from "../src/data/orders.ts";
import { dateLabel, lateDays } from "../src/data/rules.ts";
import * as store from "../src/data/store.ts";
import { toDay } from "../src/lib/date.ts";
import { weight } from "../src/lib/format.ts";
import { memoryDb } from "./sqlite.ts";

const START = toDay(2026, 12, 22);
const s = () => store.getState();
const product = (name: string) => s().stock.find((p) => store.fullName(p.product).startsWith(name))!.product;
beforeEach(() => store.openStore(memoryDb(), () => START));

test("bağış listesi: son iki günün malı ve ayrı reyon girer, SKT'si geçen girmez", () => {
  assert.ok(donatable(s()).length > 0);
  assert.ok(donatable(s()).every(({ lot, expected }) => lot.daysLeft <= 1 && !lot.expired && expected >= 0 && expected <= lot.qty));
  // Kalması beklenenler önce gelir.
  const kept = donatable(s()).map((d) => d.expected > 0);
  assert.ok(kept.every((k, i) => !k || kept.slice(0, i).every(Boolean)));

  const pick = (type: "SKT" | "TETT") => s().lots.find((l) => l.product.dateType === type && l.daysLeft > 3)!, listed = (id: number) => donatable(s()).some((d) => d.lot.id === id);
  const meat = pick("SKT"), fruit = pick("TETT");
  assert.ok(!listed(meat.id) && !listed(fruit.id));
  assert.ok(!listed(store.redate(meat, START - 1)));
  assert.ok(listed(store.redate(s().lots.find((l) => l.id === fruit.id)!, START - 1)));
});

test("gıda bankasına giden mesaj", () => {
  const ayran = product("Sütaş Ayran"), milk = product("Sütaş Yarım yağlı süt");
  const gifts = [{ product: ayran, expiry: START + 1, qty: 3 }, { product: milk, expiry: START - 2, qty: 1 }];
  assert.equal(
    donationText(gifts, START, " Arka kapı, 21.00 "),
    [
      "Merhaba, 22 Aralık için bağışlamak istediğimiz ürünler:", "",
      `- ${store.fullName(ayran)}: 3 adet, ${ayran.dateType === "SKT" ? "son tüketim" : "tavsiye edilen tüketim"} 23 Aralık`,
      `- ${store.fullName(milk)}: 1 adet, tavsiye edilen tüketim 20 Aralık (geçti)`, "",
      `Toplam 4 adet, yaklaşık ${weight(3 * ayran.weight + milk.weight)}.`, "Teslim: Arka kapı, 21.00",
    ].join("\n"),
  );
  assert.ok(!donationText(gifts, START, "  ").includes("Teslim"));
});

test("depoya giden sipariş listesi reyon reyon yazılır", () => {
  const milk = product("Sütaş Yarım yağlı süt"), bread = product("Somun ekmek");
  assert.equal(
    orderText([{ product: bread, qty: 35 }, { product: milk, qty: 8 }], START + 1),
    ["Sipariş, 23 Aralık Çarşamba", "", "Süt ürünleri", `- ${store.fullName(milk)}: 8 adet`, "", "Fırın", `- ${store.fullName(bread)}: 35 adet`, "", "Toplam 2 ürün, 43 adet"].join("\n"),
  );
});

test("siparişin nedeni hesaptaki sayılarla anlatılır", () => {
  const order = (change: object) => suggestOrder({ rate: 10, weekday: 2, shelfLife: 30, days: 2, lots: [], ...change });
  assert.match(explainOrder(order({}), 2), /^Yarın sabah rafta kalmıyor\. 2 günde yaklaşık \d+ adet satılıyor\. Satış fazla olursa diye \d+ adet yedek eklendi\.$/);
  assert.match(explainOrder(order({ lots: [{ qty: 200, left: 20 }] }), 2), /^Yarın sabah rafta yaklaşık 19\d adet kalıyor\. 2 günde .* satılıyor, sipariş gerekmiyor\.$/);
  assert.match(explainOrder(order({ shelfLife: 2, days: 7 }), 7), /Raf ömrü kısa olduğu için 2 günlük önerildi\.$/);
  assert.match(explainOrder(order({ lots: [{ qty: 60, left: 1 }] }), 2), /\d+ adedinin tarihi satılmadan doluyor/);
  assert.match(explainOrder(order({ rate: 0.1, days: 1 }), 1), /Yarın bir adetten az satılıyor/);
});

test("tarih yazıları ve ayrı reyon süresi", () => {
  const label = (daysLeft: number, late = false) => dateLabel({ daysLeft, late });
  assert.deepEqual([label(0), label(1), label(5)], ["Bugün son gün", "Yarın", "5 gün"]);
  assert.deepEqual([label(-1, true), label(-3, true), label(-1)], ["Tavsiye tarihi dün geçti", "Tavsiye tarihi 3 gün önce geçti", "Tarihi dün geçti"]);
  const days = (dateType: "SKT" | "TETT", shelfLife: number, name = "Makarna 500 g") => lateDays({ dateType, shelfLife, name });
  assert.deepEqual([days("SKT", 200), days("TETT", 5), days("TETT", 120), days("TETT", 700)], [0, 1, 12, 30]);
  assert.deepEqual([days("TETT", 28, "Gezen tavuk yumurtası 10'lu"), days("TETT", 28, "Yumurta L boy 15'li"), days("TETT", 300, "Yumurtalı erişte")], [0, 0, 30]);
});
