/* eslint-disable @typescript-eslint/no-require-imports */
import { Asset } from "expo-asset";

let text: Promise<string> | undefined;

export function openDirectory() {
  text ??= fetch(Asset.fromModule(require("../../assets/directory.bin")).uri)
    .then((r) => r.text())
    .catch((e) => {
      text = undefined;
      throw e;
    });
  return text;
}
