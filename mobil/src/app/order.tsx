import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { explainOrder, orderable, ORDER_DAYS, orderText, planOrder } from "@/data/orders";
import { CATEGORIES } from "@/data/market";
import { deliveriesPerDay, fullName, getSetting, saveOrder, saveSetting, type State, type Stock } from "@/data/store";
import { useStore } from "@/data/use";
import { dayLong, weekday } from "@/lib/date";
import { money, number } from "@/lib/format";
import { success, warn } from "@/lib/haptics";
import { shareText } from "@/lib/share";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { IconButton } from "@/ui/IconButton";
import { OrderBars } from "@/ui/OrderBars";
import { Photo } from "@/ui/Photo";
import { OrderTag } from "@/ui/PriceTag";
import { Screen } from "@/ui/Screen";
import { Segments } from "@/ui/Segments";
import { Sheet } from "@/ui/Sheet";
import { Shelf, ShelfItem } from "@/ui/Shelf";
import { Stepper } from "@/ui/Stepper";
import { Text } from "@/ui/Text";
import { toast } from "@/ui/toast";
import { color } from "@/ui/theme";

const COVER = [["1", "1 gün"], ["2", "2 gün"], ["3", "3 gün"], ["7", "1 hafta"]] as const;
type Row = { stock: Stock; plan: ReturnType<typeof planOrder>; qty: number };

/** Bir rafta en az bu kadar ürün dursun; az ürünü olan reyonlar aynı rafı paylaşır. */
const SHARE = 4;
function shelvesOf(rows: Row[]) {
  const shelves: { name: string; rows: Row[] }[] = [];
  for (const name of CATEGORIES) {
    const own = rows.filter((r) => r.stock.product.category === name).sort((a, b) => b.qty - a.qty), last = shelves.at(-1);
    if (!own.length) continue;
    if (last && last.rows.length < SHARE) Object.assign(last, { name: `${last.name}, ${name}`, rows: [...last.rows, ...own] });
    else shelves.push({ name, rows: own });
  }
  return shelves;
}

/** Onaylanmış sipariş, elle değiştirilmiş adetler gibi açılır. */
const approved = (s: State) => new Map(s.order ? orderable(s).map((p) => [p.product.id, s.order!.get(p.product.id) ?? 0]) : []);

/** Yarın sabah gelecek mal: uygulama adetleri önerir, kullanıcı değiştirir ve onaylar. */
export default function OrderScreen() {
  const state = useStore(), insets = useSafeAreaInsets(), demo = state.mode === "demo", tomorrow = state.today + 1;
  const [days, setDays] = useState(() => getSetting("orderDays") || ORDER_DAYS);
  const [edits, setEdits] = useState<ReadonlyMap<number, number>>(() => approved(state));
  const [all, setAll] = useState(false), [open, setOpen] = useState<number | null>(null);

  const rows: Row[] = orderable(state).map((stock) => {
    const plan = planOrder(state, stock, days);
    return { stock, plan, qty: edits.get(stock.product.id) ?? plan.qty };
  });
  const wanted = rows.filter((r) => r.qty > 0), units = wanted.reduce((s, r) => s + r.qty, 0), idle = rows.length - wanted.length;
  const cost = wanted.reduce((s, r) => s + r.qty * r.stock.product.cost, 0);
  const saved = !!state.order && wanted.length === state.order.size && wanted.every((r) => state.order!.get(r.stock.product.id) === r.qty);

  const cover = (d: number) => {
    setDays(d);
    setEdits(new Map()); // Yeni süreyle hepsi baştan hesaplanır.
    saveSetting("orderDays", d);
  };
  const approve = () => {
    saveOrder(new Map(wanted.map((r) => [r.stock.product.id, r.qty])));
    success();
  };
  const cancel = () => {
    saveOrder(null);
    setEdits(new Map());
  };
  const send = () =>
    shareText(orderText(wanted.map((r) => ({ product: r.stock.product, qty: r.qty })), tomorrow)).then(
      (result) => result === "copied" && toast("Liste kopyalandı", "send"),
      (e) => {
        console.warn("Liste gönderilemedi:", e);
        warn();
        toast("Liste gönderilemedi, yeniden dene", "send");
      },
    );

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 24 }}>
          <View style={styles.head}>
            <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
            <View style={{ flex: 1 }}>
              <Text kind="title" accessibilityRole="header">
                Yarının siparişi
              </Text>
              <Text kind="strong" size={15} tone={color.muted}>
                {dayLong(tomorrow)} sabahı gelecek
              </Text>
            </View>
          </View>
          <View style={styles.cover}>
            <Text kind="label">Kaç gün yetsin?</Text>
            <Segments value={String(days) as (typeof COVER)[number][0]} options={COVER} onChange={(v) => cover(Number(v))} />
          </View>
          {shelvesOf(all ? rows : wanted).map((s) => (
            <Shelf
              key={s.name}
              title={s.name}
              items={s.rows}
              keyOf={(r) => r.stock.product.id}
              render={({ stock: { product, qty: have }, qty }) => (
                <ShelfItem
                  product={product}
                  count={have}
                  loose={!saved && qty > 0}
                  tag={<OrderTag qty={qty} />}
                  label={`${fullName(product)}, rafta ${have} adet, ${qty ? `sipariş ${qty} adet` : "sipariş gerekmiyor"}`}
                  onPress={() => setOpen(product.id)}
                />
              )}
            />
          ))}
          <View style={styles.foot}>
            {!rows.length ? (
              <Text center tone={color.text}>
                Rafa ürün girdikçe siparişi burada hesaplanır.
              </Text>
            ) : (
              <>
                {idle > 0 && <Chip label={all ? "Yalnızca sipariş edilecekleri göster" : `${idle} ürün için sipariş gerekmiyor`} icon={all ? "check" : "plus"} onPress={() => setAll(!all)} />}
                <Text kind="small" center tone={color.muted} style={{ paddingHorizontal: 24 }}>
                  Siyah sayı rafta olan, sarı etiket sipariş edilecek adet. {demo ? "Onaylamazsan market eski alışkanlığıyla sipariş verir." : "Ürüne dokununca nedenini görürsün."}
                </Text>
              </>
            )}
          </View>
        </ScrollView>
        {rows.length > 0 && (
          <View style={[styles.bar, { paddingBottom: insets.bottom + 14 }]}>
            <Text kind="strong" size={15} center tone={color.text}>
              {saved
                ? `Onaylandı. ${demo ? `Yarın sabah ${number(units)} adet gelecek` : "Mal gelince adetler hazır olacak"}`
                : units ? `${wanted.length} üründen ${number(units)} adet, maliyeti yaklaşık ${money(Math.round(cost))}` : "Raftaki mal yeterli"}
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {saved ? (
                <>
                  <Button look="soft" label="İptal et" onPress={cancel} grow={1} />
                  <Button icon="send" label="Listeyi gönder" onPress={send} grow={1.5} />
                </>
              ) : (
                <Button icon="check" label={state.order ? "Değişikliği onayla" : "Siparişi onayla"} disabled={!units} onPress={approve} grow={1} />
              )}
            </View>
          </View>
        )}
      </Screen>
      <OrderSheet row={rows.find((r) => r.stock.product.id === open)} asked={days} state={state} onClose={() => setOpen(null)} onChange={(id, qty) => setEdits((e) => new Map(e).set(id, qty))} />
    </View>
  );
}

