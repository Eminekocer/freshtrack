/** Tarayıcı sürümü: fotoğraf, veritabanına olduğu gibi (data:) yazılır. */
export const photoUri = (name: string) => name;
export const savePhoto = (uri: string) => uri;
export const cleanPhotos = (_: Set<string>) => {};

export async function fetchPhoto(url: string) {
  const reply = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!reply.ok) throw new Error(`Fotoğraf indirilemedi: ${reply.status}`);
  return URL.createObjectURL(await reply.blob());
}
