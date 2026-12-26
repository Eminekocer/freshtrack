import { useSegments } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { undoMoves } from "@/data/store";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, shadow } from "./theme";

type Action = { label: string; onPress: () => void };
type Toast = { id: number; text: string; icon: IconName; action?: Action } | null;
let current: Toast = null;
const listeners = new Set<() => void>();
const set = (t: Toast) => {
  current = t;
  listeners.forEach((fn) => fn());
};

/** Yapılan işi, alttaki düğmelerin hemen üstünde kısaca bildirir. action: yanındaki düğme, ör. geri al. */
export const toast = (text: string, icon: IconName = "check", action?: Action) => set({ id: (current?.id ?? 0) + 1, text, icon, action });

/** Açılan pencerenin üstünde kalmasın. */
export const hideToast = () => current && set(null);

/** Yazılan kaydı bildirir ve birkaç saniye geri alma şansı verir. */
export const toastUndo = (text: string, icon: IconName, moves: number[]) =>
  toast(text, icon, { label: "Geri al", onPress: () => toast(undoMoves(moves) ? "Geri alındı" : "Geri alınamadı, sonradan yeniden sayılmış", "undo") });

export function ToastHost() {
  // Sekmeli ekranlarda sekme çubuğunun ve üstündeki düğmelerin, diğerlerinde tek düğmenin üstünde durur.
  const insets = useSafeAreaInsets(), above = useSegments()[0] === "(tabs)" ? 152 : 118;
  const t = useSyncExternalStore((fn) => (listeners.add(fn), () => void listeners.delete(fn)), () => current, () => null);
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => set(null), t.action ? 6000 : 2600);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <View style={[styles.host, { bottom: insets.bottom + above }]} pointerEvents="box-none">
      {t && (
        <Animated.View key={t.id} entering={FadeInDown.springify().duration(380)} exiting={FadeOutDown.duration(180)} style={styles.toast} pointerEvents={t.action ? "auto" : "none"} accessibilityLiveRegion="polite" role="status">
          <Icon name={t.icon} size={20} tone={color.yellow} weight={2.6} />
          <Text kind="strong" tone={color.white} style={{ flexShrink: 1 }}>
            {t.text}
          </Text>
          {t.action && (
            <Press
              onPress={() => {
                set(null);
                t.action!.onPress();
              }}
              hitSlop={12}
              style={styles.action}
            >
              <Text kind="label" tone={color.yellow}>
                {t.action.label}
              </Text>
            </Press>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: 20, right: 20, alignItems: "center" },
  action: { paddingLeft: 6 },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.ink, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 13, boxShadow: shadow.lifted },
});
