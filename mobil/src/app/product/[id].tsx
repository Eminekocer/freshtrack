import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Extrapolation, FadeInDown, FadeOutDown, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pricingWindow } from "@/ai/pricing";
import { orderable, ORDER_DAYS, planOrder } from "@/data/orders";
import { dateLabel, lateDays } from "@/data/rules";
import { decide, deleteProduct, fullName, getSetting, productHistory, recount, redate, remove, salesByDay, undoMoves, type HistoryRow, type Lot, type Missing, type Stock } from "@/data/store";
import { useStore } from "@/data/use";
import { dayFull, dayLong, dayMonth, dayMonthShort } from "@/lib/date";
import { discounted, money, number } from "@/lib/format";
import { success, tick } from "@/lib/haptics";
import { Barcode } from "@/ui/Barcode";
import { Bars } from "@/ui/Bars";
import { Button } from "@/ui/Button";
import { Calendar } from "@/ui/Calendar";
import { Confirm, type Question } from "@/ui/Confirm";
import { DiscountSlider } from "@/ui/DiscountSlider";
import { Icon, type IconName } from "@/ui/Icon";
import { IconButton } from "@/ui/IconButton";
import { Photo } from "@/ui/Photo";
import { Press } from "@/ui/Press";
import { HangTag } from "@/ui/PriceTag";
import { Screen } from "@/ui/Screen";
import { Segments } from "@/ui/Segments";
import { Sheet } from "@/ui/Sheet";
import { Rail } from "@/ui/Shelf";
import { Stepper } from "@/ui/Stepper";
import { Text } from "@/ui/Text";
import { toast, toastUndo } from "@/ui/toast";
import { UnitGrid } from "@/ui/UnitGrid";
import { color, dateTone, shadow } from "@/ui/theme";

/** Seçilen oranın ne getireceğini tek cümlede anlatır. */
function explain({ advice, daysLeft, sellDays, late, expired, ahead, product }: Lot, discount: number) {
  if (expired) return lateDays(product) ? "Ayrı reyonda kalabileceği süre de doldu. Artık satma ve bağışlama, raftan kaldır." : "Tarihi geçti. Satılamaz ve bağışlanamaz, raftan kaldır.";
  const none = Math.round(advice.curve[0].waste), at = advice.curve[discount / 10];
  const queue = ahead ? ` Önce tarihi daha yakın olan ${ahead} adet satılacak.` : "";
  if (!discount) {
    if (none) return `Bu hızla ${late ? "kaldırılacağı güne kadar" : sellDays ? "tarihine kadar" : "bugün"} ${none} adet satılamaz.${queue}`;
    const early = pricingWindow(product.shelfLife);
    return !late && daysLeft > early ? `Tarihine ${daysLeft} gün var, indirim için erken. Öneriler son ${early} günde başlar.` : "Bu hızla hepsi satılır, indirime gerek yok.";
  }
  if (!none) return "İndirimsiz de hepsi satılıyor. Bu indirim yalnızca ciroyu düşürür.";
  const speed = at.demand / advice.curve[0].demand;
  return `İndirimsiz bırakırsan ${none} adet kalıyor. %${discount} indirimde satış yaklaşık ${number(speed, 1)} katına çıkıyor.${queue}`;
}

