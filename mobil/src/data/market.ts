/**
 * Örnek market: uygulama ilk açılışta denenebilsin diye teslimatları ve müşterileri taklit eder.
 *
 * Ürünler gerçektir (catalog.ts), stok ve satışlar burada üretilir. Müşterilerin davranışı
 * (customers.ts) indirim motoruna gösterilmez; motor yalnızca satış geçmişini görür.
 * Veritabanından bağımsızdır, testler doğrudan çağırır.
 */
import { evaluate } from "../ai/pricing.ts";
import { weekday, type Day } from "../lib/date.ts";
import { between, poisson, random, wobble, type Random } from "../lib/random.ts";
import { CATALOG } from "./catalog.ts";
import { customerRatio } from "./customers.ts";
import { dateState } from "./rules.ts";

export const CATEGORIES = ["Süt ürünleri", "Et ve tavuk", "Balık", "Meyve ve sebze", "Fırın", "Şarküteri", "Hazır yemek", "İçecek", "Temel gıda"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Product = {
  id: number;
  barcode: string;
  /** Markasız üründe boş. */
  brand: string;
  name: string;
  category: Category;
  price: number;
  cost: number;
  /** Bir adedin ağırlığı, kg. */
  weight: number;
  shelfLife: number;
  dateType: "SKT" | "TETT";
  /** Satış geçmişi oluşana kadar kullanılan günlük satış tahmini. */
  baseRate: number;
  /** Uygulamayla gelen fotoğrafın adı ya da kullanıcının eklediği dosya (lib/photos.ts). Boş olabilir. */
  photo: string;
};
/** "Sütaş Ayran 300 ml" */
export const fullName = ({ brand, name }: Pick<Product, "brand" | "name">) => (brand ? `${brand} ${name}` : name);

export type Batch = {
  id: number;
  productId: number;
  received: Day;
  expiry: Day;
  initial: number;
  qty: number;
  discount: number;
};
export type MoveKind = "in" | "sale" | "waste" | "donate" | "count";
export type Move = {
  batchId: number;
  productId: number;
  day: Day;
  kind: MoveKind;
  qty: number;
  discount: number;
  /** Satışta ciro, TL. */
  amount: number;
  /** Yalnızca kullanıcının girdiği kayıtta: anlattığı ilk gün. Sayımda bir önceki sayımın günüdür. */
  since?: Day;
};
/** Ürün numarası -> gelecek adet. */
export type Order = ReadonlyMap<number, number>;
export type Sales = {
  sold: number;
  revenue: number;
  /** İndirimlerin getirdiği fazladan satış: aynı müşteriler, indirimsiz etiketler. */
  extra: number;
};

export const DEMO_PRODUCTS: Product[] = CATALOG.map((p, i) => ({ id: i + 1, ...p }));

/** Örnek geçmiş: önce eski kuralla geçen haftalar, sonra FreshTrack'li günler. */
const RULE_DAYS = 56;
const AI_DAYS = 14;

/** Marketin eski alışkanlığı: yalnızca son iki gün, hep aynı oran. */
const fixedRule = (left: number) => (left === 0 ? 50 : left === 1 ? 20 : 0);
/** Gıda bankası aracı hafta içi gelir. */
const donationDay = (day: Day) => weekday(day) < 5;

/** Ürünün gerçek günlük satışı; uygulama bunu bilmez. */
const trueRate = (p: Product) => p.baseRate * wobble(random(p.id, 11), 0.15);

export class Market {
  readonly moves: Move[] = [];
  /** Bilinen bütün partiler; bitenler de burada kalır. */
  readonly batches: Batch[];
  private products: Product[];
  private byId: Map<number, Product>;
  private nextId: number;
  /** Ürün numarası -> raftaki partiler, tarihi en yakın olan önce. */
  private shelves: Map<number, Batch[]>;

  constructor(products: Product[], batches: Batch[], nextId: number) {
    this.products = products;
    this.byId = new Map(products.map((p) => [p.id, p]));
    this.batches = [...batches];
    this.nextId = nextId;
    this.shelves = new Map(products.map((p) => [p.id, []]));
    for (const b of batches) this.shelves.get(b.productId)?.push(b);
  }

  private log(b: Batch, day: Day, kind: MoveKind, qty: number, discount = 0, amount = 0) {
    if (qty > 0) this.moves.push({ batchId: b.id, productId: b.productId, day, kind, qty, discount, amount });
  }

  /** Marketin sipariş alışkanlığı: ihtiyacından çok ister, rafta duranın ancak yarısını hesaba katar. */
  private habit(p: Product, day: Day, r: Random, always: boolean) {
    const cycle = Math.min(5, Math.max(1, Math.floor(p.shelfLife / 2)));
    // Kullanıcının eklediği ürünlere kendiliğinden mal gelmez.
    if (p.id > DEMO_PRODUCTS.length || (!always && (day + p.id) % cycle)) return 0;
    const have = this.shelves.get(p.id)!.reduce((s, b) => s + b.qty, 0);
    return Math.floor(trueRate(p) * cycle * between(r, 1, 1.9)) - Math.floor(have / 2);
  }

  /** Sabah gelen mal: onaylanmış sipariş varsa o, yoksa marketin alışkanlığı. */
  deliver(day: Day, order: Order | null = null, always = false) {
    for (const p of this.products) {
      const lots = this.shelves.get(p.id)!, r = random(p.id, day, 1);
      const qty = order ? order.get(p.id) ?? 0 : this.habit(p, day, r, always);
      if (qty <= 0) continue;
      // Bazen depoda beklemiş, kısa tarihli mal gelir.
      const share = r() < 0.15 ? between(r, 0.2, 0.45) : between(r, 0.7, 1);
      const expiry = day + Math.max(1, Math.round(p.shelfLife * share));
      // Aynı tarihli mal rafta tek partidir.
      const same = lots.find((b) => b.expiry === expiry);
      if (same) {
        same.initial += qty;
        same.qty += qty;
        this.log(same, day, "in", qty);
        continue;
      }
      const b: Batch = { id: this.nextId++, productId: p.id, received: day, expiry, initial: qty, qty, discount: 0 };
      lots.push(b);
      lots.sort((x, y) => x.expiry - y.expiry);
      this.log(b, day, "in", qty);
      this.batches.push(b);
    }
  }

  /** Etiketleri değiştirir. rule: eski alışkanlık. ai: öneriler olduğu gibi uygulanır. */
  label(day: Day, policy: "rule" | "ai", rate: (p: Product) => number) {
    for (const p of this.products) {
      let ahead = 0;
      for (const b of this.shelves.get(p.id)!) {
        const { daysLeft, sellDays, late } = dateState(p, b.expiry, day);
        b.discount =
          policy === "rule"
            ? fixedRule(daysLeft)
            : evaluate({ ...p, baseRate: rate(p), qty: b.qty, daysLeft: sellDays, weekday: weekday(day), ahead: late ? 0 : ahead, current: b.discount, late }).suggested;
        if (!late) ahead += b.qty;
      }
    }
  }

  /** Müşteriler gelir. */
  open(day: Day): Sales {
    const result: Sales = { sold: 0, revenue: 0, extra: 0 };
    for (const p of this.products) {
      const lots = this.shelves.get(p.id)!;
      if (!lots.length) continue;
      const r = random(p.id, day, 2);
      const mean = trueRate(p) * wobble(r, 0.2), luck = [r(), r()] as const;
      const sold = this.sell(p, lots, day, mean, luck, true);
      // Hiç satılmayan gün de yazılır; yoksa az satan ürünün günlük ortalaması yüksek görünür.
      const fresh = lots.findIndex((b) => b.expiry >= day);
      if (fresh >= 0 && !sold.slice(fresh).some(Boolean))
        this.moves.push({ batchId: lots[fresh].id, productId: p.id, day, kind: "sale", qty: 0, discount: lots[fresh].discount, amount: 0 });
      if (lots.some((b) => b.discount)) {
        const plain = this.sell(p, lots, day, mean, luck, false);
        result.extra += sold.reduce((s, q) => s + q, 0) - plain.reduce((s, q) => s + q, 0);
      }
      lots.forEach((b, i) => {
        const amount = sold[i] * p.price * (1 - b.discount / 100);
        b.qty -= sold[i];
        result.sold += sold[i];
        result.revenue += amount;
        this.log(b, day, "sale", sold[i], b.discount, amount);
      });
      this.shelves.set(p.id, lots.filter((b) => b.qty > 0));
    }
    return result;
  }

  /**
   * Müşteriler tarihi en yakın partiden başlar; biten partiden kalan istek sıradakine geçer.
   * Ayrı reyonun müşterisi ayrıdır, rafın satışını etkilemez.
   */
  private sell(p: Product, lots: Batch[], day: Day, mean: number, [luck, lateLuck]: readonly [number, number], discounted: boolean) {
    let want = -1, last = 1;
    return lots.map((b) => {
      const { daysLeft, late, expired } = dateState(p, b.expiry, day);
      if (expired) return 0;
      const ratio = customerRatio(p.id, discounted ? b.discount : 0, weekday(day), daysLeft);
      if (late) return Math.min(b.qty, poisson(mean * ratio, lateLuck));
      want = want < 0 ? poisson(mean * ratio, luck) : Math.floor((want * ratio) / last);
      last = ratio;
      const q = Math.min(want, b.qty);
      want -= q;
      return q;
    });
  }

  /** Kapanışta rafta kalan, tarihi dolmuş partiler. */
  leftovers(day: Day) {
    return [...this.shelves.values()].flat().filter((b) => b.expiry <= day);
  }

  /** Kalanları raftan kaldırır. keepLate: yarın ayrı reyonda satılabilecekler rafta kalır. */
  close(day: Day, kind: "donate" | "waste", keepLate = false) {
    for (const b of this.leftovers(day)) {
      const p = this.byId.get(b.productId)!;
      if (keepLate && !dateState(p, b.expiry, day + 1).expired) continue;
      this.log(b, day, dateState(p, b.expiry, day).expired ? "waste" : kind, b.qty, b.discount);
      b.qty = 0;
    }
    for (const [id, lots] of this.shelves) this.shelves.set(id, lots.filter((b) => b.qty > 0));
  }

  /** Kimse uygulamayı açmadan geçen bir gün. */
  passDay(day: Day, policy: "rule" | "ai", rate: (p: Product) => number) {
    this.label(day, policy, rate);
    this.open(day);
    this.close(day, policy === "ai" && donationDay(day) ? "donate" : "waste");
  }
}

/** Bugüne kadar gelen örnek geçmiş ve bugünün rafı. */
export function demoHistory(today: Day) {
  const market = new Market(DEMO_PRODUCTS, [], 1);
  // Sistem gerçek satışı bilmez; geçmişten hesaplanan hatalı bir ortalama görür.
  const rate = (p: Product) => trueRate(p) * wobble(random(p.id, 12), 0.08);
  const first = today - RULE_DAYS - AI_DAYS;
  for (let day = first; day <= today; day++) {
    market.deliver(day, null, day === first);
    if (day < today) market.passDay(day, day < today - AI_DAYS ? "rule" : "ai", rate);
  }
  return market;
}
