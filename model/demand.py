"""Satış tahmin modeli: bir indirim, ürünün normal günlük satışını kaç katına çıkarır?

Gerçek satışlardan öğrenir. Oran kullandığı için uygulamaya yeni eklenen ürünlerde de çalışır.
"""
import numpy as np
from sklearn.linear_model import PoissonRegressor

DISCOUNTS = np.arange(0, 71, 10)
FRESHNESS = 0.45


def features(discount, dow):
    """İndirimin varlığı, büyüklüğü, karesi ve haftanın günü."""
    d = np.asarray(discount, float) / 100
    return np.column_stack([d >= 0.03, d, d**2, np.eye(7)[np.asarray(dow, int)][:, 1:]])


def fit(rows, pick):
    base = rows["base"][pick]
    x = features(rows["discount"][pick], rows["dow"][pick])
    return PoissonRegressor(alpha=0, max_iter=300, tol=1e-6).fit(x, rows["sold"][pick] / base, sample_weight=base)


def tabulate(model) -> np.ndarray:
    """[indirim/10][gün]. Girdiler az sayıda değer aldığı için telefonda modelin yerine tablo yeter."""
    table = model.predict(features(np.repeat(DISCOUNTS, 7), np.tile(np.arange(7), 8))).reshape(8, 7)
    # %50'nin üstünde gerçek örnek yok denecek kadar az. Eğri orada hızlanmasın, son adımla düz uzasın.
    for step in (6, 7):
        table[step] = table[step - 1] + table[5] - table[4]
    return table


def freshness(days_left, strength=FRESHNESS):
    """Tarihi yakın ürün daha az istenir. Satış verisinde tarih olmadığı için bu varsayımdır."""
    return 1 - strength * np.exp(-np.asarray(days_left) / 2)


def train(rows):
    """Mağazaların %70'iyle eğitir, modelin hiç görmediği mağazalarda ölçer."""
    test = rows["store"] % 10 < 3
    model = fit(rows, ~test)
    sold, base, discount = (rows[k][test] for k in ("sold", "base", "discount"))
    error = np.abs(sold - model.predict(features(discount, rows["dow"][test])) * base)
    plain = np.abs(sold - base)
    better = lambda pick: float(1 - error[pick].mean() / plain[pick].mean())
    metrics = {
        "stores": int(len(np.unique(rows["store"]))),
        "products": int(len(np.unique(rows["product"]))),
        "rows": int(len(rows["sold"])),
        "test_stores": int(len(np.unique(rows["store"][test]))),
        "test_rows": int(test.sum()),
        # Yalnızca ürünün ortalamasına bakmaya göre hata ne kadar azalıyor?
        "better": better(discount >= 0),
        "better_discounted": better(discount >= 25),
        "rows_over_50": int((rows["discount"] > 55).sum()),
    }
    # Örnek marketin müşterileri, modelin görmediği mağazalardaki müşteriler gibi davranır.
    return model, fit(rows, test), metrics
