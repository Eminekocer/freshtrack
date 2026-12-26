import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CO2_PER_KG, measureImpact } from "@/data/impact";
import { wasteByDay } from "@/data/store";
import { useStore } from "@/data/use";
import { dayMonthShort } from "@/lib/date";
import { money, number, weight } from "@/lib/format";
import { Bars } from "@/ui/Bars";
import { Card, LinkRow } from "@/ui/Card";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { Key } from "@/ui/UnitGrid";
import { color } from "@/ui/theme";

export default function ImpactScreen() {
  const state = useStore(), insets = useSafeAreaInsets();
  const i = measureImpact(state, wasteByDay(state));
  const less = i.before ? 1 - i.after / i.before : 0, days = state.today - state.started;
  const avoided = i.before ? Math.max(0, i.before - i.after) * days : 0, rescued = i.deal + i.donated, total = rescued + i.wasted;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 40, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 4, gap: 6 }}>
          {i.before && less > 0 ? (
            <>
              <View style={styles.hero}>
                <Text kind="title" size={96} tone={color.red} style={{ lineHeight: 92 }}>
                  %{number(less * 100)}
                </Text>
                <Text kind="title" size={33} style={{ flex: 1, paddingBottom: 8 }}>
                  daha az gıda çöpe gidiyor
                </Text>
              </View>
              <Text size={17} tone={color.text}>
                Önceden günde {weight(i.before)} gıda atılıyordu. FreshTrack&apos;le geçen {days} günde ortalama {weight(i.after)}.
              </Text>
            </>
          ) : (
            <>
              <Text kind="title">{rescued ? `${weight(rescued)} gıda kurtuldu` : "Burada etkini göreceksin"}</Text>
              <Text size={17} tone={color.text}>
                {rescued ? "İndirimle satılan ve bağışlanan ürünlerin toplam ağırlığı." : "İlk indirimi yaptığında ya da ürün bağışladığında kurtarılan gıda burada birikir."}
              </Text>
            </>
          )}
        </View>

        {i.weeks.length > 1 && (
          <Card>
            <Bars
              key={state.today}
              title="Günde çöpe giden"
              height={130}
              bars={i.weeks.map((w, n) => ({
                key: w.from, value: w.perDay, tone: w.after ? color.red : "#7391B6",
                axis: n === 0 ? `${i.weeks.filter((x) => !x.after).length} hafta önce` : w.after && !i.weeks[n - 1]?.after ? "FreshTrack" : undefined,
              }))}
              describe={(b) => {
                const w = i.weeks.find((x) => x.from === b.key)!;
                return `${dayMonthShort(w.from)} - ${dayMonthShort(w.to - 1)}, ${weight(w.perDay)}`;
              }}
            />
          </Card>
        )}

        {total > 0 && (
          <Card title="Tarihi yaklaşan gıda ne oldu?">
            <View style={styles.stack}>
              {[[i.deal, color.green], [i.donated, color.blue], [i.wasted, color.red]].map(([kg, tone]) => (kg ? <View key={tone} style={{ flexGrow: Number(kg), flexBasis: 0, minWidth: 5, backgroundColor: String(tone), borderRadius: 4 }} /> : null))}
            </View>
            <View style={{ gap: 6 }}>
              <Line tone={color.green} label="İndirimle satıldı" value={weight(i.deal)} />
              <Line tone={color.blue} label="Bağışlandı" value={weight(i.donated)} />
              <Line tone={color.red} label="Çöpe gitti" value={weight(i.wasted)} />
            </View>
          </Card>
        )}

        {avoided > 0 && (
          <View style={styles.pair}>
            <Card style={styles.half}>
              <Text kind="heading" size={34}>
                {money(Math.round((i.costBefore - i.costAfter) * days))}
              </Text>
              <Text kind="small" size={15} tone={color.text}>
                daha az maliyet çöpe gitti
              </Text>
            </Card>
            <Card style={styles.half}>
              <Text kind="heading" size={34}>
                {weight(Math.round(avoided * CO2_PER_KG))} CO₂
              </Text>
              <Text kind="small" size={15} tone={color.text}>
                yaklaşık, FAO ortalamasıyla
              </Text>
            </Card>
          </View>
        )}

        <Card style={{ paddingVertical: 8 }}>
          <LinkRow icon="spark" label="Öneriler nasıl hesaplanıyor?" onPress={() => router.push("/ai")} />
        </Card>
        {state.mode === "demo" && (
          <Text kind="small" center tone={color.muted} style={{ paddingHorizontal: 20 }}>
            Satışlar ve teslimatlar simülasyondur, gerçek bir markete ait değildir.
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
}

function Line({ tone, label, value }: { tone: string; label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Key tone={tone} label={label} />
      <Text kind="label">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  stack: { flexDirection: "row", height: 26, gap: 3 },
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1, gap: 2 },
});
