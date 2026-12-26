import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type ScrollViewInstance, type TextInputInstance,
} from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { gramsIn, productDefaults } from "@/data/defaults";
import { lookUp, search, type Entry } from "@/data/directory";
import { CATEGORIES } from "@/data/market";
import { addProduct, findByBarcode, freeBarcode, fullName, updateProduct, type Category, type Product } from "@/data/store";
import { useStore } from "@/data/use";
import { cleanBarcode, isBarcode } from "@/lib/barcode";
import { openDirectory } from "@/lib/directory";
import { glueUnits, parseNumber } from "@/lib/format";
import { success, warn } from "@/lib/haptics";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Field, Pair } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { IconButton } from "@/ui/IconButton";
import { Photo } from "@/ui/Photo";
import { Press } from "@/ui/Press";
import { HangTag } from "@/ui/PriceTag";
import { useProductPhoto } from "@/ui/product-photo";
import { ProductCamera } from "@/ui/ProductCamera";
import { Screen } from "@/ui/Screen";
import { Segments } from "@/ui/Segments";
import { Rail } from "@/ui/Shelf";
import { Text } from "@/ui/Text";
import { toast } from "@/ui/toast";
import { color, shadow } from "@/ui/theme";

/** Elle değiştirilen ayrıntılar. Yazılmayanlar benzer ürünlere göre tahmin edilir. */
type Own = Partial<Record<"cost" | "weight" | "shelfLife" | "baseRate", string>> & { dateType?: Product["dateType"] };
type Form = { barcode: string; brand: string; name: string; category: Category | null; price: string; own: Own };

const MISSING = {
  taken: "Bu barkod listede var", barcode: "Barkodu kontrol et", name: "Ürünün adını yaz", price: "Fiyatını yaz", category: "Reyonunu seç", details: "Ayrıntıları tamamla",
  photo: "Fotoğraf hazırlanıyor",
};

/** Formdaki sayı: "45,5" */
const plain = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",");
const formOf = (p: Product): Form => ({
  barcode: p.barcode, brand: p.brand, name: p.name, category: p.category, price: plain(p.price),
  own: { cost: plain(p.cost), weight: plain(p.weight * 1000), shelfLife: String(p.shelfLife), baseRate: plain(p.baseRate), dateType: p.dateType },
});

