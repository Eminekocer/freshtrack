/** Türkçe sayı yazımı. Telefonların dil desteği farklı olduğundan Intl kullanılmaz. */
export function number(v: number, digits = 0) {
  const [whole, rest] = Math.abs(v).toFixed(digits).split(".");
  const sign = v < 0 && Number(v.toFixed(digits)) !== 0 ? "-" : "";
  return sign + whole.replace(/\B(?=(\d{3})+$)/g, ".") + (rest ? `,${rest}` : "");
}

/** Elle yazılan sayı: "45,90" ve "45.90" aynıdır. Sayı değilse 0. */
export const parseNumber = (text: string) => {
  const v = Number(text.trim().replace(",", "."));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

// Sayı ile birimi satır sonunda ayrılmasın diye araya bölünmez boşluk konur.
/** "48 TL", "28,80 TL" */
export const money = (v: number) => `${number(v, Math.abs(v - Math.round(v)) < 0.005 ? 0 : 2)}\u00a0TL`;
/** "850 g", "12,4 kg", "1.240 kg" */
export const weight = (kg: number) => (kg > 0 && kg < 1 ? `${number(kg * 1000)}\u00a0g` : `${number(kg, kg < 100 && kg % 1 ? 1 : 0)}\u00a0kg`);

/** Ürün adındaki miktar da birimden ayrılmaz: "Tost ekmeği 470 g" */
export const glueUnits = (name: string) => name.replace(/(\d) (?=(?:g|kg|ml|cl|L)\b)/g, "$1\u00a0");

/** Kasada geçerli fiyat, kuruşa yuvarlanmış. */
export const discounted = (price: number, discount: number) => Math.round(price * (100 - discount)) / 100;

/** İyelik eki: 46 -> "46'sı", 3 -> "3'ü" */
const ONES_OF = ["", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
const TENS_OF = ["", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"];
export const ofThem = (n: number) =>
  `${number(n)}'${n % 10 ? ONES_OF[n % 10] : n % 100 ? TENS_OF[(n % 100) / 10] : n % 1000 ? "ü" : n ? "i" : "ı"}`;

/** Aramada büyük/küçük harf ve aksan farkını yok sayar. */
export const searchKey = (s: string) =>
  s.replace(/[Iı]/g, "i").replace(/İ/g, "i").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
