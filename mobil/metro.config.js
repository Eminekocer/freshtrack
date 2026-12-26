const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// wasm: tarayıcı sürümündeki SQLite. bin: fotoğraftan tarih okuma modelleri.
config.resolver.assetExts.push("wasm", "bin");

// Tarayıcıda SQLite'ın çalışması için gereken başlıklar.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  return middleware(req, res, next);
};

module.exports = config;
