import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BARCODES, cleanBarcode } from "@/lib/barcode";
import type { Box } from "@/lib/crop";
import { success, tap, warn } from "@/lib/haptics";
import { openPhoto, type Cut } from "@/lib/photo";
import { NoCamera, RoundButton, Shutter } from "./CameraParts";
import { Text } from "./Text";
import { toast } from "./toast";
import { color } from "./theme";
import { Viewfinder } from "./Viewfinder";

type Props = {
  /** Açık kaldığı sürece değişmez. */
  mode: "barcode" | "photo";
  onBarcode: (code: string) => void;
  onPhoto: (photo: Cut) => void;
  onClose: () => void;
  /** Kamera açılınca. */
  onReady?: () => void;
};

/** Ürün eklerken formun üstünde açılan kamera: barkod okutur ya da ürünün fotoğrafını çeker. */
export function ProductCamera({ mode, onBarcode, onPhoto, onClose, onReady }: Props) {
  const insets = useSafeAreaInsets(), window = useWindowDimensions(), photo = mode === "photo";
  const [permission, askPermission] = useCameraPermissions();
  const [camera, setCamera] = useState<"opening" | "ready" | "broken">("opening");
  const [torch, setTorch] = useState(false), [busy, setBusy] = useState(false);
  const [screen, setScreen] = useState({ width: window.width, height: window.height });
  const view = useRef<CameraView>(null), last = useRef(""), open = useRef(true), asked = useRef(false);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain || asked.current) return;
    asked.current = true;
    askPermission();
  }, [permission, askPermission]);

  const live = !!permission?.granted && camera !== "broken";
  const width = Math.min(screen.width - 48, 350, screen.height * 0.46), height = width * (photo ? 1.14 : 0.6);
  const frame: Box = { x: (screen.width - width) / 2, y: screen.height * (photo ? 0.45 : 0.4) - height / 2, width, height };

  // Kod iki kez üst üste görülmeden kabul edilmez: yarım okunmuş olabilir.
  const onScan = ({ data }: BarcodeScanningResult) => {
    const code = cleanBarcode(data);
    if (!open.current) return;
    if (code !== last.current) {
      last.current = code;
      return;
    }
    open.current = false;
    success();
    onBarcode(code);
  };
  const shoot = async () => {
    if (busy || !view.current) return;
    tap();
    setBusy(true);
    try {
      const shot = await view.current.takePictureAsync({ quality: 0.85, shutterSound: false });
      const cut = await (await openPhoto(shot.uri, screen)).product(frame);
      if (open.current) onPhoto(cut);
    } catch (e) {
      if (!open.current) return;
      console.warn("Fotoğraf çekilemedi:", e);
      warn();
      toast("Fotoğraf çekilemedi, tekrar dene", "camera");
      setBusy(false);
    }
  };

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(180)}
      style={[StyleSheet.absoluteFill, styles.root]}
      onLayout={(e) => setScreen({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      accessibilityViewIsModal
    >
      <StatusBar style="light" />
      {live && (
        <CameraView
          ref={view}
          style={StyleSheet.absoluteFill}
          enableTorch={torch}
          animateShutter={false}
          barcodeScannerSettings={photo ? undefined : BARCODES}
          onBarcodeScanned={photo ? undefined : onScan}
          onCameraReady={() => {
            setCamera("ready");
            if (photo) onReady?.();
          }}
          onMountError={() => setCamera("broken")}
        />
      )}
      <Viewfinder frame={frame} screen={screen} busy={busy} />
      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <RoundButton icon="close" label="Kamerayı kapat" onPress={onClose} />
        {live && Platform.OS !== "web" && <RoundButton icon="flash" label="Işık" on={torch} onPress={() => setTorch(!torch)} />}
      </View>
      {live && (
        <>
          <View style={[styles.above, { height: frame.y - 18 }]} pointerEvents="none">
            <Text kind="title" center tone={color.white}>
              {photo ? "Ürünü çerçeveye al" : "Barkodu göster"}
            </Text>
          </View>
          {photo && (
            <View style={[styles.foot, { paddingBottom: insets.bottom + 26 }]}>
              <Shutter label="Ürünün fotoğrafını çek" disabled={busy || camera !== "ready"} onPress={shoot} />
            </View>
          )}
        </>
      )}
      {permission && !live && (
        <NoCamera
          permission={permission}
          ask={askPermission}
          why={photo ? "Ürünün fotoğrafını çekmek için kamera kullanılır. Fotoğraflar telefondan çıkmaz." : "Barkodu okumak için kamera kullanılır."}
          instead={{ label: "Kamerasız devam et", onPress: onClose }}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: "#0B1220", overflow: "hidden" },
  head: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18 },
  above: { justifyContent: "flex-end", alignItems: "center", paddingHorizontal: 24 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center" },
});
