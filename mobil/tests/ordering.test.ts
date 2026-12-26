import assert from "node:assert/strict";
import { test } from "node:test";
import { suggestOrder, type OrderInput } from "../src/ai/ordering.ts";

/** Çarşamba: ertesi günlerin çarpanı 1'e yakın. */
const order = (change: Partial<OrderInput> = {}) => suggestOrder({ rate: 10, weekday: 2, shelfLife: 30, days: 2, lots: [], ...change });

test("boş rafa iki günlük satış ve biraz yedek istenir", () => {
  const { qty, days, left, plan, spare } = order();
  assert.deepEqual([days, left, plan.length], [2, 0, 2]);
  assert.ok(spare > 3 && spare < 9, `${spare}`);
  assert.ok(Math.abs(qty - plan[0].need - plan[1].need - spare) <= 0.5);
});

test("raftaki mal siparişten düşülür, yeterliyse sipariş gerekmez", () => {
  const empty = order().qty, some = order({ lots: [{ qty: 18, left: 20 }] });
  assert.ok(some.qty < empty && some.qty > 0);
  assert.ok(some.left > 6 && some.left < 10, "bugünkü satış da düşülür");
  assert.equal(order({ lots: [{ qty: 200, left: 20 }] }).qty, 0);
});

test("tarihi dolacak mal yarına sayılmaz", () => {
  assert.equal(order({ lots: [{ qty: 200, left: 0 }] }).qty, order().qty);
  assert.equal(order({ lots: [{ qty: 200, left: -1 }] }).qty, order().qty);
  const oneDay = order({ lots: [{ qty: 200, left: 1 }] });
  assert.ok(oneDay.plan[0].have === oneDay.plan[0].need && oneDay.plan[1].have === 0);
});

test("raf ömründen uzun süre için sipariş önerilmez, kısa ömürlüye yedek konmaz", () => {
  const bread = order({ shelfLife: 2, days: 7 });
  assert.deepEqual([bread.days, bread.spare], [2, 0]);
  assert.ok(order({ shelfLife: 3, days: 2 }).spare < order().spare);
});

test("günlerdir sayılmayan rafta daha az kaldığı varsayılır", () => {
  const lots = [{ qty: 40, left: 20 }];
  assert.ok(order({ lots, tonight: 3 }).qty > order({ lots }).qty);
  assert.equal(order({ lots, tonight: 0 }).left, 40);
});

test("satışı az ya da hiç olmayan ürün", () => {
  assert.equal(order({ rate: 0 }).qty, 0);
  assert.ok(order({ rate: 0.3 }).qty <= 2);
});

test("sipariş arttıkça süre de artar, sonuç hiç eksiye düşmez", () => {
  for (const shelfLife of [1, 3, 10, 200])
    for (const qty of [0, 5, 50]) {
      let last = 0;
      for (const days of [1, 2, 3, 7]) {
        const plan = order({ shelfLife, days, lots: [{ qty, left: Math.min(shelfLife, 4) }] });
        assert.ok(Number.isInteger(plan.qty) && plan.qty >= 0);
        assert.ok(plan.qty >= last - 2, `raf ömrü ${shelfLife}, ${days} gün: ${plan.qty} < ${last}`);
        last = plan.qty;
      }
    }
});
