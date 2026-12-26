# /// script
# requires-python = ">=3.12"
# dependencies = ["duckdb"]
# ///
"""Barkod rehberini üretir: Türkiye'de satılan ürünlerin adı, markası, reyonu ve ağırlığı.

    uv run build.py <çalışma klasörü>

Kaynak: Open Food Facts (ODbL), https://huggingface.co/datasets/openfoodfacts/product-database
Çıktı: assets/directory.bin. Her satır bir ürün, en çok aranan üstte:

    barkod|marka|ad|reyon numarası|gram|fotoğraf
"""
import re
import sys
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import duckdb

APP = Path(__file__).resolve().parents[2]
SOURCE = "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet"
AGENT = "urun-katalogu/1.0"

# Reyonlar src/data/market.ts içindeki sırayla numaralı: (reyon, etiketler, addaki kelimeler)
RULES = [
    (8, r"honeys|jams|spreads|chocolate|biscuits|candies|confectioner|crisps|snacks|spices|sauces|ketchup|mayonnaise", r"çikolata|bisküvi|gofret|kraker|cips|bal\b|reçel|ketçap|mayonez|sos\b|makarna|pirinç|bulgur|un\b|şeker|lokum|helva|tahin|çorba"),
    (7, r"(?<!foods-and-)beverages$|waters|juices|sodas|iced-teas|coffees|teas|ayran|lemonades|soft-drinks|carbonated-drinks|coffee-drinks", r"\bsu(yu)?\b|ayran|gazoz|kola|limonata|şalgam|nektar|içecek|soda|kahve|çay\b|smoothie|enerji"),
    (2, r"fishes|seafood|tunas|salmons|anchov|sardines", r"balık|somon|hamsi|ton\b|levrek|çipura|uskumru|karides|midye"),
    (5, r"sausages|salami|hams|prepared-meats|pastrami|olives$|cured", r"sucuk|salam|sosis|pastırma|jambon|füme|kavurma|zeytin\b"),
    (6, r"^en:meals|sandwiches|pizzas|prepared-salads|ready|dolma|wraps|lahmacun", r"sandviç|pizza|dürüm|döner|mantı|dolma|sarma|lahmacun|pilav|hazır yemek|çiğ köfte|humus|meze|salata"),
    (1, r"meats|chicken|poultr|beef|turkey|meatballs", r"piliç|tavuk|köfte|kıyma|dana|hindi|\bet\b|nugget|şinitzel|burger"),
    (4, r"breads|pastries|cakes|croissants|tortillas|flatbreads|toasts", r"ekmek|lavaş|simit|kek\b|poğaça|kruvasan|börek|galeta|pasta\b|pankek|yufka|bazlama|tost ekmeği"),
    (0, r"dairies|cheeses|yogurts|^en:milks|^en:butters|^en:creams|kefir|dairy|ice-creams", r"süt|yoğurt|peynir|tereyağ|kefir|krema|kaymak|labne|kaşar|lor\b|puding|sütlaç|dondurma"),
    (3, r"^en:fresh-|^en:fruits$|^en:vegetables$|mushrooms|frozen-vegetables", r"mantar|domates\b|elma\b|muz\b|marul|ıspanak|bezelye"),
]
SKIP = re.compile(r"cosmetic|household|detergent|cigarette|pet-food|beauty|toothpaste", re.I)
UNITS = {"g": 1, "gr": 1, "gram": 1, "kg": 1000, "ml": 1, "cl": 10, "l": 1000, "lt": 1000, "litre": 1000}
SIZE = re.compile(r"(?:(\d{1,2})\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\.?\s*(kg|gram|gr|g|ml|cl|lt|litre|l)\b\.?", re.I)


def lower(s):
    return s.replace("I", "ı").replace("İ", "i").lower()


def title(word):
    return (word[0].replace("i", "İ").upper() if word[0] != "i" else "İ") + lower(word[1:])


def calm(text):
    """BÜYÜK HARFLE yazılmış kelimeleri Büyük Harf hâline getirir."""
    return " ".join(title(w) if len(w) > 3 and w.isupper() else w for w in text.split())


def clean(text):
    text = re.sub(r"[|\n\r\t\"“”]+", " ", text or "")
    return re.sub(r"\s+", " ", text).strip(" -,.;:/")


def valid(code):
    """Son hane sağlamadır; tutmuyorsa barkod yanlış girilmiştir ve kamera onu hiç göremez."""
    return sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(reversed(code))) % 10 == 0


