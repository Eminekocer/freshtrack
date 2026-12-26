import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { donatable, donationText, giftUnits, giftWeight } from "@/data/donation";
import { dateLabel } from "@/data/rules";
import { fullName, getPickup, removeAll, saveSetting } from "@/data/store";
import { useStore } from "@/data/use";
import { weight } from "@/lib/format";
import { success, warn } from "@/lib/haptics";
import { shareText } from "@/lib/share";
import { Button } from "@/ui/Button";
import { Card, LinkRow } from "@/ui/Card";
import { Crate } from "@/ui/Crate";
import { Field } from "@/ui/Field";
import { IconButton } from "@/ui/IconButton";
import { MiniStepper } from "@/ui/MiniStepper";
import { Photo } from "@/ui/Photo";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { toast, toastUndo } from "@/ui/toast";
import { color, dateTone } from "@/ui/theme";

const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("gıda bankası")}`;

/** Bağışa ayrılacaklar: uygulama kalacak adedi önerir, liste gıda bankasına gönderilir, teslim edilince kaydedilir. */
export default function Donate() {
  const state = useStore(), insets = useSafeAreaInsets(), rows = donatable(state);
  const [edits, setEdits] = useState<Record<number, number>>({}), [pickup, setPickup] = useState(getPickup);
  const chosen = rows.map(({ lot, expected }) => ({ lot, product: lot.product, expiry: lot.expiry, qty: Math.min(edits[lot.id] ?? expected, lot.qty) })), gifts = chosen.filter((g) => g.qty > 0);
  const units = giftUnits(gifts), close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const send = () =>
    shareText(donationText(gifts, state.today, pickup)).then(
      (result) => result === "copied" && toast("Liste kopyalandı", "send"),
      (e) => {
        console.warn("Liste gönderilemedi:", e);
        warn();
        toast("Liste gönderilemedi, yeniden dene", "send");
      },
    );
  const deliver = () => {
    const moves = removeAll(gifts, "donate");
    success();
    toastUndo(`${units} adet bağış kaydedildi`, "heart", moves);
    close();
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 20, gap: 14 }}>
          <View style={styles.head}>
            <IconButton icon="back" label="Geri" onPress={close} />
            <Text kind="title" accessibilityRole="header">
              Bağış listesi
            </Text>
          </View>
          <Crate
            products={[...new Map(gifts.map((g) => [g.product.id, g.product])).values()]}
            title={units ? `${units} adet, ${weight(giftWeight(gifts))}` : "Koli boş"}
            note={units ? "Satılamadan kalması beklenen" : rows.length ? "Aşağıdan ürün ekleyebilirsin" : "Son iki gününe giren ürün yok"}
          />
          {rows.length > 0 && (
            <Card style={styles.card}>
              {chosen.map(({ lot, product, qty }, i) => (
                <View key={lot.id} style={[styles.row, i > 0 && styles.line, !qty && { opacity: 0.6 }]}>
                  <Photo of={product} size={50} />
                  <View style={{ flex: 1 }}>
                    <Text kind="label">{fullName(product)}</Text>
                    <Text kind="small" tone={dateTone(lot)}>
                      {dateLabel(lot)}
                    </Text>
                  </View>
                  <MiniStepper label={fullName(product)} value={qty} max={lot.qty} note={`rafta ${lot.qty}`} onChange={(v) => setEdits((all) => ({ ...all, [lot.id]: v }))} />
                </View>
              ))}
            </Card>
          )}
          <Card style={{ marginHorizontal: 16 }}>
            <Field
              label="Teslim yeri ve saati"
              value={pickup}
              onChangeText={(text) => {
                setPickup(text);
                saveSetting("pickup", text);
              }}
              placeholder="Örn. arka kapı, 21.00'e kadar"
              maxLength={80}
            />
            <LinkRow icon="pin" label="Yakındaki gıda bankaları" onPress={() => Linking.openURL(MAP).catch(() => toast("Harita açılamadı", "pin"))} />
          </Card>
          <Text kind="small" center tone={color.muted} style={{ paddingHorizontal: 28 }}>
            Son tüketim tarihi geçen ürün bağışlanamaz, bu listeye girmez.
          </Text>
        </ScrollView>
        <View style={[styles.actions, { paddingBottom: insets.bottom + 14 }]}>
          <Button look="soft" icon="send" label="Gönder" disabled={!units} onPress={send} grow={1} />
          <Button icon="heart" label="Teslim edildi" disabled={!units} onPress={deliver} grow={1.4} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16 },
  card: { marginHorizontal: 16, paddingVertical: 6, gap: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingVertical: 8 },
  line: { borderTopWidth: 1, borderTopColor: color.hairline },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 12, backgroundColor: color.white, boxShadow: "0 -4px 16px rgba(58, 86, 128, 0.10)" },
});
