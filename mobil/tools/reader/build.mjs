// Fotoğraf motorunu tek bir HTML metnine derler ve uygulamanın kullandığı dosyaları üretir.
//   node build.mjs <onnxruntime-web ve esbuild kurulu klasör> <detect.onnx> <recognize.onnx> <u2netp.onnx>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const [packages, ...models] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url)), app = join(here, "../.."), assets = join(app, "assets/reader");
const { buildSync } = createRequire(join(packages, "x.js"))("esbuild");
const js = buildSync({
  entryPoints: [join(here, "engine.js")], bundle: true, minify: true, write: false, format: "iife", target: ["safari16.4", "chrome100"],
  nodePaths: [join(packages, "node_modules")], define: { "import.meta.url": '"https://localhost/"' }, legalComments: "none", charset: "ascii",
}).outputFiles[0].text.replaceAll("</script", "<\\/script");
const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><script>${js}</script></body></html>`;
mkdirSync(assets, { recursive: true });
writeFileSync(join(app, "src/reader/engine.ts"), `// Bu dosya tools/reader/build.mjs ile üretilir, elle değiştirmeyin.\nexport const ENGINE_HTML = ${JSON.stringify(html)};\n`);
writeFileSync(join(assets, "runtime.bin"), gzipSync(readFileSync(join(packages, "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm")), { level: 9 }));
["detect", "recognize", "cutout"].forEach((name, i) => models[i] && copyFileSync(models[i], join(assets, `${name}.bin`)));
console.log("motor:", Math.round(html.length / 1024), "KB");
