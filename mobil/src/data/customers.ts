/**
 * Örnek marketin müşterileri; indirim motoru bu dosyayı kullanmaz.
 *
 * İndirime verilen ortalama tepki, modelin eğitimde görmediği 270 mağazanın gerçek satışlarından
 * gelir. Tepkinin ürüne göre değişen kısmı, tarihi yakın üründen çekinme payı ve ayrı reyondaki
 * ürüne ilginin yarıya inmesi varsayımdır.
 */
import { CUSTOMERS } from "../ai/generated.ts";
import { between, random } from "../lib/random.ts";

/** Ürünün normal günlük satışının kaç katı istenir? daysLeft eksiyse ürün ayrı reyondadır. */
export function customerRatio(productId: number, discount: number, weekday: number, daysLeft: number) {
  const r = random(productId, 13), taste = between(r, 0.5, 1.5), worry = between(r, 0.25, 0.65);
  const plain = CUSTOMERS[0][weekday], trust = daysLeft < 0 ? (1 - worry) / 2 : 1 - worry * Math.exp(-daysLeft / 2);
  return plain * (CUSTOMERS[Math.round(discount / 10)][weekday] / plain) ** taste * trust;
}
