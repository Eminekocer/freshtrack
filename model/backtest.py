"""Üç indirim politikasını aynı simüle partilerde karşılaştırır.

Satışlar modelin tahmininden değil, simüle marketin müşterilerinden (market.true_ratio) üretilir.
"""
import numpy as np

from market import CATALOG, true_ratio
from pricing import Item, evaluate, window


def fixed_rule(days_left):
    return {0: 50, 1: 20}.get(days_left, 0)


def compare_policies(response, customers, n=600, seed=99):
    rng = np.random.default_rng(seed)
    lots = []
    for _ in range(n):
        p = CATALOG[rng.integers(len(CATALOG))]
        left = window(p["shelfLife"])
        lots.append(
            dict(price=p["price"], cost=p["cost"], kg=p["weight"], shelf=p["shelfLife"], base=p["baseRate"], left=left,
                 # Ürünler indirime ve yakın tarihe farklı tepki verir; motor hepsine ortalama davranır.
                 taste=rng.uniform(0.5, 1.5), worry=rng.uniform(0.25, 0.65),
                 # Motor gerçek satış hızını bilmez; geçmişten hesaplanan hatalı bir ortalama görür.
                 dow=int(rng.integers(7)), seen=p["baseRate"] * rng.lognormal(0, 0.1),
                 qty=max(1, int(p["baseRate"] * (left + 1) * rng.uniform(0.6, 2.0))),
                 # Aynı şans bütün politikalara uygulanır.
                 luck=rng.lognormal(-0.02, 0.2, left + 1), u=rng.integers(1 << 30))
        )
    out = []
    for key in ("none", "fixed", "ai"):
        left_over = kilos = revenue = 0.0
        for lot in lots:
            qty, discount = lot["qty"], 0
            for t in range(lot["left"] + 1):
                left, dow = lot["left"] - t, (lot["dow"] + t) % 7
                if key == "fixed":
                    discount = fixed_rule(left)
                elif key == "ai":
                    discount = evaluate(Item(lot["seen"], lot["price"], lot["cost"], qty, left, lot["shelf"], dow, 0, discount), response)["suggested"]
                mean = lot["base"] * lot["luck"][t] * true_ratio(customers, lot["taste"], lot["worry"], discount, dow, left)
                sold = min(qty, int(np.random.default_rng([lot["u"], t]).poisson(mean)))
                qty -= sold
                revenue += sold * lot["price"] * (1 - discount / 100)
            left_over += qty
            kilos += qty * lot["kg"]
        out.append({"key": key, "waste_rate": left_over / sum(lot["qty"] for lot in lots), "waste_kg": kilos, "revenue": revenue})
    return out