export default function ProductScreen() {
  const { id, lot: lotId } = useLocalSearchParams<{ id: string; lot?: string }>();
  const state = useStore(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const stock = state.stock.find((s) => s.product.id === Number(id));
  const [picked, setPicked] = useState(Number(lotId) || 0);
  const [draft, setDraft] = useState<{ lot: number; value: number } | null>(null);
  const [sheet, setSheet] = useState<SheetKind | "date" | null>(null), [ask, setAsk] = useState<Question | null>(null);
  const stage = Math.max(230, Math.min(330, height * 0.36)), scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(scroll.get(), [stage - 40, stage + 10], [0, 1], Extrapolation.CLAMP) }));
  if (!stock) return <Screen>{null}</Screen>;

  const { product, lots } = stock, lot = lots.find((l) => l.id === picked) ?? lots[0];
  const start = lot ? (lot.pending ? lot.advice.suggested : lot.discount) : 0;
  const value = lot && draft?.lot === lot.id ? draft.value : start;
  const apply = () => {
    if (!lot) return;
    decide(lot, value);
    success();
    toast(value ? `Etiket ${money(discounted(product.price, value))} oldu` : "İndirim kaldırıldı");
  };
  const erase = () => {
    router.back();
    // Sayfa kapanırken içi boşalmasın diye ürün bir an sonra silinir.
    setTimeout(() => {
      deleteProduct(product.id);
      toast(`${fullName(product)} silindi`, "trash");
    }, 350);
  };

  const askErase = () =>
    setAsk({
      title: "Ürün silinsin mi?", yes: "Sil", icon: "trash", onYes: erase,
      text: `${stock.qty ? `Raftaki ${stock.qty} adet ve ürünün bütün geçmişi` : "Ürünün bütün geçmişi"} de silinir. Bu geri alınamaz.`,
    });
  const askUndo = (row: HistoryRow) =>
    setAsk({
      title: "Bu kayıt geri alınsın mı?", yes: "Geri al", icon: "undo",
      text: `${row.day === state.today ? "Bugün" : dayMonth(row.day)}: ${moveText(row)}. Kayıt silinir, raftaki adet önceki hâline döner.`,
      onYes: () => toast(undoMoves([row.id]) ? "Kayıt geri alındı" : "Geri alınamadı", "undo"),
    });

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <View style={[styles.hero, { height: stage + insets.top }]}>
            <Rail height={74} />
            <Animated.View entering={ZoomIn.springify().duration(450).dampingRatio(0.7)}>
              <Photo of={product} size={stage - 86} />
            </Animated.View>
            {!lot?.expired && (
              <View style={styles.tag}>
                <HangTag price={discounted(product.price, value)} discount={value} was={product.price} />
              </View>
            )}
          </View>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 84 }]}>
            <View>
              {!!product.brand && (
                <Text kind="label" tone={color.muted}>
                  {product.brand}
                </Text>
              )}
              <Text kind="heading" size={32} accessibilityRole="header">
                {product.name}
              </Text>
              <Text kind="strong" tone={lot ? dateTone(lot) : color.muted}>
                {lot ? `${dateLabel(lot)}${lot.daysLeft > 1 ? " kaldı" : ""}, ${lots.length > 1 ? "bu partide" : "rafta"} ${lot.qty} adet` : "Rafta yok"}
              </Text>
            </View>

            {lots.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lotsRow} contentContainerStyle={styles.lots}>
                {lots.map((l) => (
                  <Press
                    key={l.id}
                    silent
                    onPress={() => {
                      tick();
                      setPicked(l.id);
                    }}
                    accessibilityState={{ selected: l === lot }}
                    accessibilityLabel={`${dayMonth(l.expiry)} tarihli parti, ${l.qty} adet`}
                    style={[styles.lot, l === lot && { backgroundColor: color.ink }]}
                  >
                    <Text kind="label" tone={l === lot ? color.white : color.ink}>
                      {dayMonthShort(l.expiry)}
                    </Text>
                    <Text kind="small" tone={l === lot ? "#C9D5E4" : color.muted}>
                      {l.qty} adet{l.discount ? `, %${l.discount}` : ""}
                    </Text>
                  </Press>
                ))}
              </ScrollView>
            )}

            {lot?.late && (
              <View style={styles.notice}>
                <Icon name="info" size={21} weight={2.2} />
                <Text size={15} style={{ flex: 1 }}>
                  Paketi sağlam, kokusu ve görüntüsü iyiyse ayrı reyonda satabilir ya da bağışlayabilirsin. Müşteriye tarihini söyle, {lot.sellDays ? `en geç ${dayMonth(state.today + lot.sellDays)} günü` : "bugün kapanışta"} kaldır.
                </Text>
              </View>
            )}
            {lot && !lot.expired && (
              <>
                <UnitGrid qty={lot.qty} waste={lot.advice.curve[value / 10].waste} />
                <DiscountSlider value={value} hint={lot.pending ? lot.advice.suggested : undefined} onChange={(v) => setDraft({ lot: lot.id, value: v })} />
              </>
            )}
            {lot && (
              <View style={{ gap: 6 }}>
                {lot.pending && value === lot.advice.suggested && (
                  <View style={styles.badge}>
                    <Icon name="spark" size={16} weight={2.2} />
                    <Text kind="label" size={14}>
                      Önerilen oran
                    </Text>
                  </View>
                )}
                <Text tone={color.text}>{explain(lot, value)}</Text>
                {lot.sellDays === 0 && lot.advice.donate > 0 && value === lot.advice.suggested && (
                  <Text tone={color.text}>Yine de {lot.advice.donate} adet kalabilir. Kapanışta bağışa ayır.</Text>
                )}
              </View>
            )}

            <View style={styles.actions}>
              <Action icon="plus" label="Stok gir" onPress={() => router.push({ pathname: "/scan", params: { product: product.id } })} />
              {lot && <Action icon="count" label="Say" onPress={() => setSheet("count")} />}
              {lot && !lot.expired && <Action icon="heart" label="Bağışla" onPress={() => setSheet("donate")} />}
              {lot && <Action icon="trash" label="Çöpe ayır" onPress={() => setSheet("waste")} />}
            </View>

            <Facts stock={stock} lot={lot} onDate={() => setSheet("date")} />
            <Sales productId={product.id} />
            <History productId={product.id} onUndo={askUndo} />
            <View style={{ alignItems: "center", paddingTop: 6 }}>
              <Barcode code={product.barcode} />
            </View>
            <Press onPress={askErase} style={styles.erase}>
              <Icon name="trash" size={19} tone={color.red} weight={2.2} />
              <Text kind="label" tone={color.red}>
                Ürünü sil
              </Text>
            </Press>
          </View>
        </Animated.ScrollView>

        <Animated.View style={[styles.bar, { height: insets.top + 62, paddingTop: insets.top }, bar]} pointerEvents="none">
          <Text kind="heading" size={24} numberOfLines={1}>
            {fullName(product)}
          </Text>
        </Animated.View>
        <IconButton icon="back" label="Geri" onPress={() => router.back()} style={[styles.corner, { left: 18, top: insets.top + 10 }]} />
        <IconButton icon="pencil" label="Ürünü düzenle" onPress={() => router.push({ pathname: "/add", params: { id: product.id } })} style={[styles.corner, { right: 18, top: insets.top + 10 }]} />
        {lot && !lot.expired && value !== lot.discount && (
          <Animated.View entering={FadeInDown.springify().duration(420)} exiting={FadeOutDown.duration(160)} style={[styles.cta, { bottom: insets.bottom + 16 }]}>
            <Button label={value ? `%${value} indirimi uygula` : "İndirimi kaldır"} onPress={apply} />
          </Animated.View>
        )}
      </Screen>
      {lot && <LotSheet key={`${lot.id}-${lot.qty}`} lot={lot} kind={sheet === "date" ? null : sheet} own={state.mode === "own"} onClose={() => setSheet(null)} />}
      {lot && <DateSheet key={`${lot.id}-${lot.expiry}`} lot={lot} lots={lots} today={state.today} open={sheet === "date"} onClose={() => setSheet(null)} onMoved={setPicked} />}
      <Confirm inline ask={ask} onClose={() => setAsk(null)} />
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={styles.action}>
      <Icon name={icon} size={24} weight={2.2} />
      <Text kind="strong" size={14} numberOfLines={1}>
        {label}
      </Text>
    </Press>
  );
}

