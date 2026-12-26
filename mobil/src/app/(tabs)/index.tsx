import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { orderable } from "@/data/orders";
import type { Lot, Product } from "@/data/store";
import { useStore } from "@/data/use";
import { dayLong, daysLeftLabel } from "@/lib/date";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Photo } from "@/ui/Photo";
import { Screen } from "@/ui/Screen";
import { LotItem, Rail, Shelf } from "@/ui/Shelf";
import { Text } from "@/ui/Text";
import { color } from "@/ui/theme";

/** Rafları kalan güne göre böler; en acil olan en üstte. */
function shelvesOf(lots: Lot[]) {
  const on = (day: number, tone: string = color.muted) => ({ title: daysLeftLabel(day), tone, match: (l: Lot) => l.daysLeft === day });
  const groups = [
    { title: "Tarihi geçti, raftan kaldır", tone: color.red, match: (l: Lot) => l.expired },
    on(0, color.red),
    { title: "Tavsiye tarihi geçti, ayrı reyon", tone: color.orange, match: (l: Lot) => l.late },
    on(1, color.orange), on(2), on(3),
    { title: "4-7 gün", tone: color.muted, match: (l: Lot) => l.daysLeft > 3 && l.daysLeft <= 7 },
  ];
  const urgency = (l: Lot) => (l.pending ? 2 : 0) + (l.discount ? 1 : 0) + l.advice.risk;
  return groups.map((g) => ({ ...g, lots: lots.filter(g.match).sort((a, b) => urgency(b) - urgency(a)) })).filter((g) => g.lots.length);
}

export default function ShelfScreen() {
  const state = useStore(), insets = useSafeAreaInsets();
  const { pending, lots, order } = state, demo = state.mode === "demo", shelves = shelvesOf(lots);
  // Bugün bağışlanabilecek malın durduğu ilk raf.
  const giving = shelves.find(({ lots: [l] }) => !l.expired && l.daysLeft <= 0);
  const title = pending.length ? `${pending.length} ürün bugün\nindirim bekliyor` : lots.length ? "Etiketler tamam,\nraf hazır" : "Raf boş";
  const open = (lot: Lot) => router.push({ pathname: "/product/[id]", params: { id: lot.productId, lot: lot.id } });
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <Text kind="strong" size={15} tone={color.muted}>
            {dayLong(state.today)}
          </Text>
          <Chip icon="plus" label="Ürün ekle" onPress={() => router.push("/add")} />
        </View>
        <Text kind="title" style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {shelves.map((s) => (
          <Shelf
            key={s.title}
            title={s.title}
            tone={s.tone}
            items={s.lots}
            keyOf={(l) => l.id}
            render={(l) => <LotItem lot={l} onPress={open} />}
            action={s === giving ? { label: "Bağış listesi", icon: "heart", onPress: () => router.push("/donate") } : undefined}
          />
        ))}
        {!shelves.length && <Empty hasStock={!!lots.length} sample={state.stock[0]?.product} />}
      </ScrollView>
      <LinearGradient colors={["rgba(210, 224, 239, 0)", "#D2E0EF"]} locations={[0, 0.7]} style={styles.fade} pointerEvents="none" />
      {pending.length > 0 ? (
        <Animated.View key="review" entering={FadeInDown.springify().duration(500)} exiting={FadeOutDown.duration(150)} style={styles.cta}>
          <Button label="Önerileri incele" badge={pending.length} onPress={() => router.push("/review")} grow={1} />
        </Animated.View>
      ) : (
        (demo || orderable(state).length > 0) && (
          <Animated.View key="next" entering={FadeInDown.springify().duration(500)} exiting={FadeOutDown.duration(150)} style={styles.cta}>
            <Button look={demo ? "white" : "dark"} icon={order ? "check" : "truck"} label={order ? "Sipariş tamam" : demo ? "Sipariş" : "Yarının siparişi"} onPress={() => router.push("/order")} grow={1} />
            {demo && <Button label="Günü bitir" icon="moon" onPress={() => router.push("/day-end")} grow={1} />}
          </Animated.View>
        )
      )}
    </Screen>
  );
}

function Empty({ hasStock, sample }: { hasStock: boolean; sample?: Product }) {
  return (
    <View style={styles.empty}>
      <View style={{ height: 170, justifyContent: "flex-end", alignItems: "center", paddingBottom: 52 }}>
        <Rail />
        {sample && <Photo of={sample} size={112} />}
      </View>
      <Text center style={{ paddingHorizontal: 40 }}>
        {hasStock ? "Önümüzdeki 7 günde tarihi dolacak ürün yok." : "Ürünün barkodunu okut, tarihini ve adedini gir. Buradaki rafa yerleşir."}
      </Text>
      {!hasStock && <Button label="Barkod okut" icon="scan" onPress={() => router.push("/scan")} style={{ alignSelf: "center" }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 },
  title: { paddingHorizontal: 20, marginTop: 4, marginBottom: 6 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 120 },
  cta: { position: "absolute", left: 20, right: 20, bottom: 24, flexDirection: "row", gap: 12 },
  empty: { marginTop: 40, gap: 20 },
});
