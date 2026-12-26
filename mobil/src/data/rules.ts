import { searchKey } from "../lib/format.ts";
import { daysLeftLabel, type Day } from "../lib/date.ts";
import type { Product } from "./market.ts";

/**
 * Tarihi geçen ürüne ne olur?
 *
 * SKT (son tüketim tarihi) güvenlik sınırıdır: geçince ürün satılamaz, bağışlanamaz.
 * TETT (tavsiye edilen tüketim tarihi) kalite tarihidir: geçince ürün kontrol edilir, iyiyse
 * ayrı reyonda ve müşteriye bilgi verilerek satılabilir ya da bağışlanabilir.
 *
 * Kaynaklar: Tarım ve Orman Bakanlığı'nın Mayıs 2026 talimatının haberi
 * https://www.cumhuriyet.com.tr/turkiye/bakanlik-talimati-marketlerde-tarihi-gecen-urunler-icin-ozel-reyon-2505176
 * ve TİDER'in bağış açıklaması
 * https://www.cnnturk.com/yasam/tiderden-ramazan-ayinda-bilincli-tuketim-cagrisi-2400997
 */

type Dated = Pick<Product, "dateType" | "shelfLife" | "name">;

/** Yumurta TETT taşır ama yumurtlamadan 28 gün sonra sofralık satılamaz. "Yumurtalı erişte" yumurta değildir. */
const EGG = /\byumurta(si|lar)?\b/;

/**
 * Tarihi geçtikten sonra ayrı reyonda kalabileceği gün; 0 ise tarih kesindir.
 * Mevzuatta süre yok, bu sınırı uygulama koyar: raf ömrünün onda biri, en çok 30 gün.
 */
export const lateDays = ({ dateType, shelfLife, name }: Dated) =>
  dateType === "SKT" || EGG.test(searchKey(name)) ? 0 : Math.min(30, Math.max(1, Math.round(shelfLife / 10)));

/** "Yarın", "5 gün", "Tavsiye tarihi dün geçti" */
export function dateLabel({ daysLeft, late }: { daysLeft: number; late: boolean }) {
  return daysLeft >= 0 ? daysLeftLabel(daysLeft) : `${late ? "Tavsiye tarihi" : "Tarihi"} ${daysLeft === -1 ? "dün" : `${-daysLeft} gün önce`} geçti`;
}

/** Partinin verilen gündeki durumu. */
export function dateState(p: Dated, expiry: Day, day: Day) {
  const daysLeft = expiry - day, sellDays = daysLeft < 0 ? daysLeft + lateDays(p) : daysLeft;
  return {
    /** Etiketteki tarihe kalan gün. */
    daysLeft,
    /** Satılabileceği son güne kalan gün; ayrı reyonda geçecek günler dahil. */
    sellDays,
    /** Tavsiye tarihi geçti, ayrı reyonda satılabilir. */
    late: daysLeft < 0 && sellDays >= 0,
    /** Artık satılamaz ve bağışlanamaz. */
    expired: sellDays < 0,
  };
}
