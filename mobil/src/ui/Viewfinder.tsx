import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import type { Box } from "@/lib/crop";
import { color } from "./theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const R = 26;
const ARM = 22;
const SPRING = { duration: 520, dampingRatio: 0.75 };

/** Kameranın üstündeki karartma ve ortasındaki çerçeve. Çerçeve değişince yeni yerine kayar. */
export function Viewfinder({ frame, screen, busy }: { frame: Box; screen: { width: number; height: number }; busy: boolean }) {
  const x = useSharedValue(frame.x), y = useSharedValue(frame.y), w = useSharedValue(frame.width), h = useSharedValue(frame.height);
  useEffect(() => {
    x.set(withSpring(frame.x, SPRING));
    y.set(withSpring(frame.y, SPRING));
    w.set(withSpring(frame.width, SPRING));
    h.set(withSpring(frame.height, SPRING));
  }, [frame.x, frame.y, frame.width, frame.height, x, y, w, h]);

  const { width, height } = screen;
  const shade = useAnimatedProps(() => {
    const l = x.get(), t = y.get(), r = l + w.get(), b = t + h.get();
    return {
      d: `M0 0H${width}V${height}H0ZM${l + R} ${t}H${r - R}A${R} ${R} 0 0 1 ${r} ${t + R}V${b - R}A${R} ${R} 0 0 1 ${r - R} ${b}H${l + R}A${R} ${R} 0 0 1 ${l} ${b - R}V${t + R}A${R} ${R} 0 0 1 ${l + R} ${t}Z`,
    };
  });
  const corners = useAnimatedProps(() => {
    const l = x.get(), t = y.get(), r = l + w.get(), b = t + h.get();
    return {
      stroke: busy ? color.yellow : color.white,
      d:
        `M${l} ${t + R + ARM}V${t + R}A${R} ${R} 0 0 1 ${l + R} ${t}H${l + R + ARM}` +
        `M${r - R - ARM} ${t}H${r - R}A${R} ${R} 0 0 1 ${r} ${t + R}V${t + R + ARM}` +
        `M${r} ${b - R - ARM}V${b - R}A${R} ${R} 0 0 1 ${r - R} ${b}H${r - R - ARM}` +
        `M${l + R + ARM} ${b}H${l + R}A${R} ${R} 0 0 1 ${l} ${b - R}V${b - R - ARM}`,
    };
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        <AnimatedPath animatedProps={shade} fill="#0B1220" fillOpacity={0.58} fillRule="evenodd" />
        <AnimatedPath animatedProps={corners} strokeWidth={5} strokeLinecap="round" fill="none" />
      </Svg>
      {busy && <Sweep frame={frame} />}
    </View>
  );
}

/** Okuma sürerken çerçevede gidip gelen ışık. */
function Sweep({ frame }: { frame: Box }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.set(withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(at);
  }, [at]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: 10 + at.get() * (frame.height - 24) }] }));
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={{ position: "absolute", left: frame.x + 14, top: frame.y, width: frame.width - 28 }}>
      <Animated.View style={[styles.line, line]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { height: 4, borderRadius: 2, backgroundColor: color.yellow, boxShadow: "0 0 18px 4px rgba(255, 214, 10, 0.55)" },
});
