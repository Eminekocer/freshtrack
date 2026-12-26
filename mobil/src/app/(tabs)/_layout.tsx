import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/ui/TabBar";

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "transparent" } }}>
      <Tabs.Screen name="index" options={{ title: "Raf" }} />
      <Tabs.Screen name="products" options={{ title: "Ürünler" }} />
      <Tabs.Screen name="impact" options={{ title: "Etki" }} />
      <Tabs.Screen name="more" options={{ title: "Diğer" }} />
    </Tabs>
  );
}
