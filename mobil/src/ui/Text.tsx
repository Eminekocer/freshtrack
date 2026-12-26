import { Text as NativeText, type TextProps, type TextStyle } from "react-native";
import { color, font } from "./theme";

const KIND = {
  /** Ekran başlığı */
  title: { fontFamily: font.tight, fontSize: 35, lineHeight: 36 },
  /** Kart ve sayfa başlığı */
  heading: { fontFamily: font.tight, fontSize: 28, lineHeight: 30 },
  label: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: font.medium, fontSize: 16, lineHeight: 22 },
  strong: { fontFamily: font.semi, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.medium, fontSize: 14, lineHeight: 19 },
} satisfies Record<string, TextStyle>;

type Props = TextProps & { kind?: keyof typeof KIND; tone?: string; size?: number; center?: boolean };

export function Text({ kind = "body", tone = color.ink, size, center, style, ...rest }: Props) {
  return (
    <NativeText
      // Büyük yazı ayarı desteklenir ama raf ve etiketler taşmasın diye sınırlanır.
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[
        KIND[kind],
        { color: tone, includeFontPadding: false },
        size ? { fontSize: size, lineHeight: Math.round(size * (kind === "title" || kind === "heading" ? 1.04 : 1.34)) } : null,
        center ? { textAlign: "center" } : null,
        style,
      ]}
    />
  );
}
