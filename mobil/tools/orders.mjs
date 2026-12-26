/**
 * Sipariş önerisini örnek markette dener: aynı müşteriler, ayrı sipariş yöntemleri.
 *
 * Bütün yöntemlerde indirim önerileri onaylanır ve kapanışta kalanlar bağışlanır; değişen yalnızca
 * siparişin nasıl verildiğidir. İlk 28 gün alışma süresidir, sonraki 28 gün ölçülür. On iki ayrı
 * başlangıç gününün ortalaması tablo olarak yazılır, uygulamadaki sayılar da yenilenir:
 *
 *     node tools/orders.mjs
 */
import { writeFileSync } from "node:fs";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { orderable, ORDER_DAYS, planOrder } from "../src/data/orders.ts";
import { Market } from "../src/data/market.ts";
import * as store from "../src/data/store.ts";
import { toDay } from "../src/lib/date.ts";
import { memoryDb } from "../tests/sqlite.ts";

const DAYS = 28, STARTS = Array.from({ length: 12 }, (_, month) => toDay(2026, month + 1, 5));

/** Raf hiç boşalmasaydı satılacak adet: her ürüne sınırsız bir parti eklenir. */
function wished({ stock, lots, today }) {
  const endless = stock.map(({ product: p }) => ({ id: 1e6 + p.id, productId: p.id, received: today, expiry: today + Math.max(1, Math.round(p.shelfLife * 0.85)), initial: 1e6, qty: 1e6, discount: 0 }));
  return new Market(stock.map((s) => s.product), [...lots.map((l) => ({ ...l })), ...endless], 2e6).open(today).sold;
}

/** days: önerilen siparişin kaç gün yeteceği; 0 ise marketin eski alışkanlığı sürer. */
function run(days) {
  const sum = { arrived: 0, sold: 0, deals: 0, unsold: 0, wished: 0, profit: 0 };
  for (const start of STARTS) {
    const db = memoryDb();
    store.openStore(db, () => start);
    const worth = () => store.getState().lots.reduce((s, l) => s + l.qty * l.product.cost, 0);
    for (let i = 0; i < 2 * DAYS; i++) {
      if (i === DAYS) sum.profit -= worth();
      for (const lot of store.getState().pending) store.decide(lot, lot.advice.suggested);
      const s = store.getState();
      if (days) store.saveOrder(new Map(orderable(s).map((p) => [p.product.id, planOrder(s, p, days).qty])));
      if (i >= DAYS) sum.wished += wished(s);
      store.finishDay(store.playDay(), "donate");
    }
    // Sabah gelen mal bir gece önce sipariş edilir; o yüzden teslimat bir gün kaydırılır.
    const from = start + DAYS, total = (what, kinds, shift = 0) =>
      db.getAllSync(`SELECT COALESCE(SUM(${what}), 0) AS v FROM moves m JOIN products p ON p.id = m.productId WHERE m.kind IN (${kinds}) AND m.day >= ? AND m.day < ?`, [from + shift, from + shift + DAYS])[0].v;
    sum.arrived += total("m.qty", "'in'", 1);
    sum.sold += total("m.qty", "'sale'");
    sum.deals += total("CASE WHEN m.discount > 0 THEN m.qty ELSE 0 END", "'sale'");
    sum.unsold += total("m.qty", "'donate', 'waste'");
    sum.profit += total("m.amount", "'sale'") - total("m.qty * p.cost", "'in'", 1) + worth();
  }
  const mean = (v) => Math.round(v / STARTS.length);
  return { days, arrived: mean(sum.arrived), sold: mean(sum.sold), deals: mean(sum.deals), unsold: mean(sum.unsold), missed: Number((1 - sum.sold / sum.wished).toFixed(4)), profit: mean(sum.profit) };
}

if (isMainThread) {
  const rows = await Promise.all([0, 1, 2, 3, 7].map((days) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: days }).once("message", done).once("error", fail))));
  console.table(rows.map(({ days, missed, ...r }) => ({ sipariş: days ? `${days} günlük` : "alışkanlık", ...r, missed: `%${(100 * missed).toFixed(1)}` })));
  const pick = (wanted) => rows.map(({ days, ...r }) => days === wanted && r).find(Boolean);
  writeFileSync(
    new URL("../src/data/order-results.ts", import.meta.url),
    `// tools/orders.mjs yazar, elle değiştirilmez. ${DAYS} günlük simülasyonun ortalaması:
// arrived gelen, sold satılan, deals indirimle satılan, unsold satılamayan adet; missed rafta bulunamayan pay.
export const ORDER_RESULTS = ${JSON.stringify({ days: DAYS, habit: pick(0), advice: pick(ORDER_DAYS) }, null, 2)};
`,
  );
} else parentPort.postMessage(run(workerData));