/** Yeni ürün ekler ya da listedeki ürünü (id) düzenler. Barkodu rehberde olan ürünün bilgileri kendiliğinden gelir. */
export default function Add() {
  const params = useLocalSearchParams<{ id?: string; barcode?: string; name?: string }>();
  const state = useStore(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const editing = state.stock.find((s) => s.product.id === Number(params.id))?.product;
  const [form, setForm] = useState<Form>(() => (editing ? formOf(editing) : { barcode: params.barcode ?? "", brand: "", name: params.name ?? "", category: null, price: "", own: {} }));
  const [camera, setCamera] = useState<"barcode" | "photo" | null>(null), [note, setNote] = useState(""), [more, setMore] = useState(false);
  /** Rehberde aranacak barkod; aranacak ad ve bulunan benzerleri. */
  const [asked, setAsked] = useState(cleanBarcode(params.barcode ?? "")), [typed, setTyped] = useState(params.name ?? ""), [hits, setHits] = useState<Entry[]>([]);
  const photo = useProductPhoto(editing?.photo ?? "");
  const scroll = useRef<ScrollViewInstance>(null), codeField = useRef<TextInputInstance>(null), nameField = useRef<TextInputInstance>(null), priceField = useRef<TextInputInstance>(null);

  const set = (change: Partial<Form>) => setForm((f) => ({ ...f, ...change }));
  const setOwn = (key: keyof Own) => (value: string) => setForm((f) => ({ ...f, own: { ...f.own, [key]: value } }));
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // --- barkod rehberi ---

  const fill = async (entry: Entry) => {
    setForm((f) => ({
      ...f, barcode: entry.barcode, brand: entry.brand, name: entry.name, category: entry.category ?? f.category,
      own: entry.grams ? { ...f.own, weight: String(entry.grams) } : f.own,
    }));
    setTyped("");
    setHits([]);
    setNote(entry.category ?? form.category ? "Ürün tanındı. Fiyatını yazman yeterli." : "Ürün tanındı. Fiyatını yaz ve reyonunu seç.");
    if (entry.photo && !photo.uri && !(await photo.download(entry.photo))) setNote("Ürün tanındı ama fotoğrafı internetten gelemedi. İstersen kendin çek.");
  };
  const takeCode = (text: string) => {
    const barcode = text.replace(/\D/g, ""), code = cleanBarcode(barcode);
    set({ barcode });
    setNote("");
    // Listede olan ürün aranmaz, o ürün gösterilir.
    setAsked(editing || findByBarcode(state, code) ? "" : code);
  };
  const answer = useEffectEvent((entry: Entry | null) => {
    if (entry) fill(entry);
    else setNote("Bu barkod rehberde yok. Bilgilerini sen yaz.");
  });
  useEffect(() => {
    if (!isBarcode(asked)) return;
    let open = true;
    openDirectory()
      .then((all) => lookUp(all, asked), () => null)
      .then((entry) => open && answer(entry));
    return () => {
      open = false;
    };
  }, [asked]);

  // Ad yazılırken rehberdeki benzerleri önerilir.
  useEffect(() => {
    let open = true;
    const timer = setTimeout(async () => {
      const found = typed.trim().length > 2 ? await openDirectory().then((all) => search(all, typed), () => []) : [];
      if (open) setHits(found);
    }, 200);
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [typed]);

  // --- klavye ---

  /** Yazılan alanı yukarı getirir; klavye onu ve altındaki önerileri örtmesin. */
  const reveal = () => {
    const page = scroll.current?.getInnerViewRef();
    if (page) TextInput.State.currentlyFocusedInput()?.measureLayout(page, (_x, y) => scroll.current?.scrollTo({ y: y - 56 }));
  };
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => setTimeout(reveal, 60));
    return () => sub.remove();
  }, []);
  const onFocus = () => {
    if (Keyboard.isVisible()) reveal();
  };

  // --- kayıt ---

  const { brand, name, category, own } = form, barcode = cleanBarcode(form.barcode), price = parseNumber(form.price);
  const base = category && productDefaults(category, name);
  const cost = own.cost ?? (base && price ? plain(price * base.costShare) : ""), weight = own.weight ?? (base ? plain(gramsIn(name) || base.weight * 1000) : "");
  const shelfLife = own.shelfLife ?? String(base?.shelfLife ?? ""), baseRate = own.baseRate ?? plain(base?.baseRate ?? 0), dateType = own.dateType ?? base?.dateType ?? "SKT";
  const twin = barcode ? findByBarcode(state, barcode) : undefined, taken = twin && twin.id !== editing?.id ? twin : undefined;
  /** Kaydı engelleyen ilk eksik. */
  const missing =
    taken ? "taken"
    : barcode && !isBarcode(barcode) ? "barcode"
    : name.trim().length < 2 ? "name"
    : !price ? "price"
    : !category ? "category"
    : !parseNumber(cost) || !parseNumber(weight) || parseNumber(shelfLife) < 1 || !parseNumber(baseRate) ? "details"
    : photo.busy ? "photo"
    : null;
  /** Eksik olan yere götürür. */
  const complete = () => {
    if (missing === "barcode") codeField.current?.focus();
    else if (missing === "name") nameField.current?.focus();
    else if (missing === "price") priceField.current?.focus();
    else {
      Keyboard.dismiss();
      if (missing === "details") setMore(true);
      scroll.current?.scrollToEnd();
    }
  };

  const save = (receive: boolean) => {
    if (!category) return;
    let file: string;
    try {
      file = photo.store();
    } catch (e) {
      console.warn("Fotoğraf kaydedilemedi:", e);
      warn();
      return toast("Fotoğraf kaydedilemedi, telefonda yer kalmamış olabilir", "image");
    }
    const product = {
      barcode: barcode || freeBarcode(state), brand: brand.trim(), name: name.trim(), category, price, cost: parseNumber(cost), weight: parseNumber(weight) / 1000,
      shelfLife: Math.round(parseNumber(shelfLife)), dateType, baseRate: parseNumber(baseRate), photo: file,
    };
    const id = editing?.id ?? addProduct(product);
    if (editing) updateProduct(id, product);
    success();
    if (receive) return router.replace({ pathname: "/scan", params: { product: id } });
    toast(`${fullName(product)} ${editing ? "güncellendi" : "listeye eklendi"}`);
    close();
  };

  const stage = Math.max(230, Math.min(300, height * 0.36));
  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
            <IconButton icon="close" label="Kapat" onPress={close} />
            <Text kind="heading" accessibilityRole="header">
              {editing ? "Ürünü düzenle" : "Yeni ürün"}
            </Text>
          </View>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode={DISMISS} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
            <View style={[styles.stage, { height: stage }]}>
              <Rail height={RAIL} />
              {photo.uri || name.trim() ? (
                <Animated.View key={photo.uri.slice(-32) || "pack"} entering={ZoomIn.springify().duration(450).dampingRatio(0.7)}>
                  <Photo of={{ photo: photo.uri, name: name.trim(), category: category ?? "Temel gıda" }} size={stage - 90} />
                </Animated.View>
              ) : (
                <Press onPress={() => setCamera("photo")} accessibilityLabel="Ürünün fotoğrafını çek" style={[styles.empty, { width: stage - 108, height: stage - 112 }]}>
                  <Icon name="camera" size={38} tone={color.muted} />
                  <Text kind="label" tone={color.muted}>
                    Fotoğraf çek
                  </Text>
                </Press>
              )}
              {photo.busy && (
                <Animated.View key={photo.busy} entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.busy} accessibilityLiveRegion="polite">
                  <ActivityIndicator color={color.yellow} size="small" />
                  <Text kind="strong" size={15} tone={color.white}>
                    {photo.busy === "loading" ? "Fotoğraf geliyor" : "Arka plan siliniyor"}
                  </Text>
                </Animated.View>
              )}
              {price > 0 && (
                <View style={styles.tag}>
                  <Animated.View entering={ZoomIn.springify().duration(400).dampingRatio(0.6)}>
                    <HangTag price={price} discount={0} was={price} />
                  </Animated.View>
                </View>
              )}
            </View>
            <View style={styles.sheet}>
              <View style={styles.chips}>
                <Chip flat icon="camera" label="Kamera" onPress={() => setCamera("photo")} />
                <Chip flat icon="image" label="Galeri" onPress={photo.pick} />
                {photo.clean !== null && <Chip flat icon="spark" label="Arka plansız" on={photo.clean} onPress={photo.toggle} />}
              </View>

              <Field ref={codeField} label="Barkod" value={form.barcode} onChangeText={takeCode} onFocus={onFocus} placeholder="Yoksa boş bırak" keyboardType="number-pad" maxLength={13}>
                <Button icon="scan" label="Okut" onPress={() => setCamera("barcode")} style={styles.scan} />
              </Field>
              {taken ? (
                <View style={[styles.note, { backgroundColor: "#FFF3B8" }]}>
                  <Text kind="strong" size={15} style={{ flex: 1 }}>
                    Bu barkod listede: {fullName(taken)}
                  </Text>
                  <Chip label="Ürünü aç" onPress={() => router.replace({ pathname: "/product/[id]", params: { id: taken.id } })} />
                </View>
              ) : (
                !!note && (
                  <Animated.View key={note} entering={FadeIn.duration(200)} style={styles.note} accessibilityLiveRegion="polite">
                    <Icon name="info" size={20} weight={2.2} />
                    <Text kind="strong" size={15} style={{ flex: 1 }}>
                      {note}
                    </Text>
                  </Animated.View>
                )
              )}

              <Field
                ref={nameField}
                label="Ürünün adı"
                value={name}
                onChangeText={(text) => {
                  set({ name: text });
                  if (!editing && !barcode) setTyped(`${brand} ${text}`);
                }}
                onFocus={onFocus}
                placeholder="Örn. Yarım yağlı süt 1 L"
                autoCapitalize="sentences"
                autoCorrect={false}
                maxLength={60}
              />
              {!barcode &&
                hits.map((hit) => (
                  <Hit
                    key={hit.barcode}
                    hit={hit}
                    known={findByBarcode(state, hit.barcode)}
                    onPick={() => {
                      fill(hit);
                      priceField.current?.focus();
                    }}
                  />
                ))}
              <Pair>
                <Field ref={priceField} half label="Fiyatı" unit="TL" value={form.price} onChangeText={(text) => set({ price: text })} onFocus={onFocus} placeholder="0" keyboardType="decimal-pad" maxLength={8} />
                <Field half label="Markası" value={brand} onChangeText={(text) => set({ brand: text })} onFocus={onFocus} placeholder="Yoksa boş" autoCapitalize="words" autoCorrect={false} maxLength={24} />
              </Pair>
              <View style={{ gap: 10, paddingTop: 4 }}>
                <Text kind="label">Reyonu</Text>
                <View style={styles.chips}>
                  {CATEGORIES.map((c) => (
                    <Chip key={c} flat label={c} on={c === category} onPress={() => set({ category: c })} />
                  ))}
                </View>
              </View>

              {category && (
                <>
                  <Press onPress={() => setMore(!more)} scale={0.98} accessibilityLabel="Ayrıntılar" accessibilityState={{ expanded: more }} style={styles.more}>
                    <Text kind="label">Ayrıntılar</Text>
                    <Text kind="small" tone={color.muted} style={{ flex: 1, textAlign: "right" }} numberOfLines={1}>
                      {more ? "" : `Raf ömrü ${shelfLife} gün, ${dateType}`}
                    </Text>
                    <View style={more && { transform: [{ rotate: "180deg" }] }}>
                      <Icon name="down" size={20} tone={color.muted} weight={2.4} />
                    </View>
                  </Press>
                  {more && (
                    <>
                      <Pair>
                        <Field half label="Maliyeti" unit="TL" value={cost} onChangeText={setOwn("cost")} onFocus={onFocus} keyboardType="decimal-pad" maxLength={8} />
                        <Field half label="Ağırlığı" unit="g" value={weight} onChangeText={setOwn("weight")} onFocus={onFocus} keyboardType="number-pad" maxLength={6} />
                      </Pair>
                      <Pair>
                        <Field half label="Raf ömrü" unit="gün" value={shelfLife} onChangeText={setOwn("shelfLife")} onFocus={onFocus} keyboardType="number-pad" maxLength={4} />
                        <Field half label="Günlük satış" unit="adet" value={baseRate} onChangeText={setOwn("baseRate")} onFocus={onFocus} keyboardType="decimal-pad" maxLength={5} />
                      </Pair>
                      <Segments value={dateType} onChange={(v) => set({ own: { ...own, dateType: v } })} options={[["SKT", "Son tüketim"], ["TETT", "Tavsiye edilen"]]} />
                      {!editing && (
                        <Text size={15} tone={color.text}>
                          Bunlar benzer ürünlere göre tahmin. Günlük satış, uygulama gerçek satışı öğrenene kadar kullanılır.
                        </Text>
                      )}
                    </>
                  )}
                </>
              )}
            </View>
          </ScrollView>
          <View style={[styles.actions, { paddingBottom: insets.bottom + 14 }]}>
            {missing ? (
              <Button look="soft" label={MISSING[missing]} disabled={missing === "taken" || missing === "photo"} onPress={complete} grow={1} />
            ) : editing ? (
              <Button icon="check" label="Kaydet" onPress={() => save(false)} grow={1} />
            ) : (
              <>
                <Button look="soft" label="Kaydet" onPress={() => save(false)} grow={1} />
                <Button icon="plus" label="Kaydet, stok gir" onPress={() => save(true)} grow={1.6} />
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Screen>
      {photo.engine}
      {camera && (
        <ProductCamera
          mode={camera}
          onReady={photo.prepare}
          onClose={() => setCamera(null)}
          onBarcode={(code) => {
            setCamera(null);
            takeCode(code);
          }}
          onPhoto={(cut) => {
            setCamera(null);
            photo.take(cut);
          }}
        />
      )}
    </View>
  );
}

