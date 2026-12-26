# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "onnxruntime", "opencv-python-headless", "pillow"]
# ///
"""Örnek marketin ürün listesini ve fotoğraflarını products.json dosyasından üretir.

    uv run build.py <çalışma klasörü> [BiRefNet modeli]

Çalışma klasöründe eksik olan fotoğraf indirilir (Open Food Facts, Wikimedia Commons).
Maskesi eksik olan fotoğrafın arka planı modelle ayrılır:
https://github.com/ZhengPeng7/BiRefNet/releases (BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx, MIT)
"""
import json
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
WORK = Path(sys.argv[1])
MODEL = sys.argv[2] if len(sys.argv) > 2 else None
PRODUCTS = json.loads((HERE / "products.json").read_text("utf-8"))

# Fiyatı yayımlanmış ürünlerin kaynakları (products.json, priceFrom). Kalan fiyatlar tahmindir.
PRICE_PAGES = {
    "BİM, 26 Ekim 2026": "https://www.habergazetesi.com.tr/bim-aktuel-urunler-26-ekim-2026-gidadan-elektronige-guncel-fiyat-listesi",
    "Migros, 4 Kasım 2026": "https://prices.openfoodfacts.org/products/8691365000099",
    "İstanbul tarifesi, 2026": "https://www.diken.com.tr/ekmege-zam-yolda-2/",
    "İstanbul, 26 Eylül 2026": "https://www.evrensel.net/haber/6002163/istanbul-da-simide-zam-30-liraya-cikti",
}

# 112 birimlik kare. Ürünün altı 102. birimde durur, uygulama orayı rafa denk getirir.
SIZE, UNIT = 672, 6
BASE, SHADOW = 102 * UNIT, np.array((49, 72, 107), np.float32)


def download(p, target):
    photo, code = p["photo"], p["barcode"]
    if "front" in photo:
        folder = f"{code[:3]}/{code[3:6]}/{code[6:9]}/{code[9:]}" if len(code) == 13 else code
        url = f"https://images.openfoodfacts.org/images/products/{folder}/{photo['front']}.full.jpg"
    else:
        url = f"https://commons.wikimedia.org/wiki/Special:FilePath/{urllib.parse.quote(photo['title'])}?width=1280"
    request = urllib.request.Request(url, headers={"User-Agent": "urun-katalogu/1.0"})
    target.write_bytes(urllib.request.urlopen(request, timeout=60).read())


def segment(image, net):
    """Ürün 1, arka plan 0."""
    a = np.asarray(image)
    edge = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0)
    side = int(max(image.size) * 1.16)
    x, y = (side - image.width) // 2, (side - image.height) // 2
    square = Image.new("RGB", (side, side), tuple(int(v) for v in edge))
    square.paste(image, (x, y))
    data = (np.asarray(square.resize((1024, 1024), Image.LANCZOS), np.float32) / 255 - (0.485, 0.456, 0.406)) / (0.229, 0.224, 0.225)
    out = net.run(None, {net.get_inputs()[0].name: data.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    mask = Image.fromarray((255 / (1 + np.exp(-out))).astype(np.uint8)).resize(square.size, Image.LANCZOS)
    return mask.crop((x, y, x + image.width, y + image.height))


def not_white(rgb):
    """Beyaz zeminli fotoğrafta kenardan ulaşılamayan her yer üründür; modelin yediği köşeler geri gelir."""
    white = cv2.copyMakeBorder((rgb.min(axis=2) > 236).astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    _, labels = cv2.connectedComponents(white, connectivity=4)
    solid = (labels != labels[0, 0]).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1)[1:-1, 1:-1]


def cut(p):
    """Ürünü çevresinden ayırır; kenar pikselleri rengini ürünün içinden alır, beyaz çizgi kalmaz."""
    image = ImageOps.exif_transpose(Image.open(WORK / f"{p['id']}.jpg")).convert("RGB")
    rgb = np.asarray(image, np.float32)
    alpha = np.asarray(Image.open(WORK / f"{p['id']}.mask.png").convert("L"), np.float32) / 255
    if p.get("whiteBackground"):
        alpha = np.maximum(alpha, not_white(np.asarray(image)))
    _, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 0.5).astype(np.uint8), connectivity=8)
    area = stats[1:, cv2.CC_STAT_AREA]
    keep = np.isin(labels, 1 + np.flatnonzero(area > area.max() * 0.04)).astype(np.uint8)
    alpha = np.clip((alpha - 0.14) / 0.76, 0, 1) * cv2.dilate(keep, np.ones((7, 7), np.uint8))
    inside = cv2.erode((alpha > 0.97).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)
    near = cv2.GaussianBlur(rgb * inside[..., None], (0, 0), 3) / np.maximum(cv2.GaussianBlur(inside, (0, 0), 3), 1e-4)[..., None]
    rgb = np.where((inside > 0)[..., None] | (cv2.GaussianBlur(inside, (0, 0), 3) < 1e-3)[..., None], rgb, near)
    y, x = np.nonzero(alpha > 0.4)
    box = np.s_[max(0, y.min() - 2) : y.max() + 3, max(0, x.min() - 2) : x.max() + 3]
    return rgb[box], alpha[box]


