import { StyleSheet, View } from "react-native";
import Animated, { FadeOutDown, LinearTransition, ZoomIn } from "react-native-reanimated";
import type { Product } from "@/data/store";
import { Icon } from "./Icon";
import { Photo } from "./Photo";
import { Text } from "./Text";
import { color, shadow } from "./theme";

const FITS = 5, SIZE = 100;

/** Bağış kolisi: seçilen ürünler içinden görünür. */
export function Crate({ products, title, note }: { products: Product[]; title: string; note: string }) {
  const shown = products.slice(0, FITS), middle = (shown.length - 1) / 2;
  return (
    <View style={styles.scene}>
      <View style={styles.back} />
      <View style={styles.items}>
        {shown.map((p, i) => (
          <Animated.View key={p.id} layout={LinearTransition.springify().duration(400)} entering={ZoomIn.springify().duration(450).dampingRatio(0.65)} exiting={FadeOutDown.duration(180)} style={styles.item}>
            <View style={{ transform: [{ translateY: 7 * Math.abs(i - middle) }, { rotate: `${5 * (i - middle)}deg` }] }}>
              <Photo of={p} size={SIZE} />
            </View>
          </Animated.View>
        ))}
      </View>
      <View style={styles.front}>
        <View style={styles.lip} />
        <Icon name="heart" size={34} tone={color.white} weight={2.6} />
        <View style={{ flex: 1 }}>
          <Text kind="heading" size={27}>
            {title}
          </Text>
          <Text kind="strong" size={15} tone="#4A3314">
            {note}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { height: 196, justifyContent: "flex-end", marginHorizontal: 22 },
  back: { position: "absolute", left: 9, right: 9, bottom: 70, height: 32, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: "#A9753A" },
  // Çok ürün üst üste biner, kolinin dışına taşmaz.
  item: { flex: 1, maxWidth: 86, alignItems: "center" },
  items: { position: "absolute", left: 14, right: 14, bottom: 80, flexDirection: "row", justifyContent: "center", alignItems: "flex-end" },
  front: { height: 86, borderRadius: 9, backgroundColor: "#D9A667", flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingTop: 8, boxShadow: shadow.lifted },
  lip: { position: "absolute", left: 0, right: 0, top: 0, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, backgroundColor: "#E9C08D" },
});
