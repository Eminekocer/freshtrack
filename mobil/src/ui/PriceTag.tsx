import { StyleSheet, View } from "react-native";
import { number } from "@/lib/format";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { color, shadow } from "./theme";

/** "28" ve küçük yazılan "80"; tam liralarda kuruş yazılmaz. */
function Price({ value, size, unit = true }: { value: number; size: number; unit?: boolean }) {
  const [whole, cents] = number(value, 2).split(",");
  return (
    <View style={styles.price}>
      <Text kind="title" size={size}>
        {whole}
      </Text>
      {cents !== "00" && (
        <Text kind="title" size={Math.round(size * 0.52)} style={{ marginTop: size * 0.06, marginLeft: 1 }}>
          {cents}
        </Text>
      )}
      {unit && cents === "00" && (
        <Text kind="title" size={Math.round(size * 0.55)} style={{ alignSelf: "flex-end", marginLeft: 2, marginBottom: size * 0.08 }}>
          TL
        </Text>
      )}
    </View>
  );
}

const Percent = ({ value, size }: { value: number; size: number }) => (
  <View style={[styles.percent, { borderRadius: size * 0.18, paddingHorizontal: size * 0.24 }]}>
    <Text kind="title" size={size} tone={color.white}>
      %{value}
    </Text>
  </View>
);

/** Raf kenarındaki küçük etiket. */
export function ShelfTag({ price, discount }: { price: number; discount: number }) {
  return (
    <View style={[styles.shelfTag, discount > 0 && { backgroundColor: color.yellow }]}>
      {discount > 0 && <Percent value={discount} size={16.5} />}
      <Price value={price} size={26} unit={discount === 0 || price < 100} />
    </View>
  );
}

/** Tarihi geçen ve satılamayan ürünün etiketi: fiyat yerine çöp kutusu. */
export const RemoveTag = () => (
  <View style={[styles.shelfTag, { backgroundColor: color.red }]}>
    <Icon name="trash" size={21} tone={color.white} weight={2.4} />
  </View>
);

/** Sipariş edilecek adet; gerekmiyorsa beyaz. */
export function OrderTag({ qty }: { qty: number }) {
  return (
    <View style={[styles.shelfTag, qty > 0 && { backgroundColor: color.yellow }]}>
      <Text kind="title" size={26}>
        {qty > 0 ? `+${number(qty)}` : "0"}
      </Text>
    </View>
  );
}

/** Büyük, asılı indirim etiketi. */
export function HangTag({ price, discount, was }: { price: number; discount: number; was: number }) {
  const on = discount > 0;
  return (
    <View style={[styles.hangTag, !on && { backgroundColor: color.white }]}>
      <Price value={price} size={54} />
      {on && (
        <View style={styles.side}>
          <Percent value={discount} size={24} />
          <Text kind="title" size={20} style={{ textDecorationLine: "line-through" }}>
            {number(was, was % 1 ? 2 : 0)} TL
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  price: { flexDirection: "row", alignItems: "flex-start" },
  percent: { backgroundColor: color.red },
  shelfTag: {
    height: 36, minWidth: 66, paddingHorizontal: 6, borderRadius: 4, backgroundColor: color.white, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 5, boxShadow: shadow.tag,
  },
  hangTag: {
    backgroundColor: color.yellow, borderRadius: 7, paddingHorizontal: 13, paddingVertical: 7, flexDirection: "row", alignItems: "center", gap: 11,
    boxShadow: shadow.lifted,
  },
  side: { alignItems: "center", gap: 3 },
});
