"""PP-OCRv6 tiny okuma modelinin son katmanını yalnızca Latin/Türkçe karakterlere indirir.

Kullanım: uv run --with onnx python prune.py <girdi.onnx> <çıktı.onnx> <charset.json>
"""
import json
import sys

import numpy as np
import onnx
from onnx import numpy_helper as nh

src, dst, keys = sys.argv[1:4]
m = onnx.load(src)
chars = next(p.value for p in m.metadata_props if p.key == "character").splitlines()
N = len(chars) + 2  # başta boşluk (CTC blank), sonda aralık
keep = [i for i, c in enumerate(chars) if len(c) == 1 and (ord(c) < 0x180 or c in "₺€")]
idx = np.array([0] + [i + 1 for i in keep] + [N - 1])
cut = 0
for t in m.graph.initializer:
    a = nh.to_array(t)
    if N in a.shape:
        t.CopyFrom(nh.from_array(np.take(a, idx, axis=a.shape.index(N)), t.name))
        cut += 1
        print("kesildi:", t.name, a.shape)
for n in m.graph.node:
    for at in n.attribute:
        if at.name == "value" and N in at.t.dims:
            a = nh.to_array(at.t)
            at.t.CopyFrom(nh.from_array(np.take(a, idx, axis=a.shape.index(N)), at.t.name))
            cut += 1
            print("kesildi (sabit):", n.name, a.shape)
assert cut, "son katman bulunamadı"
del m.metadata_props[:]
del m.graph.value_info[:]
m.graph.output[0].type.tensor_type.shape.dim[2].dim_value = len(idx)
onnx.save(m, dst)
json.dump([chars[i] for i in keep], open(keys, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("karakter:", len(keep))
