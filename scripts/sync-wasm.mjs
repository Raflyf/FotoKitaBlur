import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dstDir = path.join(root, "public", "wasm");

if (!fs.existsSync(srcDir)) {
  console.warn("[sync-wasm] @mediapipe/tasks-vision wasm directory not found, skipping.");
  process.exit(0);
}

fs.mkdirSync(dstDir, { recursive: true });
for (const file of fs.readdirSync(srcDir)) {
  fs.copyFileSync(path.join(srcDir, file), path.join(dstDir, file));
}
console.log("[sync-wasm] Copied MediaPipe WASM runtime to public/wasm/");
