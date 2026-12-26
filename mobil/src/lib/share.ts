import { Platform, Share } from "react-native";

/** Metni telefonun paylaşma menüsüne verir: WhatsApp, e-posta... Menüsü olmayan tarayıcıda panoya kopyalar. */
export async function shareText(message: string): Promise<"shared" | "copied" | "dismissed"> {
  if (Platform.OS === "web" && !("share" in navigator)) {
    await (navigator as Navigator).clipboard.writeText(message);
    return "copied";
  }
  try {
    const result: { action: string } | undefined = await Share.share({ message }); // Tarayıcıda sonuç boş gelir.
    return result?.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch (e) {
    // Tarayıcı, menü kapatılınca hata verir.
    if ((e as Error)?.name === "AbortError") return "dismissed";
    throw e;
  }
}
