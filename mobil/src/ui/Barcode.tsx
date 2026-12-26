import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { barcodeBars, isBarcode } from "@/lib/barcode";
import { Text } from "./Text";
import { color } from "./theme";

export function Barcode({ code }: { code: string }) {
  if (!isBarcode(code)) return <Text kind="label">{code}</Text>;
  const modules = barcodeBars(code), bars = [...modules].map((m, i) => (m === "1" ? `M${i} 0h1v34h-1z` : "")).join("");
  return (
    <View accessible accessibilityLabel={`Barkod ${code}`} style={{ alignItems: "center", gap: 6, backgroundColor: color.white }}>
      <Svg width={modules.length * 2.4} height={82} viewBox={`0 0 ${modules.length} 34`} preserveAspectRatio="none">
        <Path d={bars} fill="#000" />
      </Svg>
      <Text kind="strong" size={15} style={{ letterSpacing: 3 }}>
        {code}
      </Text>
    </View>
  );
}
