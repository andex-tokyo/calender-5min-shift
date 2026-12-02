import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

const OUT_DIR = "dist";
const TARGET = "chrome120";

// dist/ に同じパスで写すファイル。
const STATIC_FILES = ["manifest.json", "styles.css", "icon.png", "popup/popup.html", "popup/popup.css"];

const bundle = (entryPoint: string, outfile: string) =>
  build({ entryPoints: [entryPoint], outfile, bundle: true, format: "iife", target: TARGET });

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(`${OUT_DIR}/popup`, { recursive: true });
await Promise.all([
  bundle("src/content.ts", `${OUT_DIR}/content.js`),
  bundle("popup/popup.ts", `${OUT_DIR}/popup/popup.js`),
  ...STATIC_FILES.map((file) => cp(file, `${OUT_DIR}/${file}`)),
]);
console.log(`built ${OUT_DIR}/`);
