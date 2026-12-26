import { useImperativeHandle, useState, type Ref } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DISCOUNTS } from "@/ai/pricing";
import { dateLabel } from "@/data/rules";
import type { Lot } from "@/data/store";
import { discounted, ofThem } from "@/lib/format";
import { success, tap, tick } from "@/lib/haptics";
import { Icon } from "./Icon";
import { Photo } from "./Photo";
import { Press } from "./Press";
import { HangTag } from "./PriceTag";
import { Rail } from "./Shelf";
import { Text } from "./Text";
import { WasteBar } from "./WasteBar";
import { color, dateTone, shadow } from "./theme";

export type CardHandle = { apply: () => void; skip: () => void };
type Props = { lot: Lot; top: boolean; discount: number; onDiscount: (d: number) => void; onDone: (discount: number | null) => void; ref?: Ref<CardHandle> };

const inBin = (n: number) => (Math.round(n) ? `${ofThem(Math.round(n))} çöpe` : "kalmaz");

/** Bir öneri. Sağa kaydırınca uygulanır, sola kaydırınca geçilir. */
export function DeckCard({ lot, top, discount, onDiscount, onDone, ref }: Props) {
  const { width } = useWindowDimensions();
  const [stage, setStage] = useState(0);
  const x = useSharedValue(0), stamp = useSharedValue(0);
  const depth = useDerivedValue(() => withSpring(top ? 0 : 1, { duration: 420, dampingRatio: 0.75 }), [top]);

  const finish = (apply: boolean) => onDone(apply ? discount : null);
  const fly = (dir: 1 | -1, delay = 0) => x.set(withDelay(delay, withTiming(dir * width * 1.35, { duration: 260 }, (ok) => ok && scheduleOnRN(finish, dir === 1))));
  useImperativeHandle(ref, () => ({
    apply() {
      // Etiket yapışır, sonra kart gider.
      stamp.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, { duration: 260, dampingRatio: 0.5 })));
      success();
      fly(1, 240);
    },
    skip() {
      tap();
      fly(-1);
    },
  }));

  const pan = usePanGesture({
    enabled: top,
    activeOffsetX: [-12, 12],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      "worklet";
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      "worklet";
      const far = Math.abs(e.translationX) > width * 0.28 || Math.abs(e.velocityX) > 900;
      if (!far) return x.set(withSpring(0, { duration: 420, dampingRatio: 0.65 }));
      const apply = e.translationX > 0;
      scheduleOnRN(apply ? success : tap);
      x.set(withTiming((apply ? 1 : -1) * width * 1.35, { duration: 220 }, (ok) => ok && scheduleOnRN(finish, apply)));
    },
  });

  const card = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: 14 * depth.get() }, { rotate: `${x.get() / 26}deg` }, { scale: 1 - 0.05 * depth.get() }],
  }));
  const tag = useAnimatedStyle(() => ({ transform: [{ rotate: `${-4 - 7 * stamp.get()}deg` }, { scale: 1 + 0.28 * stamp.get() }] }));
  const yes = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [30, width * 0.28], [0, 1], Extrapolation.CLAMP) }));
  const no = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [-30, -width * 0.28], [0, 1], Extrapolation.CLAMP) }));

  const { product, advice, qty } = lot;
  const step = DISCOUNTS.indexOf(discount), after = advice.curve[step];
  const change = (by: 1 | -1) => {
    tick();
    onDiscount(DISCOUNTS[step + by]);
  };
  const size = Math.max(90, Math.min(330, stage - 48 - 116));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, card]} collapsable={false} accessibilityElementsHidden={!top} importantForAccessibility={top ? "auto" : "no-hide-descendants"} aria-hidden={!top}>
        <View style={styles.stage} onLayout={(e) => setStage(e.nativeEvent.layout.height)}>
          <Rail height={48} />
          <View style={styles.heading}>
            {!!product.brand && (
              <Text kind="label" tone={color.muted}>
                {product.brand}
              </Text>
            )}
            <Text kind="title" size={34} numberOfLines={1} adjustsFontSizeToFit>
              {product.name}
            </Text>
            <Text kind="strong" size={17} tone={dateTone(lot)}>
              {dateLabel(lot)}, rafta {qty} adet
            </Text>
            {lot.unseen > 1 && (
              <Text kind="small" size={15} tone={color.text}>
                {lot.unseen} gündür sayılmadı, rafta daha az kalmış olabilir.
              </Text>
            )}
          </View>
          {stage > 0 && <Photo of={product} size={size} />}
          <Animated.View style={[styles.tag, tag]}>
            <HangTag price={discounted(product.price, discount)} discount={discount} was={product.price} />
          </Animated.View>
        </View>
        <View style={styles.rows}>
          <Row label={lot.discount ? `Şimdiki %${lot.discount} ile` : "İndirimsiz"} waste={advice.wasteNow} qty={qty} />
          <View style={styles.row}>
            <View style={styles.stepper}>
              <Round icon="minus" label="İndirimi azalt" disabled={discount - 10 <= lot.discount} onPress={() => change(-1)} />
              <Text kind="heading" size={24} center style={{ width: 42 }}>
                %{discount}
              </Text>
              <Round icon="plus" label="İndirimi artır" disabled={discount >= 70} onPress={() => change(1)} />
            </View>
            <WasteBar waste={after.waste} qty={qty} />
            <Text kind="label" style={styles.end}>
              {inBin(after.waste)}
            </Text>
          </View>
        </View>
        <Animated.View style={[styles.verdict, { left: 20, backgroundColor: color.yellow }, yes]} pointerEvents="none">
          <Text kind="heading" size={26}>
            Uygula
          </Text>
        </Animated.View>
        <Animated.View style={[styles.verdict, { right: 20, backgroundColor: color.ink }, no]} pointerEvents="none">
          <Text kind="heading" size={26} tone={color.white}>
            Geç
          </Text>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

function Row({ label, waste, qty }: { label: string; waste: number; qty: number }) {
  return (
    <View style={styles.row}>
      <Text kind="strong" size={15} tone={color.text} style={styles.start} numberOfLines={1}>
        {label}
      </Text>
      <WasteBar waste={waste} qty={qty} />
      <Text kind="label" style={styles.end}>
        {inBin(waste)}
      </Text>
    </View>
  );
}

function Round({ icon, label, disabled, onPress }: { icon: "plus" | "minus"; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Press silent onPress={onPress} disabled={disabled} accessibilityLabel={label} hitSlop={9} style={[styles.round, disabled && { opacity: 0.35 }]}>
      <Icon name={icon} size={17} weight={2.8} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 30, backgroundColor: color.white, boxShadow: "0 14px 34px rgba(39, 50, 74, 0.20)", overflow: "hidden" },
  stage: { flex: 1, minHeight: 150, alignItems: "center", justifyContent: "flex-end", paddingBottom: 48, backgroundColor: "#EAF1F9" },
  tag: { position: "absolute", right: 16, bottom: 12 },
  heading: { position: "absolute", left: 22, right: 22, top: 18, gap: 1 },
  rows: { padding: 20, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
  start: { width: 104 },
  end: { width: 74, textAlign: "right" },
  stepper: { width: 104, flexDirection: "row", alignItems: "center" },
  round: { width: 31, height: 31, borderRadius: 16, backgroundColor: color.track, alignItems: "center", justifyContent: "center" },
  verdict: { position: "absolute", top: 104, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 6, boxShadow: shadow.lifted },
});
