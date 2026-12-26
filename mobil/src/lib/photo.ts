import { ImageManipulator, SaveFormat, type ImageRef } from "expo-image-manipulator";
import { cropOf, type Box } from "./crop";

/** jpeg: dosyanın base64 hâli. */
export type Cut = { uri: string; jpeg: string };

async function save(image: ImageRef): Promise<Cut> {
  const saved = await image.saveAsync({ base64: true, compress: 0.9, format: SaveFormat.JPEG });
  return { uri: saved.uri, jpeg: saved.base64! };
}

/** Çekilen fotoğrafın istenen parçasını hazırlar. screen: önizlemenin ekrandaki boyutu. */
export async function openPhoto(uri: string, screen: { width: number; height: number }) {
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const cut = async (frame: Box, margin: number, maxWidth: number) => {
    const box = cropOf(frame, screen, full, margin);
    return save(await ImageManipulator.manipulate(full).crop(box).resize({ width: Math.min(maxWidth, box.width) }).renderAsync());
  };
  return {
    /** Çerçevenin içi ve çevresinden biraz pay; tarih okumak için. */
    inside: (frame: Box) => cut(frame, frame.height * 0.3, 1400),
    /** Ekranda görünen her şey. */
    all: () => cut({ x: 0, y: 0, ...screen }, 0, 1200),
    /** Çerçevedeki ürün. Dar pay, arka plan silinirken ürünün nerede bittiğini gösterir. */
    product: (frame: Box) => cut(frame, frame.height * 0.05, 1024),
  };
}

/** Galeriden ya da internetten gelen fotoğrafı küçültür. */
export async function shrinkPhoto(uri: string) {
  const full = await ImageManipulator.manipulate(uri).renderAsync(), side = Math.min(1024, Math.max(full.width, full.height));
  return save(await ImageManipulator.manipulate(full).resize(full.width > full.height ? { width: side } : { height: side }).renderAsync());
}
