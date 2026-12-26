"""Modeli gerçek satışlarla eğitir ve uygulamanın kullandığı dosyaları üretir.

    uv run train.py [train.parquet]     (dosya verilmezse satış verisi indirilir, 106 MB)

Çıktılar (elle değiştirmeyin):
    ../mobil/src/ai/generated.ts    indirim tablosu, ölçüm sonuçları
    ../mobil/tests/pricing.json     telefondaki hesabın Python ile aynı olduğunu sınayan örnekler
"""
import dataclasses
import json
import sys
from pathlib import Path

import numpy as np

from backtest import compare_policies
from data import download, load
from demand import tabulate, train
from market import APP, CATALOG
from pricing import Item, evaluate


def fixtures(response, n=400, seed=5):
    rng = np.random.default_rng(seed)
    out = []
    for _ in range(n):
        p = CATALOG[rng.integers(len(CATALOG))]
        item = Item(round(float(p["baseRate"] * rng.uniform(0.5, 1.6)), 3), p["price"], p["cost"], int(rng.integers(1, 120)),
                    int(rng.integers(0, min(p["shelfLife"], 25) + 1)), p["shelfLife"], int(rng.integers(7)),
                    int(rng.integers(0, 40)) if rng.random() < 0.4 else 0, int(rng.choice([0, 0, 0, 10, 20, 30, 50, 70])))
        out.append({"in": dataclasses.asdict(item), "out": evaluate(item, response)})
    return out


def main():
    model, customers, metrics = train(load(Path(sys.argv[1]) if len(sys.argv) > 1 else download()))
    # Uygulamadaki yuvarlamayla ölçülsün.
    response, customers = np.round(tabulate(model), 4), np.round(tabulate(customers), 4)
    metrics["policies"] = compare_policies(response, customers)
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    out = APP / "src/ai/generated.ts"
    out.write_text(
        "// Bu dosya model/train.py ile üretilir, elle değiştirmeyin.\n"
        "/** İndirimle satış, normal satışın kaç katı: [indirim/10][haftanın günü], pazartesi = 0. */\n"
        f"export const RESPONSE = {dump(response.tolist())};\n"
        "/** Aynı oranlar, modelin görmediği mağazalarda. Yalnızca örnek marketin müşterileri için; indirim motoru kullanmaz. */\n"
        f"export const CUSTOMERS = {dump(customers.tolist())};\n"
        f"export const METRICS = {dump(metrics)};\n",
        "utf-8",
    )
    (APP / "tests/pricing.json").write_text(dump(fixtures(response)), "utf-8")
    print(json.dumps(metrics, ensure_ascii=False, indent=2))
    print("indirim tablosu:", response.mean(1).round(2), "\nmüşteriler:     ", customers.mean(1).round(2))


if __name__ == "__main__":
    main()
