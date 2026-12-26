import { Asset } from "expo-asset";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { ENGINE_HTML } from "./engine";
import { ENGINE_FILES } from "./files";
import { ReaderSession, type EngineFile, type Job, type ReaderHandle } from "./session";

async function load(file: EngineFile) {
  const blob = await (await fetch(Asset.fromModule(ENGINE_FILES[file]).uri)).blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Tarayıcı sürümü: motor, sayfanın içindeki gizli bir çerçevede çalışır. */
export function Reader({ job, ref }: { job: Job; ref: Ref<ReaderHandle> }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [session] = useState(() => new ReaderSession(job, load));
  useImperativeHandle(ref, () => session, [session]);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow) session.receive(e.data);
    };
    const disconnect = session.connect((js) => (frame.current?.contentWindow as (Window & { eval: (js: string) => void }) | null)?.eval(js));
    window.addEventListener("message", listen);
    // Önce dinlenir, sonra motor açılır; Safari yoksa ilk iletiyi kaçırıyor.
    frame.current!.srcdoc = ENGINE_HTML;
    return () => {
      window.removeEventListener("message", listen);
      disconnect();
    };
  }, [session]);
  return <iframe ref={frame} title="Fotoğraf motoru" aria-hidden tabIndex={-1} style={{ position: "absolute", width: 1, height: 1, opacity: 0, border: 0, pointerEvents: "none" }} />;
}
