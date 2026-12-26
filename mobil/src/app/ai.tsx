import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { METRICS, RESPONSE } from "@/ai/generated";
import { ORDER_RESULTS } from "@/data/order-results";
import { ORDER_DAYS } from "@/data/orders";
import { number } from "@/lib/format";
import { Bars } from "@/ui/Bars";
import { Card, LinkRow } from "@/ui/Card";
import { Icon, type IconName } from "@/ui/Icon";
import { IconButton } from "@/ui/IconButton";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { color } from "@/ui/theme";

type Step = [icon: IconName, title: string, text: string];
const PRICE_STEPS: Step[] = [
  ["shelf", "Satış hızına bakar", "Son 28 günün indirimsiz satışından ürünün normal hızını bulur. Kendi rafında satışı, iki sayım arasındaki farktan öğrenir."],
  ["spark", "Sekiz oranı dener", "%0'dan %70'e her indirimde, son güne kadar kaç adet satılacağını tahmin eder. Haftanın gününü ve kalan süreyi hesaba katar."],
  ["leaf", "Ciroyu ve çöpü tartar", "En çok ciroyu en az çöple getiren oranı seçer. Kazanç 1 TL'nin altındaysa etiketi değiştirmez."],
  ["check", "Kararı sana bırakır", "Hiçbir indirim onayın olmadan uygulanmaz."],
];
const ORDER_STEPS: Step[] = [
  ["count", "Raftaki malı gün gün satar", "Önümüzdeki günlerin satışını, tarihi en yakın olandan başlayarak raftaki maldan düşer. O günlerde tarihi dolacak malı saymaz."],
  ["truck", "Yetmeyen kısmı ister", "Seçtiğin gün sayısına yetmeyen adet sipariş olur. Satış bir gün az bir gün çok olduğu için biraz yedek ekler, çabuk bozulan üründe yedeği azaltır."],
];

const mean = (row: number[]) => row.reduce((sum, v) => sum + v, 0) / row.length;
/** Her indirimde satışın indirimsiz satışa oranı, haftanın ortalaması. */
const LIFT = RESPONSE.map((row, step) => ({ key: step * 10, value: mean(row) / mean(RESPONSE[0]), axis: step % 2 ? undefined : `%${step * 10}`, tone: step > 5 ? "#A9B8CC" : color.ink }));

export default function AiScreen() {
  const insets = useSafeAreaInsets(), { habit, advice, days } = ORDER_RESULTS;
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 30, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
        <IconButton icon="back" label="Geri" onPress={() => router.back()} />
        <Text kind="title" style={{ paddingHorizontal: 4 }} accessibilityRole="header">
          Öneriler nasıl hesaplanıyor?
        </Text>
        <Steps title="İndirim önerisi" steps={PRICE_STEPS} />

        <Card>
          <Bars title="İndirimin satışa etkisi" initial={5} bars={LIFT} describe={(b) => (b.key ? `%${b.key} indirimde ${number(b.value, 1)} kat` : "İndirimsiz satış")} />
          <Text size={15} tone={color.text}>
            {number(METRICS.stores)} mağazanın {number(METRICS.rows / 1e6, 1)} milyon günlük gerçek satışından öğrenildi. Modelin hiç görmediği {METRICS.test_stores} mağazada, büyük indirimli
            günlerin satışını yalnızca ortalamaya bakan tahminden %{number(METRICS.better_discounted * 100)} daha az hatayla bildi.
          </Text>
          <Text size={15} tone={color.text}>
            Açık renkli %60 ve %70 için yeterli gerçek örnek yok, eğri düz uzatıldı.
          </Text>
        </Card>

        <Card title="Aynı 600 partide çöpe giden pay">
          <Compare
            rows={METRICS.policies.map((p) => ({
              label: p.key === "none" ? "İndirim yapılmazsa" : p.key === "fixed" ? "Hep aynı oran (son gün %50)" : "FreshTrack",
              value: p.waste_rate, text: `%${number(p.waste_rate * 100, p.waste_rate < 0.1 ? 1 : 0)}`, ours: p.key === "ai",
            }))}
          />
          <Text size={15} tone={color.text}>
            Bu karşılaştırma simülasyondur: aynı ürünler ve aynı müşteriler, üç ayrı kural. Müşteriler, modelin görmediği mağazalardaki gibi davranır.
          </Text>
        </Card>

        <Steps title="Sipariş önerisi" steps={ORDER_STEPS} />
        <Card title={`${days} günde satılamayan ürün`}>
          <Compare
            rows={[
              { label: "Marketin alışkanlığı", value: habit.unsold, text: `${habit.unsold} adet` },
              { label: `Önerilen sipariş, ${ORDER_DAYS} günlük`, value: advice.unsold, text: `${advice.unsold} adet`, ours: true },
            ]}
          />
          <Text size={15} tone={color.text}>
            Örnek marketteki simülasyondur. Müşteriler aynı, indirim önerileri ikisinde de uygulandı. Az mal istemenin bedeli de var: müşterinin rafta bulamadığı ürün %{number(habit.missed * 100, 1)} iken %{number(advice.missed * 100, 1)} oldu.
          </Text>
          <Text size={15} tone={color.text}>
            Marketin ihtiyacından fazla sipariş verdiğini biz varsaydık. Gerçek bir markette fark başka olur.
          </Text>
        </Card>

        <Card style={{ paddingVertical: 8 }}>
          <LinkRow icon="info" label="Veriler nereden geliyor?" onPress={() => router.push("/sources")} />
        </Card>
        <Text kind="small" size={15} center tone={color.muted} style={{ paddingHorizontal: 12 }}>
          Hesap telefonda yapılır, internet gerekmez. Gerçek bir markette kullanılmadan önce o marketin satışlarıyla yeniden eğitilmelidir.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const Steps = ({ title, steps }: { title: string; steps: Step[] }) => (
  <Card title={title} style={{ gap: 16 }}>
    {steps.map(([icon, name, text]) => (
      <View key={name} style={styles.step}>
        <View style={styles.icon}>
          <Icon name={icon} size={22} weight={2.2} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text kind="label" size={17}>
            {name}
          </Text>
          <Text size={15} tone={color.text}>
            {text}
          </Text>
        </View>
      </View>
    ))}
  </Card>
);

/** Sonuçları alt alta çubuklarla karşılaştırır; en büyüğü satırı doldurur. */
function Compare({ rows }: { rows: { label: string; value: number; text: string; ours?: boolean }[] }) {
  const most = Math.max(...rows.map((r) => r.value));
  return rows.map(({ label, value, text, ours }) => (
    <View key={label} style={{ gap: 5 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text kind="strong">{label}</Text>
        <Text kind="label">{text}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${(value / most) * 100}%`, backgroundColor: ours ? color.red : "#7391B6" }]} />
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: 14 },
  icon: { width: 42, height: 42, borderRadius: 14, backgroundColor: color.yellow, alignItems: "center", justifyContent: "center" },
  track: { height: 14, borderRadius: 4, backgroundColor: color.track },
  bar: { height: 14, borderRadius: 4 },
});
