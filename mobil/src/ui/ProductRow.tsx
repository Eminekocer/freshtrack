import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { dateLabel } from "@/data/rules";
import { fullName, type Lot, type Stock } from "@/data/store";
import { Photo } from "./Photo";
import { Press } from "./Press";
import { ShelfTag } from "./PriceTag";
import { Text } from "./Text";
import { color, dateTone, shadow } from "./theme";

const urgency = ({ daysLeft: d, late, expired }: Lot) => (expired ? "tarihi geçti" : late ? "ayrı reyonda" : d === 0 ? "son gün" : d === 1 ? "yarın" : `${d} gün kaldı`);

/** "45 adet, yarın": raftaki adet ve en acil parti. Tarihi geçen varsa önce onun adedi: "12 adet, tarihi geçti" */
export function StockLine({ stock: { lots, qty } }: { stock: Stock }) {
  const next = lots[0], gone = lots.reduce((s, l) => (l.expired ? s + l.qty : s), 0);
  return (
    <Text kind="strong" size={15} tone={color.muted} numberOfLines={2}>
      {!next ? (
        "Rafta yok"
      ) : (
        <>
          {gone || qty} adet,{" "}
          <Text kind="strong" size={15} tone={dateTone(next)}>
            {urgency(next)}
          </Text>
        </>
      )}
    </Text>
  );
}

export const ProductRow = memo(function ProductRow({ stock, onPress }: { stock: Stock; onPress: (stock: Stock) => void }) {
  const { product, lots, qty } = stock, next = lots[0], onSale = lots.find((l) => !l.expired);
  return (
    <Press
      onPress={() => onPress(stock)}
      scale={0.98}
      accessibilityLabel={`${fullName(product)}, ${qty} adet${next ? `, ${dateLabel(next)}` : ""}`}
      style={styles.row}
    >
      <View style={styles.photo}>
        <Photo of={product} size={54} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="label" size={17} numberOfLines={3}>
          {fullName(product)}
        </Text>
        <StockLine stock={stock} />
      </View>
      <ShelfTag price={onSale?.price ?? product.price} discount={onSale?.discount ?? 0} />
    </Press>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 74, borderRadius: 20, paddingVertical: 8, paddingLeft: 10, paddingRight: 12, backgroundColor: color.white, boxShadow: shadow.soft },
  photo: { width: 58, height: 58, borderRadius: 15, backgroundColor: color.rail, alignItems: "center", justifyContent: "center" },
});
