import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { MAX_WIDTH, night, sky } from "./theme";

/** Bütün ekranların zemini. */
export function Screen({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <LinearGradient colors={dark ? night : sky} locations={[0, 0.62, 1]} style={styles.fill}>
      <View style={styles.column}>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center" },
});
