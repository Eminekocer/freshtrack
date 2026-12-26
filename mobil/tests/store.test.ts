import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEMO_PRODUCTS } from "../src/data/market.ts";
import { orderable, planOrder } from "../src/data/orders.ts";
import * as store from "../src/data/store.ts";
import { isBarcode } from "../src/lib/barcode.ts";
import { toDay } from "../src/lib/date.ts";
import { memoryDb } from "./sqlite.ts";

const START = toDay(2026, 12, 22);
let db: ReturnType<typeof memoryDb>, now = START;
const s = () => store.getState();
const one = (sql: string, ...p: number[]) => Object.values(db.getAllSync<Record<string, number>>(sql, p)[0])[0];

/** Her partinin adedi, hareketlerinin toplamına eşit olmalı. */
function checkBooks() {
  assert.equal(
    one(`SELECT COUNT(*) FROM batches b WHERE qty != (SELECT COALESCE(SUM(CASE WHEN kind IN ('in', 'count') THEN m.qty ELSE -m.qty END), 0) FROM moves m WHERE m.batchId = b.id)`),
    0,
  );
  assert.equal(one("SELECT COUNT(*) FROM batches WHERE qty < 0"), 0);
  // Aynı ürünün aynı tarihli stoğu iki ayrı parti olarak görünmemeli.
  assert.equal(one("SELECT COUNT(*) FROM (SELECT 1 FROM batches WHERE qty > 0 GROUP BY productId, expiry HAVING COUNT(*) > 1)"), 0);
}

beforeEach(() => {
  now = START;
  db = memoryDb();
  store.openStore(db, () => now);
  db.execSync("CREATE INDEX test_batch ON moves (batchId)"); // checkBooks hızlansın
});

/** Kendi rafında bir ürün; tek partisini `lot()` verir. */
function ownShelf(change: Partial<store.ProductInput> = {}) {
  store.reset("own");
  const id = store.addProduct(biscuit(change));
  return { id, lot: () => s().stock.find((x) => x.product.id === id)!.lots[0], rate: () => s().stock.find((x) => x.product.id === id)!.rate };
}
const later = (days: number) => {
  now += days;
  store.syncToday();
};
/** Test ürünü; istenen alanlar değiştirilebilir. */
const biscuit = (change: Partial<store.ProductInput> = {}): store.ProductInput => ({
  barcode: "8690000000012", brand: "Deneme", name: "Bisküvi 200 g", category: "Temel gıda", price: 25, cost: 18, weight: 0.2, shelfLife: 90, dateType: "TETT", baseRate: 6, photo: "", ...change,
});

test("ilk açılışta demo market hazır ve hesaplar tutarlı", () => {
  assert.equal(s().today, START);
  assert.equal(s().stock.length, DEMO_PRODUCTS.length);
  assert.ok(s().lots.length > 40 && s().pending.length >= 3, `${s().lots.length} parti, ${s().pending.length} öneri`);
  assert.ok(s().lots.every((l) => l.daysLeft >= 0 && l.qty > 0));
  checkBooks();
});

test("öneri uygulanınca fiyat düşer, geri alınınca eski hâline döner", () => {
  const lot = s().pending[0], count = s().pending.length;
  store.decide(lot, lot.advice.suggested);
  const after = s().lots.find((l) => l.id === lot.id)!;
  assert.equal(after.discount, lot.advice.suggested);
  assert.ok(after.price < lot.price && !after.pending);
  assert.equal(s().pending.length, count - 1);
  assert.equal(store.undoDecision(), lot.id);
  assert.equal(s().pending.length, count);
  assert.equal(s().lots.find((l) => l.id === lot.id)!.discount, lot.discount);
});

test("geçilen öneri aynı gün yeniden sorulmaz, ertesi gün sorulabilir", () => {
  const lot = s().pending.find((l) => l.daysLeft > 1) ?? s().pending[0];
  store.decide(lot, lot.discount);
  assert.ok(!s().pending.some((l) => l.id === lot.id));
  assert.equal(s().lots.find((l) => l.id === lot.id)!.discount, lot.discount);
});

test("mal kabul: aynı tarihli parti birleşir, geçmiş tarih girilemez", () => {
  const p = s().stock[0].product, before = s().stock[0].qty;
  const id = store.receive(p.id, START + 30, 12);
  assert.equal(store.receive(p.id, START + 30, 8), id);
  assert.equal(s().lots.find((l) => l.id === id)!.qty, 20);
  assert.equal(s().stock[0].qty, before + 20);
  assert.throws(() => store.receive(p.id, START - 1, 5));
  assert.throws(() => store.receive(p.id, START + 1, 0));
  checkBooks();
});

