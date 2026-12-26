import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { findByBarcode, fullName, getState, productHistory, receive, undoMoves } from "@/data/store";
import { useStore } from "@/data/use";
import { BARCODES, cleanBarcode } from "@/lib/barcode";
import type { Box } from "@/lib/crop";
import { fromDay, type Day } from "@/lib/date";
import { success, tap, warn } from "@/lib/haptics";
import { openPhoto } from "@/lib/photo";
import { Reader } from "@/reader/Reader";
import type { ReaderHandle } from "@/reader/session";
import { Button } from "@/ui/Button";
import { NoCamera, RoundButton, Shutter } from "@/ui/CameraParts";
import { Icon } from "@/ui/Icon";
import { Photo } from "@/ui/Photo";
import { Press } from "@/ui/Press";
import { Check, Done, Found, PickDate, PickProduct } from "@/ui/ScanPanels";
import { Text } from "@/ui/Text";
import { Viewfinder } from "@/ui/Viewfinder";
import { color } from "@/ui/theme";

/** Stok girişinin adımları. id: ürün numarası. proof: okunan tarihin kırpılmış fotoğrafı. */
type Step =
  | { at: "barcode" }
  | { at: "pick" }
  | { at: "found"; id: number }
  | { at: "date"; id: number; note?: string }
  | { at: "reading"; id: number; photo?: string }
  | { at: "calendar"; id: number; day?: Day; proof?: string }
  | { at: "check"; id: number; expiry: Day; proof?: string; certain: boolean; entered?: number }
  | { at: "done"; id: number; lot: number; added: number; expiry: Day };

const STAGE: Record<Step["at"], number> = { barcode: 0, pick: 0, found: 0, date: 1, reading: 1, calendar: 1, check: 2, done: 3 };

