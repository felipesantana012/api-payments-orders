const fs = require("node:fs");
const path = require("node:path");
const swaggerUiPath = require("swagger-ui-dist").getAbsoluteFSPath();
const outputPath = path.resolve(__dirname, "..", "public", "docs");
const assets = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "swagger-ui-standalone-preset.js",
  "favicon-32x32.png",
  "favicon-16x16.png",
];

fs.mkdirSync(outputPath, { recursive: true });

for (const asset of assets) {
  fs.copyFileSync(
    path.join(swaggerUiPath, asset),
    path.join(outputPath, asset),
  );
}
