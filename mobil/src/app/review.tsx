import { router } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { decide, getState, undoDecision, type Lot } from "@/data/store";
import { discounted, money, weight } from "@/lib/format";
import { Button } from "@/ui/Button";
import { DeckCard, type CardHandle } from "@/ui/DeckCard";
import { IconButton } from "@/ui/IconButton";
import { Photo } from "@/ui/Photo";
import { ShelfTag } from "@/ui/PriceTag";
import { Screen } from "@/ui/Screen";
import { Rail } from "@/ui/Shelf";
import { Text } from "@/ui/Text";
import { color, MAX_WIDTH } from "@/ui/theme";

export default function Review() {
  const insets = useSafeAreaInsets(), card = useRef<CardHandle>(null);
  // Karar verildikçe liste kısalır; kartlar açılıştaki sırayla ilerler.
  const [deck] = useState(() => getState().pending);
  const [chosen, setChosen] = useState<(number | null)[]>([]);
  const [draft, setDraft] = useState<Record<number, number>>({});
  const index = chosen.length, lot = deck[index] as Lot | undefined;
  const discountOf = (l: Lot) => draft[l.id] ?? l.advice.suggested;

  const done = (l: Lot, discount: number | null) => {
    decide(l, discount ?? l.discount);
    setChosen((c) => [...c, discount]);
  };
  const undo = () => {
    undoDecision();
    setChosen((c) => c.slice(0, -1));
  };

  return (
    <Screen>
      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <IconButton icon="close" label="Kapat" onPress={() => router.back()} />
        <View style={styles.segments} accessibilityLabel={`${deck.length} öneriden ${index} tanesine karar verildi`}>
          {deck.map((l, i) => (
            <View key={l.id} style={[styles.segment, i < index && { backgroundColor: color.ink }, i === index && { backgroundColor: color.red }]} />
          ))}
        </View>
        <IconButton icon="undo" label="Son kararı geri al" disabled={!index} onPress={undo} />
      </View>
      {lot ? (
        <>
          <View style={styles.deck}>
            {[deck[index + 1], lot].filter(Boolean).map((l) => (
              <DeckCard
                key={l.id}
                ref={l === lot ? card : undefined}
                lot={l}
                top={l === lot}
                discount={discountOf(l)}
                onDiscount={(d) => setDraft((all) => ({ ...all, [l.id]: d }))}
                onDone={(d) => done(l, d)}
              />
            ))}
          </View>
          <View style={[styles.actions, { paddingBottom: insets.bottom + 18 }]}>
            <Button look="white" label="Geç" onPress={() => card.current?.skip()} grow={1} />
            <Button label={`%${discountOf(lot)} uygula`} icon="check" onPress={() => card.current?.apply()} grow={1} />
          </View>
        </>
      ) : (
        <Summary deck={deck} chosen={chosen} bottom={insets.bottom + 18} />
      )}
    </Screen>
  );
}

/** Özetteki raf: bir ürün ile etiketinin genişliği. */
const SLOT = 98;
function Summary({ deck, chosen, bottom }: { deck: Lot[]; chosen: (number | null)[]; bottom: number }) {
  const applied = deck.flatMap((lot, i) => (chosen[i] == null ? [] : [{ lot, discount: chosen[i] }]));
  const saved = applied.reduce((sum, { lot, discount }) => sum + (lot.advice.wasteNow - lot.advice.curve[discount / 10].waste) * lot.product.weight, 0);
  const worth = applied.reduce((sum, { lot, discount }) => sum + (lot.advice.wasteNow - lot.advice.curve[discount / 10].waste) * discounted(lot.product.price, discount), 0);
  const demo = getState().mode === "demo", { width } = useWindowDimensions(), fits = Math.floor((Math.min(width, MAX_WIDTH) - 16) / SLOT);
  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.summary}>
      <View style={styles.finale}>
        <Rail height={56} />
        <View style={styles.lineup}>
          {applied.slice(0, fits).map(({ lot, discount }, i) => (
            <Animated.View key={lot.id} entering={ZoomIn.delay(150 + 110 * i).springify().duration(500)} style={styles.placed}>
              <Photo of={lot.product} size={80} />
              <View style={{ height: 56, paddingTop: 12 }}>
                <ShelfTag price={discounted(lot.product.price, discount)} discount={discount} />
              </View>
            </Animated.View>
          ))}
        </View>
      </View>
      <View style={{ paddingHorizontal: 24, paddingTop: 24, gap: 10 }}>
        <Text kind="title">{applied.length ? `${applied.length} etiket yenilendi` : "Bugünlük bu kadar"}</Text>
        <Text size={18} tone={color.text}>
          {saved >= 0.05
            ? `Tahmine göre ${weight(saved)} gıda çöpe gitmek yerine satılacak. Bu, ${money(Math.round(worth))} ciro demek.`
            : "Hiçbir etiketi değiştirmedin. Fikrini değiştirirsen ürün sayfasından indirim yapabilirsin."}
        </Text>
      </View>
      <View style={[styles.actions, { paddingBottom: bottom }]}>
        <Button look={demo ? "white" : "dark"} label="Rafa dön" onPress={() => router.back()} grow={1} />
        {demo && <Button icon="moon" label="Günü bitir" onPress={() => router.replace("/day-end")} grow={1} />}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingBottom: 16 },
  segments: { flex: 1, flexDirection: "row", gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "#C3D1E1" },
  deck: { flex: 1, marginHorizontal: 18 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 30 },
  summary: { flex: 1, justifyContent: "space-between" },
  finale: { flex: 1, maxHeight: 330, justifyContent: "flex-end" },
  lineup: { flexDirection: "row", justifyContent: "center" },
  placed: { width: SLOT, alignItems: "center" },
});
