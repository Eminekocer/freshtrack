// Uygulamayı telefonda açan sunucuyu başlatır; baslat.cmd bunu çalıştırır.
//   node tools/start.cjs [expo start seçenekleri]
//
// Yayın kipi (--no-dev --minify) telefonda belirgin biçimde hızlıdır. Ama Expo bu kipte uygulama
// paketine hep aynı adı verir: "bundle". Android'deki Expo Go bu adı telefonda bulunca paketi bir
// daha indirmez ve hep ilk indirdiği sürümü açar. Burada her açılışa yeni bir ad verilir.
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

process.chdir(path.join(__dirname, ".."));
const expo = path.dirname(require.resolve("expo/package.json"));
const cli = path.dirname(require.resolve("@expo/cli/package.json", { paths: [expo] }));
const manifest = path.join(cli, "build/src/start/server/middleware/ExpoGoManifestHandlerMiddleware.js");

const before = fs.existsSync(manifest) ? fs.readFileSync(manifest, "utf8") : "";
const after = before.replace("key: 'bundle'", "key: `bundle-${Date.now()}`");
const options = ["start"];
if (after !== before) {
  const load = Module._extensions[".js"];
  Module._extensions[".js"] = (module, file) => (path.relative(file, manifest) ? load(module, file) : module._compile(after, file));
  options.push("--no-dev", "--minify");
} else {
  // Expo güncellenmiş ve o satır değişmiş. Geliştirme kipi yavaştır ama telefonda hiç saklanmaz.
  console.log("Uygulama geliştirme kipinde açılıyor, telefonda biraz yavaş çalışabilir.\n");
}

process.argv.splice(2, 0, ...options);
require(path.join(expo, "bin/cli"));
