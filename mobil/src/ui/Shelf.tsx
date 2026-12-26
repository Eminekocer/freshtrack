import { memo, type ReactElement, type ReactNode } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut, LinearTransition, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from "react-native-reanimated";
import { dateLabel } from "@/data/rules";
import { fullName, type Lot, type Product } from "@/data/store";
import { discounted, money } from "@/lib/format";
import { tap } from "@/lib/haptics";
import { Icon, type IconName } from "./Icon";
import { Photo } from "./Photo";
import { Press } from "./Press";
import { RemoveTag, ShelfTag } from "./PriceTag";
import { Text } from "./Text";
import { color, font, shadow } from "./theme";

const ITEM = 98;
const RAIL = 52;

/** Raf kenarı: üstte beyaz çizgi, altta etiketlerin durduğu şerit. */
export function Rail({ height = RAIL }: { height?: number }) {
  return (
    <View style={[styles.rail, { height }]} pointerEvents="none">
      <View style={styles.railTop} />
      <View style={styles.railEdge} />
    </View>
  );
}

type ItemProps = {
  product: Product;
  /** Köşedeki sayı. */
  count: number;
  /** Rafın kenarındaki etiket. */
  tag: ReactNode;
  /** Etiket eğik durur: onay bekliyor. */
  loose?: boolean;
  label: string;
  onPress: () => void;
};
/** Rafta duran ürün; basınca hafifçe kalkar. */
export function ShelfItem({ product, count, tag, loose = false, label, onPress }: ItemProps) {
  const lift = useSharedValue(0);
  // Onaylanınca etiket rafa oturur.
  const tilt = useDerivedValue(() => withSpring(loose ? 1 : 0, { duration: 500, dampingRatio: 0.5 }), [loose]);
  const item = useAnimatedStyle(() => ({ transform: [{ translateY: -7 * lift.get() }, { scale: 1 + 0.05 * lift.get() }] }));
  const tagStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * tilt.get() }, { rotate: `${-5 * tilt.get()}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => lift.set(withSpring(1, { duration: 220, dampingRatio: 0.7 }))}
      onPressOut={() => lift.set(withSpring(0, { duration: 380, dampingRatio: 0.55 }))}
      onPress={() => {
        tap();
        onPress();
      }}
      style={styles.item}
    >
      <Animated.View style={[styles.product, item]}>
        <Photo of={product} size={84} />
        <View style={styles.count}>
          <Text size={14} tone={color.white} style={styles.countText}>
            {count}
          </Text>
        </View>
      </Animated.View>
      <Animated.View style={[styles.tag, tagStyle]}>{tag}</Animated.View>
    </Pressable>
  );
}

const describe = (lot: Lot, discount: number) =>
  `${fullName(lot.product)}, ${dateLabel(lot)}, ${lot.qty} adet, ` +
  (lot.expired ? "raftan kaldır" : lot.pending ? `yüzde ${discount} indirim öneriliyor` : discount ? `yüzde ${discount} indirimde, ${money(lot.price)}` : money(lot.price));

/** Raftaki parti: adedi ve fiyat etiketi. Bekleyen öneri eğik durur. */
export const LotItem = memo(function LotItem({ lot, onPress }: { lot: Lot; onPress: (lot: Lot) => void }) {
  const discount = lot.pending ? lot.advice.suggested : lot.discount;
  const tag = lot.expired ? <RemoveTag /> : <ShelfTag price={discounted(lot.product.price, discount)} discount={discount} />;
  return <ShelfItem product={lot.product} count={lot.qty} loose={lot.pending} label={describe(lot, discount)} tag={tag} onPress={() => onPress(lot)} />;
});

type ShelfProps<T> = {
  title: string;
  tone?: string;
  items: T[];
  keyOf: (item: T) => number;
  render: (item: T) => ReactElement;
  /** Başlığın sağındaki kısayol. */
  action?: { label: string; icon: IconName; onPress: () => void };
};
/** Yana kayan bir raf. */
export function Shelf<T>({ title, tone = color.muted, items, keyOf, render, action }: ShelfProps<T>) {
  return (
    <Animated.View layout={LinearTransition.springify().duration(400)} exiting={FadeOut.duration(200)} style={styles.shelf}>
      <Rail />
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => String(keyOf(item))}
        renderItem={({ item }) => render(item)}
        getItemLayout={(_, index) => ({ length: ITEM, offset: 12 + ITEM * index, index })}
        initialNumToRender={6}
        windowSize={5}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      />
      <Text kind="label" size={15} tone={tone} style={styles.title} pointerEvents="none">
        {title}
      </Text>
      {action && (
        <Press onPress={action.onPress} hitSlop={12} style={styles.action}>
          <Icon name={action.icon} size={16} weight={2.4} />
          <Text kind="label" size={15}>
            {action.label}
          </Text>
        </Press>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shelf: { marginTop: 12, height: 26 + 90 + RAIL },
  title: { position: "absolute", left: 20, top: 0 },
  action: { position: "absolute", right: 18, top: 0, flexDirection: "row", alignItems: "center", gap: 5 },
  row: { paddingHorizontal: 12, paddingTop: 26 },
  item: { width: ITEM, alignItems: "center" },
  product: { height: 90, justifyContent: "flex-end" },
  count: { position: "absolute", right: -7, top: 2, minWidth: 25, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: color.ink, alignItems: "center", justifyContent: "center" },
  countText: { fontFamily: font.count },
  tag: { height: RAIL, paddingTop: 10 },
  rail: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: color.rail, boxShadow: shadow.rail },
  railTop: { height: 5, backgroundColor: color.white },
  railEdge: { height: 2, backgroundColor: color.railEdge },
});