/** Bir ürünün siparişi: nedeni, günlere dağılımı ve adedi. */
function OrderSheet({ row, asked, state, onClose, onChange }: { row?: Row; asked: number; state: State; onClose: () => void; onChange: (id: number, qty: number) => void }) {
  // Pencere kapanırken içi boşalmasın.
  const [shown, setShown] = useState(row);
  if (row && row !== shown) setShown(row);
  if (!shown) return null;
  const { stock: { product, rate }, plan, qty } = row ?? shown, arrived = deliveriesPerDay(state).get(product.id);
  return (
    <Sheet inline open={!!row} onClose={onClose}>
      <View style={{ gap: 16, flexShrink: 1 }}>
        {/* Alçak ekranda bu bölüm kayar, adet ve düğme hep görünür. */}
        <ScrollView style={styles.reason} contentContainerStyle={{ gap: 16 }} showsVerticalScrollIndicator={false}>
          <View style={styles.product}>
            <Photo of={product} size={74} />
            <View style={{ flex: 1 }}>
              <Text kind="heading" size={25} numberOfLines={2}>
                {fullName(product)}
              </Text>
              <Text kind="small" tone={color.muted}>
                {arrived ? `Son 4 haftada günde ${number(arrived, 1)} adet geldi, ` : ""}indirimsiz günde {number(rate, 1)} adet satılıyor
              </Text>
            </View>
          </View>
          <OrderBars plan={plan.plan} first={weekday(state.today + 1)} />
          <Text tone={color.text}>
            {explainOrder(plan, asked)}
            {state.incoming.has(product.id) ? ` Yoldaki ${state.incoming.get(product.id)} adet hesaba katıldı.` : ""}
          </Text>
        </ScrollView>
        <Stepper label="Sipariş adedi" value={qty} onChange={(v) => onChange(product.id, v)} />
        <Button label={qty === plan.qty ? "Tamam" : `Tamam, öneri ${plan.qty} idi`} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 14, paddingHorizontal: 16 },
  cover: { marginHorizontal: 16, marginTop: 16, marginBottom: 6, gap: 8 },
  foot: { alignItems: "center", gap: 14, paddingTop: 22, paddingHorizontal: 16 },
  bar: { gap: 9, paddingHorizontal: 18, paddingTop: 11, backgroundColor: color.white, boxShadow: "0 -4px 16px rgba(58, 86, 128, 0.10)" },
  reason: { flexGrow: 0, flexShrink: 1 },
  product: { flexDirection: "row", alignItems: "center", gap: 14 },
});