def size_of(text):
    """'10 x 28 g' -> (280, '10 x 28 g')"""
    m = SIZE.search(text or "")
    if not m:
        return 0, ""
    count, amount, unit = int(m[1] or 1), float(m[2].replace(",", ".")), lower(m[3])
    grams = round(count * amount * UNITS[unit])
    if not 5 <= grams <= 25000:
        return 0, ""
    unit = {"gr": "g", "gram": "g", "lt": "L", "l": "L", "litre": "L"}.get(unit, unit)
    return grams, (f"{count} x " if count > 1 else "") + f"{amount:g}".replace(".", ",") + f" {unit}"


def aisle(tags, name):
    for t in reversed(tags or []):  # en özel etiket sonda durur
        for index, by_tag, _ in RULES:
            if re.search(by_tag, t):
                return index
    # Türkçede asıl ad sondadır: "sütlü bisküvi" bisküvidir, "bisküvili süt" süttür.
    ends = [(m.end(), index) for index, _, by_name in RULES for m in re.finditer(by_name, lower(name))]
    return max(ends)[1] if ends else ""


def fetch(target):
    """Dev dosyanın yalnızca 868/869 ile başlayan barkodları okunur."""
    class Stop(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *_):
            return None

    try:
        urllib.request.build_opener(Stop).open(urllib.request.Request(SOURCE, headers={"User-Agent": AGENT}), timeout=30)
        address = SOURCE
    except urllib.error.HTTPError as e:
        address = e.headers["Location"]
    db = duckdb.connect(config={"custom_user_agent": AGENT})
    db.execute("INSTALL httpfs; LOAD httpfs; SET http_timeout=60000; SET allow_asterisks_in_http_paths=true")
    db.execute(
        f"""COPY (SELECT code, product_name, brands, quantity, categories_tags, countries_tags, unique_scans_n,
              list_filter(images, lambda x: x.key LIKE 'front%') AS front
            FROM read_parquet('{address}') WHERE code >= '8680000000000' AND code < '8700000000000') TO '{target}' (FORMAT parquet)""")


work = Path(sys.argv[1]) / "tr.parquet"
if not work.exists():
    work.parent.mkdir(parents=True, exist_ok=True)
    fetch(work.as_posix())
rows = duckdb.connect().execute(
    "SELECT code, product_name, brands, quantity, categories_tags, countries_tags, front FROM read_parquet(?) WHERE length(code) IN (8, 13) ORDER BY unique_scans_n DESC NULLS LAST, code",
    [str(work)],
).fetchall()

# Aynı markanın farklı yazılışlarından en sık olanı kullanılır.
spelling = defaultdict(Counter)
brand_of = lambda text: clean((text or "").split(",")[0])
for r in rows:
    if b := brand_of(r[2]):
        spelling[lower(b)][calm(b)] += 1

lines, aisles = [], Counter()
for code, names, brands, quantity, tags, countries, front in rows:
    texts = {n["lang"]: n["text"] for n in names or []}
    name = texts.get("tr") or ("en:turkey" in (countries or []) and texts.get("main")) or ""
    name = clean(name)
    if not valid(code) or len(re.findall(r"[A-Za-zÇĞİÖŞÜçğıöşü]", name)) < 3 or re.search(r"[^\x00-\u024f’‘–%₂]", name) or any(SKIP.search(t) for t in tags or []):
        continue
    brand = brand_of(brands)
    if re.fullmatch(r"[\d\s.,]*\w{0,3}", brand) and not brand.isalpha():
        brand = ""
    brand = spelling[lower(brand)].most_common(1)[0][0] if brand else ""
    grams, written = size_of(name)
    if written:  # addaki miktar tek biçimde yazılır
        name = SIZE.sub(written, name, count=1)
    else:
        grams, written = size_of(quantity)
        name = f"{name} {written}".strip()
    rest = name[len(brand) + 1:]
    if brand and lower(name).startswith(lower(brand) + " ") and re.search(r"[^\W\d]{3}", SIZE.sub("", rest)):
        name = rest
    name = calm(clean(name))
    name = title(name.split(" ")[0]) + name[len(name.split(" ")[0]):] if name[0].islower() else name
    if len(name) > 60 or len(brand) > 24:
        continue
    index = aisle(tags, name)
    aisles[index] += 1
    best = max(front or [], key=lambda x: (x["key"] == "front_tr", x["rev"] or 0), default=None)
    photo = f"{best['key'][6:]}.{best['rev']}" if best and best["rev"] and "_" in best["key"] else ""
    lines.append("|".join((code, brand, name, str(index), str(grams or ""), photo)))

out = APP / "assets/directory.bin"
out.write_text("\n".join(lines) + "\n", "utf-8", newline="\n")
print(f"{len(lines)} ürün, {out.stat().st_size / 1e6:.2f} MB, fotoğraflı {sum(not l.endswith('|') for l in lines)}, reyonlar {dict(sorted(aisles.items(), key=str))}")
