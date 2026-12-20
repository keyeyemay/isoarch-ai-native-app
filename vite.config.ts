import react from "@vitejs/plugin-react";
import { cpSync, mkdirSync, readdirSync } from "fs";
import { resolve } from "path";
import { defineConfig, type Plugin } from "vite";

/**
 * WASM-рантайм ONNX (для transformers.js) кладётся в public/ort/ и входит в сборку Tauri:
 * без этого transformers.js грузит его с cdn.jsdelivr.net при каждом запуске.
 */
const copyOnnxRuntime = (): Plugin => ({
  name: "copy-onnx-runtime",
  buildStart() {
    const from = resolve(import.meta.dirname, "node_modules/onnxruntime-web/dist");
    const to = resolve(import.meta.dirname, "public/ort");
    mkdirSync(to, { recursive: true });
    for (const file of readdirSync(from)) {
      if (/^ort-wasm-simd-threaded\.asyncify\.(mjs|wasm)$/.test(file)) {
        cpSync(resolve(from, file), resolve(to, file));
      }
    }
  },
});

// Tauri ожидает dev-сервер на фиксированном порту 1420 (src-tauri/tauri.conf.json → build.devUrl).
export default defineConfig({
  plugins: [react(), copyOnnxRuntime()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  worker: { format: "es" },
  optimizeDeps: { exclude: ["@huggingface/transformers"] },
  build: {
    target: "safari16",
    chunkSizeWarningLimit: 1500,
  },
});
