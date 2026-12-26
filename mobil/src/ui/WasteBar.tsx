import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { color } from "./theme";

/** Stoktan satılacak (yeşil) ve çöpe gidecek (kırmızı) pay. */
export function WasteBar({ waste, qty }: { waste: number; qty: number }) {
  const share = qty ? Math.min(1, waste / qty) : 0;
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.part, { flexGrow: 1 - share, backgroundColor: color.green, transitionProperty: "flexGrow", transitionDuration: 250 }]} />
      {waste >= 0.5 && <Animated.View style={[styles.part, { flexGrow: share, minWidth: 5, backgroundColor: color.red, transitionProperty: "flexGrow", transitionDuration: 250 }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, height: 14, flexDirection: "row", gap: 2, borderRadius: 4, overflow: "hidden" },
  part: { flexBasis: 0, borderRadius: 3 },
});
