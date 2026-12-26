// Sunum için deneme etiketleri: sunum/etiketler.html üretir.
//   node tools/labels.mjs
// Ürünler, fotoğraflar ve barkodlar uygulamadaki gerçek ürünlerindir, tarihler uydurmadır ve sayfanın
// açıldığı güne göre yazılır. Bu yüzden her kartta "deneme" yazar.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CATALOG } from "../src/data/catalog.ts";
import { fullName } from "../src/data/market.ts";
import { barcodeBars } from "../src/lib/barcode.ts";

// ürün, kalan gün, etiketteki yazı, baskı biçimi
const LABELS = [
  ["sek-cikolatali-sut", 3, ["ÜT: {ü}", "SKT: {g}.{a}.{y}"]],
  ["besler-kofte", 1, ["SKT {g}/{a}/{yy}", "PARTİ 2214"]],
  ["sutas-yogurt", 12, ["Son Tük. Tarihi", "{g}.{a}.{y}"]],
  ["mrno-sandvic", 1, ["SKT {g}.{a}.{y} L07"]],
  ["sutas-ayran-300", 9, ["STT {g} {ay} {y}"], "dark"],
  ["pastat-pankek", 6, ["TETT: {g}.{a}.{y}"]],
  ["lezita-fileto", 4, ["SKT: {g}.{a}.{y}", "08:41 L3"], "side"],
  ["sutas-kasar", 40, ["TETT {g}-{a}-{y}"]],
  ["uno-tost", 2, ["TETT {g}.{a}.{yy}"], "dark"],
  ["keskinoglu-yumurta", 21, ["TETT", "{g} {ay} {y}"]],
];

const bars = (code) => [...barcodeBars(code)].map((m, i) => (m === "1" ? `M${i} 0h1v34h-1z` : "")).join("");
const cards = LABELS.map(([photo, days, lines, look = ""]) => {
  const p = CATALOG.find((c) => c.photo === photo), image = readFileSync(new URL(`../assets/products/${photo}.webp`, import.meta.url), "base64");
  return `<article>
  <img src="data:image/webp;base64,${image}" alt="">
  <h2>${fullName(p)}</h2>
  <small>deneme</small>
  <pre class="${look}" data-days="${days}">${lines.join("\n")}</pre>
  <figure><svg viewBox="0 0 95 34" preserveAspectRatio="none"><path d="${bars(p.barcode)}"/></svg><figcaption>${p.barcode}</figcaption></figure>
</article>`;
}).join("\n");

const html = `<!doctype html>
<html lang="tr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FreshTrack deneme etiketleri</title>
<style>
  @page { size: A4; margin: 9mm }
  * { box-sizing: border-box; margin: 0 }
  body { font: 15px/1.4 "Segoe UI", Arial, sans-serif; color: #17202e; background: #fff; max-width: 192mm; margin: auto; padding: 14px 0 }
  header { padding: 0 2mm 4mm }
  h1 { font-size: 22px }
  main { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm }
  article { position: relative; height: 50mm; border: 1px solid #c3d1e1; border-radius: 4mm; padding: 3mm 4mm; display: grid; grid-template: 15mm 1fr / 15mm 1fr 38mm; column-gap: 3mm; align-items: center; break-inside: avoid }
  img { width: 15mm; height: 15mm; object-fit: contain }
  h2 { font-size: 15px; line-height: 1.2; grid-column: 2 / 4 }
  small { position: absolute; left: 4mm; bottom: 1.5mm; font-size: 9px; color: #5c6b80 }
  pre { grid-column: 1 / 3; justify-self: start; font: 700 14.5px/1.45 Consolas, "Courier New", monospace; letter-spacing: .3px; padding: 2mm; border-radius: 1.5mm }
  .dark { background: #23457e; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact }
  .side { justify-self: center; writing-mode: vertical-rl; padding: 0; font-size: 12.5px; line-height: 1.3 }
  figure { grid-column: 3; text-align: center; font: 12px Consolas, monospace; letter-spacing: 2px }
  svg { width: 38mm; height: 19mm; display: block }
  @media print { header { display: none } body { padding: 0 } }
</style>
<header>
  <h1>FreshTrack deneme etiketleri</h1>
  <p>Yazdır ya da ekranda açık bırak. Uygulamadaki kırmızı düğmeye bas, önce barkodu göster, sonra aynı kutudaki tarihi çek.
  Tarihler bugüne göre yazılır, sunum günü sayfayı yeniden aç.</p>
</header>
<main>
${cards}
</main>
<script>
  const two = (n) => String(n).padStart(2, "0"), AY = "OCA ŞUB MAR NİS MAY HAZ TEM AĞU EYL EKİ KAS ARA".split(" ");
  const after = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d; };
  const plain = (d) => two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear();
  for (const pre of document.querySelectorAll("pre")) {
    const d = after(Number(pre.dataset.days));
    const parts = { g: two(d.getDate()), a: two(d.getMonth() + 1), ay: AY[d.getMonth()], y: d.getFullYear(), yy: two(d.getFullYear() % 100), ü: plain(after(-3)) };
    pre.textContent = pre.textContent.replace(/\\{(.+?)\\}/g, (_, key) => parts[key]);
  }
</script>
</html>
`;
const out = new URL("../../sunum/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("etiketler.html", out), html);
console.log("sunum/etiketler.html", Math.round(html.length / 1024), "KB");
