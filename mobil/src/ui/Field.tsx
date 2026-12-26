import type { ReactNode, Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { Text } from "./Text";
import { color, font, noOutline } from "./theme";

type Props = Omit<TextInputProps, "ref"> & {
  label: string;
  unit?: string;
  /** Yan yana iki alandan biri. */
  half?: boolean;
  /** Alanın sağındaki düğme. */
  children?: ReactNode;
  ref?: Ref<TextInputInstance>;
};

/** Etiketi içinde duran yazı alanı. Etikete dokunmak da alanı açar. */
export function Field({ label, unit, half, children, ref, ...input }: Props) {
  return (
    <View style={[styles.field, half && { flex: 1 }]}>
      <TextInput {...input} ref={ref} accessibilityLabel={label} placeholderTextColor="#8595AA" maxFontSizeMultiplier={1.2} style={[styles.input, noOutline]} />
      <Text kind="small" size={13} tone={color.muted} style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {unit && (
        <Text kind="strong" tone={color.muted} style={styles.unit}>
          {unit}
        </Text>
      )}
      {children}
    </View>
  );
}

export const Pair = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>;

const styles = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", minHeight: 62, borderRadius: 17, backgroundColor: color.rail },
  input: { flex: 1, minWidth: 0, height: 62, fontFamily: font.semi, fontSize: 18, color: color.ink, padding: 0, paddingTop: 22, paddingHorizontal: 15 },
  label: { position: "absolute", left: 15, right: 15, top: 8, pointerEvents: "none" },
  unit: { paddingTop: 20, paddingRight: 15 },
});
