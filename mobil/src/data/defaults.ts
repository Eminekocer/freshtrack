import { parseNumber, searchKey } from "../lib/format.ts";
import { DEMO_PRODUCTS, type Category, type Product } from "./market.ts";

type Guess = Pick<Product, "weight" | "shelfLife" | "baseRate" | "dateType"> & {
  /** Maliyetin satış fiyatına oranı. */
  costShare: number;
};

/** Listedeki temel gıdalar yalnızca yumurta. Makarna, bisküvi gibi kuru gıdaya onların değeri uymaz. */
const DRY: Guess = { costShare: 0.8, weight: 0.5, shelfLife: 365, baseRate: 8, dateType: "TETT" };

const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const words = (name: string) => searchKey(name).split(/[^a-z]+/).filter((w) => w.length > 2 && w !== "boy");
/** Aynı kelime ya da ekli hâli: "yumurta" ile "yumurtası" */
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 4 && Math.abs(a.length - b.length) < 3 && (a.startsWith(b) || b.startsWith(a)));

/** Adı en çok benzeyen ürünler. Türkçede asıl ad sonda durur ("sütlü kek" kektir), bu yüzden sondan başa bakılır. */
function similar(same: Product[], name: string, onlyLast: boolean) {
  const mine = words(name), all = same.map((p) => ({ p, words: words(p.name) }));
  for (const part of onlyLast ? [-1] : [-1, 0])
    for (const word of [...mine].reverse()) {
      const found = all.filter((o) => o.words.slice(part).some((w) => alike(w, word)));
      if (!found.length) continue;
      const shared = found.map((o) => mine.filter((w) => o.words.some((x) => alike(x, w))).length), most = Math.max(...shared);
      return found.filter((_, i) => shared[i] === most).map((o) => o.p);
    }
  return null;
}

/** Yeni ürünün yazılmayan bilgileri: listedeki benzer ürünlerin, yoksa bütün reyonun ortası. */
export function productDefaults(category: Category, name: string): Guess {
  const same = DEMO_PRODUCTS.filter((p) => p.category === category), dry = category === "Temel gıda";
  const close = similar(same, name, dry);
  if (!close && dry) return DRY;
  const group = close ?? same, of = (get: (p: Product) => number) => middle(group.map(get));
  return {
    costShare: of((p) => p.cost / p.price),
    weight: of((p) => p.weight),
    shelfLife: of((p) => p.shelfLife),
    baseRate: Math.round(of((p) => p.baseRate)),
    dateType: group.filter((p) => p.dateType === "SKT").length * 2 > group.length ? "SKT" : "TETT",
  };
}

const GRAMS: Record<string, number> = { kg: 1000, g: 1, gr: 1, ml: 1, cl: 10, l: 1000, lt: 1000 };

/** Adda yazan miktar, gram olarak: "1,5 kg", "10 x 28 g". Yazmıyorsa 0. */
export function gramsIn(name: string) {
  const m = /(?:(\d{1,2})\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr?|ml|cl|lt?)(?![a-zçğıöşü])/i.exec(name);
  return m ? Math.round(Number(m[1] ?? 1) * parseNumber(m[2]) * GRAMS[m[3].toLowerCase()]) : 0;
}