type SheetKind = "count" | "donate" | "waste";
function LotSheet({ lot, kind, own, onClose }: { lot: Lot; kind: SheetKind | null; own: boolean; onClose: () => void }) {
  const [qty, setQty] = useState(lot.qty);
  const [missing, setMissing] = useState<Missing>("sale");
  // Pencere kapanırken içerik değişmesin.
  const [shown, setShown] = useState(kind);
  if (kind && kind !== shown) {
    setShown(kind);
    setQty(lot.qty);
  }
  const less = lot.qty - qty;
  const save = () => {
    success();
    onClose();
    const move = shown === "count" ? recount(lot, qty, missing) : remove(lot, shown!, qty);
    if (!move) return;
    if (shown === "count") toastUndo(less ? `Raf ${qty} adet olarak kaydedildi` : "Sayım kaydedildi, satış yok", "count", [move]);
    else toastUndo(shown === "donate" ? `${qty} adet bağışa ayrıldı` : `${qty} adet fire yazıldı`, shown === "donate" ? "heart" : "trash", [move]);
  };
  const title = { count: "Rafta kaç tane var?", donate: "Kaç tanesi bağışlanacak?", waste: "Kaç tanesi çöpe gidecek?" }[shown ?? "count"];
  return (
    <Sheet inline open={!!kind} onClose={onClose} title={title}>
      <View style={{ gap: 18 }}>
        <Stepper label="Adet" value={qty} min={shown === "count" ? 0 : 1} max={shown === "count" ? 9999 : lot.qty} onChange={setQty} />
        {shown === "count" && less > 0 && (
          <View style={{ gap: 8 }}>
            <Text kind="strong" tone={color.text}>
              Kayıtta {lot.qty} görünüyor. Eksik {less} adet ne oldu?
            </Text>
            <Segments value={missing} onChange={setMissing} options={[["sale", "Satıldı"], ["waste", "Bozuldu"], ["error", "Hiç yoktu"]]} />
          </View>
        )}
        {shown === "count" && !less && own && (
          <Text center tone={color.text}>
            {lot.unseen ? `Son sayım ${lot.unseen === 1 ? "dün" : `${lot.unseen} gün önce`}. Adet değişmediyse de kaydet, uygulama satılmadığını öğrensin.` : "Bu adet bugün yazıldı."}
          </Text>
        )}
        <Button label={shown === "donate" ? "Bağışa ayır" : shown === "waste" ? "Fire yaz" : less || !own ? "Kaydet" : "Değişmedi, kaydet"} disabled={shown === "count" && !less && !(own && lot.unseen)} onPress={save} />
      </View>
    </Sheet>
  );
}

