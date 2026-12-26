import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEMO_PRODUCTS } from "../src/data/market.ts";
import { lookUp, search } from "../src/data/directory.ts";
import { isBarcode } from "../src/lib/barcode.ts";

const text = readFileSync(new URL("../assets/directory.bin", import.meta.url), "utf8");
const lines = text.trimEnd().split("\n");

test("rehber: her satır okunur, barkodlar geçerli ve tek", () => {
  assert.ok(lines.length > 10_000 && text.endsWith("\n"));
  const codes = new Set<string>();
  for (const line of lines) {
    const code = line.split("|")[0], entry = lookUp(text, code)!;
    if (codes.size < 200 || codes.size % 50 === 0) assert.deepEqual([entry.barcode, entry.brand, entry.name].join("|"), line.split("|").slice(0, 3).join("|"));
    assert.equal(line.split("|").length, 6, line);
    assert.ok(isBarcode(code) && !codes.has(code), code);
    codes.add(code);
  }
});

test("rehber: barkodla arama", () => {
  const first = lines[0].split("|")[0], last = lines.at(-1)!.split("|")[0];
  assert.equal(lookUp(text, first)!.barcode, first);
  assert.equal(lookUp(text, last)!.barcode, last);
  // Yarım ya da geçersiz kod başka bir ürüne denk gelmez.
  for (const bad of ["", "869", first.slice(0, 12), first.slice(1), `${first}1`, "|", "0000000000000"]) assert.equal(lookUp(text, bad), null, bad);
  const photo = lines.slice(0, 300).map((l) => lookUp(text, l.split("|")[0])!).find((e) => e.photo && e.barcode.length === 13)!.photo;
  assert.match(photo, /^https:\/\/images\.openfoodfacts\.org\/images\/products\/\d{3}\/\d{3}\/\d{3}\/\d{4}\/front_\w+\.\d+\.full\.jpg$/);
});

test("rehber: adla arama aksan ve sıra gözetmez", () => {
  const names = (query: string) => search(text, query).map((e) => `${e.brand} ${e.name}`);
  assert.deepEqual(names("yogurt"), names("YOĞURT"));
  assert.ok(names("yoğurt").length === 4);
  assert.deepEqual(names("sütaş ayran").sort(), names("ayran sutas").sort());
  for (const e of search(text, "sütaş ayran")) assert.match(`${e.brand} ${e.name}`, /sütaş.*ayran|ayran.*sütaş/i);
  assert.deepEqual(search(text, "su"), [], "iki harfle aranmaz");
  assert.deepEqual(search(text, "zzzqqq"), []);
  assert.deepEqual(search(text, "a+b(c"), [], "özel karakterler aramayı bozmaz");
});

test("örnek marketteki ürünlerin çoğu rehberde de var", () => {
  const packed = DEMO_PRODUCTS.filter((p) => p.brand);
  assert.ok(packed.filter((p) => lookUp(text, p.barcode)).length > packed.length * 0.8);
});
