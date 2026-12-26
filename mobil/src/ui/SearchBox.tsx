import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { color, font, noOutline, shadow } from "./theme";

type Props = { value: string; onChange: (text: string) => void; placeholder: string } & Pick<TextInputProps, "keyboardType">;

export function SearchBox({ value, onChange, placeholder, ...rest }: Props) {
  return (
    <View style={styles.box}>
      <Icon name="search" size={21} tone={color.muted} />
      <TextInput
        {...rest}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.muted}
        accessibilityLabel="Ürün ara"
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={1.2}
        style={[styles.input, noOutline]}
      />
      {!!value && (
        <Press onPress={() => onChange("")} accessibilityLabel="Aramayı temizle" hitSlop={10}>
          <Icon name="close" size={20} tone={color.muted} weight={2.4} />
        </Press>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderRadius: 17, backgroundColor: color.white, paddingHorizontal: 15, boxShadow: shadow.soft },
  input: { flex: 1, height: 50, fontFamily: font.semi, fontSize: 17, color: color.ink, padding: 0 },
});
