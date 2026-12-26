// Ürün fotoğrafının arka planını siler ve ürünü raftaki yerine oturtur.
// Model: U²-Netp (Apache 2.0). Ölçüler tools/catalog/build.py ile aynıdır.
import * as ort from "onnxruntime-web/wasm";
import { contextOf, createCanvas } from "./canvas.js";

const SIDE = 320, WORK = 720;
const SIZE = 672, UNIT = 6, BASE = 102 * UNIT, FIT = 0.92;

/** (2r+1) karelik ortalama; kenarda yalnızca var olan pikseller sayılır. */
function blur(src, w, h, r) {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let sum = 0;
    for (let x = 0; x < Math.min(r, w); x++) sum += src[o + x];
    for (let x = 0; x < w; x++) {
      if (x + r < w) sum += src[o + x + r];
      if (x - r - 1 >= 0) sum -= src[o + x - r - 1];
      mid[o + x] = sum / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
    }
  }
  const sum = new Float64Array(w);
  for (let y = 0; y < Math.min(r, h); y++) for (let x = 0; x < w; x++) sum[x] += mid[y * w + x];
  for (let y = 0; y < h; y++) {
    const add = y + r < h ? (y + r) * w : -1, drop = y - r - 1 >= 0 ? (y - r - 1) * w : -1, n = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1;
    for (let x = 0; x < w; x++) {
      if (add >= 0) sum[x] += mid[add + x];
      if (drop >= 0) sum[x] -= mid[drop + x];
      out[y * w + x] = sum[x] / n;
    }
  }
  return out;
}

/** Kaba maskenin kenarını fotoğraftaki kenara oturtur (guided filter). */
function snapToEdges(mask, light, w, h) {
  const r = Math.max(2, Math.round(Math.max(w, h) / 90)), n = w * h, both = new Float32Array(n), square = new Float32Array(n);
  for (let i = 0; i < n; i++) { both[i] = light[i] * mask[i]; square[i] = light[i] * light[i]; }
  const mL = blur(light, w, h, r), mM = blur(mask, w, h, r), mB = blur(both, w, h, r), mS = blur(square, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = (mB[i] - mL[i] * mM[i]) / (mS[i] - mL[i] * mL[i] + 1e-4); b[i] = mM[i] - a[i] * mL[i]; }
  const mA = blur(a, w, h, r), mb = blur(b, w, h, r), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.max(0, (mA[i] * light[i] + mb[i] - 0.2) / 0.6));
  return out;
}

/** test'i sağlayan bitişik bölgeler: her pikselin bölge numarası ve bölgelerin alanı. */
function regions(w, h, test) {
  const label = new Int32Array(w * h), area = [0], stack = [];
  for (let s = 0; s < w * h; s++) {
    if (label[s] || !test(s)) continue;
    const id = area.push(0) - 1;
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      area[id]++;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !label[j] && test(j)) { label[j] = id; stack.push(j); }
    }
  }
  return { label, area };
}

/** Fotoğrafın kenarına değen bölgeler. */
function onBorder(label, w, h) {
  const found = new Set();
  for (let x = 0; x < w; x++) { found.add(label[x]); found.add(label[(h - 1) * w + x]); }
  for (let y = 0; y < h; y++) { found.add(label[y * w]); found.add(label[y * w + w - 1]); }
  found.delete(0);
  return found;
}

function edgeColor(px, w, h) {
  const sum = [0, 0, 0];
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) for (let c = 0; c < 3; c++) sum[c] += px[4 * i + c];
  return `rgb(${sum.map((v) => Math.round(v / (2 * w))).join(",")})`;
}

/** Beyaz stüdyo zemininde kenardan ulaşılamayan her yer üründür. Zemin beyaz değilse null. */
function notWhite(px, w, h) {
  const white = (i) => Math.min(px[4 * i], px[4 * i + 1], px[4 * i + 2]) > 236;
  let edge = 0, clean = 0;
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) { edge++; clean += white(i); }
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) { edge++; clean += white(i); }
  if (clean / edge < 0.9) return null;
  const { label } = regions(w, h, white), outside = onBorder(label, w, h);
  const solid = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = outside.has(label[i]) ? 0 : 1;
  const soft = blur(solid, w, h, 1);
  // Tek başına duran lekeler sayılmaz.
  for (let i = 0; i < w * h; i++) solid[i] = soft[i] > 0.6 ? 1 : 0;
  return blur(solid, w, h, 1);
}

