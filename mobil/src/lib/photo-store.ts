import { Directory, File, Paths } from "expo-file-system";

/**
 * Kullanıcının eklediği ürün fotoğrafları. Veritabanında yalnızca dosya adı durur: iPhone,
 * uygulama güncellenince belge klasörünün yerini değiştirebilir.
 */
const folder = new Directory(Paths.document, "products");
const uris = new Map<string, string>();

/** Kayıtlı fotoğrafın adresi. Henüz kaydedilmemiş görsel ("data:") olduğu gibi döner. */
export function photoUri(name: string) {
  if (name.startsWith("data:")) return name;
  let uri = uris.get(name);
  if (!uri) uris.set(name, (uri = new File(folder, name).uri));
  return uri;
}

/** Görseli kalıcı klasöre yazar, veritabanına konacak adı döner. uri: "data:" ya da geçici dosya. */
export function savePhoto(uri: string) {
  if (!folder.exists) folder.create({ intermediates: true });
  const [, type] = /^data:image\/(\w+)/.exec(uri) ?? [], name = `${Date.now()}.${!type || type === "jpeg" ? "jpg" : type}`;
  const target = new File(folder, name);
  if (type) target.writeSync(uri.slice(uri.indexOf(",") + 1), { encoding: "base64" });
  else new File(uri).copySync(target);
  return name;
}

/** Artık hiçbir ürünün kullanmadığı fotoğrafları siler. */
export function cleanPhotos(used: Set<string>) {
  try {
    if (folder.exists) for (const file of folder.list()) if (!used.has(file.name)) file.delete();
  } catch (e) {
    console.warn("Eski fotoğraflar silinemedi:", e);
  }
}

/** Fotoğrafı internetten geçici klasöre indirir. */
export async function fetchPhoto(url: string) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12_000);
  try {
    const target = new File(Paths.cache, "indirilen.jpg");
    return (await File.downloadFileAsync(url, target, { headers: { "User-Agent": "urun-fotografi/1.0" }, idempotent: true, signal: stop.signal })).uri;
  } finally {
    clearTimeout(timer);
  }
}
