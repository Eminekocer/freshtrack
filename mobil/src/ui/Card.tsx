import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, shadow } from "./theme";

export function Card({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      {title && (
        <Text kind="label" size={17}>
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

/** Kartın içinde, başka yere götüren satır. */
export function LinkRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} scale={0.98} style={styles.row}>
      <Icon name={icon} size={22} />
      <Text kind="strong" size={17} style={{ flex: 1 }}>
        {label}
      </Text>
      <Icon name="right" size={19} tone={color.muted} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.white, borderRadius: 24, padding: 18, gap: 12, boxShadow: shadow.soft },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
});
