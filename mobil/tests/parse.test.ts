import assert from "node:assert/strict";
import { test } from "node:test";
import { fromDay } from "../src/lib/date.ts";
import { parseExpiry } from "../src/reader/parse.ts";

const cases: [string[], string | null, boolean][] = [
  [["SKT: 14.03.2027"], "2027-3-14", true],
  [["SKT14/03/27"], "2027-3-14", true],
  [["S.T.T. 5-1-2027"], "2027-1-5", true],
  [["Üretim Tarihi: 20.12.2026", "Son Tüketim Tarihi: 05.01.2027"], "2027-1-5", true],
  [["TETT 05.01.2027", "ÜT 20.12.2026"], "2027-1-5", true],
  // etiketler önce, tarihler sonra
  [["ÜRETİM TARİHİ", "SKT", "20.12.26", "03.01.27"], "2027-1-3", true],
  [["SKT", "ÜT", "03.01.27", "20.12.26"], "2027-1-3", true],
  [["ÜT 01/12/2608:41", "TETT 28/02/27 L4"], "2027-2-28", true],
  [["TETT", "15 OCA 2027"], "2027-1-15", true],
  [["Son kullanma 3 Ağustos 2027"], "2027-8-3", true],
  [["EXP 2027-01-09"], "2027-1-9", true],
  [["TAVSİYE EDİLEN TÜKETİM", "TARİHİ: 02.2027"], "2027-2-28", true],
  [["SKT 14032027"], "2027-3-14", true],
  // okuma hataları
  [["SKT 1O.O3.2O27"], "2027-3-10", true],
  [["5KT 08 NI5 2027"], "2027-4-8", true],
  [["SKT 0l.03.2027"], "2027-3-1", true],
  [["TETT 12 0CA 2027"], "2027-1-12", true],
  [["Son Kul. Tar.: 05 şŞUB 2027"], "2027-2-5", true],
  [["SKT 09 $UB 2027"], "2027-2-9", true],
  [["5KT 08 N±5 2027"], "2027-4-8", true],
  // yıl düzeltildiyse emin değil
  [["Üretim:05-12-2026", "EXP 24-01-2628"], "2028-1-24", false],
  // etiketsiz: en ileri tarih, ama emin değil
  [["20.12.26", "03.01.27"], "2027-1-3", false],
  [["SKT 03.01.27", "SKT 08.01.27"], "2027-1-8", false],
  // yalnızca üretim tarihi, son kullanma sanılmamalı
  [["Üretim: 20.12.2026"], null, false],
  [["Süt %3 yağlı", "Enerji 60 kcal", "Tel 0212 555 12 26"], null, false],
  [["SKT 45.13.2027"], null, false],
  [["SKT 31.02.2027"], null, false],
  [["SKT 14.03.2049"], null, false],
  [["Net 500 g 12 ADET 24"], null, false],
  [[], null, false],
];
for (const [lines, expected, certain] of cases)
  test(`tarih: ${lines.join(" | ") || "(boş)"}`, () => {
    const r = parseExpiry(lines, 2026);
    const { year, month, day } = fromDay(r.day ?? 0);
    assert.equal(r.day && `${year}-${month}-${day}`, expected);
    assert.equal(r.certain, certain);
  });
