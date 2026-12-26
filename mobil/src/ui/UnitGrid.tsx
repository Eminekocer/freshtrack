import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { color } from "./theme";

const COLUMNS = 20;
const MAX_CELLS = COLUMNS * 4;

/** Raftaki her adet bir kutu: yeşil satılır, kırmızı çöpe gider. Çok stokta bir kutu birkaç adettir. */
export function UnitGrid({ qty, waste }: { qty: number; waste: number }) {
  const per = Math.ceil(qty / MAX_CELLS), cells = Math.ceil(qty / per), lost = Math.round(waste);
  const red = lost ? Math.max(1, Math.round(lost / per)) : 0;
  return (
    <View accessible accessibilityLabel={`${qty} adetten ${qty - lost} tanesi satılır, ${lost} tanesi çöpe gider`}>
      <View style={styles.grid}>
        {Array.from({ length: cells }, (_, i) => (
          <View key={i} style={styles.slot}>
            <View style={[styles.cell, i >= cells - red && { backgroundColor: color.red }]} />
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Key tone={color.green} label={`${qty - lost} satılır`} />
        <Key tone={color.red} label={lost ? `${lost} çöpe gider` : "çöpe giden yok"} />
        {per > 1 && (
          <Text kind="small" tone={color.muted}>
            1 kutu {per} adet
          </Text>
        )}
      </View>
    </View>
  );
}

export function Key({ tone, label }: { tone: string; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.dot, { backgroundColor: tone }]} />
      <Text kind="label" size={15}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", margin: -2 },
  slot: { width: `${100 / COLUMNS}%`, padding: 2 },
  cell: { height: 16, borderRadius: 3, backgroundColor: color.green },
  legend: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 4, marginTop: 11 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 11, height: 11, borderRadius: 3 },
});
