"""Gerçek satış verisi: FreshRetailNet-50K (Dingdong-Inc, CC BY 4.0, arXiv 2505.16319).

Çin'deki bir market zincirinin taze gıda satışları: mağaza, ürün ve gün başına satış, indirim
ve stoksuz kalınan saatler. Mağaza ve ürün adları gizlenmiş, satış miktarları ölçeklenmiştir;
bu yüzden yalnızca "normal satışın kaç katı" oranı öğrenilir. Son kullanma tarihi veride yoktur.
"""
import urllib.request
from pathlib import Path

import duckdb

URL = "https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K/resolve/main/data/train.parquet"
CACHE = Path.home() / ".cache/freshretailnet-50k/train.parquet"


def download() -> Path:
    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        part = CACHE.with_suffix(".part")
        print("Satış verisi indiriliyor (106 MB)...")
        urllib.request.urlretrieve(URL, part)
        part.rename(CACHE)
    return CACHE


def load(path: Path) -> dict:
    """Stoksuz kalınmayan günler. base: önceki 28 günün indirimsiz ortalaması, uygulamadakiyle aynı hesap."""
    return duckdb.connect().execute(
        """
        WITH days AS (
            SELECT store_id, product_id, dt::date AS day, isodow(dt::date) - 1 AS dow, sale_amount AS sold,
                   round((1 - discount) * 100, 2) AS discount, stock_hour6_22_cnt = 0 AS in_stock
            FROM read_parquet(?) WHERE discount BETWEEN 0.2 AND 1),
        rates AS (
            SELECT *, avg(sold) FILTER (discount < 2 AND in_stock) OVER past AS base,
                   count(*) FILTER (discount < 2 AND in_stock) OVER past AS seen
            FROM days WINDOW past AS (PARTITION BY store_id, product_id ORDER BY day
                RANGE BETWEEN INTERVAL 28 DAY PRECEDING AND INTERVAL 1 DAY PRECEDING))
        SELECT store_id AS store, product_id AS product, dow, discount, sold, base FROM rates
        WHERE in_stock AND seen >= 7 AND base > 0.3 ORDER BY store, product, day
        """,
        [str(path)],
    ).fetchnumpy()
