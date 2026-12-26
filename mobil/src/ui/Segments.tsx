import { StyleSheet, View } from "react-native";
import { tick } from "@/lib/haptics";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, shadow } from "./theme";

type Props<T extends string> = { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void };

export function Segments<T extends string>({ value, options, onChange }: Props<T>) {
  return (
    <View style={styles.box} accessibilityRole="tablist">
      {options.map(([key, label]) => (
        <Press
          key={key}
          silent
          accessibilityRole="tab"
          accessibilityState={{ selected: key === value }}
          onPress={() => {
            if (key === value) return;
            tick();
            onChange(key);
          }}
          style={[styles.item, key === value && styles.on]}
        >
          <Text kind="label" tone={key === value ? color.ink : color.muted} numberOfLines={1}>
            {label}
          </Text>
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", backgroundColor: color.track, borderRadius: 16, padding: 4 },
  item: { flex: 1, minHeight: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  on: { backgroundColor: color.white, boxShadow: shadow.soft },
});
