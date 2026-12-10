import { copyFile, mkdir } from "node:fs/promises";
await mkdir("public/fonts", { recursive: true });
await copyFile(
  "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
  "public/maplibre-worker.mjs",
);
await copyFile(
  "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  "public/fonts/Geist-Variable.woff2",
);
