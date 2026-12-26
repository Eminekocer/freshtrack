/** Kameranın arayacağı barkod türleri. */
export const BARCODES = { barcodeTypes: ["ean13" as const, "ean8" as const, "upc_a" as const] };

/** Barkodun son hanesi: diğer hanelerden hesaplanan sağlama. */
const checkDigit = (rest: string) => (10 - ([...rest].reverse().reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 1 : 3), 0) % 10)) % 10;

/** 13 haneli (EAN-13) ya da küçük paketlerdeki 8 haneli (EAN-8) geçerli barkod. */
export const isBarcode = (code: string) => /^(\d{8}|\d{13})$/.test(code) && Number(code.slice(-1)) === checkDigit(code.slice(0, -1));

/** Kameralar 12 haneli barkodu (UPC) baştaki sıfırla ya da sıfırsız verir; kayıtta hep 13 hanedir. */
export const cleanBarcode = (code: string) => (/^\d{12}$/.test(code) ? `0${code}` : code);

/** Aramaya yazılan metinle yeni ürün formunun nasıl başlayacağı: barkod ya da ad. */
export function newProductFrom(text: string): { barcode?: string; name?: string } {
  const barcode = cleanBarcode(text.trim());
  return isBarcode(barcode) ? { barcode } : text.trim() ? { name: text.trim() } : {};
}

/** Barkodsuz ürün için mağaza içi numara; 2 ile başlayan barkodlar bunun için ayrılmıştır. */
export function storeBarcode(n: number) {
  const twelve = `28${String(n).padStart(10, "0")}`;
  return twelve + checkDigit(twelve);
}

const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const invert = (s: string) => s.replace(/./g, (c) => (c === "0" ? "1" : "0"));
const reverse = (s: string) => [...s].reverse().join("");

/** Barkodun çizgileri, soldan sağa: 1 siyah, 0 boş. 13 hanede 95, 8 hanede 67 birim. */
export function barcodeBars(code: string) {
  const short = code.length === 8, parity = short ? "LLLL" : PARITY[Number(code[0])], half = short ? 4 : 7;
  const left = [...code.slice(short ? 0 : 1, half)].map((c, i) => (parity[i] === "L" ? L[Number(c)] : reverse(invert(L[Number(c)])))).join("");
  const right = [...code.slice(half)].map((c) => invert(L[Number(c)])).join("");
  return `101${left}01010${right}101`;
}
