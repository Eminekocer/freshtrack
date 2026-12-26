import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { color, shadow } from "./theme";

type Props = { icon: IconName; label: string; disabled?: boolean; onPress: () => void; style?: StyleProp<ViewStyle> };

/** Ekranın köşesindeki beyaz düğme: geri, kapat, düzenle. */
export function IconButton({ icon, label, disabled, onPress, style }: Props) {
  return (
    <Press onPress={onPress} disabled={disabled} accessibilityLabel={label} hitSlop={6} style={[styles.button, disabled && { opacity: 0.35 }, style]}>
      <Icon name={icon} size={22} weight={2.5} />
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 16, backgroundColor: color.white, alignItems: "center", justifyContent: "center", boxShadow: shadow.soft },
});
