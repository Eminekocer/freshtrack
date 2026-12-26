import { launchImageLibraryAsync } from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { warn } from "@/lib/haptics";
import { shrinkPhoto, type Cut } from "@/lib/photo";
import { fetchPhoto, savePhoto } from "@/lib/photo-store";
import { Reader } from "@/reader/Reader";
import type { ReaderHandle } from "@/reader/session";
import { toast } from "./toast";

/** bare: arka planı silinmiş hâli. clean: o hâli kullanılsın. */
type Shot = { photo: Cut; bare?: string; clean: boolean; cutting: boolean };

/** Kesimin netliği bunun altındaysa fotoğraf olduğu gibi kullanılır. */
const SURE = 0.8;
/** Kayıt en çok bu kadar bekletilir; kesim sonra biterse ekran hâlâ açıksa yine kullanılır. */
const PATIENCE = 10_000;

/**
 * Ürün formundaki fotoğraf: çekilir, galeriden seçilir ya da internetten gelir; sonra arka
 * planı telefonda silinir. saved: ürünün kayıtlı fotoğrafı.
 */
export function useProductPhoto(saved: string) {
  const [shot, setShot] = useState<Shot | null>(null), [loading, setLoading] = useState(false), [warm, setWarm] = useState(false);
  const reader = useRef<ReaderHandle>(null), turn = useRef(0);
  const photo = shot?.photo;

  const take = (next: Cut) => {
    turn.current++;
    setWarm(true);
    setShot({ photo: next, clean: false, cutting: true });
  };
  useEffect(() => {
    if (!photo) return;
    let open = true;
    const late = setTimeout(() => setShot((s) => s && { ...s, cutting: false }), PATIENCE);
    const done = (bare?: string, sure = 0) => {
      clearTimeout(late);
      if (open) setShot({ photo, bare, clean: !!bare && sure >= SURE, cutting: false });
    };
    reader.current!.cutOut(photo.jpeg).then(
      ({ image, sure }) => done(image, sure),
      (e) => {
        console.warn("Arka plan silinemedi:", e);
        done();
      },
    );
    return () => {
      open = false;
      clearTimeout(late);
    };
  }, [photo]);

  const pick = async () => {
    setWarm(true);
    try {
      const picked = await launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
      if (!picked.canceled) take(await shrinkPhoto(picked.assets[0].uri));
    } catch (e) {
      console.warn("Fotoğraf seçilemedi:", e);
      warn();
      toast("Bu fotoğraf açılamadı", "image");
    }
  };

  /** Adresteki fotoğrafı getirir; bu sırada başkası seçildiyse ona dokunmaz. Olmazsa false. */
  const download = async (url: string) => {
    const mine = ++turn.current;
    setLoading(true);
    const got = await fetchPhoto(url).then(shrinkPhoto).catch((e) => console.warn("Fotoğraf indirilemedi:", e));
    setLoading(false);
    if (got && mine === turn.current) take(got);
    return !!got;
  };

  const uri = shot ? (shot.clean && shot.bare ? shot.bare : `data:image/jpeg;base64,${shot.photo.jpeg}`) : saved;
  return {
    /** Gösterilecek görsel; yoksa boş. */
    uri,
    busy: loading ? ("loading" as const) : shot?.cutting ? ("cutting" as const) : null,
    /** Arka planı silinmiş hâli kullanılıyor mu; öyle bir hâli yoksa null. */
    clean: shot?.bare ? shot.clean : null,
    toggle: () => setShot((s) => s && { ...s, clean: !s.clean }),
    /** Motoru önceden açar; fotoğraf çekilince beklenmez. */
    prepare: () => setWarm(true),
    take,
    pick,
    download,
    /** Kalıcı klasöre yazar, ürün kaydına konacak adı döner. */
    store: () => (shot ? savePhoto(uri) : saved),
    /** Ekranın bir yerinde durması gereken gizli motor. */
    engine: warm && <Reader ref={reader} job="product" />,
  };
}
