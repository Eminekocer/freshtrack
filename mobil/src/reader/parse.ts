/**
 * Paketten okunan satırlardan son kullanma tarihini seçer.
 *
 * Sonuç yalnızca öneridir; tarihi her zaman kullanıcı onaylar.
 */
import { daysInMonth, toDay, type Day } from "../lib/date.ts";

export type Expiry = {
  /** Önerilen tarih; bulunamazsa null. */
  day: Day | null;
  /** Tarih açıkça SKT/TETT gibi bir etiketle eşleştiyse true. */
  certain: boolean;
};

const MONTHS: Record<string, number> = {
  OCA: 1, SUB: 2, MAR: 3, NIS: 4, MAY: 5, HAZ: 6, TEM: 7, AGU: 8, EYL: 9, EKI: 10, KAS: 11, ARA: 12,
  JAN: 1, FEB: 2, APR: 4, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};
// Nokta vuruşlu baskıda sık karışan karakterler.
const TO_LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "6": "G", "8": "B" };
const TO_DIGIT: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", "|": "1", Z: "2", S: "5", B: "8" };

const LOOSE = "[0-9OQDIL|ZSB]";
const SEP = "\\s?[./\\-,]\\s?";
const YEAR4 = "20[2-4]\\d(?!\\d)";
// Yılın ikinci hanesi her zaman 0'dır; "2628" gibi yanlış okunsa da yıl anlaşılır.
const YEAR = `(?:2\\d[2-4]\\d(?!\\d)|\\d\\d(?!\\d)|\\d\\d(?=\\d\\d:\\d\\d))`;
const PATTERN = new RegExp(
  "(?<use>\\b[S5]\\.?\\s?K\\.?\\s?[T7]|\\b[S5]\\.?\\s?[T7]\\.?\\s?[T7]\\b|\\b[T7]\\.?E\\.?[T7]\\.?[T7]|S[O0]N\\s*(?:TUK|KUL)|TAVS[I1]YE|\\bEXP|BEST\\s*BEF|\\bBBE?\\b|\\bUSE\\s*BY)" +
    "|(?<made>\\bU\\.?\\s?T\\b|\\bU\\.R?T\\.|URET[I1]M|\\bURT|\\b[I1]MAL|\\bPROD|\\bMFG|\\bMFD|\\bPKD|PAKETLEME|DOLUM)" +
    // 2027-03-14
    `|(?<!\\d)(?<y1>20[2-4]\\d)${SEP}(?<m1>\\d\\d)${SEP}(?<d1>\\d\\d)(?!\\d)` +
    // 14.03.2027, 5/1/27
    `|(?<!\\d)(?<d2>\\d\\d?)${SEP}(?<m2>\\d\\d?)${SEP}(?<y2>${YEAR})` +
    // 14 03 2027
    `|(?<!\\d)(?<d3>\\d\\d)\\s(?<m3>\\d\\d)\\s(?<y3>${YEAR4})` +
    // 14 MAR 2027; ay adında en az bir harf bulunmalı
    `|(?<!\\d)(?<d4>\\d\\d?)[\\s./\\-]*(?<name>(?=[A-Z0-9]{0,2}[A-Z])[A-Z0-9]{3,4})[A-Z]*[\\s./\\-]*(?<y4>${YEAR})` +
    // 14032027
    `|(?<!\\d)(?<d5>\\d\\d)(?<m5>\\d\\d)(?<y5>${YEAR4})` +
    // 03.2027
    `|(?<![\\d./\\-])(?<m6>\\d\\d)${SEP}(?<y6>${YEAR4})`,
  "g",
);

/** Aksanları atar, büyük harfe çevirir, tarihe benzeyen parçalardaki harfleri rakama düzeltir. */
function normalize(text: string): string {
  const s = text.replace(/ı|±/g, "i").replace(/\$/g, "S").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  return s.replace(new RegExp(`(?<![A-Z0-9])${LOOSE}{1,2}${SEP}${LOOSE}{1,2}${SEP}${LOOSE}{2,4}(?![A-Z])`, "g"), (m) =>
    (m.match(/\d/g)?.length ?? 0) >= 4 ? m.replace(/[A-Z|]/g, (c) => TO_DIGIT[c] ?? c) : m,
  );
}

function toValidDay(g: Record<string, string | undefined>, thisYear: number): Day | null {
  const year4 = (g.y1 ?? g.y2 ?? g.y3 ?? g.y4 ?? g.y5 ?? g.y6)!;
  const year = 2000 + +year4.slice(-2);
  const name = g.name?.replace(/\d/g, (c) => TO_LETTER[c] ?? c);
  // Ay adının önüne bazen fazladan bir harf okunur: "sŞUB".
  const month = name ? (MONTHS[name.slice(0, 3)] ?? MONTHS[name.slice(1)]) : +(g.m1 ?? g.m2 ?? g.m3 ?? g.m5 ?? g.m6)!;
  if (!month || month > 12 || year < thisYear - 2 || year > thisYear + 6) return null;
  // Yalnızca ay ve yıl yazıyorsa ayın son günü geçerlidir.
  const day = g.m6 ? daysInMonth(year, month) : +(g.d1 ?? g.d2 ?? g.d3 ?? g.d4 ?? g.d5)!;
  return day >= 1 && day <= daysInMonth(year, month) ? toDay(year, month, day) : null;
}

export function parseExpiry(lines: string[], thisYear: number): Expiry {
  type Kind = "use" | "made" | "?";
  const found: [Kind, Day][] = [], repaired = new Set<Day>();
  let labels: Kind[] = [], days: Day[] = [];
  const flush = () => {
    // "ÜT SKT / tarih tarih" gibi dizilimlerde etiketler sırayla eşlenir.
    const kinds: Kind[] =
      labels.length === days.length ? labels
      : labels.length && (days.length === 1 || labels.length === 1) ? [labels.at(-1)!, ...days.slice(1).map((): Kind => "?")]
      : days.map((): Kind => "?");
    days.forEach((d, i) => found.push([kinds[i], d]));
    labels = [];
    days = [];
  };
  const text = normalize(lines.join(" "));
  PATTERN.lastIndex = 0;
  for (let m = PATTERN.exec(text); m; m = PATTERN.exec(text)) {
    const g = m.groups as Record<string, string | undefined>;
    const label: Kind | null = g.use ? "use" : g.made ? "made" : null;
    if (label) {
      if (days.length) flush();
      if (labels.at(-1) !== label) labels.push(label);
    } else {
      const d = toValidDay(g, thisYear);
      if (d !== null) {
        days.push(d);
        if (/2[1-9]\d\d$/.test(g.y2 ?? g.y4 ?? "")) repaired.add(d);
      }
      // Geçersiz eşleşme, içinde başlayan gerçek bir tarihi yutmasın.
      else PATTERN.lastIndex = m.index + 1;
    }
  }
  flush();

  const of = (kind: Kind) => [...new Set(found.filter(([k]) => k === kind).map(([, d]) => d))];
  const use = of("use"), made = of("made");
  // Son kullanma, üretimden önce olamaz.
  const options = (use.length ? use : of("?")).filter((d) => !made.length || d > Math.min(...made));
  const day = options.length ? Math.max(...options) : null;
  return { day, certain: use.length === 1 && options.length === 1 && !repaired.has(day!) };
}
