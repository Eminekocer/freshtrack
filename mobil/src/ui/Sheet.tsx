import { useEffect, useState, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Text } from "./Text";
import { color, MAX_WIDTH } from "./theme";
import { hideToast } from "./toast";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /**
   * Ekranın içinde açılır. Yazı yazılan pencerelerde gerekir: Android, ayrı pencerede
   * (Modal) klavyenin açıldığını haber vermez ve klavye içeriği örter. Sekmeli ekranlarda
   * kullanılmaz, sekme çubuğu üstte kalır.
   */
  inline?: boolean;
};

/** Alttan açılan küçük pencere; aşağı çekince ya da boşluğa dokununca kapanır. */
export function Sheet({ open, onClose, title, children, inline }: Props) {
  const { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const y = useSharedValue(height);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (open) y.set(withSpring(0, { duration: 420, dampingRatio: 0.9 }));
    else y.set(withTiming(height, { duration: 220 }, (done) => done && scheduleOnRN(setMounted, false)));
  }, [open, mounted, height, y]);

  useEffect(() => {
    if (open) hideToast();
  }, [open]);

  // Android'in geri tuşu önce pencereyi kapatır.
  useEffect(() => {
    if (!inline || !open) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [inline, open, onClose]);

  const pan = usePanGesture({
    activeOffsetY: 8,
    failOffsetX: [-24, 24],
    onUpdate: (e) => {
      "worklet";
      y.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      "worklet";
      if (e.translationY > 110 || e.velocityY > 800) scheduleOnRN(onClose);
      else y.set(withSpring(0, { duration: 350 }));
    },
  });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - y.get() / 420) }));

  if (!mounted) return null;
  const content = (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
        <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Kapat" accessibilityRole="button" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={styles.bottom} pointerEvents="box-none">
        <Animated.View style={[styles.panel, { paddingBottom: insets.bottom + 18 }, panel]} accessibilityViewIsModal>
          <GestureDetector gesture={pan}>
            <View collapsable={false} style={styles.top}>
              <View style={styles.grip} />
              {title && <Text kind="heading">{title}</Text>}
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </>
  );
  if (inline) return <View style={StyleSheet.absoluteFill}>{content}</View>;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>{content}</GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: "rgba(16, 24, 39, 0.45)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  panel: { width: "100%", maxWidth: MAX_WIDTH, maxHeight: "92%", alignSelf: "center", backgroundColor: color.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20 },
  top: { paddingBottom: 14 },
  grip: { alignSelf: "center", width: 42, height: 5, borderRadius: 3, backgroundColor: color.track, marginTop: 10, marginBottom: 14 },
});
