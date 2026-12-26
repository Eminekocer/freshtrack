import { suggestOrder, type OrderPlan } from "../ai/ordering.ts";
import { dayLong, weekday, type Day } from "../lib/date.ts";
import { CATEGORIES, DEMO_PRODUCTS } from "./market.ts";
import { deliveriesPerDay, fullName, type Product, type State, type Stock } from "./store.ts";

/** Örnek markette denendi: 2 günlük sipariş en az israfla raflarda en az boşluğu veriyor. */
export const ORDER_DAYS = 2;
const OPENS = 9, CLOSES = 22;

/** Sipariş edilebilecek ürünler: rafa en az bir kez girmiş olanlar ve kullanıcının ekledikleri. */
export function orderable(s: State) {
  const arrived = deliveriesPerDay(s);
  return s.stock.filter((p) => arrived.has(p.product.id) || p.product.id > DEMO_PRODUCTS.length);
}

/** Ürünün yarın sabah gelecek siparişi. hour: telefonun saati. */
export function planOrder(s: State, { product, lots, rate }: Stock, days: number, hour = new Date().getHours()) {
  // Ayrı reyondaki mal yeni siparişin yerini tutmaz.
  const fresh = lots.filter((l) => !l.late && !l.expired), shelf = fresh.map((l) => ({ qty: l.qty, left: l.daysLeft }));
  // Örnek markette günün müşterileri kapanışta gelir. Kendi rafında akşama doğru satılacak az kalır.
  const today = s.mode === "demo" ? 1 : Math.min(1, Math.max(0, (CLOSES - hour) / (CLOSES - OPENS)));
  // Yolda olan sipariş rafta sayılır.
  const coming = s.incoming.get(product.id);
  if (coming) shelf.push({ qty: coming, left: product.shelfLife });
  return suggestOrder({ rate, weekday: weekday(s.today), shelfLife: product.shelfLife, days, lots: shelf, tonight: today + (fresh[0]?.unseen ?? 0) });
}

/** Önerinin nedeni, hesaptaki sayılarla. asked: istenen gün sayısı. */
export function explainOrder({ qty, days, left, lost, plan, spare }: OrderPlan, asked: number) {
  const need = Math.round(plan.reduce((s, d) => s + d.need, 0)), rest = Math.round(left), spoiled = Math.round(lost), extra = Math.round(spare);
  const shelf = rest ? `Yarın sabah rafta yaklaşık ${rest} adet kalıyor${spoiled ? `, ${spoiled} adedinin tarihi satılmadan doluyor` : ""}.` : "Yarın sabah rafta kalmıyor.";
  const demand = `${days === 1 ? "Yarın" : `${days} günde`} ${need ? `yaklaşık ${need} adet` : "bir adetten az"} satılıyor`;
  if (!qty) return `${shelf} ${demand}, sipariş gerekmiyor.`;
  return `${shelf} ${demand}.${extra ? ` Satış fazla olursa diye ${extra} adet yedek eklendi.` : ""}${days < asked ? ` Raf ömrü kısa olduğu için ${days} günlük önerildi.` : ""}`;
}

/** Depoya ya da tedarikçiye gönderilecek liste. */
export function orderText(rows: { product: Product; qty: number }[], day: Day) {
  const aisles = CATEGORIES.map((name) => ({ name, rows: rows.filter((r) => r.product.category === name) })).filter((a) => a.rows.length);
  return [
    `Sipariş, ${dayLong(day)}`,
    ...aisles.flatMap((a) => ["", a.name, ...a.rows.map((r) => `- ${fullName(r.product)}: ${r.qty} adet`)]), "",
    `Toplam ${rows.length} ürün, ${rows.reduce((s, r) => s + r.qty, 0)} adet`,
  ].join("\n");
}
