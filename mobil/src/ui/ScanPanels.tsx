import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { FlatList, KeyboardAvoidingView, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { SlideInDown, SlideOutDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fullName, type Lot, type Product, type Stock } from "@/data/store";
import { newProductFrom } from "@/lib/barcode";
import { dayFull, dayMonth, daysLeftLabel, type Day } from "@/lib/date";
import { discounted, searchKey } from "@/lib/format";
import { Button } from "./Button";
import { Calendar } from "./Calendar";
import { Icon } from "./Icon";
import { Photo } from "./Photo";
import { Press } from "./Press";
import { ShelfTag } from "./PriceTag";
import { ProductRow, StockLine } from "./ProductRow";
import { SearchBox } from "./SearchBox";
import { Rail } from "./Shelf";
import { Stepper } from "./Stepper";
import { Text } from "./Text";
import { color, MAX_WIDTH } from "./theme";

/** Kameranın üstüne alttan gelen beyaz sayfa. tall: listeler ve formlar için yüksek. */
export function Panel({ children, tall }: { children: ReactNode; tall?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.bottom} pointerEvents="box-none">
      <Animated.View
        entering={SlideInDown.springify().duration(460).dampingRatio(0.82)}
        exiting={SlideOutDown.duration(200)}
        // Yaylanırken altından kamera görünmesin diye sayfa ekranın altına taşar.
        style={[styles.panel, { paddingBottom: insets.bottom + 16 + SPILL }, tall && styles.tall]}
      >
        {children}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
const SPILL = 40;

/** Barkod tanındı: ürün rafta belirir. */
export function Found({ stock, onEnter, onOpen }: { stock: Stock; onEnter: () => void; onOpen: () => void }) {
  const { product } = stock;
  return (
    <Panel>
      <View style={styles.stage}>
        <Rail height={30} />
        <Animated.View entering={ZoomIn.delay(120).springify().duration(520).dampingRatio(0.6)}>
          <Photo of={product} size={156} />
        </Animated.View>
      </View>
      <View style={{ alignItems: "center", gap: 2, paddingBottom: 18 }}>
        {!!product.brand && (
          <Text kind="label" tone={color.muted}>
            {product.brand}
          </Text>
        )}
        <Text kind="heading" size={31} center accessibilityRole="header">
          {product.name}
        </Text>
        <StockLine stock={stock} />
      </View>
      <View style={styles.row}>
        <Button look="soft" label="Ürünü aç" onPress={onOpen} grow={1} />
        <Button label="Stok gir" icon="plus" onPress={onEnter} grow={1} />
      </View>
    </Panel>
  );
}

/** Okunan tarihin kırpılmış fotoğrafı; ekrandaki tarihle karşılaştırmak için. */
const Proof = ({ uri }: { uri: string }) => (
  <Image source={{ uri }} contentFit="cover" style={styles.proof} accessibilityLabel="Paketteki tarihin fotoğrafı" />
);

export function PickDate({ product, today, initial, proof, onPick }: { product: Product; today: Day; initial: Day; proof?: string; onPick: (day: Day) => void }) {
  const [day, setDay] = useState(Math.max(today, initial));
  return (
    <Panel>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingTop: 22, paddingBottom: 16, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
        <Text kind="heading">{product.dateType === "SKT" ? "Son tüketim tarihi" : "Tavsiye edilen tarih"}</Text>
        {proof && <Proof uri={proof} />}
        <Calendar value={day} today={today} onChange={setDay} />
      </ScrollView>
      <Button label={`${dayFull(day)}, devam`} onPress={() => onPick(day)} />
    </Panel>
  );
}

type CheckProps = {
  stock: Stock;
  today: Day;
  expiry: Day;
  proof?: string;
  certain: boolean;
  /** Siparişte bu üründen beklenen adet. */
  ordered?: number;
  /** Düzeltilen girişin adedi. */
  entered?: number;
  onChangeDate: () => void;
  onSave: (qty: number) => void;
};
/** Kaydetmeden önceki son bakış: tarih ve adet. */
export function Check({ stock: { product, lots }, today, expiry, proof, certain, ordered, entered, onChangeDate, onSave }: CheckProps) {
  const [qty, setQty] = useState(entered ?? ordered ?? 12), narrow = useWindowDimensions().width < 350;
  const left = expiry - today, same = lots.find((l) => l.expiry === expiry);
  const warning =
    left < 0 ? "Bu tarih geçmiş. Tarihi geçen ürün rafa konamaz."
    : left > product.shelfLife * 1.5 + 14 ? `Bu ürün için uzak bir tarih, raf ömrü ${product.shelfLife} gün. Paketten bir daha bak.`
    : proof && !certain ? "Yanında SKT yazısı görülmedi. Paketteki tarihle karşılaştır."
    : null;
  return (
    <Panel>
      <View style={{ gap: 18, paddingTop: 22, paddingBottom: 20 }}>
        {proof && <Proof uri={proof} />}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text kind="heading" size={narrow ? 28 : 36} adjustsFontSizeToFit numberOfLines={1}>
              {dayFull(expiry)}
            </Text>
            <Text kind="strong" tone={left < 0 ? color.red : left < 2 ? color.orange : color.muted}>
              {left > 1 ? `${left} gün var` : daysLeftLabel(left)}
            </Text>
          </View>
          <Press onPress={onChangeDate} accessibilityLabel="Tarihi değiştir" style={styles.change}>
            <Icon name="calendar" size={21} weight={2.2} />
            <Text kind="label">Değiştir</Text>
          </Press>
        </View>
        {warning && (
          <View style={[styles.warning, left < 0 && { backgroundColor: "#FBE3E0" }]}>
            <Text kind="strong" size={15}>
              {warning}
            </Text>
          </View>
        )}
        {left >= 0 && (
          <View style={{ gap: 10 }}>
            <Stepper label="Adet" value={qty} min={1} onChange={setQty} />
            <View style={styles.quick}>
              {[6, 12, 24].map((n) => (
                <Press key={n} onPress={() => setQty((q) => Math.min(9999, q + n))} accessibilityLabel={`${n} adet ekle`} style={styles.add}>
                  <Text kind="label">+{n}</Text>
                </Press>
              ))}
            </View>
            {(same || ordered) && (
              <Text kind="small" size={15} center tone={color.text}>
                {ordered ? `Siparişte ${ordered} adet vardı. ` : ""}
                {same ? `Rafta aynı tarihli ${same.qty} adet var, üstüne eklenir.` : ""}
              </Text>
            )}
          </View>
        )}
      </View>
      {left >= 0 ? <Button label={`${qty} adet rafa koy`} disabled={qty < 1} onPress={() => onSave(qty)} /> : <Button label="Başka tarih gir" onPress={onChangeDate} />}
    </Panel>
  );
}

/** Kayıt bitti: ürün etiketiyle rafta. */
type DoneProps = { lot: Lot; total: number; added: number; onFix: () => void; onNext: () => void; onOpen: () => void; onClose: () => void };
export function Done({ lot, total, added, onFix, onNext, onOpen, onClose }: DoneProps) {
  const { product, advice, pending } = lot, discount = pending ? advice.suggested : lot.discount;
  return (
    <Panel>
      <View style={[styles.stage, { height: 230, paddingBottom: 62 }]}>
        <Rail height={62} />
        <Animated.View entering={ZoomIn.delay(120).springify().duration(520).dampingRatio(0.55)}>
          <Photo of={product} size={156} />
        </Animated.View>
        <Animated.View entering={ZoomIn.delay(420).springify().duration(480).dampingRatio(0.6)} style={styles.placed}>
          <View style={{ transform: [{ scale: 1.2 }] }}>
            <ShelfTag price={discounted(product.price, discount)} discount={discount} />
          </View>
        </Animated.View>
      </View>
      <View style={{ alignItems: "center", paddingBottom: 12 }}>
        <Text kind="heading" size={31} center accessibilityRole="header">
          {added} adet rafa kondu
        </Text>
        <Text kind="strong" center>
          {fullName(product)}, {dayMonth(lot.expiry)}
        </Text>
        <Text center tone={color.text}>
          {pending ? `Bu tarih için %${advice.suggested} indirim öneriliyor.` : total > added ? `Rafta toplam ${total} adet oldu.` : "Bu üründen rafta başka yoktu."}
        </Text>
        <Press onPress={onFix} accessibilityLabel="Yanlış girdim, düzelt" style={styles.fix}>
          <Icon name="undo" size={17} tone={color.muted} weight={2.4} />
          <Text kind="label" size={15} tone={color.muted}>
            Yanlış girdim, düzelt
          </Text>
        </Press>
      </View>
      <View style={styles.row}>
        <Button look="soft" label={pending ? "Öneriyi gör" : "Bitir"} onPress={pending ? onOpen : onClose} grow={1} />
        <Button label="Sıradaki" icon="scan" onPress={onNext} grow={1} />
      </View>
    </Panel>
  );
}

/** Barkod okunamadığında: listeden seç, barkodu elle yaz ya da yeni ürün ekle. */
export function PickProduct({ stock, onPick, onNew }: { stock: Stock[]; onPick: (p: Product) => void; onNew: (start: { barcode?: string; name?: string }) => void }) {
  const [text, setText] = useState(""), key = searchKey(text.trim());
  const rows = key ? stock.filter(({ product: p }) => searchKey(`${p.brand} ${p.name} ${p.category} ${p.barcode}`).includes(key)) : stock;
  return (
    <Panel tall>
      <Text kind="heading" style={{ paddingTop: 22, paddingBottom: 12 }}>
        Hangi ürün?
      </Text>
      <SearchBox value={text} onChange={setText} placeholder="Ürün adı ya da barkod" />
      <FlatList
        data={rows}
        keyExtractor={(s) => String(s.product.id)}
        renderItem={({ item }) => <ProductRow stock={item} onPress={(s) => onPick(s.product)} />}
        initialNumToRender={8}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 14, gap: 8 }}
        ListEmptyComponent={
          <Text center tone={color.text} style={{ padding: 28 }}>
            {key ? `"${text.trim()}" listede yok.` : "Listede hiç ürün yok."}
          </Text>
        }
      />
      <Button look={rows.length ? "soft" : "dark"} icon="plus" label="Yeni ürün ekle" onPress={() => onNew(rows.length ? {} : newProductFrom(text))} style={{ marginTop: 10 }} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  bottom: { ...StyleSheet.absoluteFill, justifyContent: "flex-end" },
  panel: { width: "100%", maxWidth: MAX_WIDTH, maxHeight: "94%", alignSelf: "center", backgroundColor: color.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, marginBottom: -SPILL },
  tall: { height: "86%" },
  stage: { height: 210, marginTop: -44, marginHorizontal: -20, marginBottom: 16, alignItems: "center", justifyContent: "flex-end", paddingBottom: 30 },
  placed: { position: "absolute", bottom: 11 },
  row: { flexDirection: "row", gap: 12 },
  proof: { aspectRatio: 1000 / 240, borderRadius: 16, borderWidth: 1, borderColor: color.track, backgroundColor: color.track },
  change: { flexDirection: "row", alignItems: "center", gap: 7, height: 46, borderRadius: 15, paddingHorizontal: 14, backgroundColor: color.rail },
  warning: { borderRadius: 15, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: "#FFF3B8" },
  fix: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, paddingHorizontal: 14 },
  quick: { flexDirection: "row", justifyContent: "center", gap: 8 },
  add: { minWidth: 74, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: color.rail },
});