/** Yanlış girilen tarihi değiştirir. */
function DateSheet({ lot, lots, today, open, onClose, onMoved }: { lot: Lot; lots: Lot[]; today: number; open: boolean; onClose: () => void; onMoved: (lot: number) => void }) {
  const [day, setDay] = useState(lot.expiry), twin = lots.find((l) => l.expiry === day && l !== lot);
  const save = () => {
    success();
    onClose();
    onMoved(redate(lot, day));
    toast(`Tarih ${dayFull(day)} oldu`, "calendar");
  };
  return (
    <Sheet inline open={open} onClose={onClose} title="Paketteki tarih">
      <View style={{ gap: 14 }}>
        <Calendar value={day} today={today} from={Math.min(lot.expiry, today - 31)} onChange={setDay} />
        {twin && (
          <Text center tone={color.text}>
            Rafta bu tarihli {twin.qty} adet daha var, birleşecek.
          </Text>
        )}
        <Button label={day === lot.expiry ? "Doğru tarihi seç" : `${dayFull(day)}, kaydet`} disabled={day === lot.expiry} onPress={save} />
      </View>
    </Sheet>
  );
}

type Fact = { label: string; value: string; onPress?: () => void; icon?: IconName };
function Facts({ stock, lot, onDate }: { stock: Stock; lot?: Lot; onDate: () => void }) {
  const state = useStore(), { product, rate } = stock;
  // Ayrı reyondaki mal kendi yavaş hızıyla biter.
  const [left, speed] = lot?.late ? [lot.qty, lot.advice.curve[lot.discount / 10].demand / (lot.sellDays + 1)] : [stock.qty - stock.late, rate], days = speed ? left / speed : 0;
  const order = orderable(state).includes(stock) ? planOrder(state, stock, getSetting("orderDays") || ORDER_DAYS).qty : null;
  const rows: Fact[] = [
    { label: "Günlük satış", value: `${number(rate, rate < 10 ? 1 : 0)} adet` },
    { label: "Stok biter", value: left ? (days < 1 ? "Bugün" : `${number(days, days < 10 ? 1 : 0)} gün sonra`) : "Stok yok" },
    ...(lot
      ? [
          { label: product.dateType === "SKT" ? "Son tüketim" : "Tavsiye edilen", value: dayLong(lot.expiry), onPress: onDate, icon: "pencil" as const },
          { label: "Rafa girdi", value: dayMonth(lot.received) },
        ]
      : []),
    ...(order === null ? [] : [{ label: "Yarına sipariş", value: order ? `${order} adet` : "Gerekmez", onPress: () => router.push("/order"), icon: "right" as const }]),
    ...(lot && state.mode === "own" ? [{ label: "Son sayım", value: lot.unseen ? (lot.unseen === 1 ? "Dün" : `${lot.unseen} gün önce`) : "Bugün" }] : []),
    { label: "Fiyat", value: money(product.price) },
    { label: "Maliyet", value: money(product.cost) },
    { label: "Reyon", value: product.category },
    { label: "Raf ömrü", value: `${product.shelfLife} gün` },
  ];
  return (
    <View style={styles.facts}>
      {rows.map(({ label, value, onPress, icon }) => {
        const text = (
          <>
            <Text kind="small" tone={color.muted}>
              {label}
            </Text>
            <View style={styles.value}>
              <Text kind="label" size={17} numberOfLines={2} style={{ flexShrink: 1 }}>
                {value}
              </Text>
              {icon && <Icon name={icon} size={16} tone={color.muted} weight={2.4} />}
            </View>
          </>
        );
        if (!onPress) return <View key={label} style={styles.fact}>{text}</View>;
        return (
          <Press key={label} onPress={onPress} hitSlop={6} accessibilityLabel={`${label}, ${value}${icon === "pencil" ? ", değiştir" : ""}`} style={styles.fact}>
            {text}
          </Press>
        );
      })}
    </View>
  );
}