test("raf ömrü paketteki daha uzun tarihten öğrenilir, kısa tarih onu kısaltmaz", () => {
  const { id, shelfLife } = s().stock[0].product, now = () => s().stock.find((x) => x.product.id === id)!.product.shelfLife;
  store.receive(id, START + shelfLife + 40, 3);
  assert.equal(now(), shelfLife + 40);
  store.receive(id, START + 1, 3);
  assert.equal(now(), shelfLife + 40);
});

test("sayım, bağış ve fire", () => {
  const lot = s().lots.find((l) => l.qty > 10)!;
  store.recount(lot, lot.qty - 3, "sale");
  store.recount(s().lots.find((l) => l.id === lot.id)!, lot.qty + 2, "sale");
  const now2 = s().lots.find((l) => l.id === lot.id)!;
  assert.equal(now2.qty, lot.qty + 2);
  store.remove(now2, "donate", 4);
  store.remove(s().lots.find((l) => l.id === lot.id)!, "waste");
  assert.ok(!s().lots.some((l) => l.id === lot.id));
  checkBooks();
});

test("gün bitince satışlar işlenir, kalanlar bağışlanır, ertesi sabaha geçilir", () => {
  for (const lot of s().pending) store.decide(lot, lot.advice.suggested);
  assert.equal(s().pending.length, 0);
  const moves = one("SELECT COUNT(*) FROM moves"), closing = store.playDay();
  assert.equal(one("SELECT COUNT(*) FROM moves"), moves, "karar verilmeden kayıt yapılmaz");
  assert.ok(closing.sales.sold > 50 && closing.sales.extra > 0);
  store.finishDay(closing, "donate");
  assert.equal(s().today, START + 1);
  assert.ok(s().lots.every((l) => l.daysLeft >= 0));
  assert.equal(one("SELECT COALESCE(SUM(qty), 0) FROM moves WHERE day = ? AND kind = 'waste'", START), 0);
  assert.equal(one("SELECT COALESCE(SUM(qty), 0) FROM moves WHERE day = ? AND kind = 'donate'", START), closing.leftovers.reduce((a, l) => a + l.qty, 0));
  checkBooks();
});

test("aynı gün iki kez oynanırsa sonuç değişmez", () => {
  assert.deepEqual(store.playDay().sales, store.playDay().sales);
});

test("günler sonra açılınca demo market bugüne gelir", () => {
  now = START + 9;
  store.syncToday();
  assert.equal(s().today, START + 9);
  assert.ok(s().lots.length > 40 && s().lots.every((l) => l.daysLeft >= 0));
  checkBooks();
  now = START + 200;
  store.syncToday();
  assert.equal(s().today, START + 200);
  assert.equal(s().started, START + 186);
  checkBooks();
});

test("FreshTrack'li günlerde fire eskiye göre belirgin az", () => {
  const rows = store.wasteByDay(s()).filter((r) => r.kind === "waste"), { started, today } = s();
  const perDay = (from: number, to: number) => rows.filter((r) => r.day >= from && r.day < to).reduce((a, r) => a + r.kg, 0) / (to - from);
  assert.ok(perDay(started, today) < 0.5 * perDay(started - 56, started));
});

test("kendi rafım: raf boş başlar, yeni ürün eklenir, demo malı gelmez", () => {
  store.reset("own");
  assert.equal(s().lots.length, 0);
  const id = store.addProduct(biscuit());
  assert.equal(store.findByBarcode(s(), "8690000000012")!.id, id);
  store.receive(id, START + 2, 40);
  assert.ok(s().lots[0].advice.suggested > 0 && s().pending.length === 1);
  checkBooks();
});

test("SKT geçince ürün satılamaz ve bağışlanamaz", () => {
  const { id, lot } = ownShelf({ dateType: "SKT" });
  store.receive(id, START + 2, 40);
  later(3);
  assert.deepEqual([lot().daysLeft, lot().late, lot().expired, lot().pending], [-1, false, true, false]);
  assert.equal(s().stock.find((x) => x.product.id === id)!.qty, 0, "satılamayan mal stok sayılmaz");
  assert.throws(() => store.remove(lot(), "donate"));
  store.remove(lot(), "waste");
  assert.equal(s().lots.length, 0);
  checkBooks();
});

