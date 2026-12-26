/* eslint-disable @typescript-eslint/no-require-imports */
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

let text: Promise<string> | undefined;

/** Barkod rehberinin metni; ilk istekte bir kez okunur. Aramalar: data/directory.ts */
export function openDirectory() {
  text ??= Asset.loadAsync(require("../../assets/directory.bin"))
    .then(([asset]) => new File(asset.localUri!).text())
    .catch((e) => {
      text = undefined;
      throw e;
    });
  return text;
}
