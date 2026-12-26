import { router } from "expo-router";
import type { ReactNode } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { METRICS } from "@/ai/generated";
import { CREDITS, PRICE_SOURCES } from "@/data/credits";
import { DEMO_PRODUCTS } from "@/data/market";
import { number } from "@/lib/format";
import { Card } from "@/ui/Card";
import { IconButton } from "@/ui/IconButton";
import { Press } from "@/ui/Press";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { color } from "@/ui/theme";

const priced = PRICE_SOURCES.reduce((sum, s) => sum + s.products.length, 0), packed = DEMO_PRODUCTS.length - CREDITS.length;

const RULES = [
  ["Tarihi geçen ürünlere ayrı reyon, Mayıs 2026", "https://www.cumhuriyet.com.tr/turkiye/bakanlik-talimati-marketlerde-tarihi-gecen-urunler-icin-ozel-reyon-2505176"],
  ["TİDER: TETT'si geçen ürünün bağışı, Şubat 2026", "https://www.cnnturk.com/yasam/tiderden-ramazan-ayinda-bilincli-tuketim-cagrisi-2400997"],
  ["Yumurtada tarih kuralı", "https://www.cnnturk.com/turkiye/yumurtada-tarih-etiketi-degisti-2312032"],
];

/** Neyin gerçek, neyin tahmin, neyin simülasyon olduğu ve kaynakları. */
export default function Sources() {
  const insets = useSafeAreaInsets();
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 30, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
        <IconButton icon="back" label="Geri" onPress={() => router.back()} />
        <Text kind="title" style={{ paddingHorizontal: 4 }} accessibilityRole="header">
          Veriler nereden geliyor?
        </Text>

        <Card>
          <Mark tone={color.green}>Gerçek</Mark>
          <Fact title={`${DEMO_PRODUCTS.length} ürün`}>
            {packed} paketli ürünün adı, markası ve barkodu Türkiye&apos;de satılan hâliyle. Barkodunu markette okutabilirsin. Kalan {CREDITS.length} ürün açık satıldığı için mağaza içi numara taşır.
          </Fact>
          <Fact title="Fotoğraflar">Paketli ürünler Open Food Facts gönüllülerinden (CC BY-SA 3.0), açık ürünler Wikimedia Commons&apos;tan. Arka planları silindi.</Fact>
          <Fact title="Barkod rehberi">Yeni ürün eklerken barkoddan adı ve markayı bulan, yaklaşık 11 bin ürünlük liste. Open Food Facts verisinden (ODbL).</Fact>
          <Fact title="İndirimin satışa etkisi">
            Bir market zincirinin {number(METRICS.stores)} mağazasından {number(METRICS.rows / 1e6, 1)} milyon günlük satış kaydı: FreshRetailNet-50K, Çin, 2024 (CC BY 4.0).
          </Fact>
          <View>
            <Source page="https://world.openfoodfacts.org">Open Food Facts</Source>
            <Source page="https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K">FreshRetailNet-50K</Source>
          </View>
        </Card>

        <Card>
          <Mark tone="#E0A100">Yaklaşık</Mark>
          <Fact title="Fiyatlar">
            {priced} ürünün fiyatı yayımlanmış listelerden. Kalan {DEMO_PRODUCTS.length - priced} fiyat 2026 sonu için tahmindir; ürün sayfasındaki kalemle değiştirebilirsin.
          </Fact>
          <View>
            {PRICE_SOURCES.map((s) => (
              <Source key={s.from} page={s.page} note={s.products.join(", ")}>
                {s.from}
              </Source>
            ))}
          </View>
          <Fact title="Maliyet, raf ömrü, günlük satış">Ürünün türüne göre belirlendi. Bir marketin kaydı değildir.</Fact>
        </Card>

        <Card>
          <Mark tone={color.red}>Simülasyon</Mark>
          <Fact title="Stoklar, teslimatlar, müşteriler">Gerçek bir marketin kasa kaydına ulaşamadığımız için uygulama üretir. Müşterilerin indirime tepkisi gerçek satışlardan gelir.</Fact>
          <Fact title="Tarihi yaklaşan ürünün daha az istenmesi">Satış verisinde son kullanma tarihi olmadığı için varsayımdır.</Fact>
        </Card>

        <Card title="Tarih kuralları">
          <Fact title="SKT, son tüketim tarihi">Geçince ürün satılamaz ve bağışlanamaz.</Fact>
          <Fact title="TETT, tavsiye edilen tüketim tarihi">Geçince market ürünü kontrol eder. İyi durumdaysa ayrı reyonda, müşteriye söyleyerek satabilir ya da bağışlayabilir.</Fact>
          <Fact title="Yumurta">TETT taşır ama yumurtlamadan 28 gün sonra sofralık satılamaz. Uygulama yumurtanın tarihini SKT gibi sayar.</Fact>
          <Fact title="Bizim varsayımımız">Ayrı reyonda kalma süresi kuralda yazmıyor. Raf ömrünün onda biri, en çok 30 gün dedik. Orada satışı normalin %30&apos;u saydık.</Fact>
          <View>
            {RULES.map(([name, page]) => (
              <Source key={page} page={page}>
                {name}
              </Source>
            ))}
          </View>
          <Text size={15} tone={color.text}>
            Kurallar haberlerden derlendi, resmî metin değildir. Gerçek kullanımdan önce doğrulanmalıdır.
          </Text>
        </Card>

        <Card title="Fotoğraf sahipleri">
          <View>
            {CREDITS.map((c) => (
              <Source key={c.name} page={c.page} note={`${c.author}, ${c.license}`}>
                {c.name}
              </Source>
            ))}
          </View>
        </Card>
        <Text kind="small" center tone={color.muted} style={{ paddingHorizontal: 12 }}>
          Markalar ve ambalajlar sahiplerinindir. Bu okul projesinin o firmalarla bir ilgisi yoktur.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const Mark = ({ tone, children }: { tone: string; children: string }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
    <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: tone }} />
    <Text kind="heading">{children}</Text>
  </View>
);

const Fact = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: 1 }}>
    <Text kind="label">{title}</Text>
    <Text size={15} tone={color.text}>
      {children}
    </Text>
  </View>
);

/** Kaynağın sayfasını açan satır. */
const Source = ({ page, note, children }: { page: string; note?: string; children: string }) => (
  <Press onPress={() => Linking.openURL(page)} accessibilityRole="link" scale={0.98} style={{ minHeight: 44, justifyContent: "center", paddingVertical: 4 }}>
    <Text kind="strong" size={15} tone={color.blue}>
      {children}
    </Text>
    {note && (
      <Text kind="small" tone={color.muted}>
        {note}
      </Text>
    )}
  </Press>
);