def compose(p):
    rgb, alpha = cut(p)
    h, w = alpha.shape
    zoom = min(90 * UNIT * p["scale"] / h, 92 * UNIT * p["scale"] / w)
    # Renk, saydamlıkla çarpılıp küçültülür; yoksa kenara arka plan karışır.
    layers = [Image.fromarray(c).resize((round(w * zoom), round(h * zoom)), Image.LANCZOS) for c in (*np.moveaxis(rgb * alpha[..., None], 2, 0), alpha)]
    r, g, b, a = (np.asarray(c, np.float32) for c in layers)
    a = np.clip(a, 0, 1)
    color = np.stack([r, g, b], axis=2) / np.maximum(a, 1e-3)[..., None]
    h, w = a.shape
    top, left = BASE - h, (SIZE - w) // 2
    canvas, shape = np.zeros((SIZE, SIZE, 3), np.float32), np.zeros((SIZE, SIZE), np.float32)
    canvas[top:BASE, left : left + w], shape[top:BASE, left : left + w] = color, a
    # Raftaki gölge: ürünün dibinde ince ve koyu, çevresinde geniş ve soluk.
    foot = np.flatnonzero(a[int(h * 0.88) :].max(axis=0) > 0.5)
    contact = np.zeros((SIZE, SIZE), np.float32)
    cv2.ellipse(contact, (left + int(foot.min() + foot.max()) // 2, BASE - 3), (int(foot.max() - foot.min()) // 2 + 6, 9), 0, 0, 360, 1.0, -1)
    soft = np.roll(cv2.GaussianBlur(shape, (0, 0), 16), 14, axis=0)
    dark = np.maximum(cv2.GaussianBlur(contact, (0, 0), 7) * 0.42, soft * 0.22)
    out = shape + dark * (1 - shape)
    mixed = (canvas * shape[..., None] + SHADOW * (dark * (1 - shape))[..., None]) / np.maximum(out, 1e-3)[..., None]
    image = Image.fromarray(np.dstack([np.clip(mixed, 0, 255), out * 255]).round().astype(np.uint8), "RGBA")
    image.save(APP / f"assets/products/{p['id']}.webp", quality=84, alpha_quality=90, method=6)


def quote(value):
    return json.dumps(value, ensure_ascii=False)


def write_code():
    note = "// Bu dosya tools/catalog/build.py ile üretilir, elle değiştirmeyin.\n"
    fields = ("barcode", "brand", "name", "category", "price", "cost", "weight", "shelfLife", "dateType", "baseRate")
    rows = "\n".join("  { " + ", ".join(f"{k}: {quote(p[k])}" for k in fields) + f", photo: {quote(p['id'])} }}," for p in PRODUCTS)
    (APP / "src/data/catalog.ts").write_text(
        f'import type {{ Product }} from "./market.ts";\n\n{note}export const CATALOG: Omit<Product, "id">[] = [\n{rows}\n];\n', "utf-8")
    files = "\n".join(f"  {quote(p['id'])}: require({quote('../../assets/products/' + p['id'] + '.webp')})," for p in PRODUCTS)
    (APP / "src/ui/photo-files.ts").write_text(f"{note}export const PHOTOS: Record<string, number> = {{\n{files}\n}};\n", "utf-8")
    credits = "\n".join(
        f"  {{ name: {quote(p['name'])}, author: {quote(p['photo']['author'])}, license: {quote(p['photo']['license'])}, page: {quote(p['photo']['page'])} }},"
        for p in PRODUCTS if "page" in p["photo"])
    prices = "\n".join(
        f"  {{ from: {quote(source)}, page: {quote(page)}, products: {quote([f"{p['brand']} {p['name']}".strip() for p in PRODUCTS if p['priceFrom'] == source])} }},"
        for source, page in PRICE_PAGES.items())
    (APP / "src/data/credits.ts").write_text(
        f"{note}/** Wikimedia Commons fotoğrafları. Paketli ürünlerin fotoğrafları Open Food Facts'ten. */\nexport const CREDITS = [\n{credits}\n];\n"
        f"/** Yayımlanmış fiyatlar. Kalan ürünlerin fiyatı tahmindir. */\nexport const PRICE_SOURCES = [\n{prices}\n];\n", "utf-8")


WORK.mkdir(parents=True, exist_ok=True)
(APP / "assets/products").mkdir(parents=True, exist_ok=True)
for p in PRODUCTS:
    if not (WORK / f"{p['id']}.jpg").exists():
        download(p, WORK / f"{p['id']}.jpg")
missing = [p for p in PRODUCTS if not (WORK / f"{p['id']}.mask.png").exists()]
if missing:
    if not MODEL:
        sys.exit(f"{len(missing)} fotoğrafın maskesi yok, model dosyasını da yazın.")
    import onnxruntime

    net = onnxruntime.InferenceSession(MODEL, providers=["CPUExecutionProvider"])
    for p in missing:
        segment(ImageOps.exif_transpose(Image.open(WORK / f"{p['id']}.jpg")).convert("RGB"), net).save(WORK / f"{p['id']}.mask.png")
with ThreadPoolExecutor(8) as pool:
    list(pool.map(compose, PRODUCTS))
write_code()
total = sum((APP / f"assets/products/{p['id']}.webp").stat().st_size for p in PRODUCTS)
print(f"{len(PRODUCTS)} ürün, fotoğraflar {total / 1e6:.1f} MB")
