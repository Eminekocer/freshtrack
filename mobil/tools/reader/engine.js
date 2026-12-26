// Fotoğraf motoru: tarih okur, ürünün arka planını siler. Uygulamanın içindeki gizli bir web görünümünde çalışır:
// Android'de Chrome, iPhone'da Safari altyapısı kullanılır, internet gerekmez.
// Modeller: PP-OCRv6 tiny ve U²-Netp (Apache 2.0). Çalıştırıcı: ONNX Runtime Web (MIT).
import * as ort from "onnxruntime-web/wasm";
import { contextOf, createCanvas } from "./canvas.js";
import charset from "./charset.json";
import { cutOut } from "./cutout.js";

const DETECT_SIDE = 960; // yazı aranırken fotoğrafın uzun kenarı
const MAX_LINES = 40;
const SURE = 0.9; // bu güvenle okunduysa yazı doğru yöndedir
let detector, recognizer, cutter;

/** RGBA pikselleri modelin beklediği BGR, -1..1, CHW dizisine çevirir. */
function toTensor(px, w, h) {
  const n = w * h, out = new Float32Array(3 * n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    out[i] = px[j + 2] / 127.5 - 1;
    out[n + i] = px[j + 1] / 127.5 - 1;
    out[2 * n + i] = px[j] / 127.5 - 1;
  }
  return new ort.Tensor("float32", out, [1, 3, h, w]);
}

/** Nokta kümesini saran en küçük alanlı dikdörtgen: merkez, kenarlar, açı. */
function minAreaRect(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const s = [];
    for (const p of list) {
      while (s.length > 1 && (s.at(-1)[0] - s.at(-2)[0]) * (p[1] - s.at(-2)[1]) <= (s.at(-1)[1] - s.at(-2)[1]) * (p[0] - s.at(-2)[0])) s.pop();
      s.push(p);
    }
    s.pop();
    return s;
  };
  const hull = [...half(points), ...half([...points].reverse())];
  let best;
  for (let i = 0; i < hull.length; i++) {
    const [x1, y1] = hull[i], [x2, y2] = hull[(i + 1) % hull.length];
    const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of hull) {
      const u = x * c + y * s, v = y * c - x * s;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, w: u1 - u0, h: v1 - v0, a, x: ((u0 + u1) * c - (v0 + v1) * s) / 2, y: ((u0 + u1) * s + (v0 + v1) * c) / 2 };
  }
  if (!best) return null;
  // Yazı yönü yataya en yakın kenar olsun.
  let { a, w, h } = best;
  while (a > Math.PI / 4) { a -= Math.PI / 2; [w, h] = [h, w]; }
  while (a <= -Math.PI / 4) { a += Math.PI / 2; [w, h] = [h, w]; }
  return { ...best, a, w, h };
}

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

/** Olasılık haritasındaki bitişik bölgeleri yazı kutularına çevirir. */
function findBoxes(p, w, h) {
  const seen = new Uint8Array(w * h), out = [], stack = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || p[start] <= 0.3) continue;
    const border = [];
    let sum = 0, n = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      sum += p[i]; n++;
      let edge = false;
      for (const [dx, dy] of NEIGHBOURS) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || p[j] <= 0.3) { edge = true; continue; }
        if (!seen[j]) { seen[j] = 1; stack.push(j); }
      }
      if (edge) border.push([x, y]);
    }
    if (n < 12 || sum / n < 0.5) continue;
    const r = minAreaRect(border);
    if (!r || Math.min(r.w, r.h) < 2) continue;
    const pad = ((r.w + 1) * (r.h + 1) * 1.6) / (2 * (r.w + r.h + 2)); // model yazıyı içten daraltarak işaretler
    out.push({ ...r, w: r.w + 1 + 2 * pad, h: r.h + 1 + 2 * pad });
  }
  return out;
}