test("TETT geçince ürün ayrı reyonda satılabilir ve bağışlanabilir, süresi dolunca kaldırılır", () => {
  const { id, lot } = ownShelf(); // raf ömrü 90 gün: ayrı reyonda en çok 9 gün
  store.receive(id, START + 2, 40);
  later(3);
  assert.deepEqual([lot().daysLeft, lot().sellDays, lot().late, lot().expired], [-1, 8, true, false]);
  assert.ok(lot().advice.suggested > 0 && s().pending.length === 1, "ayrı reyon için indirim önerilir");
  store.receive(id, now + 60, 10);
  assert.equal(s().stock.find((x) => x.product.id === id)!.lots[1].ahead, 0, "ayrı reyondaki mal yeni malın sırasına girmez");
  store.remove(lot(), "donate", 5);
  assert.equal(lot().qty, 35);
  later(8);
  assert.ok(lot().late && !lot().expired);
  later(1);
  assert.ok(lot().expired);
  assert.throws(() => store.remove(lot(), "donate"));
  checkBooks();
});

test("yumurta TETT taşısa da tarihinden sonra satılamaz, yumurtalı erişte satılabilir", () => {
  for (const [name, late] of [["Gezen tavuk yumurtası 10'lu", false], ["Yumurta 15'li", false], ["Yumurtalı erişte 400 g", true]] as const) {
    const { id, lot } = ownShelf({ name });
    store.receive(id, START, 10);
    later(1);
    assert.equal(lot().late, late, name);
    now = START;
  }
});

test("günlük satış, sayımın ne sıklıkla yapıldığından etkilenmez", () => {
  for (const every of [1, 2, 7]) {
    now = START;
    const { id, lot, rate } = ownShelf({ baseRate: 12 });
    store.receive(id, START + 80, 200);
    for (let day = every; day <= 28; day += every) {
      later(every);
      store.recount(lot(), lot().qty - 4 * every, "sale");
    }
    assert.ok(Math.abs(rate() - 4) < 0.7, `${every} günde bir sayım: ${rate()}`);
    const chart = store.salesByDay(s(), id, 14);
    assert.ok(chart.every((d) => Math.abs(d.qty - 4) < 1e-9), "grafikte satış, sayılmayan günlere bölünür");
  }
});

test("değişmeyen sayım, ürünün satılmadığını öğretir; bozulan mal satış sayılmaz", () => {
  const { id, lot, rate } = ownShelf({ baseRate: 6 });
  store.receive(id, START + 80, 30);
  later(4);
  assert.equal(lot().unseen, 4);
  store.recount(lot(), 25, "waste");
  assert.deepEqual([rate(), lot().unseen], [6, 4]);
  store.recount(lot(), 25, "sale");
  assert.deepEqual([rate(), lot().unseen], [2, 0], "4 günde 0 satış, ilk tahmin 2 günlük satış kadar sayılır");
  assert.equal(store.productHistory(s(), id)[0].qty, 0);
  checkBooks();
});

test("iki partisi olan ürünün günleri iki kez sayılmaz", () => {
  const { id, rate } = ownShelf({ baseRate: 5 });
  store.receive(id, START + 40, 50);
  store.receive(id, START + 60, 50);
  later(5);
  for (const [i, sold] of [[0, 20], [1, 5]]) {
    const l = s().stock.find((x) => x.product.id === id)!.lots[i];
    store.recount(l, l.qty - sold, "sale");
  }
  assert.equal(rate(), (25 + 2 * 5) / (5 + 2));
});

test("yanlış girilen tarih değiştirilir, aynı tarihli partiyle birleşir", () => {
  const { id, lot } = ownShelf({ shelfLife: 30 });
  store.receive(id, START + 300, 12);
  assert.equal(lot().product.shelfLife, 300);
  assert.equal(store.redate(lot(), START + 3), lot().id);
  assert.deepEqual([lot().daysLeft, lot().qty, lot().product.shelfLife], [3, 12, 30], "yanlış tarihten öğrenilen raf ömrü de düzelir");
  store.decide(lot(), 20);
  const other = store.receive(id, START + 5, 8);
  assert.equal(store.redate(lot(), START + 5), other);
  assert.deepEqual([s().lots.length, lot().id, lot().qty, lot().initial], [1, other, 20, 20]);
  assert.equal(one("SELECT COUNT(*) FROM moves WHERE batchId = ?", other), 2);
  store.redate(lot(), START - 2);
  assert.ok(lot().late, "tarihi geçmiş de yazılabilir");
  assert.equal(one("SELECT COALESCE(SUM(qty), 0) FROM moves WHERE kind = 'waste'"), 0);
  checkBooks();
});

