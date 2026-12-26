import { SofiaSans_500Medium } from "@expo-google-fonts/sofia-sans/500Medium";
import { SofiaSans_600SemiBold } from "@expo-google-fonts/sofia-sans/600SemiBold";
import { SofiaSans_800ExtraBold } from "@expo-google-fonts/sofia-sans/800ExtraBold";
import { SofiaSansCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-condensed/800ExtraBold";
import { SofiaSansExtraCondensed_900Black } from "@expo-google-fonts/sofia-sans-extra-condensed/900Black";
import { Asset } from "expo-asset";
import { useFonts } from "expo-font";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { openDatabaseAsync } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { getState, openStore, syncToday } from "@/data/store";
import { anyReminder, onReminder, planReminders } from "@/lib/notify";
import { cleanPhotos } from "@/lib/photo-store";
import { Button } from "@/ui/Button";
import { PHOTOS } from "@/ui/photo-files";
import { Text } from "@/ui/Text";
import { sky } from "@/ui/theme";
import { ToastHost } from "@/ui/toast";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 250, fade: true });

export const unstable_settings = { anchor: "(tabs)" };

/** Raf boş görünmesin diye ürün fotoğrafları önce hazırlanır. Kurulu uygulamada anında biter; Expo Go'da ağ yavaşsa en çok 4 saniye beklenir. */
const loadPhotos = () => Promise.race([Asset.loadAsync(Object.values(PHOTOS)), new Promise((done) => setTimeout(done, 4000))]);

export default function RootLayout() {
  const [fonts, fontError] = useFonts({
    SofiaSans_500Medium, SofiaSans_600SemiBold, SofiaSans_800ExtraBold, SofiaSansCondensed_800ExtraBold, SofiaSansExtraCondensed_900Black,
  });
  const [data, setData] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0), [photos, setPhotos] = useState(false);

  useEffect(() => {
    loadPhotos()
      .catch((e) => console.warn("Fotoğraflar hazırlanamadı:", e))
      .then(() => setPhotos(true));
  }, []);

  useEffect(() => {
    openDatabaseAsync("freshtrack.db")
      .then((db) => {
        openStore(db);
        setData("ready");
        cleanPhotos(new Set(getState().stock.map((s) => s.product.photo)));
      })
      .catch((e) => {
        console.error("Veritabanı açılamadı:", e);
        setData("failed");
      });
  }, [attempt]);

  // Ertesi gün geri dönülürse raf yeni güne geçer. Çıkarken bildirimler son stoğa göre kurulur.
  useEffect(() => {
    if (data !== "ready") return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") syncToday();
      else if (s === "background" && anyReminder()) planReminders().catch((e) => console.warn("Bildirim kurulamadı:", e));
    });
    return () => sub.remove();
  }, [data]);

  const shown = (fonts || !!fontError) && photos && data !== "loading";
  useEffect(() => {
    if (shown) SplashScreen.hide();
  }, [shown]);

  const started = shown && data === "ready";
  useEffect(() => {
    if (started) onReminder((screen) => router.navigate(screen));
  }, [started]);
  if (!shown) return null;

  if (data === "failed")
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 28, gap: 14, backgroundColor: sky[1] }}>
        <Text kind="heading">Kayıtlar açılamadı</Text>
        <Text>
          {Platform.OS === "web"
            ? "Tarayıcı kayıt tutmaya izin vermedi. Gizli penceredeysen normal pencerede aç."
            : "Telefonda boş yer kalmamış olabilir. Uygulamayı kapatıp yeniden aç ya da tekrar dene."}
        </Text>
        <Button
          label="Tekrar dene"
          onPress={() => {
            setData("loading");
            setAttempt((n) => n + 1);
          }}
        />
      </View>
    );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: sky[1] } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="review" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="add" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="day-end" options={{ presentation: "fullScreenModal", animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="donate" />
        <Stack.Screen name="order" />
        <Stack.Screen name="ai" />
        <Stack.Screen name="sources" />
      </Stack>
      <ToastHost />
    </GestureHandlerRootView>
  );
}
