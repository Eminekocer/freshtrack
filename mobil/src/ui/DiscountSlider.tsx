import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture, useTapGesture, useExclusiveGestures } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DISCOUNTS } from "@/ai/pricing";
import { tick } from "@/lib/haptics";
import { Text } from "./Text";
import { color } from "./theme";

const KNOB = 64;
const LAST = DISCOUNTS.length - 1;

/** 0'dan 70'e onar onar indirim kaydırıcısı. hint: önerilen oranın işareti. */
export function DiscountSlider({ value, hint, onChange }: { value: number; hint?: number; onChange: (v: number) => void }) {
  const [width, setWidth] = useState(0);
  const span = Math.max(1, width - KNOB), step = value / 10;
  const dragging = useSharedValue(false), dragX = useSharedValue(0), last = useSharedValue(step);
  const rest = useDerivedValue(() => withSpring((step / LAST) * span, { duration: 300, dampingRatio: 0.7 }), [step, span]);

  const pick = (i: number) => {
    tick();
    onChange(DISCOUNTS[i]);
  };
  const move = (x: number) => {
    "worklet";
    const at = Math.min(span, Math.max(0, x - KNOB / 2)), i = Math.round((at / span) * LAST);
    dragX.set(at);
    if (i !== last.get()) {
      last.set(i);
      scheduleOnRN(pick, i);
    }
  };
  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: (e) => {
      "worklet";
      last.set(step);
      dragging.set(true);
      move(e.x);
    },
    onUpdate: (e) => {
      "worklet";
      move(e.x);
    },
    onFinalize: () => {
      "worklet";
      dragging.set(false);
    },
  });
  const tapTo = useTapGesture({
    onDeactivate: (e) => {
      "worklet";
      last.set(step);
      move(e.x);
    },
  });
  const gesture = useExclusiveGestures(pan, tapTo);

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: dragging.get() ? dragX.get() : rest.get() }] }));
  const fill = useAnimatedStyle(() => ({ width: (dragging.get() ? dragX.get() : rest.get()) + KNOB / 2 }));
  return (
    <View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          style={styles.area}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="İndirim oranı"
          accessibilityValue={{ min: 0, max: 70, now: value, text: `yüzde ${value}` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => {
            const next = step + (e.nativeEvent.actionName === "increment" ? 1 : -1);
            if (next >= 0 && next <= LAST) pick(next);
          }}
        >
          <View style={styles.track} />
          <Animated.View style={[styles.track, styles.fill, fill]} />
          {width > 0 && !!hint && hint !== value && <View style={[styles.hint, { left: KNOB / 2 + (hint / 70) * span - 4 }]} />}
          {width > 0 && (
            <Animated.View style={[styles.knob, knob]}>
              <Text kind="title" size={25} tone={color.white}>
                %{value}
              </Text>
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      <View style={styles.ends}>
        <Text kind="small" tone={color.muted}>
          İndirimsiz
        </Text>
        <Text kind="small" tone={color.muted}>
          %70
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { height: 56, justifyContent: "center" },
  track: { position: "absolute", left: 0, right: 0, height: 14, borderRadius: 7, backgroundColor: color.track },
  fill: { right: undefined, backgroundColor: color.yellow },
  hint: { position: "absolute", width: 8, height: 8, borderRadius: 4, backgroundColor: color.red },
  knob: { width: KNOB, height: 48, borderRadius: 15, backgroundColor: color.ink, alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(23, 32, 46, 0.25)" },
  ends: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
});
