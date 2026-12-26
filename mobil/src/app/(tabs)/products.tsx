import { router } from "expo-router";
import { useState } from "react";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fullName, type Stock } from "@/data/store";
import { useStore } from "@/data/use";
import { newProductFrom } from "@/lib/barcode";
import { searchKey } from "@/lib/format";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { ProductRow } from "@/ui/ProductRow";
import { Screen } from "@/ui/Screen";
import { SearchBox } from "@/ui/SearchBox";
import { Text } from "@/ui/Text";
import { color } from "@/ui/theme";

const FILTERS: { key: string; label: string; test: (s: Stock) => boolean }[] = [
  { key: "all", label: "Tümü", test: () => true },
  { key: "risk", label: "Riskli", test: (s) => s.risk >= 0.3 },
  { key: "deal", label: "İndirimde", test: (s) => s.lots.some((l) => l.discount > 0) },
  { key: "low", label: "Azalan", test: (s) => s.qty - s.late < s.rate },
];

export default function Products() {
  const { stock } = useStore(), insets = useSafeAreaInsets();
  const [text, setText] = useState(""), [filter, setFilter] = useState("all");
  const key = searchKey(text.trim());
  const found = key ? stock.filter(({ product: p }) => searchKey(`${p.brand} ${p.name} ${p.category} ${p.barcode}`).includes(key)) : stock;
  const rows = found
    .filter(FILTERS.find((f) => f.key === filter)!.test)
    .sort((a, b) => b.risk - a.risk || (a.lots[0]?.daysLeft ?? 999) - (b.lots[0]?.daysLeft ?? 999) || (fullName(a.product) < fullName(b.product) ? -1 : 1));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 10 }}>
        <View style={styles.top}>
          <Text kind="title" accessibilityRole="header">
            Ürünler
          </Text>
          <Chip icon="plus" label="Ürün ekle" onPress={() => router.push("/add")} />
        </View>
        <View style={styles.search}>
          <SearchBox value={text} onChange={setText} placeholder="Ürün, reyon veya barkod" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={f.label} count={found.filter(f.test).length} on={f.key === filter} onPress={() => setFilter(f.key)} />
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(s) => String(s.product.id)}
        renderItem={({ item }) => <ProductRow stock={item} onPress={open} />}
        initialNumToRender={9}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 8 }}
        ListEmptyComponent={
          <View style={{ paddingVertical: 36, gap: 16, alignItems: "center" }}>
            <Text center tone={color.text}>
              {found.length || !key ? "Bu listede ürün yok." : `"${text.trim()}" listende yok.`}
            </Text>
            {!found.length && <Button icon="plus" label="Yeni ürün olarak ekle" onPress={() => router.push({ pathname: "/add", params: newProductFrom(text) })} />}
          </View>
        }
      />
    </Screen>
  );
}

const open = ({ product }: Stock) => router.push({ pathname: "/product/[id]", params: { id: product.id } });

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 },
  search: { marginHorizontal: 16, marginTop: 12 },
  filters: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
});
