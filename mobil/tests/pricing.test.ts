import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { evaluate } from "../src/ai/pricing.ts";

type Row = Record<string, number>;
type Sample = { in: Row; out: Row & { curve: Row[] } };
const samples: Sample[] = JSON.parse(readFileSync(new URL("./pricing.json", import.meta.url), "utf8"));
const run = ({ in: i }: Sample) =>
  evaluate({ baseRate: i.base_rate, price: i.price, cost: i.cost, qty: i.qty, daysLeft: i.days_left, shelfLife: i.shelf_life, weekday: i.dow, ahead: i.ahead, current: i.current });
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test(`${samples.length} örnekte Python'daki hesapla aynı`, () => {
  for (const s of samples) {
    const r = run(s);
    assert.equal(r.suggested, s.out.suggested);
    assert.equal(r.donate, s.out.donate);
    close(r.wasteNow, s.out.waste_now);
    close(r.wasteSuggested, s.out.waste_suggested);
    close(r.risk, s.out.risk);
    r.curve.forEach((c, i) => {
      close(c.sold, s.out.curve[i].sold);
      close(c.revenue, s.out.curve[i].revenue);
    });
  }
});

test("indirim arttıkça beklenen fire artmaz, uygulanan indirim geri alınmaz", () => {
  for (const s of samples) {
    const r = run(s);
    r.curve.slice(1).forEach((c, i) => assert.ok(c.waste <= r.curve[i].waste + 1e-9));
    assert.ok(r.suggested >= (s.in.current ?? 0));
  }
});

test("tarihi geçmiş veya bitmiş ürüne indirim önerilmez", () => {
  const base = { baseRate: 10, price: 40, cost: 25, shelfLife: 4, weekday: 0 };
  assert.equal(evaluate({ ...base, qty: 5, daysLeft: -1 }).suggested, 0);
  assert.equal(evaluate({ ...base, qty: 0, daysLeft: 1 }).suggested, 0);
});

test("çok büyük stokta da hesap bozulmaz", () => {
  const r = evaluate({ baseRate: 900, price: 98, cost: 77, qty: 20000, daysLeft: 25, shelfLife: 28, weekday: 2 });
  r.curve.forEach((c) => assert.ok(Number.isFinite(c.sold) && c.sold > 0 && c.sold <= 20000));
});