/** Modelin ürün olasılığı, fotoğrafın boyutunda. */
async function segment(net, photo, edgeColor) {
  const { width: w, height: h } = photo, k = SIDE / Math.max(w, h), small = createCanvas(SIDE, SIDE), g = contextOf(small);
  const x = (SIDE - w * k) / 2, y = (SIDE - h * k) / 2;
  g.fillStyle = edgeColor; // kare olmayan fotoğrafın yanları
  g.fillRect(0, 0, SIDE, SIDE);
  g.imageSmoothingQuality = "high";
  g.drawImage(photo, x, y, w * k, h * k);
  const px = g.getImageData(0, 0, SIDE, SIDE).data, n = SIDE * SIDE, input = new Float32Array(3 * n);
  let max = 1;
  for (let i = 0; i < 4 * n; i++) if (i % 4 < 3 && px[i] > max) max = px[i];
  [[0.485, 0.229], [0.456, 0.224], [0.406, 0.225]].forEach(([mean, std], c) => {
    for (let i = 0; i < n; i++) input[c * n + i] = (px[4 * i + c] / max - mean) / std;
  });
  const y0 = (await net.run({ [net.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]) }, [net.outputNames[0]]))[net.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of y0) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const image = new ImageData(SIDE, SIDE);
  for (let i = 0; i < n; i++) { image.data[4 * i] = (255 * (y0[i] - lo)) / Math.max(1e-6, hi - lo); image.data[4 * i + 3] = 255; }
  g.putImageData(image, 0, 0);
  const big = createCanvas(w, h), G = contextOf(big);
  G.imageSmoothingQuality = "high";
  G.drawImage(small, x, y, w * k, h * k, 0, 0, w, h);
  const out = new Float32Array(w * h), data = G.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) out[i] = data[4 * i] / 255;
  return out;
}

/** Ürünü saydam zemine keser. sure: kesimin ne kadar net olduğu, 0-1. */
async function cut(net, img) {
  const scale = Math.min(1, WORK / Math.max(img.width, img.height)), w = Math.round(img.width * scale), h = Math.round(img.height * scale), n = w * h;
  const photo = createCanvas(w, h), g = contextOf(photo);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  const image = g.getImageData(0, 0, w, h), px = image.data, light = new Float32Array(n);
  for (let i = 0; i < n; i++) light[i] = (0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2]) / 255;
  const alpha = snapToEdges(await segment(net, photo, edgeColor(px, w, h)), light, w, h);
  const studio = notWhite(px, w, h);
  if (studio) for (let i = 0; i < n; i++) alpha[i] = Math.max(alpha[i], studio[i]);

  const parts = regions(w, h, (i) => alpha[i] > 0.5), largest = Math.max(...parts.area);
  if (largest < n * 0.03) return null;
  for (let i = 0; i < n; i++) if (parts.label[i] && parts.area[parts.label[i]] < largest * 0.04) alpha[i] = 0;
  // Her yanı ürünle çevrili küçük boşluklar dolar: parlama, saydam ambalaj.
  const soft = regions(w, h, (i) => alpha[i] <= 0.9), open = onBorder(soft.label, w, h), inside = new Float32Array(n);
  let area = 0, doubt = 0;
  for (let i = 0; i < n; i++) {
    const hole = soft.label[i];
    if (hole && !open.has(hole) && soft.area[hole] < largest * 0.03) alpha[i] = 1;
    if (alpha[i] > 0.05) area++;
    if (alpha[i] > 0.05 && alpha[i] < 0.9) doubt++;
    inside[i] = alpha[i] > 0.97 ? 1 : 0;
  }
  // Ürüne bitişik olmayan soluk izler silinir.
  const near = blur(inside, w, h, 6);
  // Kenar pikselleri rengini ürünün içinden alır; eski zeminin rengi çizgi gibi kalmaz.
  const weight = blur(inside, w, h, 3), channel = new Float32Array(n);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < n; i++) channel[i] = px[4 * i + c] * inside[i];
    const tone = blur(channel, w, h, 3);
    for (let i = 0; i < n; i++) if (!inside[i] && weight[i] > 1e-3) px[4 * i + c] = tone[i] / weight[i];
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < n; i++) {
    if (near[i] < 1e-3) alpha[i] = 0;
    px[4 * i + 3] = 255 * alpha[i];
    if (alpha[i] <= 0.4) continue;
    const x = i % w, y = (i / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  g.putImageData(image, 0, 0);
  return { photo, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, sure: 1 - doubt / Math.max(1, area) };
}

/** Kesilen ürünü 112 birimlik karede rafa koyar, gölgesini çizer. */
function place({ photo, x, y, w, h }) {
  const canvas = createCanvas(SIZE, SIZE), g = canvas.getContext("2d");
  const zoom = Math.min((90 * UNIT * FIT) / h, (92 * UNIT * FIT) / w), W = w * zoom, H = h * zoom, left = (SIZE - W) / 2;
  g.imageSmoothingQuality = "high";
  // Dibindeki ince gölge: asıl şekil tuvalin dışında kalır, yalnızca gölgesi görünür.
  g.save();
  g.shadowColor = "rgba(49, 72, 107, 0.42)";
  g.shadowBlur = 14;
  g.shadowOffsetX = SIZE * 2;
  g.beginPath();
  g.ellipse(SIZE / 2 - SIZE * 2, BASE - 3, W * 0.44, 9, 0, 0, 2 * Math.PI);
  g.fill();
  g.restore();
  g.save();
  g.shadowColor = "rgba(49, 72, 107, 0.24)";
  g.shadowBlur = 32;
  g.shadowOffsetY = 14;
  g.drawImage(photo, x, y, w, h, left, BASE - H, W, H);
  g.restore();
  // iPhone webp yazamaz, kendiliğinden png verir.
  return canvas.toDataURL("image/webp", 0.86);
}

export async function cutOut(net, img) {
  const found = await cut(net, img);
  return found ? { image: place(found), sure: found.sure } : { sure: 0 };
}