/** Kutuları okuma sırasına dizer: üstten alta, aynı satırda soldan sağa. */
function readingOrder(boxes) {
  const rows = [];
  for (const b of [...boxes].sort((a, b) => a.y - b.y)) {
    const last = rows.at(-1);
    if (last && Math.abs(b.y - last.y) < 0.5 * Math.min(b.h, last.h)) last.boxes.push(b);
    else rows.push({ y: b.y, h: b.h, boxes: [b] });
  }
  return rows.flatMap((r) => r.boxes.sort((a, b) => a.x - b.x));
}

/** Fotoğraftaki yazıların yerini bulur. */
async function findText(photo) {
  const s = DETECT_SIDE / Math.max(photo.width, photo.height);
  const w = Math.max(32, Math.round((photo.width * s) / 32) * 32), h = Math.max(32, Math.round((photo.height * s) / 32) * 32);
  const small = createCanvas(w, h), g = contextOf(small);
  g.imageSmoothingQuality = "high";
  g.drawImage(photo, 0, 0, w, h);
  const map = (await detector.run({ [detector.inputNames[0]]: toTensor(g.getImageData(0, 0, w, h).data, w, h) }))[detector.outputNames[0]].data;
  const sx = photo.width / w, sy = photo.height / h;
  return findBoxes(map, w, h).map((b) => ({ a: b.a, x: (b.x + 0.5) * sx, y: (b.y + 0.5) * sy, w: b.w * sx, h: b.h * sy }));
}

async function readBox(source, b) {
  const w = Math.max(16, Math.min(1600, Math.ceil((48 * b.w) / b.h))), W = Math.max(320, w);
  const c = createCanvas(W, 48), g = contextOf(c);
  g.fillStyle = "rgb(127,127,127)";
  g.fillRect(0, 0, W, 48);
  g.save();
  g.beginPath(); g.rect(0, 0, w, 48); g.clip();
  g.imageSmoothingQuality = "high";
  g.scale(w / b.w, 48 / b.h);
  g.translate(b.w / 2, b.h / 2);
  g.rotate(-b.a);
  g.translate(-b.x, -b.y);
  g.drawImage(source, 0, 0);
  g.restore();
  const y = (await recognizer.run({ [recognizer.inputNames[0]]: toTensor(g.getImageData(0, 0, W, 48).data, W, 48) }))[recognizer.outputNames[0]];
  const [, steps, size] = y.dims, d = y.data;
  let text = "", prev = 0, score = 0, count = 0;
  for (let t = 0; t < steps; t++) {
    let m = 0, max = -1;
    for (let j = 0, o = t * size; j < size; j++) if (d[o + j] > max) { max = d[o + j]; m = j; }
    if (m && m !== prev) { text += charset[m - 1] ?? " "; score += max; count++; }
    prev = m;
  }
  return { text: text.trim(), score: count ? score / count : 0 };
}

/** Kutuları okur. flipped: yazı baş aşağı duruyormuş gibi. boxes ve lines aynı sıradadır. */
async function readAll(photo, found, flipped) {
  const order = readingOrder(flipped ? found.map((b) => ({ ...b, x: -b.x, y: -b.y })) : found).slice(0, MAX_LINES), lines = [], boxes = [];
  let sum = 0, letters = 0;
  for (const o of order) {
    const b = flipped ? { ...o, x: -o.x, y: -o.y, a: o.a + Math.PI } : o, { text, score } = await readBox(photo, b);
    sum += score * text.length;
    letters += text.length;
    if (!text || score < 0.5) continue;
    lines.push(text);
    boxes.push(b);
  }
  return { photo, lines, boxes, score: letters ? sum / letters : 0 };
}

/** Düz ve baş aşağı okumadan güveni yüksek olanı seçer. */
async function readBest(photo, boxes) {
  const straight = await readAll(photo, boxes, false);
  if (straight.score >= SURE) return straight;
  const flipped = await readAll(photo, boxes, true);
  return flipped.score > straight.score ? flipped : straight;
}

