import { StyleSheet, View } from "react-native";
import { WEEKDAYS_SHORT } from "@/lib/date";
import { Text } from "./Text";
import { Key } from "./UnitGrid";
import { color } from "./theme";

const HEIGHT = 86, SHELF = "#7391B6";

/** Gün gün beklenen satış: altta raftakinin yettiği, üstte siparişten satılacak kısım. first: ilk günün haftadaki yeri. */
export function OrderBars({ plan, first }: { plan: { need: number; have: number }[]; first: number }) {
  const max = Math.max(1, ...plan.map((d) => d.need)), round = (v: number) => Math.round(v);
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.plot}>
        {plan.map(({ need, have }, i) => {
          const day = WEEKDAYS_SHORT[(first + i) % 7], missing = need - have;
          return (
            <View key={i} style={styles.column} accessible accessibilityLabel={`${day}, ${round(need)} adet satış, ${round(have)} adedi raftan`}>
              <Text kind="label" size={15}>
                {round(need)}
              </Text>
              {missing / max > 0.02 && <View style={[styles.bar, styles.top, { height: Math.max(3, (missing / max) * HEIGHT) }]} />}
              {have / max > 0.02 && <View style={[styles.bar, { height: Math.max(3, (have / max) * HEIGHT), backgroundColor: SHELF }, missing / max <= 0.02 && styles.rounded]} />}
              <Text kind="small" size={13} tone={color.muted} style={{ marginTop: 5 }}>
                {i ? day : "Yarın"}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.legend}>
        <Key tone={SHELF} label="Raftan" />
        <Key tone={color.ink} label="Siparişten" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 10, minHeight: HEIGHT + 48 },
  column: { flex: 1, maxWidth: 54, alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "100%", maxWidth: 34, marginTop: 2 },
  top: { backgroundColor: color.ink, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  rounded: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  legend: { flexDirection: "row", justifyContent: "center", gap: 18 },
});
