import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { ENGINE_HTML } from "./engine";
import { ENGINE_FILES } from "./files";
import { ReaderSession, type EngineFile, type Job, type ReaderHandle } from "./session";

async function load(file: EngineFile) {
  const [asset] = await Asset.loadAsync(ENGINE_FILES[file]);
  return new File(asset.localUri!).base64();
}

/** Fotoğraf motoru. Ekranda görünmez; açık kaldığı sürece hazırdır. */
export function Reader({ job, ref }: { job: Job; ref: Ref<ReaderHandle> }) {
  const page = useRef<WebView<object>>(null);
  const [session] = useState(() => new ReaderSession(job, load));
  useImperativeHandle(ref, () => session, [session]);
  useEffect(() => session.connect((js) => page.current?.injectJavaScript(js)), [session]);
  const crashed = () => session.fail("Okuyucu kapandı.");
  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView<object>
        ref={page}
        source={{ html: ENGINE_HTML, baseUrl: "https://localhost/" }}
        originWhitelist={["*"]}
        onMessage={(e) => session.receive(e.nativeEvent.data)}
        onRenderProcessGone={crashed}
        onContentProcessDidTerminate={crashed}
      />
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { position: "absolute", width: 1, height: 1, opacity: 0 } });