export default function Scan() {
  const params = useLocalSearchParams<{ product?: string }>(), state = useStore(), insets = useSafeAreaInsets(), window = useWindowDimensions();
  const [steps, setSteps] = useState<Step[]>(() => [params.product ? { at: "date", id: Number(params.product) } : { at: "barcode" }]);
  const [permission, askPermission] = useCameraPermissions();
  const [camera, setCamera] = useState<"opening" | "ready" | "broken">("opening");
  const [torch, setTorch] = useState(false), [warm, setWarm] = useState(false);
  const [screen, setScreen] = useState({ width: window.width, height: window.height });
  const view = useRef<CameraView>(null), reader = useRef<ReaderHandle>(null);

  const step = steps[steps.length - 1], at = step.at;
  const go = (s: Step) => setSteps((all) => [...all, s]);
  const swap = (s: Step) => setSteps((all) => [...all.slice(0, -1), s]);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // Kamera saniyede onlarca kez haber verir; o an hangi adımda olduğumuz buradan okunur.
  const now = useRef<Step["at"] | "leaving">(at), seen = useRef({ code: "", mute: 0 }), turn = useRef(0);
  useEffect(() => {
    now.current = at;
  }, [at]);

  const back = () => {
    turn.current++;
    if (at === "found") seen.current.mute = Date.now() + 1800; // Barkod hâlâ karşıdayken aynı ürün hemen yeniden açılmasın.
    if (steps.length > 1 && at !== "done") setSteps((all) => all.slice(0, -1));
    else close();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  const asked = useRef(false);
  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain || asked.current) return;
    asked.current = true;
    askPermission();
  }, [permission, askPermission]);
  const live = !!permission?.granted && camera !== "broken";

  // Okuyucu, kamera açıldıktan sonra arkada hazırlanır; açılış animasyonu takılmasın.
  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => setWarm(true), 900);
    return () => clearTimeout(timer);
  }, [live]);

  const width = Math.min(screen.width - 48, 350), middle = screen.height * 0.4;
  const boxOf = (height: number): Box => ({ x: (screen.width - width) / 2, y: middle - height / 2, width, height });
  const frame = STAGE[at] === 0 ? boxOf(width * 0.6) : boxOf(width * 0.36);

  const stock = "id" in step ? state.stock.find((s) => s.product.id === step.id) : undefined;
  const askDate = (id: number) => go(live ? { at: "date", id } : { at: "calendar", id });
  const addNew = (start: { barcode?: string; name?: string }) => router.replace({ pathname: "/add", params: start });

  const onScan = ({ data }: BarcodeScanningResult) => {
    const { code: last, mute } = seen.current, code = cleanBarcode(data);
    if (now.current !== "barcode" || (code === last && Date.now() < mute)) return;
    const known = findByBarcode(getState(), code);
    seen.current = { code, mute: 0 };
    // Listede olmayan kod iki kez üst üste görülmeden kabul edilmez: yarım okunmuş olabilir.
    if (!known && code !== last) return;
    now.current = known ? "found" : "leaving";
    success();
    if (known) go({ at: "found", id: known.id });
    else addNew({ barcode: code });
  };

  const shoot = async (id: number) => {
    if (now.current !== "date" || !view.current) return;
    now.current = "reading";
    const mine = ++turn.current, year = fromDay(state.today).year;
    tap();
    swap({ at: "reading", id });
    try {
      const shot = await view.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      if (mine !== turn.current) return;
      swap({ at: "reading", id, photo: shot.uri });
      const photo = await openPhoto(shot.uri, screen);
      // Önce çerçevenin içi okunur; orada yoksa bütün kareye bakılır.
      for (const cut of [() => photo.inside(frame), photo.all]) {
        const part = await cut(), { day, certain, proof = part.uri } = await reader.current!.read(part.jpeg, year);
        if (mine !== turn.current) return;
        if (day === null) continue;
        success();
        return setSteps((all) => [...all.slice(0, -1), { at: "date", id }, { at: "check", id, expiry: day, proof, certain }]);
      }
      warn();
      swap({ at: "date", id, note: "Tarih okunamadı. Biraz yaklaş, parlamayan bir açıdan dene." });
    } catch (e) {
      if (mine !== turn.current) return;
      console.warn("Fotoğraf okunamadı:", e);
      warn();
      swap({ at: "date", id, note: "Bu fotoğraf okunamadı. Tekrar dene ya da tarihi elle gir." });
    }
  };

  const save = (id: number, expiry: Day, qty: number) => {
    const lot = receive(id, expiry, qty);
    success();
    setTorch(false);
    setSteps([{ at: "done", id, lot, added: qty, expiry }]);
  };
  /** Az önceki girişi geri alır; tarihi ve adedi yeniden onaya getirir. */
  const fix = (id: number, expiry: Day, entered: number) => {
    const [entry] = productHistory(state, id, 1);
    if (entry && undoMoves([entry.id])) setSteps([{ at: "date", id }, { at: "check", id, expiry, entered, certain: true }]);
  };
  const lot = at === "done" ? state.lots.find((l) => l.id === step.lot) : undefined;
  const aiming = at === "barcode" || at === "date" || at === "reading";

  return (
    <View style={styles.root} onLayout={(e) => setScreen({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      {live && (
        <CameraView
          ref={view}
          style={StyleSheet.absoluteFill}
          enableTorch={torch}
          animateShutter={false}
          barcodeScannerSettings={BARCODES}
          onBarcodeScanned={onScan}
          onCameraReady={() => setCamera("ready")}
          onMountError={() => setCamera("broken")}
        />
      )}
      {at === "reading" && step.photo && <Image source={{ uri: step.photo }} contentFit="cover" style={StyleSheet.absoluteFill} />}
      <Viewfinder frame={frame} screen={screen} busy={at === "reading"} />
      {!aiming && at !== "found" && <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, styles.veil]} pointerEvents="none" />}
      {live && warm && <Reader ref={reader} job="date" />}

      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <RoundButton icon={steps.length > 1 ? "back" : "close"} label={steps.length > 1 ? "Geri" : "Kapat"} onPress={back} />
        <View style={styles.progress} accessibilityLabel={`${Math.min(3, STAGE[at] + 1)}. adım, toplam 3`}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dash, i < STAGE[at] && { backgroundColor: color.yellow }, i === STAGE[at] && { backgroundColor: color.white }]} />
          ))}
        </View>
        {live && Platform.OS !== "web" ? <RoundButton icon="flash" label="Işık" on={torch} onPress={() => setTorch(!torch)} /> : <View style={{ width: 46 }} />}
      </View>

      {aiming && live && (
        <Animated.View key={at === "barcode" ? "barcode" : "date"} entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={[styles.above, { height: frame.y - 18 }]} pointerEvents="none">
            {stock && (
              <View style={styles.product}>
                <Photo of={stock.product} size={34} />
                <Text kind="label" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {fullName(stock.product)}
                </Text>
              </View>
            )}
            <Text kind="title" center tone={color.white}>
              {at === "barcode" ? "Barkodu göster" : at === "reading" ? "Okunuyor" : "Tarihi çerçeveye al"}
            </Text>
          </View>
          {at === "date" && step.note && (
            <Animated.View key={step.note} entering={FadeInDown.duration(250)} style={[styles.note, { top: frame.y + frame.height + 22 }]} accessibilityLiveRegion="polite">
              <Text kind="strong" center>
                {step.note}
              </Text>
            </Animated.View>
          )}
          <View style={[styles.foot, { paddingBottom: insets.bottom + 26 }]}>
            {at === "barcode" ? (
              <Button look="ghost" icon="search" label="Listeden seç" onPress={() => go({ at: "pick" })} style={{ alignSelf: "center" }} />
            ) : (
              <View style={styles.controls}>
                <View style={styles.side}>
                  {at === "date" && (
                    <Press onPress={() => go({ at: "calendar", id: step.id })} accessibilityLabel="Elle gir" style={styles.byHand}>
                      <Icon name="calendar" size={24} tone={color.white} weight={2.2} />
                      <Text kind="label" size={15} tone={color.white}>
                        Elle gir
                      </Text>
                    </Press>
                  )}
                </View>
                <Shutter label="Tarihin fotoğrafını çek" disabled={at !== "date" || camera !== "ready"} onPress={() => at === "date" && shoot(step.id)} />
                <View style={styles.side} />
              </View>
            )}
          </View>
        </Animated.View>
      )}

      {aiming && permission && !live && (
        <NoCamera
          key="camera"
          permission={permission}
          ask={askPermission}
          why="Barkod ve son kullanma tarihi kamerayla okunur. Fotoğraflar telefondan çıkmaz."
          instead={"id" in step ? { label: "Tarihi elle gir", onPress: () => go({ at: "calendar", id: step.id }) } : { label: "Listeden seç", onPress: () => go({ at: "pick" }) }}
        />
      )}

      {at === "pick" && <PickProduct key="pick" stock={state.stock} onPick={(p) => askDate(p.id)} onNew={addNew} />}
      {at === "found" && stock && (
        <Found key="found" stock={stock} onEnter={() => askDate(step.id)} onOpen={() => router.replace({ pathname: "/product/[id]", params: { id: step.id } })} />
      )}
      {at === "calendar" && stock && (
        <PickDate
          key="calendar"
          product={stock.product}
          today={state.today}
          initial={step.day ?? state.today + stock.product.shelfLife}
          proof={step.proof}
          onPick={(expiry) => {
            const from = steps[steps.length - 2], next: Step = { at: "check", id: step.id, expiry, proof: step.proof, certain: true, entered: from?.at === "check" ? from.entered : undefined };
            // Onay ekranından gelindiyse oraya dönülür.
            if (from?.at === "check") setSteps((all) => [...all.slice(0, -2), next]);
            else setSteps((all) => [...all.slice(0, -1), { ...step, day: expiry }, next]);
          }}
        />
      )}
      {at === "check" && stock && (
        <Check
          key="check"
          stock={stock}
          today={state.today}
          expiry={step.expiry}
          proof={step.proof}
          certain={step.certain}
          ordered={state.incoming.get(step.id)}
          entered={step.entered}
          onChangeDate={() => go({ at: "calendar", id: step.id, day: step.expiry, proof: step.proof })}
          onSave={(qty) => save(step.id, step.expiry, qty)}
        />
      )}
      {at === "done" && stock && lot && (
        <Done
          key="done"
          lot={lot}
          total={stock.qty}
          added={step.added}
          onFix={() => fix(step.id, step.expiry, step.added)}
          onNext={() => setSteps([{ at: "barcode" }])}
          onOpen={() => router.replace({ pathname: "/product/[id]", params: { id: step.id, lot: step.lot } })}
          onClose={close}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0B1220", overflow: "hidden" },
  veil: { backgroundColor: "rgba(11, 18, 32, 0.82)" },
  head: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 1, flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 18 },
  progress: { flex: 1, flexDirection: "row", justifyContent: "center", gap: 6 },
  dash: { width: 34, height: 5, borderRadius: 3, backgroundColor: "rgba(255, 255, 255, 0.3)" },
  above: { justifyContent: "flex-end", alignItems: "center", gap: 14, paddingHorizontal: 24 },
  product: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 16, paddingVertical: 5, paddingLeft: 10, paddingRight: 15, backgroundColor: color.white },
  note: { position: "absolute", left: 24, right: 24, alignItems: "center", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.yellow },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0 },
  controls: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18 },
  side: { flex: 1, alignItems: "center" },
  byHand: { minWidth: 84, height: 68, borderRadius: 20, paddingHorizontal: 12, backgroundColor: "rgba(255, 255, 255, 0.14)", alignItems: "center", justifyContent: "center", gap: 3 },
});
