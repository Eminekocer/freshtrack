/**
 * Tarihler gün numarası olarak tutulur: 1 Ocak 1970'ten beri geçen gün.
 * Böylece saat dilimi ve yaz saati hatası oluşmaz, gün farkı düz çıkarmadır.
 */
export type Day = number;

const MS = 86_400_000;
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const WEEKDAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export const toDay = (year: number, month: number, day: number): Day => Date.UTC(year, month - 1, day) / MS;
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function fromDay(d: Day) {
  const t = new Date(d * MS);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

/** Telefonun saatine göre bugün. */
export function deviceToday(): Day {
  const t = new Date();
  return toDay(t.getFullYear(), t.getMonth() + 1, t.getDate());
}

/** Pazartesi = 0. */
export const weekday = (d: Day) => (((d + 3) % 7) + 7) % 7;

/** "22 Aralık" */
export const dayMonth = (d: Day) => `${fromDay(d).day} ${MONTHS[fromDay(d).month - 1]}`;
/** "22 Ara" */
export const dayMonthShort = (d: Day) => `${fromDay(d).day} ${MONTHS[fromDay(d).month - 1].slice(0, 3)}`;
/** "22 Aralık Salı" */
export const dayLong = (d: Day) => `${dayMonth(d)} ${WEEKDAYS[weekday(d)]}`;
/** "14 Mart 2027" */
export const dayFull = (d: Day) => `${dayMonth(d)} ${fromDay(d).year}`;
/** "Mar" */
export const monthShort = (month: number) => MONTHS[month - 1].slice(0, 3);
/** Takvimin sütun başlıkları. */
export const WEEKDAYS_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/** Son tarihe kalan süre: "Bugün son gün", "Yarın", "5 gün". */
export function daysLeftLabel(left: number) {
  if (left < 0) return left === -1 ? "Dün geçti" : `${-left} gün geçti`;
  return left === 0 ? "Bugün son gün" : left === 1 ? "Yarın" : `${left} gün`;
}
