import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import type { Category, Product } from "@/data/store";
import { photoUri } from "@/lib/photo-store";
import { PHOTOS } from "./photo-files";
import { Text } from "./Text";
import { color, shadow } from "./theme";

type Shown = Pick<Product, "photo" | "name" | "category">;

/** Arka planı silinmemiş fotoğraf. */
const isPlain = (photo: string) => photo.endsWith(".jpg") || photo.startsWith("data:image/jpeg");

/**
 * Ürünün fotoğrafı. Kutunun alt kenarı rafın üstüne denk gelir, gölgesi dışarı taşar.
 * Uygulamayla gelen ve arka planı silinen fotoğraflar rafta durur; düz fotoğraf küçük bir
 * kart gibi görünür. Fotoğrafı olmayan ürün, adı yazan bir kutudur.
 */
export function Photo({ of: { photo, name, category }, size }: { of: Shown; size: number }) {
  if (!photo) return <Pack name={name} tone={AISLE[category]} size={size} />;
  // Henüz kaydedilmemiş görselin adresi görselin kendisidir; anahtar olarak son parçası yeter.
  const source = PHOTOS[photo] ?? { uri: photoUri(photo) }, key = photo.slice(-48);
  if (isPlain(photo))
    return (
      <View style={[styles.box, { width: size, height: size * 0.96 }]}>
        <View style={{ padding: size * 0.03, borderRadius: size * 0.1, backgroundColor: color.white, boxShadow: shadow.lifted }}>
          <Image source={source} style={{ width: size * 0.76, height: size * 0.76, borderRadius: size * 0.075 }} contentFit="cover" cachePolicy="memory-disk" recyclingKey={key} draggable={false} />
        </View>
      </View>
    );
  const spill = size * 0.06;
  return (
    <View style={{ width: size, height: size * 0.96 }}>
      <Image
        source={source}
        style={{ position: "absolute", left: -spill, top: -spill, width: size * 1.12, height: size * 1.12 }}
        contentFit="contain"
        cachePolicy="memory-disk"
        recyclingKey={key}
        draggable={false}
      />
    </View>
  );
}

const AISLE: Record<Category, string> = {
  "Süt ürünleri": "#3B82F6", "Et ve tavuk": "#D9483B", "Balık": "#1597A5", "Meyve ve sebze": "#3BA55D", "Fırın": "#D08A2E", "Şarküteri": "#A8324A", "Hazır yemek": "#E8743B",
  "İçecek": "#7A5AF0", "Temel gıda": "#E0A100",
};

/** Fotoğrafsız ürünün kutusu. Küçükken yalnızca ilk harfi görünür. */
function Pack({ name, tone, size }: { name: string; tone: string; size: number }) {
  const small = size < 70;
  return (
    <View style={[styles.box, { width: size, height: size * 0.96 }]}>
      <View style={{ width: size * 0.64, height: size * 0.82, borderRadius: size * 0.06, backgroundColor: tone, boxShadow: "0 6px 12px rgba(49, 72, 107, 0.26)", overflow: "hidden" }}>
        <View style={{ height: "17%", backgroundColor: "rgba(255, 255, 255, 0.32)" }} />
        <View style={[styles.label, { margin: size * 0.055, borderRadius: size * 0.04 }]}>
          <Text kind="heading" size={Math.round(small ? size * 0.32 : Math.max(11, size * 0.115))} center numberOfLines={small ? 1 : 3} maxFontSizeMultiplier={1}>
            {small ? name.trim().slice(0, 1).replace("i", "İ").toUpperCase() : name}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "flex-end" },
  label: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, backgroundColor: color.white, overflow: "hidden" },
});
