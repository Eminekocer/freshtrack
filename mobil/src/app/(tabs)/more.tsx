import { router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEMO_PRODUCTS } from "@/data/market";
import { getSetting, reset, saveSetting } from "@/data/store";
import { useStore } from "@/data/use";
import { success } from "@/lib/haptics";
import { askPermission, canNotify, planReminders, sendSample, type Reminder } from "@/lib/notify";
import { Card, LinkRow } from "@/ui/Card";
import { Chip } from "@/ui/Chip";
import { Confirm, type Question } from "@/ui/Confirm";
import { Screen } from "@/ui/Screen";
import { Segments } from "@/ui/Segments";
import { Text } from "@/ui/Text";
import { toast } from "@/ui/toast";
import { color } from "@/ui/theme";

export default function More() {
  const state = useStore(), insets = useSafeAreaInsets();
  const [ask, setAsk] = useState<Question | null>(null), demo = state.mode === "demo";
  const start = (mode: "demo" | "own") => () => {
    reset(mode);
    success();
    router.navigate("/");
  };
  const refill = () =>
    setAsk({ title: "Örnek market yeniden kurulsun mu?", text: "Eklediğin ürünler, stoklar ve kararlar silinir. Raflar bugünün tarihiyle yeniden dolar.", yes: "Yeniden kur", onYes: start("demo") });
  const empty = () =>
    setAsk({
      title: "Raf boşaltılsın mı?", yes: "Boşalt", onYes: start("own"),
      text: `Eklediğin ürünler, örnek stoklar, satışlar ve kararlar silinir. ${DEMO_PRODUCTS.length} ürünlük hazır liste kalır, stokları sen girersin.`,
    });
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 40, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Text kind="title" style={{ paddingHorizontal: 4 }} accessibilityRole="header">
          Diğer
        </Text>
        <Card style={{ paddingVertical: 8, gap: 0 }}>
          <LinkRow icon="truck" label="Yarının siparişi" onPress={() => router.push("/order")} />
          <LinkRow icon="heart" label="Bağış listesi" onPress={() => router.push("/donate")} />
        </Card>
        {canNotify && <Reminders />}
        <Card title={demo ? "Örnek market" : "Kendi rafın"}>
          <Text size={15} tone={color.text}>
            {demo
              ? "Ürünler gerçek, stoklar ve müşteriler simülasyon. Günü bitirince müşteriler gelir, satışlar işlenir ve ertesi sabaha geçilir."
              : "Raf yalnızca senin girdiğin ürünlerden oluşuyor. Satışları ürün sayfasındaki Say düğmesiyle işle; ne kadar sık sayarsan öneriler o kadar doğru olur."}
          </Text>
          <View>
            {demo && <LinkRow icon="moon" label="Günü bitir" onPress={() => router.push("/day-end")} />}
            <LinkRow icon="refresh" label={demo ? "Örnek marketi baştan başlat" : "Örnek markete dön"} onPress={refill} />
            {demo && <LinkRow icon="box" label="Boş rafla başla" onPress={empty} />}
          </View>
        </Card>
        <Card style={{ paddingVertical: 8, gap: 0 }}>
          <LinkRow icon="spark" label="Öneriler nasıl hesaplanıyor?" onPress={() => router.push("/ai")} />
          <LinkRow icon="info" label="Veriler nereden geliyor?" onPress={() => router.push("/sources")} />
        </Card>
        <Text kind="small" center tone={color.muted}>
          FreshTrack, gıda israfına karşı bir okul projesi.{"\n"}Kayıtların bu telefonda durur.
        </Text>
      </ScrollView>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </Screen>
  );
}

const HOURS = {
  morning: [["0", "Kapalı"], ["7", "07.00"], ["8", "08.00"], ["9", "09.00"]],
  evening: [["0", "Kapalı"], ["18", "18.00"], ["19", "19.00"], ["20", "20.00"]],
} as const;

function Reminders() {
  const [hours, setHours] = useState(() => ({ morning: getSetting("morning"), evening: getSetting("evening") })), [denied, setDenied] = useState(false);
  const select = (reminder: Reminder, hour: number) => {
    saveSetting(reminder, hour);
    setHours((h) => ({ ...h, [reminder]: hour }));
  };
  const pick = async (reminder: Reminder, hour: number) => {
    if (hour && !(await askPermission())) return setDenied(true);
    setDenied(false);
    select(reminder, hour);
    await planReminders().catch((e) => {
      select(reminder, hours[reminder]); // Kurulmamış bildirim seçili görünmesin.
      throw e;
    });
  };
  const row = (reminder: Reminder, title: string, text: string) => (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 38 }}>
        <View style={{ flex: 1 }}>
          <Text kind="label">{title}</Text>
          <Text kind="small" tone={color.text}>
            {text}
          </Text>
        </View>
        {hours[reminder] > 0 && (
          <Chip
            flat
            icon="bell"
            label="Dene"
            onPress={() => {
              sendSample(reminder).catch((e) => Alert.alert("Bildirim gönderilemedi", String(e?.message ?? e)));
              toast("4 saniye sonra gelecek", "bell");
            }}
          />
        )}
      </View>
      <Segments
        value={String(hours[reminder])}
        onChange={(v) => pick(reminder, Number(v)).catch((e) => Alert.alert("Bildirim kurulamadı", String(e?.message ?? e)))}
        options={HOURS[reminder]}
      />
    </View>
  );
  return (
    <Card title="Hatırlatmalar" style={{ gap: 16 }}>
      {row("morning", "Sabah", "Bugün son günü olan ürünler")}
      {row("evening", "Akşam", "Bağışa ayrılacaklar")}
      {denied && (
        <Text size={15} tone={color.red}>
          Bildirim izni kapalı.{" "}
          <Text kind="label" size={15} tone={color.red} style={{ textDecorationLine: "underline" }} onPress={() => Linking.openSettings()}>
            Ayarları aç
          </Text>
        </Text>
      )}
    </Card>
  );
}
