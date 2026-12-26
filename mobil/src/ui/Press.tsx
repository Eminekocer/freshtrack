import type { ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { tap } from "@/lib/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children?: ReactNode; scale?: number; silent?: boolean };

/** Basınca hafifçe küçülen dokunma alanı. */
export function Press({ style, children, scale = 0.96, silent, onPress, onPressOut, disabled, ...rest }: Props) {
  const down = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - scale) * down.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      onPressIn={() => down.set(withSpring(1, { duration: 120, dampingRatio: 1 }))}
      onPressOut={(e) => {
        down.set(withSpring(0, { duration: 300, dampingRatio: 0.6 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (!silent) tap();
        onPress?.(e);
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}
