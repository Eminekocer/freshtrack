import { Platform, type TextStyle } from "react-native";

/** "Raf" görünümü: açık gökyüzü, beyaz raf, sarı-kırmızı fiyat etiketleri. */
export const color = {
  ink: "#17202E",
  text: "#33415A",
  muted: "#51617A",
  white: "#FFFFFF",
  yellow: "#FFD60A",
  red: "#D92C1C",
  orange: "#B85A00",
  green: "#2BA84F",
  blue: "#2F6FED",
  railEdge: "#AEBFD4",
  rail: "#E8F0F9",
  track: "#E3EAF3",
  hairline: "#E9EFF6",
} as const;

/** Kalan sürenin rengi. late: tavsiye tarihi geçti ama satılabilir. */
export const dateTone = ({ daysLeft, late }: { daysLeft: number; late: boolean }) => (late || daysLeft === 1 ? color.orange : daysLeft <= 0 ? color.red : color.muted);

export const sky = ["#FDFEFF", "#DFEAF6", "#D2E0EF"] as const;
export const night = ["#101827", "#1D2A40", "#2F4364"] as const;

/** Her kalınlık ayrı yazı tipi dosyasıdır; fontWeight kullanılmaz. */
export const font = {
  medium: "SofiaSans_500Medium",
  semi: "SofiaSans_600SemiBold",
  heavy: "SofiaSans_800ExtraBold",
  count: "SofiaSansCondensed_800ExtraBold",
  tight: "SofiaSansExtraCondensed_900Black",
} as const;

export const shadow = {
  soft: "0 2px 8px rgba(58, 86, 128, 0.12)",
  tag: "0 1px 3px rgba(34, 51, 79, 0.24)",
  lifted: "0 5px 14px rgba(34, 51, 79, 0.28)",
  rail: "0 9px 14px -7px rgba(58, 85, 128, 0.4)",
} as const;

/** Tarayıcı, yazılan kutuya kendi siyah çerçevesini çizer; telefonda böyle bir şey yok. */
export const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null;

/** Geniş ekranda (tablet, bilgisayar) içerik telefon genişliğinde ortalanır. */
export const MAX_WIDTH = 560;