test("mal girişi, sayım, bağış ve çöp geri alınır", () => {
  const { id, lot } = ownShelf();
  const rows = () => store.productHistory(s(), id), undoLast = () => store.undoMoves([rows()[0].id]);
  store.receive(id, START + 20, 30);
  for (const [act, left] of [
    [() => store.recount(lot(), 22, "sale"), 22], [() => store.recount(lot(), 26, "waste"), 26], [() => store.recount(lot(), 34, "sale"), 34],
    [() => store.recount(lot(), 3, "error"), 3], [() => store.remove(lot(), "donate", 6), 24], [() => store.remove(lot(), "waste", 1), 29],
  ] as const) {
    const move = act()!;
    assert.equal(lot().qty, left);
    assert.ok(store.undoMoves([move]));
    assert.equal(lot().qty, 30);
    checkBooks();
  }
  assert.equal(store.wasteByDay(s()).length, 0, "geri alınan kayıt Etki ekranında kalmaz");

  // Sonradan yapılan sayım son sözü söyler; önceki kayıtlar ancak o geri alınınca değişebilir.
  store.remove(lot(), "donate", 5);
  store.recount(lot(), 20, "sale");
  assert.deepEqual(rows().map((r) => r.canUndo), [1, 0, 0]);
  assert.equal(store.undoMoves([rows()[1].id]), false);
  assert.ok(undoLast() && undoLast() && undoLast());
  assert.equal(s().lots.length, 0);
  assert.equal(one("SELECT COUNT(*) FROM batches"), 0, "hiç girilmemiş gibi olur");
});

test("birkaç üründe yapılan bağış birlikte geri alınır; biten parti rafa döner", () => {
  const { id, lot } = ownShelf(), other = store.addProduct(biscuit({ barcode: "8690000000029" }));
  store.receive(id, START + 1, 4);
  store.receive(other, START + 1, 6);
  const moves = store.removeAll(s().lots.map((l) => ({ lot: l, qty: l.qty })), "donate");
  assert.equal(s().lots.length, 0);
  // Bağıştan sonra aynı tarihli yeni mal girilmişse geri dönen parti onunla birleşir.
  store.receive(id, START + 1, 10);
  assert.ok(store.undoMoves(moves));
  assert.deepEqual([lot().qty, s().lots.length], [14, 2]);
  checkBooks();
});

test("örnek marketin kendi kayıtları geri alınamaz", () => {
  const rows = store.productHistory(s(), s().stock[0].product.id);
  assert.ok(rows.length && rows.every((r) => !r.canUndo && r.qty !== 0));
  assert.equal(store.undoMoves([rows[0].id]), false);
});

test("kapanışta kalan TETT'li ürün istenirse ayrı reyona geçer", () => {
  const id = store.addProduct(biscuit({ baseRate: 0.01 }));
  store.receive(id, START, 20);
  const closing = store.playDay(), mine = closing.leftovers.find((l) => l.product.id === id)!;
  assert.ok(mine.canStay);
  assert.ok(closing.leftovers.every((l) => l.canStay === (l.product.dateType === "TETT" && !/yumurta/i.test(l.product.name))));
  store.finishDay(closing, "donate", true);
  const lot = s().lots.find((l) => l.productId === id)!;
  assert.ok(lot.late && lot.qty === mine.qty);
  assert.equal(one("SELECT COALESCE(SUM(qty), 0) FROM moves WHERE day = ? AND kind = 'donate'", START), closing.leftovers.reduce((a, l) => a + (l.canStay ? 0 : l.qty), 0));
  store.finishDay(store.playDay(), "donate");
  assert.ok(!s().lots.some((l) => l.late));
  checkBooks();
});

