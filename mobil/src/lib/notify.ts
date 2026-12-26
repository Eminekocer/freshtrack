import { LogBox, Platform } from "react-native";
import { donatable } from "@/data/donation";
import { expiringOn, getSetting, getState } from "@/data/store";

/**
 * Yalnızca gerektiğinde yüklenir. import() olmaz: baslat.cmd'nin açtığı yayın kipinde import() edilen kod
 * ana pakete girmez, telefonun onu sonradan indirmesi gerekir ve Expo Go bunu yapamaz.
 */
const load = () => {
  // Expo Go uzaktan bildirimlerin çalışmadığını yazar; burada kullanılmıyorlar.
  LogBox.ignoreLogs([/expo-notifications/]);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("expo-notifications") as typeof import("expo-notifications");
};
/** Android kanalın önem derecesini bir kez kaydeder; derece değişecekse kanala yeni ad verilmeli. */
const CHANNEL = "morning-summary";

export const canNotify = Platform.OS !== "web";
export type Reminder = "morning" | "evening";
const REMINDERS: Reminder[] = ["morning", "evening"];
export const anyReminder = () => canNotify && REMINDERS.some((r) => getSetting(r) > 0);

/** Bildirime dokununca açılan ekran. */
type Screen = "/" | "/donate";
let open: ((screen: Screen) => void) | null = null, watching = false;

/** Dokunulan bildirimin ekranını kim açacak? Kök ekran, açılış bitince bir kez söyler. */
export function onReminder(opener: (screen: Screen) => void) {
  open = opener;
  if (anyReminder()) watch();
}
/** Dokunuşları izler. Uygulama kapalıyken dokunulmuş olabilir; o yüzden sonuncuya da bakılır. */
function watch() {
  if (watching) return;
  watching = true;
  try {
    const N = load();
    const follow = (response: import("expo-notifications").NotificationResponse | null) => {
      const screen = response?.notification.request.content.data?.screen;
      if (screen !== "/" && screen !== "/donate") return;
      N.clearLastNotificationResponse();
      open?.(screen);
    };
    N.addNotificationResponseReceivedListener(follow);
    follow(N.getLastNotificationResponse());
  } catch (e) {
    // Bildirimler yine gelir, yalnızca dokununca ilgili ekran açılmaz.
    console.warn("Bildirimler izlenemiyor:", e);
  }
}

export async function askPermission() {
  const N = load();
  if (Platform.OS === "android")
    // Android'deki Expo Go 58 kanal açamıyor (github.com/expo/expo/issues/53907). Bildirim o zaman Expo'nun yedek kanalından, yine sesli gelir.
    await N.setNotificationChannelAsync(CHANNEL, { name: "Hatırlatmalar", importance: N.AndroidImportance.HIGH }).catch((e) => console.warn("Bildirim kanalı açılamadı:", e));
  const now = await N.getPermissionsAsync();
  return now.granted || (now.canAskAgain && (await N.requestPermissionsAsync()).granted);
}

/** count: o gün son günü olan ürün. ready: bugün için bilinen öneri ya da bağış sayısı. */
const MESSAGE = {
  morning: (count: number, ready = 0) => ({
    title: count ? `Bugün ${count} ürünün son günü` : "Bugün son günü olan ürün yok",
    body: ready ? `${ready} indirim önerisi hazır.` : count ? "Etiketleri yenilemek için dokun." : "Raf hazır.",
    sound: true,
    data: { screen: "/" },
  }),
  evening: (count: number, ready = 0) => ({
    title: "Kalanları bağışa ayır",
    body: ready ? `Bağış listesinde ${ready} ürün var. Göndermek için dokun.` : count ? `${count} ürünün son günü bugün. Listeyi açmak için dokun.` : "Bugün son günü olan ürün yok.",
    sound: true,
    data: { screen: "/donate" },
  }),
};

/** Önümüzdeki 7 günün bildirimlerini, raftaki tarihlere göre yeniden kurar. */
export async function planReminders() {
  if (!canNotify) return;
  const N = load();
  await N.cancelAllScheduledNotificationsAsync();
  if (anyReminder()) watch();
  const state = getState(), now = new Date();
  for (const reminder of REMINDERS) {
    const hour = getSetting(reminder);
    for (let i = 0; hour && i < 7; i++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour), count = expiringOn(state, state.today + i);
      if (at <= now || !count) continue;
      await N.scheduleNotificationAsync({ content: MESSAGE[reminder](count), trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL } });
    }
  }
}

/** Birkaç saniye sonra örnek bildirim gösterir. */
export async function sendSample(reminder: Reminder) {
  const N = load(), state = getState(), ready = reminder === "morning" ? state.pending.length : donatable(state).filter((d) => d.expected).length;
  N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  await N.scheduleNotificationAsync({
    content: MESSAGE[reminder](expiringOn(state, state.today), ready),
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 4, channelId: CHANNEL },
  });
}