/** Rehberden gelen öneri. Zaten listede olan ürünün sayfası açılır. */
function Hit({ hit, known, onPick }: { hit: Entry; known?: Product; onPick: () => void }) {
  return (
    <Press onPress={() => (known ? router.replace({ pathname: "/product/[id]", params: { id: known.id } }) : onPick())} scale={0.98} style={styles.hit}>
      <Icon name={known ? "check" : "search"} size={17} tone={color.muted} weight={2.3} />
      <Text kind="strong" size={15} numberOfLines={2} style={{ flex: 1 }}>
        {glueUnits(fullName(hit))}
      </Text>
      {known && (
        <Text kind="small" tone={color.muted}>
          Listede
        </Text>
      )}
    </Press>
  );
}

// Tarayıcıda sayfa kendi kaydığında da klavye kapanıyor, imleç fiyata geçemiyordu.
const DISMISS = Platform.OS === "web" ? "none" : "on-drag";
const RAIL = 62;
const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingBottom: 6 },
  stage: { alignItems: "center", justifyContent: "flex-end", paddingBottom: RAIL },
  empty: { marginBottom: 14, borderRadius: 28, borderWidth: 2.5, borderStyle: "dashed", borderColor: "#9DB1CB", alignItems: "center", justifyContent: "center", gap: 8 },
  busy: { position: "absolute", top: 4, flexDirection: "row", alignItems: "center", gap: 9, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: color.ink, boxShadow: shadow.lifted },
  tag: { position: "absolute", right: 20, bottom: 30, transform: [{ rotate: "-3deg" }] },
  sheet: { flexGrow: 1, marginTop: -22, backgroundColor: color.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  scan: { minHeight: 46, borderRadius: 14, paddingHorizontal: 15, marginRight: 8, boxShadow: "none" },
  note: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 15, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: color.rail },
  hit: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 5, backgroundColor: "#F4F8FC", marginTop: -5 },
  more: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 12, backgroundColor: color.white },
});
