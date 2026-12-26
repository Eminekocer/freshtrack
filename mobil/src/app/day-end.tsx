import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { donationText, giftUnits, giftWeight } from "@/data/donation";
import { measureImpact } from "@/data/impact";
import { finishDay, fullName, getPickup, getState, playDay, wasteByDay, type Leftover } from "@/data/store";
import { dayLong } from "@/lib/date";
import { money, number, weight } from "@/lib/format";
import { success, warn } from "@/lib/haptics";
import { random } from "@/lib/random";
import { shareText } from "@/lib/share";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Photo } from "@/ui/Photo";
import { Press } from "@/ui/Press";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { toast } from "@/ui/toast";
import { color, font } from "@/ui/theme";

const PALE = "#B9C7DB";

/** Günün kapanışı: müşteriler geldi gitti, kalanlara ne olacağına kullanıcı karar verir. */
export default function DayEnd() {
  const insets = useSafeAreaInsets();
  // Açılıştaki gün: kayıt yapıldıktan sonra da bu günün sonucu gösterilir.
  const [day] = useState(() => {
    const state = getState();
    return { state, closing: playDay(), before: measureImpact(state, wasteByDay(state)).before };
  });
  const { state, closing, before } = day, { sales, leftovers, spoiled } = closing;
  const [fate, setFate] = useState<"donate" | "waste" | null>(leftovers.length ? null : "donate");
  /** Tavsiye tarihi dolanlar yarın ayrı reyonda satılsın. */
  const [keep, setKeep] = useState(false), [sent, setSent] = useState("Listeyi gönder");
  const last = leftovers.filter((l) => !l.canStay), late = leftovers.filter((l) => l.canStay);
  const leaving = keep ? last : leftovers, units = giftUnits(leaving), kg = giftWeight(leaving);
  const wasted = giftWeight(spoiled) + (fate === "waste" ? kg : 0);

  const decide = (choice: "donate" | "waste") => {
    if (choice === "donate") success();
    else warn();
    setFate(choice);
  };
  const send = () =>
    shareText(donationText(leaving, state.today, getPickup())).then(
      (result) => result === "copied" && setSent("Kopyalandı"),
      () => setSent("Gönderilemedi, yeniden dene"),
    );
  const next = () => {
    const arriving = [...(state.order?.values() ?? [])].reduce((sum, qty) => sum + qty, 0);
    finishDay(closing, fate!, keep);
    router.back();
    if (arriving) toast(`Siparişin geldi, ${number(arriving)} adet rafta`, "truck");
  };

  return (
    <Screen dark>
      <StatusBar style="light" />
      <Stars top={insets.top + 56} />
      <View style={[styles.head, { paddingTop: insets.top + 12 }]}>
        <Icon name="moon" size={26} tone={color.yellow} />
        <Text kind="strong" size={17} tone={PALE} style={{ flex: 1 }}>
          {dayLong(state.today)}, kapanış
        </Text>
        <Press onPress={() => router.back()} accessibilityLabel="Kapatmadan dön" hitSlop={10}>
          <Icon name="close" tone={color.white} />
        </Press>
      </View>

      {fate === null ? (
        <Animated.View key="left" exiting={FadeOut.duration(180)} style={styles.fill}>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Text kind="title" tone={color.white}>
              Müşteriler gitti, rafta {giftUnits(leftovers)} adet kaldı
            </Text>
            {last.length > 0 && <Pile items={last} delay={0} text={`${late.length ? "Bunların" : "Hepsinin"} son günü bugün. Yarın satılamaz ve bağışlanamaz.`} />}
            {late.length > 0 && (
              <Pile items={late} delay={last.length} dim={keep} text={`${last.length ? "Bunların" : "Hepsinin"} tavsiye tarihi bugün doluyor. İyi durumdaysa yarın ayrı reyonda satılabilir.`}>
                <Press
                  onPress={() => setKeep(!keep)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: keep }}
                  accessibilityLabel="Yarın ayrı reyonda satılsın"
                  scale={0.98}
                  style={styles.keep}
                >
                  <View style={[styles.box, keep && { backgroundColor: color.yellow, borderColor: color.yellow }]}>{keep && <Icon name="check" size={19} weight={3} />}</View>
                  <Text kind="label" size={17} tone={color.white}>
                    Yarın ayrı reyonda satılsın
                  </Text>
                </Press>
              </Pile>
            )}
          </ScrollView>
          <View style={[styles.actions, { paddingBottom: insets.bottom + 18 }]}>
            {leaving.length ? (
              <>
                <Button look="ghost" icon="trash" label="Çöpe at" onPress={() => decide("waste")} grow={1} />
                <Button look="yellow" icon="heart" label={keep ? `${units} adet bağışla` : "Bağışla"} onPress={() => decide("donate")} grow={1.6} />
              </>
            ) : (
              <Button look="yellow" icon="check" label="Ayrı reyona koy" onPress={() => decide("donate")} grow={1} />
            )}
          </View>
        </Animated.View>
      ) : (
        <Animated.View key="result" entering={FadeIn.duration(250)} style={styles.fill}>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Text kind="title" tone={color.white}>
              {wasted ? `Bugün ${weight(wasted)} gıda çöpe gitti` : "Bugün hiçbir şey çöpe gitmedi"}
            </Text>
            {before !== null && (
              <Text size={17} tone={PALE}>
                FreshTrack&apos;ten önce günde ortalama {weight(before)} atılıyordu.
              </Text>
            )}
            <View style={styles.facts}>
              <Fact delay={150} value={sales.sold} label="ürün satıldı" note={money(Math.round(sales.revenue))} />
              {sales.extra > 0 && <Fact delay={300} value={sales.extra} label="fazladan satış" note="İndirimler olmasaydı bu ürünler rafta kalırdı" tone={color.yellow} />}
              {fate === "donate" && units > 0 && <Fact delay={450} value={units} label="ürün bağışlandı" note={weight(kg)} />}
              {keep && <Fact delay={600} value={giftUnits(late)} label="ürün ayrı reyonda" note="Tavsiye tarihi geçti, müşteriye söylenerek satılacak" />}
            </View>
            {fate === "donate" && units > 0 && (
              <Animated.View entering={FadeIn.delay(700)} style={{ marginTop: 14 }}>
                <Button look="ghost" icon="send" label={sent} onPress={send} style={{ alignSelf: "flex-start" }} />
              </Animated.View>
            )}
          </ScrollView>
          <View style={[styles.actions, { paddingBottom: insets.bottom + 18 }]}>
            <Button look="yellow" icon="sun" label="Yeni güne başla" onPress={next} grow={1} />
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}

/** Rafta kalan ürünler, üstlerinde adetleriyle. */
function Pile({ items, text, delay, dim, children }: { items: Leftover[]; text: string; delay: number; dim?: boolean; children?: ReactNode }) {
  return (
    <View style={styles.pile}>
      <Text size={17} tone={PALE}>
        {text}
      </Text>
      <View style={[styles.left, dim && { opacity: 0.45 }]}>
        {items.map(({ product, qty }, i) => (
          <Animated.View key={i} entering={ZoomIn.delay(80 * (i + delay)).springify().duration(450)} style={styles.leftItem} accessible accessibilityLabel={`${fullName(product)}, ${qty} adet`}>
            <Photo of={product} size={76} />
            <View style={styles.count}>
              <Text size={15} style={{ fontFamily: font.count }}>
                {qty}
              </Text>
            </View>
          </Animated.View>
        ))}
      </View>
      {children}
    </View>
  );
}

function Fact({ value, label, note, tone = color.white, delay }: { value: number; label: string; note: string; tone?: string; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().duration(500)} style={styles.fact} accessible accessibilityLabel={`${value} ${label}. ${note}`}>
      <CountUp to={value} delay={delay} tone={tone} />
      <View style={{ flex: 1 }}>
        <Text kind="label" size={19} tone={color.white}>
          {label}
        </Text>
        <Text size={15} tone={PALE}>
          {note}
        </Text>
      </View>
    </Animated.View>
  );
}

/** Sıfırdan sayarak gelen sayı. */
function CountUp({ to, delay, tone }: { to: number; delay: number; tone: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const start = Date.now() + delay, length = 700;
    let frame = requestAnimationFrame(function run() {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / length));
      setShown(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(run);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, delay]);
  return (
    <Text kind="title" size={58} tone={tone} style={{ minWidth: 104 }}>
      {number(shown)}
    </Text>
  );
}

// Başlığın üstündeki boşlukta durur, yazının arkasına girmez.
const roll = random(12, 22);
const SKY = Array.from({ length: 13 }, (_, i) => ({ left: `${3 + 7.3 * i + 5 * roll()}%` as const, top: 58 * roll(), size: 1.5 + 2.5 * roll() }));
function Stars({ top }: { top: number }) {
  const glow = useSharedValue(0);
  useEffect(() => glow.set(withDelay(200, withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }))), [glow]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * glow.get() }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0, top }, style]} pointerEvents="none">
      {SKY.map((s, i) => (
        <View key={i} style={{ position: "absolute", left: s.left, top: s.top, width: s.size, height: s.size, borderRadius: s.size, backgroundColor: color.white }} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 22, paddingBottom: 12 },
  body: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 70, paddingBottom: 24, gap: 10 },
  pile: { gap: 18, marginTop: 4, marginBottom: 18 },
  left: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  keep: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderRadius: 17, paddingHorizontal: 14, backgroundColor: "rgba(255, 255, 255, 0.1)" },
  box: { width: 27, height: 27, borderRadius: 9, borderWidth: 2, borderColor: PALE, alignItems: "center", justifyContent: "center" },
  leftItem: { width: 84, alignItems: "center" },
  count: { position: "absolute", right: 0, top: 0, minWidth: 26, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: color.yellow, alignItems: "center", justifyContent: "center" },
  facts: { marginTop: 26, gap: 20 },
  fact: { flexDirection: "row", alignItems: "center", gap: 16 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 12 },
});