test("tarihi geçmiş olarak düzeltilen mal kapanışta bağışlanmaz, çöp sayılır", () => {
  const lot = s().lots.find((l) => l.product.dateType === "SKT" && l.daysLeft > 3)!;
  store.redate(lot, START - 3);
  const closing = store.playDay();
  assert.deepEqual(closing.spoiled.map((l) => [l.product.id, l.qty]), [[lot.productId, lot.qty]]);
  store.finishDay(closing, "donate");
  assert.equal(one("SELECT SUM(qty) FROM moves WHERE day = ? AND kind = 'waste'", START), lot.qty);
  checkBooks();
});

test("onaylanan sipariş ertesi sabah gelir, onaylanmazsa alışkanlık sürer", () => {
  const mine = store.addProduct(biscuit()), first = s().stock[0].product.id;
  store.saveOrder(new Map([[mine, 9], [first, 7], [s().stock[1].product.id, 0]]));
  assert.deepEqual([...s().order!], [[first, 7], [mine, 9]]);
  store.saveOrder(null);
  assert.equal(s().order, null);
  store.saveOrder(new Map([[mine, 9], [first, 7]]));
  store.finishDay(store.playDay(), "donate");
  assert.deepEqual(db.getAllSync<{ productId: number; qty: number }>("SELECT productId, qty FROM moves WHERE kind = 'in' AND day = ? ORDER BY productId", [START + 1]).map((r) => [r.productId, r.qty]), [[first, 7], [mine, 9]]);
  assert.equal(s().order, null);
  store.finishDay(store.playDay(), "donate");
  assert.ok(one("SELECT COUNT(*) FROM moves WHERE kind = 'in' AND day = ?", START + 2) > 5);
  checkBooks();
});

test("sipariş, uygulama kapalıyken de gününde gelir", () => {
  const id = store.addProduct(biscuit());
  store.saveOrder(new Map([[id, 11]]));
  later(4);
  assert.equal(one("SELECT day FROM moves WHERE kind = 'in' AND productId = ?", id), START + 1);
  assert.equal(one("SELECT COUNT(*) FROM orders"), 0);
  checkBooks();
});

test("kendi rafında sipariş, mal girilene kadar beklenir ve öneriden düşülür", () => {
  const { id } = ownShelf({ baseRate: 6 }), mine = () => s().stock.find((x) => x.product.id === id)!, plan = () => planOrder(s(), mine(), 2, 9);
  assert.deepEqual(orderable(s()).map((p) => p.product.id), [id], "hiç rafa girmemiş hazır ürünler listelenmez");
  const wanted = plan().qty;
  assert.ok(wanted >= 12 && wanted < 24, `${wanted}`);
  store.saveOrder(new Map([[id, wanted]]));
  later(1);
  assert.deepEqual([...s().incoming], [[id, wanted]]);
  assert.ok(plan().qty < wanted, "yolda olan mal yeniden istenmez");
  store.receive(id, now + 60, wanted);
  assert.equal(s().incoming.size, 0);
  later(2);
  // İki gündür sayılmadı: rafta olduğundan az kaldığı varsayılır.
  const stale = plan();
  store.recount(mine().lots[0], wanted, "sale");
  assert.ok(stale.left < wanted && stale.qty > plan().qty);
  store.saveOrder(new Map([[id, 8]]));
  store.receive(id, now + 60, 1);
  assert.deepEqual([...s().order!], [[id, 8]], "bugün girilen mal yarının siparişini silmez");
});

test("sıfırlama bildirim ve teslim ayarlarına dokunmaz", () => {
  store.saveSetting("evening", 19);
  store.saveSetting("pickup", "Arka kapı, 21.00'e kadar");
  store.reset("own");
  assert.deepEqual([store.getSetting("evening"), store.getSetting("morning"), store.getPickup()], [19, 0, "Arka kapı, 21.00'e kadar"]);
});

