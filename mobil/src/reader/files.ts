/* eslint-disable @typescript-eslint/no-require-imports */
import type { EngineFile } from "./session";

/** Fotoğraf motorunun uygulamayla gelen dosyaları (tools/reader/build.mjs üretir). */
export const ENGINE_FILES: Record<EngineFile, number> = {
  runtime: require("../../assets/reader/runtime.bin"),
  detect: require("../../assets/reader/detect.bin"),
  recognize: require("../../assets/reader/recognize.bin"),
  cutout: require("../../assets/reader/cutout.bin"),
};
