import { dayMonth, type Day } from "../lib/date.ts";
import { weight } from "../lib/format.ts";
import { fullName, type Lot, type State } from "./store.ts";

export type Gift = { product: Lot["product"]; expiry: Day; qty: number };

/**
 * Bağış listesine girebilecek partiler: son iki günün malı ve ayrı reyondakiler. SKT'si geçen
 * giremez. expected: uygulamanın kapanışta kalmasını beklediği adet; önce en çok kalacak olan.
 */
export const donatable = (s: State) =>
  s.lots
    .filter((l) => !l.expired && l.daysLeft <= 1)
    .map((lot) => ({ lot, expected: Math.round(lot.pending ? lot.advice.wasteSuggested : lot.advice.wasteNow) }))
    .sort((a, b) => Number(b.expected > 0) - Number(a.expected > 0) || a.lot.daysLeft - b.lot.daysLeft || b.expected - a.expected);

export const giftWeight = (gifts: Gift[]) => gifts.reduce((s, g) => s + g.qty * g.product.weight, 0);
export const giftUnits = (gifts: Gift[]) => gifts.reduce((s, g) => s + g.qty, 0);

/** Gıda bankasına gönderilecek mesaj. */
export function donationText(gifts: Gift[], today: Day, pickup: string) {
  const line = ({ product, expiry, qty }: Gift) =>
    `- ${fullName(product)}: ${qty} adet, ${product.dateType === "SKT" ? "son tüketim" : "tavsiye edilen tüketim"} ${dayMonth(expiry)}${expiry < today ? " (geçti)" : ""}`;
  return [
    `Merhaba, ${dayMonth(today)} için bağışlamak istediğimiz ürünler:`, "",
    ...gifts.map(line), "",
    `Toplam ${giftUnits(gifts)} adet, yaklaşık ${weight(giftWeight(gifts))}.`,
    ...(pickup.trim() ? [`Teslim: ${pickup.trim()}`] : []),
  ].join("\n");
}
