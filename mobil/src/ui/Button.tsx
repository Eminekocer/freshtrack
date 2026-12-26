import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, shadow } from "./theme";

const LOOK = {
  dark: { box: { backgroundColor: color.ink, boxShadow: "0 10px 24px rgba(23, 32, 46, 0.22)" }, ink: color.white },
  yellow: { box: { backgroundColor: color.yellow }, ink: color.ink },
  white: { box: { backgroundColor: color.white, boxShadow: shadow.soft }, ink: color.ink },
  soft: { box: { backgroundColor: color.track }, ink: color.ink },
  ghost: { box: { backgroundColor: "rgba(255, 255, 255, 0.14)" }, ink: color.white },
} satisfies Record<string, { box: ViewStyle; ink: string }>;

type Props = {
  label: string;
  onPress: () => void;
  look?: keyof typeof LOOK;
  icon?: IconName;
  badge?: number;
  disabled?: boolean;
  /** Yan yana düğmelerde artan yerden alınan pay. Önce yazı sığar, sonra yer paylaşılır. */
  grow?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Button({ label, onPress, look = "dark", icon, badge, disabled, grow, style, children }: Props) {
  // Dar ekranda yan yana düğmelerin yazısı kesilmesin, simgesi gitsin.
  const { box, ink } = LOOK[look], cramped = useWindowDimensions().width < 350 && !!grow;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      style={[styles.button, box, !!grow && { flexGrow: grow, flexShrink: 1, paddingHorizontal: 12 }, disabled && styles.disabled, style]}
    >
      {icon && !cramped && <Icon name={icon} size={22} tone={ink} weight={2.3} />}
      <Text kind="label" size={18} tone={ink} numberOfLines={1} style={styles.label}>
        {label}
      </Text>
      {!!badge && (
        <View style={styles.badge}>
          <Text kind="label" size={17}>
            {badge}
          </Text>
        </View>
      )}
      {children}
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 17, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  label: { flexShrink: 1 },
  disabled: { opacity: 0.4 },
  badge: { backgroundColor: color.yellow, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 1 },
});
