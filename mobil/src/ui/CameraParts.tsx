import type { useCameraPermissions } from "expo-camera";
import { Linking, StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Panel } from "./ScanPanels";
import { Text } from "./Text";
import { color } from "./theme";

/** Kameranın üstündeki yuvarlak düğme. */
export function RoundButton({ icon, label, on, onPress }: { icon: IconName; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: !!on }} hitSlop={6} style={[styles.round, on && { backgroundColor: color.yellow }]}>
      <Icon name={icon} size={22} weight={2.5} tone={on ? color.ink : color.white} />
    </Press>
  );
}

export function Shutter({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Press silent scale={0.88} accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[styles.shutter, disabled && { opacity: 0.4 }]}>
      <View style={styles.button} />
    </Press>
  );
}

type NoCameraProps = {
  permission: NonNullable<ReturnType<typeof useCameraPermissions>[0]>;
  ask: () => void;
  /** Kameranın ne işe yarayacağı. */
  why: string;
  /** Kamerasız devam etmenin yolu. */
  instead: { label: string; onPress: () => void };
};

/** Kamera izni yokken ya da kamera açılamayınca alttan gelen sayfa. */
export function NoCamera({ permission, ask, why, instead }: NoCameraProps) {
  return (
    <Panel>
      <View style={{ gap: 10, paddingTop: 26, paddingBottom: 20 }}>
        <Icon name="camera" size={36} />
        <Text kind="heading">{permission.granted ? "Kamera açılamadı" : "Kamera izni gerekiyor"}</Text>
        <Text tone={color.text}>{permission.granted ? "Başka bir uygulama kamerayı kullanıyor olabilir. Kamerasız da devam edebilirsin." : why}</Text>
      </View>
      <View style={{ gap: 10 }}>
        {!permission.granted && <Button label={permission.canAskAgain ? "İzin ver" : "Ayarları aç"} onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())} />}
        <Button look={permission.granted ? "dark" : "soft"} {...instead} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  round: { width: 46, height: 46, borderRadius: 16, backgroundColor: "rgba(255, 255, 255, 0.18)", alignItems: "center", justifyContent: "center" },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 5, borderColor: color.white, alignItems: "center", justifyContent: "center" },
  button: { width: 60, height: 60, borderRadius: 30, backgroundColor: color.white },
});
