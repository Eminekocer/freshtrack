const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([expo, { ignores: ["dist/*", "tools/reader/*", "src/reader/engine.ts", "src/ai/generated.ts"] }]);
