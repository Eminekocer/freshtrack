"""Simüle market: gerçek ürün listesi, modelin görmediği mağazalardan çıkarılmış müşteri davranışı."""
import json
from pathlib import Path

import numpy as np

from demand import freshness

APP = Path(__file__).resolve().parent.parent / "mobil"
CATALOG = json.loads((APP / "tools/catalog/products.json").read_text("utf-8"))


def true_ratio(customers, taste, worry, discount, dow, days_left):
    """Gerçek talep çarpanı; indirim motoru bunu görmez.

    taste: ürünün indirime duyarlılığı (ortalama 1), worry: müşterinin yakın tarihten çekinmesi.
    """
    plain = customers[0, dow]
    return plain * (customers[discount // 10, dow] / plain) ** taste * freshness(days_left, worry)
