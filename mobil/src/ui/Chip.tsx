import { StyleSheet } from "react-native";
import { tick } from "@/lib/haptics";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, shadow } from "./theme";

type Props = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** Seçiliyken koyu durur. */
  on?: boolean;
  /** Yazının yanındaki sayı. */
  count?: number;
  /** Beyaz sayfa üstünde: gölge yerine açık mavi zemin. */
  flat?: boolean;
};

/** Küçük yuvarlak düğme: süzgeç, reyon seçimi, kısa işler. */
export function Chip({ label, onPress, icon, on, count, flat }: Props) {
  return (
    <Press
      silent
      onPress={() => {
        tick();
        onPress();
      }}
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      hitSlop={5}
      style={[styles.chip, flat ? styles.flat : styles.raised, on && { backgroundColor: color.ink }]}
    >
      {icon && <Icon name={icon} size={18} weight={2.5} tone={on ? color.yellow : color.ink} />}
      <Text kind="label" size={15} tone={on ? color.white : color.ink}>
        {label}
      </Text>
      {count !== undefined && (
        <Text kind="strong" size={15} tone={on ? color.yellow : color.muted}>
          {count}
        </Text>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", gap: 6, alignItems: "center", height: 38, borderRadius: 19, paddingHorizontal: 14 },
  raised: { backgroundColor: color.white, boxShadow: shadow.soft },
  flat: { backgroundColor: color.rail },
});
