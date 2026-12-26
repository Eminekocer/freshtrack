/**
 * Sipariş motoru: yarın sabah gelecek mal istenen gün sayısına yetsin, ama rafta beklemesin.
 *
 * Raftaki mal, tarihi en yakın olandan başlayarak gün gün satılır; tarihi dolan elenir. Satışa
 * yetmeyen kısım ve bir miktar yedek sipariş edilir. Haftanın gününün etkisi indirim motorunun
 * kullandığı tablodan gelir.
 */
import { RESPONSE } from "./generated.ts";

export type OrderInput = {
  /** İndirimsiz günlük ortalama satış. */
  rate: number;
  /** Bugün; pazartesi = 0. */
  weekday: number;
  shelfLife: number;
  /** Siparişin kaç gün yeteceği. */
  days: number;
  /** Raftaki mal, tarihi en yakın olan önce. left: satılabileceği son güne kalan gün, 0 = bugün son gün. */
  lots: readonly { qty: number; left: number }[];
  /** Bu gece kapanana kadar kaç günlük satış daha olacak? Günlerdir sayılmamış rafta 1'den büyüktür. */
  tonight?: number;
};
export type OrderPlan = {
  /** Önerilen sipariş. */
  qty: number;
  /** Siparişin yeteceği gün; raf ömrü kısaysa istenenden azdır. */
  days: number;
  /** Yarın sabah rafta kalacak adet. */
  left: number;
  /** Yarından başlayarak her günün beklenen satışı ve raftakinin karşıladığı kısmı. */
  plan: { need: number; have: number }[];
  /** Rafta kalanın bu günlerde satılamadan tarihi dolacak kısmı. */
  lost: number;
  /** Satış beklenenden çok olursa diye eklenen adet. */
  spare: number;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Yedek, satışın oynaklığının bu katıdır: on seferin yaklaşık dokuzunda raf boş kalmaz. */
const CAUTION = 1.28;
/** Bir günün satışı ortalamadan bu oranda oynar. */
const DAY_NOISE = 0.2;

export function suggestOrder({ rate, weekday, shelfLife, days, lots, tonight = 1 }: OrderInput): OrderPlan {
  const cover = clamp(shelfLife, 1, days), rest = lots.filter((l) => l.left >= 0).map((l) => ({ ...l }));
  const sell = (need: number, day: number) => {
    let have = 0;
    for (const l of rest) {
      if (l.left < day) continue;
      const q = Math.min(l.qty, need - have);
      l.qty -= q;
      have += q;
    }
    return have;
  };
  const onShelf = (day: number) => rest.reduce((s, l) => (l.left >= day ? s + l.qty : s), 0);
  sell(rate * RESPONSE[0][weekday] * tonight, 0);
  const left = onShelf(1);
  const plan = Array.from({ length: cover }, (_, i) => {
    const need = rate * RESPONSE[0][(weekday + 1 + i) % 7];
    return { need, have: sell(need, i + 1) };
  });
  const total = plan.reduce((s, d) => s + d.need, 0), covered = plan.reduce((s, d) => s + d.have, 0), after = onShelf(cover + 1);
  // Kısa ömürlü üründe yedek çöpe döner; ömrü sürenin iki katıysa tam yedek konur.
  const spare = CAUTION * clamp(shelfLife / cover - 1, 0, 1) * Math.sqrt(total + (DAY_NOISE * total) ** 2 / cover);
  const qty = Math.max(0, Math.round(total - covered + spare - after));
  return { qty, days: cover, left, plan, lost: left - covered - after, spare };
}
