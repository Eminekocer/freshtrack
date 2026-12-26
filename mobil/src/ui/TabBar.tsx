import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { StyleSheet, View } from "react-native";
import { tick } from "@/lib/haptics";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Text } from "./Text";
import { color, MAX_WIDTH } from "./theme";

const ICONS: Record<string, IconName> = { index: "shelf", products: "box", impact: "leaf", more: "menu" };
const TAB_HEIGHT = 58;

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const tabs = state.routes.map((route, i) => {
    const focused = state.index === i, { title } = descriptors[route.key].options;
    return (
      <Press
        key={route.key}
        silent
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={title}
        style={styles.tab}
        onPress={() => {
          tick();
          const e = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        }}
      >
        <Icon name={ICONS[route.name] ?? "menu"} tone={focused ? color.ink : "#66758A"} weight={focused ? 2.4 : 2} />
        <Text kind="strong" size={13} tone={focused ? color.ink : "#66758A"}>
          {title}
        </Text>
      </Press>
    );
  });
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom, height: TAB_HEIGHT + insets.bottom }]}>
      <View style={styles.row}>
        {tabs.slice(0, 2)}
        <Press accessibilityLabel="Barkod okut, stok gir" onPress={() => router.push("/scan")} style={styles.scan} scale={0.92}>
          <Icon name="scan" size={29} tone={color.white} weight={2.2} />
        </Press>
        {tabs.slice(2)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: color.white, boxShadow: "0 -4px 16px rgba(58, 86, 128, 0.10)" },
  row: { flexDirection: "row", width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 4 },
  tab: { flex: 1, height: TAB_HEIGHT, alignItems: "center", justifyContent: "center", gap: 2 },
  scan: {
    width: 62, height: 62, borderRadius: 22, marginTop: -22, marginHorizontal: 6, backgroundColor: color.red, alignItems: "center", justifyContent: "center",
    boxShadow: "0 8px 18px rgba(217, 44, 28, 0.34)",
  },
});
