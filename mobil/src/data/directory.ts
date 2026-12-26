/**
 * Barkod rehberi: Türkiye'de satılan yaklaşık 11 bin ürünün adı, markası ve reyonu.
 *
 * Metin dosyası uygulamayla gelir (tools/directory/build.py), internet gerekmez. Her satır bir
 * üründür, en çok aranan üstte: barkod|marka|ad|reyon|gram|fotoğraf
 */
import { searchKey } from "../lib/format.ts";
import { CATEGORIES, type Category } from "./market.ts";

export type Entry = {
  barcode: string;
  brand: string;
  name: string;
  /** Reyonu bilinmiyorsa null. */
  category: Category | null;
  /** Bilinmiyorsa 0. */
  grams: number;
  /** Open Food Facts'teki fotoğrafın adresi; yoksa boş. */
  photo: string;
};

function photoUrl(code: string, key: string) {
  if (!key) return "";
  const folder = code.length === 13 ? code.replace(/^(...)(...)(...)(.*)$/, "$1/$2/$3/$4") : code;
  return `https://images.openfoodfacts.org/images/products/${folder}/front_${key}.full.jpg`;
}

function parse(line: string): Entry {
  const [barcode, brand, name, aisle, grams, photo] = line.split("|");
  return { barcode, brand, name, category: aisle ? CATEGORIES[Number(aisle)] : null, grams: Number(grams), photo: photoUrl(barcode, photo) };
}

const lineAt = (text: string, i: number) => text.slice(text.lastIndexOf("\n", i) + 1, text.indexOf("\n", i));

export function lookUp(text: string, barcode: string) {
  if (!/^\d{8,13}$/.test(barcode)) return null;
  const i = text.startsWith(`${barcode}|`) ? 0 : text.indexOf(`\n${barcode}|`) + 1;
  return i || text.startsWith(`${barcode}|`) ? parse(lineAt(text, i)) : null;
}

/** Türkçe harfin aksansız yazılışı da tutar: "yogurt" yoğurdu bulur. */
const LOOSE: Record<string, string> = { a: "aâ", c: "cç", g: "gğ", i: "iıİI", o: "oö", s: "sş", u: "uü" };
const loose = (word: string) => [...word].map((c) => (/[a-z]/.test(c) ? `[${LOOSE[c] ?? c}${(LOOSE[c] ?? c).toUpperCase()}]` : /\w/.test(c) ? c : `\\${c}`)).join("");

/** Adında ya da markasında bütün kelimeler geçen ilk ürünler. */
export function search(text: string, query: string, limit = 4) {
  const words = searchKey(query).split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length || words[0].length < 3) return [];
  // Bütün dosya tek tek çözülmez: önce en uzun kelimenin geçtiği satırlar bulunur.
  const longest = new RegExp(loose(words[0]), "g"), found: Entry[] = [];
  for (let hit = longest.exec(text); hit && found.length < limit; hit = longest.exec(text)) {
    const line = lineAt(text, hit.index), key = ` ${searchKey(line.split("|").slice(1, 3).join(" "))}`;
    longest.lastIndex = text.indexOf("\n", hit.index);
    if (words.every((w) => key.includes(` ${w}`))) found.push(parse(line));
  }
  return found;
}
