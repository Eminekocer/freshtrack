import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const run = (fn: () => Promise<void>) => {
  if (Platform.OS !== "web") fn().catch(() => {});
};
/** Kaydırıcıda bir kademe, seçim değişikliği. */
export const tick = () => run(() => Haptics.selectionAsync());
export const tap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** Etiket yapıştı, kayıt tamam. */
export const success = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const warn = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