function Sales({ productId }: { productId: number }) {
  const state = useStore(), days = salesByDay(state, productId, 14);
  if (!days.some((d) => d.qty)) return null;
  return (
    <Bars
      title="Son 14 günün satışı"
      bars={days.map((d, i) => ({ key: d.day, value: d.qty, axis: i === 0 || i === 7 ? dayMonthShort(d.day) : i === 13 ? "Dün" : undefined }))}
      describe={(b) => `${b.key === state.today - 1 ? "Dün" : dayMonth(b.key)}, ${number(b.value, b.value % 1 ? 1 : 0)} adet`}
    />
  );
}

const MOVE: Record<HistoryRow["kind"], [IconName, string]> = {
  in: ["plus", "rafa girdi"], sale: ["check", "satıldı"], waste: ["trash", "çöpe gitti"], donate: ["heart", "bağışlandı"], count: ["count", "sayımda fazla çıktı"],
};
/** "28 adet satıldı, 7 günde" */
function moveText({ kind, qty, discount, day, since }: HistoryRow) {
  if (kind === "sale" && !qty) return "Sayıldı, satış yok";
  if (kind === "count" && qty < 0) return `${-qty} adet kayıttan silindi`;
  const days = since === null ? 1 : day - since;
  return `${qty} adet ${MOVE[kind][1]}${kind === "sale" && discount ? ` (%${discount})` : ""}${kind === "sale" && days > 1 ? `, ${days} günde` : ""}`;
}
function History({ productId, onUndo }: { productId: number; onUndo: (row: HistoryRow) => void }) {
  const state = useStore(), rows = productHistory(state, productId, 8);
  if (!rows.length) return null;
  return (
    <View>
      <Text kind="label" style={{ marginBottom: 4 }}>
        Son hareketler
      </Text>
      {rows.map((r) => (
        <View key={r.id} style={styles.move}>
          <Icon name={MOVE[r.kind][0]} size={18} tone={r.kind === "waste" ? color.red : color.muted} weight={2.3} />
          <Text kind="strong" size={15} style={{ flex: 1 }}>
            {moveText(r)}
          </Text>
          <Text kind="small" tone={color.muted}>
            {r.day === state.today ? "Bugün" : dayMonthShort(r.day)}
          </Text>
          {!!r.canUndo && (
            <Press onPress={() => onUndo(r)} hitSlop={6} accessibilityLabel={`${moveText(r)}, geri al`} style={styles.undo}>
              <Icon name="undo" size={17} weight={2.4} />
            </Press>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", justifyContent: "flex-end", paddingBottom: 74 },
  tag: { position: "absolute", right: 20, bottom: 36, transform: [{ rotate: "-3deg" }] },
  bar: { position: "absolute", left: 0, right: 0, top: 0, justifyContent: "center", paddingHorizontal: 76, backgroundColor: color.white, boxShadow: shadow.soft },
  corner: { position: "absolute" },
  notice: { flexDirection: "row", gap: 10, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: "#FFF3B8" },
  undo: { width: 34, height: 32, borderRadius: 11, backgroundColor: color.rail, alignItems: "center", justifyContent: "center" },
  erase: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 7, minHeight: 46, paddingHorizontal: 16 },
  sheet: { marginTop: -24, backgroundColor: color.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 22, flexGrow: 1, gap: 20 },
  lotsRow: { marginHorizontal: -22 },
  lots: { paddingHorizontal: 22, gap: 8 },
  lot: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: color.rail },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: color.yellow, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 3 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, minHeight: 70, borderRadius: 18, backgroundColor: color.rail, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 2 },
  facts: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  fact: { width: "50%", paddingRight: 10 },
  value: { flexDirection: "row", alignItems: "center", gap: 6 },
  move: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, borderBottomWidth: 1, borderBottomColor: color.hairline },
  cta: { position: "absolute", left: 20, right: 20 },
});