test("ürün eklenir, düzenlenir, silinir; aynı barkod iki kez eklenemez", () => {
  const id = store.addProduct(biscuit()), count = s().stock.length;
  assert.equal(count, DEMO_PRODUCTS.length + 1);
  assert.throws(() => store.addProduct(biscuit({ name: "Başka ürün" })));
  assert.equal(s().stock.length, count);

  const lot = store.receive(id, START + 5, 10);
  store.updateProduct(id, biscuit({ name: "Bisküvi 250 g", price: 30, photo: "1.jpg" }));
  const { product, lots } = s().stock.find((x) => x.product.id === id)!;
  assert.deepEqual([store.fullName(product), product.price, product.photo], ["Deneme Bisküvi 250\u00a0g", 30, "1.jpg"]);
  assert.equal(lots[0].price, 30, "yeni fiyat raftaki partiye de yansır");

  store.decide(s().lots.find((l) => l.id === lot)!, 20);
  store.recount(s().lots.find((l) => l.id === lot)!, 7, "sale");
  store.deleteProduct(id);
  assert.equal(s().stock.length, DEMO_PRODUCTS.length);
  assert.ok(!s().lots.some((l) => l.productId === id));
  for (const table of ["moves", "batches"]) assert.equal(one(`SELECT COUNT(*) FROM ${table} WHERE productId = ?`, id), 0);
  assert.equal(one("SELECT COUNT(*) FROM decisions WHERE batchId NOT IN (SELECT id FROM batches)"), 0);
  assert.notEqual(store.addProduct(biscuit()), id, "silinen ürünün numarası yeniden verilmez");
  checkBooks();
});

test("hazır listedeki ürün de silinebilir, günler yaşanmaya devam eder", () => {
  const gone = s().stock[0].product.id;
  store.deleteProduct(gone);
  store.finishDay(store.playDay(), "donate");
  now = START + 5;
  store.syncToday();
  assert.equal(s().today, START + 5);
  assert.ok(!s().stock.some((x) => x.product.id === gone) && !s().lots.some((l) => l.productId === gone));
  checkBooks();
});

test("barkodsuz ürüne listede olmayan bir numara verilir", () => {
  const first = store.freeBarcode(s());
  assert.ok(isBarcode(first) && !store.findByBarcode(s(), first));
  store.addProduct(biscuit({ barcode: first }));
  assert.notEqual(store.freeBarcode(s()), first);
});

test("önceki sürümün kayıtları silinmeden yeni düzene geçer", () => {
  for (const mode of ["own", "demo"] as const) {
    now = START;
    const old = memoryDb();
    db = old;
    store.openStore(old, () => now);
    store.reset(mode);
    const id = store.addProduct(biscuit({ baseRate: 10 }));
    store.receive(id, START + 60, 100);
    store.saveSetting("morning", 8);
    // 2. sürüm: since sütunu ve sipariş tablosu yok, sayımlar yalnızca yapıldıkları güne yazılmış.
    old.execSync(`ALTER TABLE moves DROP COLUMN since; DROP TABLE orders; PRAGMA user_version = 2;
      INSERT INTO moves (batchId, productId, day, kind, qty) SELECT id, productId, ${START + 7}, 'sale', 28 FROM batches WHERE productId = ${id};
      INSERT INTO moves (batchId, productId, day, kind, qty) SELECT id, productId, ${START + 14}, 'sale', 28 FROM batches WHERE productId = ${id};
      UPDATE batches SET qty = 44 WHERE productId = ${id}; UPDATE meta SET value = ${START + 14} WHERE key = 'today';`);
    now = START + 14;
    store.openStore(old, () => now);
    assert.equal(one("PRAGMA user_version"), 3);
    const mine = s().stock.find((x) => x.product.id === id)!;
    assert.deepEqual([s().mode, mine.qty, store.getSetting("morning")], [mode, 44, 8]);
    if (mode === "own") {
      assert.equal(mine.rate, (56 + 2 * 10) / (14 + 2), "eski sayımlar da günlere bölünür");
      assert.equal(mine.lots[0].unseen, 0);
      assert.ok(store.undoMoves([store.productHistory(s(), id)[0].id]));
    }
    store.saveOrder(new Map([[id, 5]]));
    checkBooks();
  }
});

test("ilk sürümün veritabanı yenisine çevrilir", () => {
  const old = memoryDb();
  old.execSync("CREATE TABLE products (id INTEGER PRIMARY KEY, art TEXT); CREATE TABLE stores (id INTEGER); INSERT INTO products VALUES (1, 'sut'); PRAGMA user_version = 1;");
  store.openStore(old, () => now);
  assert.equal(s().stock.length, DEMO_PRODUCTS.length);
  assert.deepEqual(old.getAllSync("SELECT name FROM sqlite_master WHERE name = 'stores'", []), []);
});

test("ürün satış grafiği ve geçmişi", () => {
  const p = s().stock[0].product, days = store.salesByDay(s(), p.id, 14);
  assert.equal(days.length, 14);
  assert.equal(days.at(-1)!.day, START - 1);
  assert.ok(days.some((d) => d.qty > 0));
  assert.equal(store.productHistory(s(), p.id).length, 12);
});
