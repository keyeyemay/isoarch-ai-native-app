// Скачивает модель SigLIP (q8) в public/models/, чтобы она вошла в сборку Tauri и работала без интернета.
//   npm run fetch-model
// Без этого шага приложение тоже работает: transformers.js скачает модель с huggingface.co при первом поиске.
import { createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL_ID = "Xenova/siglip-base-patch16-224";
const HF = process.env.HF_ENDPOINT ?? "https://huggingface.co";
const FILES = [
  "config.json",
  "preprocessor_config.json",
  "special_tokens_map.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/text_model_quantized.onnx",
  "onnx/vision_model_quantized.onnx",
];
const target = resolve(import.meta.dirname, "../public/models", MODEL_ID);

for (const file of FILES) {
  const path = resolve(target, file);
  if (existsSync(path) && statSync(path).size > 0) {
    console.log(`✓ ${file} (уже есть)`);
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  const response = await fetch(`${HF}/${MODEL_ID}/resolve/main/${file}`);
  if (!response.ok || !response.body) throw new Error(`${file}: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
  console.log(`↓ ${file} ${(statSync(path).size / 2 ** 20).toFixed(1)} МиБ`);
}
console.log(`Модель в ${target}`);
