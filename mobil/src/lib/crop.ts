type Size = { width: number; height: number };
export type Box = Size & { x: number; y: number };

/**
 * Ekrandaki bir kutunun çekilen fotoğraftaki yeri. Önizleme ekranı doldurur, taşan kenarları
 * görünmez; fotoğrafta ise vardır. margin: kutunun her yanından alınacak pay, ekran birimiyle.
 */
export function cropOf(frame: Box, screen: Size, photo: Size, margin: number) {
  const scale = Math.max(screen.width / photo.width, screen.height / photo.height);
  const hiddenX = (photo.width * scale - screen.width) / 2, hiddenY = (photo.height * scale - screen.height) / 2;
  const fit = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v / scale)));
  const left = fit(frame.x - margin + hiddenX, photo.width), top = fit(frame.y - margin + hiddenY, photo.height);
  const right = fit(frame.x + frame.width + margin + hiddenX, photo.width), bottom = fit(frame.y + frame.height + margin + hiddenY, photo.height);
  return { originX: left, originY: top, width: right - left, height: bottom - top };
}
