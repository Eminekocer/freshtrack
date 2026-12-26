import { useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { dayFull, daysInMonth, fromDay, monthShort, toDay, weekday, WEEKDAYS_SHORT, type Day } from "@/lib/date";
import { tick } from "@/lib/haptics";
import { Press } from "./Press";
import { Text } from "./Text";
import { color } from "./theme";

const MONTHS_AHEAD = 60;
const CHIP = 66;

/** Ay şeridi ve gün tablosu. from: seçilebilen ilk gün; verilmezse geçmiş günler seçilemez. */
export function Calendar({ value, today, from = today, onChange }: { value: Day; today: Day; from?: Day; onChange: (day: Day) => void }) {
  const start = fromDay(from);
  const monthAt = (n: number) => ({ year: start.year + Math.floor((start.month - 1 + n) / 12), month: ((start.month - 1 + n) % 12) + 1 });
  const indexOf = (d: Day) => (fromDay(d).year - start.year) * 12 + fromDay(d).month - start.month;
  const [shown, setShown] = useState(() => Math.min(MONTHS_AHEAD - 1, Math.max(0, indexOf(value))));
  const { year, month } = monthAt(shown), first = toDay(year, month, 1);
  const cells = Array.from({ length: Math.ceil((weekday(first) + daysInMonth(year, month)) / 7) * 7 }, (_, i) => first + i - weekday(first));

  return (
    <View style={{ gap: 12 }}>
      <FlatList
        horizontal
        data={Array.from({ length: MONTHS_AHEAD }, (_, n) => n)}
        keyExtractor={String}
        getItemLayout={(_, index) => ({ length: CHIP, offset: CHIP * index, index })}
        initialScrollIndex={Math.max(0, shown - 1)}
        initialNumToRender={8}
        extraData={shown}
        showsHorizontalScrollIndicator={false}
        style={styles.months}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        renderItem={({ item: n }) => {
          const m = monthAt(n), on = n === shown;
          return (
            <Press
              silent
              onPress={() => {
                tick();
                setShown(n);
              }}
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${monthShort(m.month)} ${m.year}`}
              style={styles.chip}
            >
              <View style={[styles.month, on && { backgroundColor: color.ink }]}>
                <Text kind="label" tone={on ? color.white : color.ink}>
                  {monthShort(m.month)}
                </Text>
                <Text kind="small" size={12} tone={on ? "#C9D5E4" : color.muted}>
                  {m.year}
                </Text>
              </View>
            </Press>
          );
        }}
      />
      <View>
        <View style={styles.week}>
          {WEEKDAYS_SHORT.map((d) => (
            <Text key={d} kind="small" size={13} center tone={color.muted} style={styles.cell}>
              {d}
            </Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={styles.week}>
            {cells.slice(row * 7, row * 7 + 7).map((d) => {
              if (fromDay(d).month !== month) return <View key={d} style={styles.cell} />;
              const on = d === value, past = d < from;
              return (
                <Press
                  key={d}
                  silent
                  scale={0.88}
                  disabled={past}
                  onPress={() => {
                    tick();
                    onChange(d);
                  }}
                  accessibilityLabel={dayFull(d)}
                  accessibilityState={{ selected: on }}
                  style={styles.cell}
                >
                  <View style={[styles.day, d === today && styles.today, on && styles.on]}>
                    <Text kind={on || d === today ? "label" : "strong"} size={17} tone={on ? color.white : past ? "#A9B6C7" : color.ink}>
                      {fromDay(d).day}
                    </Text>
                  </View>
                </Press>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  months: { marginHorizontal: -20, flexGrow: 0 },
  chip: { width: CHIP, paddingHorizontal: 4 },
  month: { height: 50, borderRadius: 15, backgroundColor: color.rail, alignItems: "center", justifyContent: "center" },
  week: { flexDirection: "row" },
  cell: { flex: 1, alignItems: "center" },
  day: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  today: { backgroundColor: color.rail },
  on: { backgroundColor: color.red },
});
