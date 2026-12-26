/**
 * İndirim motoru.
 *
 * Her indirim oranı için kalan günlerdeki satışı tahmin eder ve şu değeri en büyük
 * yapan oranı seçer:
 *
 *     beklenen ciro - beklenen fire * maliyet * WASTE_WEIGHT
 *
 * Maliyet zaten ödendiği için ciro tarafında düşülmez. WASTE_WEIGHT, israfa biçilen ek
 * bedeldir (imha gideri ve sosyal hedef); 0 olursa motor yalnızca ciroya bakar.
 *
 * model/pricing.py ile aynı hesaptır; tests/pricing.test.ts ikisini karşılaştırır. Ayrı reyon
 * (late) yalnızca burada vardır.
 */
import { RESPONSE } from "./generated.ts";

export type PricingInput = {
  /** İndirimsiz günlük ortalama satış. */
  baseRate: number;
  price: number;
  cost: number;
  qty: number;
  /** 0 = bugün son gün. */
  daysLeft: number;
  shelfLife: number;
  /** Bugün; pazartesi = 0. */
  weekday: number;
  /** Raftan önce satılacak, daha eski tarihli stok. */
  ahead?: number;
  /** Uygulanan indirim. */
  current?: number;
  /** Tavsiye tarihi geçti, ayrı reyonda duruyor. daysLeft o zaman reyonda kalabileceği gündür. */
  late?: boolean;
};
export type CurvePoint = {
  discount: number;
  /** Stok sınırı olmasa satılacak adet. */
  demand: number;
  sold: number;
  waste: number;
  revenue: number;
};
export type Advice = {
  suggested: number;
  wasteNow: number;
  wasteSuggested: number;
  /** Bu gidişle stoktan çöpe gidecek pay, 0-1. */
  risk: number;
  /** Bağışa ayrılması önerilen adet; yalnızca son iki günde. */
  donate: number;
  /** Her indirim oranında beklenen sonuç. */
  curve: CurvePoint[];
};

export const DISCOUNTS = [0, 10, 20, 30, 40, 50, 60, 70];
const WASTE_WEIGHT = 0.5;
/** TL; daha küçük kazanç için etiket değiştirmeye değmez. */
const MIN_GAIN = 1;
const MAX_DAYS = 14;
const NONE: Advice = { suggested: 0, wasteNow: 0, wasteSuggested: 0, risk: 0, donate: 0, curve: [] };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Python'daki gibi: tam yarımlar çift sayıya yuvarlanır. */
const round = (v: number) => (Math.abs(v % 1) === 0.5 ? 2 * Math.round(v / 2) : Math.round(v));

/** İndirimin değerlendirilmeye başlandığı kalan gün sayısı. */
export const pricingWindow = (shelfLife: number) => clamp(round(shelfLife * 0.3), 1, 7);

/** Tarihi yakın ürün daha az istenir. Eğitim verisinde tarih olmadığı için bu varsayımdır. */
const freshness = (daysLeft: number) => 1 - 0.45 * Math.exp(-daysLeft / 2);
/** Tavsiye tarihi geçmiş ürün son günündekinin yaklaşık yarısı kadar istenir; bu da varsayımdır. */
const LATE = 0.3;

/** E[min(D, cap)], D ~ Poisson(mean). */
function expectedMin(mean: number, cap: number) {
  if (mean <= 0 || cap <= 0) return 0;
  // Olasılıklar logaritmadan başlar; büyük ortalamalarda exp(-mean) sıfıra düşer.
  let logP = -mean, below = 0, atCap = 0;
  for (let k = 0; k <= cap; k++) {
    if (k) logP += Math.log(mean / k);
    if (k < cap) below += Math.exp(logP);
    else atCap = Math.exp(logP);
  }
  return mean * below + cap * Math.max(0, 1 - below - atCap);
}

export function evaluate(it: PricingInput): Advice {
  if (it.daysLeft < 0 || it.qty <= 0) return NONE;
  const { ahead = 0, current = 0, daysLeft, qty } = it;
  const days = Math.min(daysLeft + 1, MAX_DAYS);
  const curve = DISCOUNTS.map((discount, step) => {
    let ratio = 0;
    for (let d = 0; d < days; d++) ratio += RESPONSE[step][(it.weekday + d) % 7] * (it.late ? LATE : freshness(daysLeft - d));
    // 14 günden uzun süreler ortalamayla uzatılır.
    const demand = ((ratio * (daysLeft + 1)) / days) * it.baseRate;
    const sold = clamp(expectedMin(demand, ahead + qty) - expectedMin(demand, ahead), 0, qty);
    return { discount, demand, sold, waste: qty - sold, revenue: sold * it.price * (1 - discount / 100) };
  });
  const value = curve.map((c) => c.revenue - c.waste * it.cost * WASTE_WEIGHT);

  const now = Math.min(DISCOUNTS.findIndex((d) => d >= current), DISCOUNTS.length - 1);
  let best = now;
  // Uygulanmış indirim geri alınmaz; etikette fiyat yükselmesin.
  if (it.late || daysLeft <= pricingWindow(it.shelfLife)) {
    // Aynı sonucu veren oranların en küçüğü seçilir.
    const target = Math.max(...value.slice(now)) - 0.01;
    const top = value.findIndex((v, i) => i >= now && v >= target);
    if (value[top] - value[now] >= MIN_GAIN) best = top;
  }
  return {
    suggested: best === now ? current : Math.max(DISCOUNTS[best], current),
    wasteNow: curve[now].waste,
    wasteSuggested: curve[best].waste,
    risk: curve[now].waste / qty,
    donate: daysLeft <= 1 ? round(curve[best].waste) : 0,
    curve,
  };
}