function draw(img, sideways) {
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const photo = sideways ? createCanvas(h, w) : createCanvas(w, h), g = contextOf(photo);
  g.imageSmoothingQuality = "high";
  if (sideways) g.setTransform(0, 1, -1, 0, h, 0);
  g.drawImage(img, 0, 0, w, h);
  return photo;
}

/** Görseldeki satırları okur; paket yan ya da ters tutulmuş olabilir. */
async function readLines(img) {
  const photo = draw(img, false), boxes = await findText(photo);
  const turned = async () => { const p = draw(img, true); return readBest(p, await findText(p)); };
  // Kutuların çoğu dikse yazı yandır; fotoğraf çevrilip yazı yeniden aranır.
  const tall = boxes.reduce((sum, b) => sum + (b.h > b.w ? b.h : -b.w), 0) > 0;
  const first = tall ? await turned() : await readBest(photo, boxes);
  if (first.score >= 0.8 || !boxes.length) return first;
  const second = tall ? await readBest(photo, boxes) : await turned();
  return second.score > first.score ? second : first;
}

const send = (m) => (window.ReactNativeWebView ?? { postMessage: (s) => window.parent.postMessage(s, "*") }).postMessage(JSON.stringify(m));
const PROOF = { width: 1000, height: 240 };
let last = null; // son okunan fotoğraf ve satırlarının yeri
const decode = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const open = (b64) => createImageBitmap(new Blob([decode(b64)], { type: "image/jpeg" }));
const chunks = {};

// Uygulama büyük dosyaları küçük parçalar hâlinde yollar.
window.addChunk = (name, b64) => { (chunks[name] ??= []).push(decode(b64)); };
const take = async (name, gzipped) => {
  const blob = new Blob(chunks[name]);
  delete chunks[name];
  return new Response(gzipped ? blob.stream().pipeThrough(new DecompressionStream("gzip")) : blob).arrayBuffer();
};
/** Yalnızca yollanan modeller açılır: tarih okurken arka plan modeli, fotoğraf eklerken okuma modelleri gelmez. */
window.start = async () => {
  try {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmBinary = await take("runtime", true);
    ort.env.logLevel = "error";
    const options = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
    const model = async (name) => (chunks[name] ? ort.InferenceSession.create(await take(name), options) : undefined);
    detector = await model("detect");
    recognizer = await model("recognize");
    cutter = await model("cutout");
    send({ type: "ready" });
  } catch (e) { send({ type: "error", message: String(e?.message ?? e) }); }
};
window.readPhoto = async (id, b64) => {
  try {
    const t = performance.now(), img = await open(b64);
    last = { id, ...(await readLines(img)) };
    img.close();
    send({ type: "lines", id, lines: last.lines, ms: Math.round(performance.now() - t) });
  } catch (e) { send({ type: "lines", id, lines: [], error: String(e?.message ?? e) }); }
};
/** Bir satırı düzeltip yakınlaştırır: kullanıcı okunan tarihi paketle karşılaştırsın. */
window.cutLine = (id, index) => {
  const b = last?.id === id ? last.boxes[index] : null, c = createCanvas(PROOF.width, PROOF.height), g = c.getContext("2d");
  if (b) {
    const scale = Math.min(PROOF.height / (b.h * 2.1), PROOF.width / (b.w * 1.12));
    g.imageSmoothingQuality = "high";
    g.translate(PROOF.width / 2, PROOF.height / 2);
    g.scale(scale, scale);
    g.rotate(-b.a);
    g.translate(-b.x, -b.y);
    g.drawImage(last.photo, 0, 0);
  }
  send({ type: "cut", id, jpeg: b ? c.toDataURL("image/jpeg", 0.85).split(",")[1] : "" });
};
window.cutProduct = async (id, b64) => {
  try {
    const t = performance.now(), img = await open(b64), result = await cutOut(cutter, img);
    img.close();
    send({ type: "product", id, ...result, ms: Math.round(performance.now() - t) });
  } catch (e) { send({ type: "product", id, error: String(e?.message ?? e) }); }
};
send({ type: "open" });
