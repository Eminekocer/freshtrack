import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { tick } from "@/lib/haptics";
import { Text } from "./Text";
import { color } from "./theme";

export type Bar = { key: number; value: number; axis?: string; tone?: string };
type Props = { title: string; bars: Bar[]; describe: (b: Bar) => string; height?: number; initial?: number };

/** Sütun grafik. Bir sütuna dokununca değeri başlığın yanında yazar. */
export function Bars({ title, bars, describe, height = 110, initial = bars.length - 1 }: Props) {
  const [picked, setPicked] = useState(initial);
  const max = Math.max(1e-9, ...bars.map((b) => b.value)), current = bars[Math.min(picked, bars.length - 1)];
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.head}>
        <Text kind="label">{title}</Text>
        {current && (
          <Text kind="strong" size={15} tone={color.muted} accessibilityLiveRegion="polite">
            {describe(current)}
          </Text>
        )}
      </View>
      <View style={styles.plot}>
        {bars.map((b, i) => (
          <Pressable
            key={b.key}
            onPress={() => {
              tick();
              setPicked(i);
            }}
            accessibilityRole="button"
            accessibilityLabel={describe(b)}
            style={[styles.column, { height }, i === picked && styles.picked]}
          >
            <View style={[styles.bar, { height: Math.max(3, (b.value / max) * height), backgroundColor: b.tone ?? color.ink }]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.axis}>
        {bars.map((b, i) => {
          if (!b.axis) return null;
          const at = i === 0 ? { left: 0, textAlign: "left" as const } : i === bars.length - 1 ? { right: 0, textAlign: "right" as const } : { left: `${((i + 0.5) / bars.length) * 100}%` as const, marginLeft: -40, textAlign: "center" as const };
          return (
            <Text key={b.key} kind="small" size={13} tone={color.muted} numberOfLines={1} style={[styles.tick, at]}>
              {b.axis}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 },
  plot: { flexDirection: "row", borderBottomWidth: 2, borderBottomColor: color.railEdge },
  column: { flex: 1, justifyContent: "flex-end", paddingHorizontal: 2 },
  picked: { backgroundColor: color.track, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { height: 18, marginTop: -6 },
  tick: { position: "absolute", width: 80 },
});
