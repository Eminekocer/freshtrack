// Uygulama ikonlarını ve açılış görselini üretir.
//   node tools/icons.mjs <playwright-core kurulu klasör>     (bilgisayardaki Edge kullanılır)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(join(process.argv[2], "x.js"))("playwright-core");
const font = readFileSync(join(app, "node_modules/@expo-google-fonts/sofia-sans-extra-condensed/900Black/SofiaSansExtraCondensed_900Black.ttf")).toString("base64");
const MILK = `<path d="M27 38 L36 20 H64 L73 38 V93 a3 3 0 0 1 -3 3 H30 a3 3 0 0 1 -3 -3Z" fill="#ffffff" /><path d="M59 38 L57 20 H64 L73 38 V93 a3 3 0 0 1 -3 3 H59Z" fill="#dbe4f0" /><rect x="33" y="11" width="34" height="10" rx="2.5" fill="#2f6fed" /><path d="M57 11 h7.5 a2.5 2.5 0 0 1 2.5 2.5 v5 a2.5 2.5 0 0 1 -2.5 2.5 H57Z" fill="#1d47a8" /><path d="M27 66 C37 58 47 74 59 66 V96 H30 a3 3 0 0 1 -3 -3Z" fill="#2f6fed" /><path d="M59 66 C64 62 69 62 73 65 V93 a3 3 0 0 1 -3 3 H59Z" fill="#1d47a8" /><path d="M42 36 C46 42 49 45 49 49.5 a7 7 0 0 1 -14 0 C35 45 38 42 42 36Z" fill="#bcd5ff" />`;
const nested = (body, x, y, size) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100" overflow="visible">${body}</svg>`;
const wrap = (body, size = 100) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><style>@font-face{font-family:F;src:url(data:font/ttf;base64,${font})}</style>${body}</svg>`;

// İkon: rafta süt kutusu ve indirim etiketi. s: 100 birimlik alandaki ölçek (Android kenarları kırpar).
const tag = `<g transform="translate(66 73) rotate(-9)"><rect x="-21" y="-14" width="42" height="28" rx="4.5" fill="#d92c1c"/><text x="0" y="10.3" text-anchor="middle" font-family="F" font-size="31" fill="#fff">%</text></g>`;
const scene = (s, shelf = true) => `<g transform="translate(50 50) scale(${s}) translate(-50 -50)">${shelf ? `<rect x="-60" y="87" width="220" height="80" fill="#f4b400"/><rect x="-60" y="87" width="220" height="4" fill="#fff"/>` : ""}${nested(MILK, 5, 6.5, 84)}${tag}</g>`;
const mono = `<g transform="translate(50 50) scale(.48) translate(-50 -53)"><path fill="#fff" fill-rule="evenodd" d="M27 38 L36 23 V13 a2.5 2.5 0 0 1 2.5 -2.5 H61.5 a2.5 2.5 0 0 1 2.5 2.5 V23 L73 38 V93 a3 3 0 0 1 -3 3 H30 a3 3 0 0 1 -3 -3Z M50 46 C44 54 41 59 41 64 a9 9 0 0 0 18 0 C59 59 56 54 50 46Z"/></g>`;

const jobs = [
  { file: "icon", px: 1024, svg: wrap(`<rect width="100" height="100" fill="#ffd60a"/>${scene(0.86)}`) },
  { file: "icon-foreground", px: 1024, svg: wrap(scene(0.58)) },
  { file: "icon-monochrome", px: 1024, svg: wrap(mono) },
  { file: "notification", px: 96, svg: wrap(mono.replace("scale(.48)", "scale(1)")) },
  { file: "splash", px: 768, svg: wrap(scene(0.95, false)) },
  { file: "favicon", px: 96, svg: wrap(`<rect width="100" height="100" rx="22" fill="#ffd60a"/><g clip-path="inset(0 round 22)">${scene(0.9)}</g>`) },
];

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
const images = await page.evaluate((list) => Promise.all(list.map(async ({ svg, px }) => {
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace("<svg ", `<svg width="${px}" height="${px}" `))}`;
  await img.decode();
  await new Promise((r) => setTimeout(r, 300)); // gömülü yazı tipi yüklensin
  const c = Object.assign(document.createElement("canvas"), { width: px, height: px });
  c.getContext("2d").drawImage(img, 0, 0, px, px);
  return c.toDataURL("image/png").split(",")[1];
})), jobs);
await browser.close();
jobs.forEach(({ file }, i) => writeFileSync(join(app, `assets/${file}.png`), Buffer.from(images[i], "base64")));
console.log("ikon:", jobs.length);
