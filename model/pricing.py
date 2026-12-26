"""İndirim motoru.

Her indirim oranı için kalan günlerdeki satışı tahmin eder ve şu değeri en büyük
yapan oranı seçer:

    beklenen ciro - beklenen fire * maliyet * WASTE_WEIGHT

Maliyet zaten ödendiği için ciro tarafında düşülmez. WASTE_WEIGHT, israfa biçilen ek
bedeldir (imha gideri ve sosyal hedef); 0 olursa motor yalnızca ciroya bakar.
"""
from dataclasses import dataclass

import numpy as np
from scipy.stats import poisson

from demand import DISCOUNTS, freshness

MAX_DAYS = 14
WASTE_WEIGHT = 0.5
MIN_GAIN = 1.0  # TL; daha küçük kazanç için etiket değiştirmeye değmez


@dataclass
class Item:
    base_rate: float  # indirimsiz günlük ortalama satış
    price: float
    cost: float
    qty: int
    days_left: int  # 0 = bugün son gün
    shelf_life: int
    dow: int  # bugün, pazartesi = 0
    ahead: int = 0  # raftan önce satılacak, daha eski tarihli stok
    current: int = 0  # uygulanan indirim


def window(shelf_life: int) -> int:
    """İndirimin değerlendirilmeye başlandığı kalan gün sayısı."""
    return int(np.clip(round(shelf_life * 0.3), 1, 7))


def expected_min(mean, cap):
    """E[min(D, cap)], D ~ Poisson(mean)."""
    return mean * poisson.cdf(cap - 1, mean) + cap * poisson.sf(cap, mean)


def evaluate(it: Item, response: np.ndarray) -> dict:
    """response: demand.tabulate çıktısı."""
    if it.days_left < 0 or it.qty <= 0:
        return {"suggested": 0, "waste_now": 0.0, "waste_suggested": 0.0, "risk": 0.0, "donate": 0, "curve": []}
    n = min(it.days_left + 1, MAX_DAYS)
    day = np.arange(n)
    ratio = (response[:, (it.dow + day) % 7] * freshness(it.days_left - day)).sum(1)
    # 14 günden uzun süreler ortalamayla uzatılır
    total = ratio * (it.days_left + 1) / n * it.base_rate
    sold = expected_min(total, it.ahead + it.qty) - (expected_min(total, it.ahead) if it.ahead else 0)
    sold = np.clip(sold, 0, it.qty)
    waste = it.qty - sold
    revenue = sold * it.price * (1 - DISCOUNTS / 100)
    value = revenue - waste * it.cost * WASTE_WEIGHT

    now = min(int(np.searchsorted(DISCOUNTS, it.current)), len(DISCOUNTS) - 1)
    best = now
    if it.days_left <= window(it.shelf_life):
        # Uygulanmış indirim geri alınmaz; etikette fiyat yükselmesin.
        # Aynı sonucu veren oranların en küçüğü seçilir.
        top = now + int(np.argmax(value[now:] >= value[now:].max() - 0.01))
        if value[top] - value[now] >= MIN_GAIN:
            best = top
    return {
        # Aynı fiyat adımında kalıyorsa öneri değişmez.
        "suggested": it.current if best == now else max(int(DISCOUNTS[best]), it.current),
        "waste_now": float(waste[now]),
        "waste_suggested": float(waste[best]),
        "risk": float(waste[now] / it.qty),
        "donate": int(round(waste[best])) if it.days_left <= 1 else 0,
        "curve": [
            {"discount": int(d), "sold": float(s), "waste": float(w), "revenue": float(v)}
            for d, s, w, v in zip(DISCOUNTS, sold, waste, revenue)
        ],
    }
