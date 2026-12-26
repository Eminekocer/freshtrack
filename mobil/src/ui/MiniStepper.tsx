import { StyleSheet, View } from "react-native";
import { tick } from "@/lib/haptics";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color } from "./theme";

/** Liste satırındaki küçük adet seçici. note: altındaki kısa bilgi. */
export function MiniStepper({ value, max, label, note, onChange }: { value: number; max: number; label: string; note: string; onChange: (v: number) => void }) {
  const button = (by: 1 | -1) => {
    const disabled = by > 0 ? value >= max : value <= 0;
    return (
      <Press
        silent
        disabled={disabled}
        accessibilityLabel={`${label} ${by > 0 ? "artır" : "azalt"}`}
        hitSlop={6}
        onPress={() => {
          tick();
          onChange(value + by);
        }}
        style={[styles.button, disabled && { opacity: 0.35 }]}
      >
        <Icon name={by > 0 ? "plus" : "minus"} size={18} weight={2.8} />
      </Press>
    );
  };
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.row}>
        {button(-1)}
        <Text kind="heading" size={26} center tone={value ? color.ink : color.muted} style={styles.value} accessibilityLabel={`${label} ${value}`}>
          {value}
        </Text>
        {button(1)}
      </View>
      <Text kind="small" size={13} center tone={color.muted}>
        {note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  button: { width: 36, height: 36, borderRadius: 13, backgroundColor: color.track, alignItems: "center", justifyContent: "center" },
  value: { width: 40 },
});
