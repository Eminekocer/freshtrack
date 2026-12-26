import type { Day } from "../lib/date.ts";
import type { State, WasteDay } from "./store.ts";

export type Week = { from: Day; to: Day; perDay: number; after: boolean };
export type Impact = {
  weeks: Week[];
  /** Çöpe giden gıda, kg/gün. Öncesi yoksa null. */
  before: number | null;
  after: number;
  costBefore: number;
  costAfter: number;
  /** FreshTrack'ten bugüne, kg. */
  deal: number;
  donated: number;
  wasted: number;
};

/** 1 kg gıda israfının ortalama karbon ayak izi (FAO, Food Wastage Footprint, 2013). */
export const CO2_PER_KG = 2.5;

export function measureImpact({ started, today }: Pick<State, "started" | "today">, rows: WasteDay[]): Impact {
  const sum = (kind: WasteDay["kind"], from: Day, to: Day, key: "kg" | "cost" = "kg") => rows.reduce((s, r) => (r.kind === kind && r.day >= from && r.day < to ? s + r[key] : s), 0);
  const first = Math.min(started, ...rows.map((r) => r.day));
  const range = (from: Day, to: Day, after: boolean): Week => ({ from, to, after, perDay: sum("waste", from, to) / Math.max(1, to - from) });
  const past: Week[] = [], since: Week[] = [];
  for (let from = started - 7; from >= first; from -= 7) past.unshift(range(from, from + 7, false));
  for (let from = started; from < today; from += 7) since.push(range(from, Math.min(from + 7, today), true));
  const kept = Math.max(4, 10 - since.length), daysAfter = Math.max(1, today - started), daysBefore = started - first;
  return {
    weeks: [...past.slice(-kept), ...since.slice(-6)],
    before: daysBefore >= 7 ? sum("waste", first, started) / daysBefore : null,
    after: sum("waste", started, today) / daysAfter,
    costBefore: daysBefore ? sum("waste", first, started, "cost") / daysBefore : 0,
    costAfter: sum("waste", started, today, "cost") / daysAfter,
    deal: sum("deal", started, today + 1),
    donated: sum("donate", started, today + 1),
    wasted: sum("waste", started, today + 1),
  };
}
