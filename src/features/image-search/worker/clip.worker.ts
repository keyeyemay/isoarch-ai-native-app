/// <reference lib="webworker" />
/**
 * Web Worker с моделью SigLIP (улучшенный CLIP от Google) на transformers.js.
 * Модель тяжёлая (~210 МБ, q8), поэтому работает вне основного потока и загружается
 * только при первом запросе на поиск — не при старте приложения.
 *
 * Запросы (поле id связывает запрос и ответ):
 *   { id, type: "embed_texts", texts: string[] }  → { id, type: "result", data: number[][] }
 *   { id, type: "embed_image", image: Blob }      → { id, type: "result", data: number[] }
 * Ход загрузки модели: { type: "progress", data: { file, progress, loaded, total, status } }.
 */
import {
  AutoProcessor,
  AutoTokenizer,
  env,
  RawImage,
  SiglipTextModel,
  SiglipVisionModel,
  type PreTrainedTokenizer,
  type Processor,
  type ProgressInfo,
} from "@huggingface/transformers";

const MODEL_ID = "Xenova/siglip-base-patch16-224";
const EMBEDDING_SIZE = 768; // размер эмбеддинга SigLIP base
const TEXT_BATCH = 16; // описания векторизуются пачками по 16

const BASE = import.meta.env.BASE_URL;

// Сначала модель ищется в сборке приложения (public/models/, `npm run fetch-model`),
// если её там нет — скачивается с huggingface.co и кешируется WebView.
env.allowLocalModels = true;
env.localModelPath = `${BASE}models/`;
env.allowRemoteModels = true;
// WASM-рантайм ONNX из сборки (public/ort/), а не с cdn.jsdelivr.net.
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = {
    mjs: `${BASE}ort/ort-wasm-simd-threaded.asyncify.mjs`,
    wasm: `${BASE}ort/ort-wasm-simd-threaded.asyncify.wasm`,
  };
}

type Model = Awaited<ReturnType<typeof SiglipTextModel.from_pretrained>>;

/** Singleton: токенизатор, процессор картинок и два энкодера загружаются один раз. */
class SiglipService {
  private static loading: Promise<void> | null = null;
  static tokenizer: PreTrainedTokenizer;
  static processor: Processor;
  static textModel: Model;
  static visionModel: Model;

  static init(progress_callback: (info: ProgressInfo) => void) {
    this.loading ??= (async () => {
      // WASM + 8-битная квантизация (q8): баланс качества и скорости на CPU.
      const options = { device: "wasm", dtype: "q8", progress_callback } as const;
      this.tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID, { progress_callback });
      this.processor = await AutoProcessor.from_pretrained(MODEL_ID, { progress_callback });
      this.textModel = await SiglipTextModel.from_pretrained(MODEL_ID, options);
      this.visionModel = await SiglipVisionModel.from_pretrained(MODEL_ID, options);
    })().catch((error) => {
      this.loading = null; // повторить загрузку при следующем запросе
      throw error;
    });
    return this.loading;
  }
}

const progress = (data: ProgressInfo) => self.postMessage({ type: "progress", data });

/** Текст → вектор 768. padding "max_length" обязателен: SigLIP обучен на последовательностях длины 64. */
async function embedTexts(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += TEXT_BATCH) {
    const batch = texts.slice(start, start + TEXT_BATCH);
    const inputs = SiglipService.tokenizer(batch, { padding: "max_length", truncation: true });
    const { pooler_output } = await SiglipService.textModel(inputs);
    const data = pooler_output.data as Float32Array;
    for (let i = 0; i < batch.length; i++) {
      vectors.push(Array.from(data.subarray(i * EMBEDDING_SIZE, (i + 1) * EMBEDDING_SIZE)));
    }
  }
  return vectors;
}

/** Картинка → вектор 768 в том же пространстве, что и тексты. */
async function embedImage(blob: Blob): Promise<number[]> {
  // RawImage явно говорит процессору, что на входе изображение, а не текст.
  const image = await RawImage.fromBlob(blob);
  const inputs = await SiglipService.processor(image);
  const { pooler_output } = await SiglipService.visionModel(inputs);
  return Array.from(pooler_output.data as Float32Array);
}

self.addEventListener("message", async (event: MessageEvent) => {
  const { id, type } = event.data;
  try {
    await SiglipService.init(progress);
    self.postMessage({ type: "ready" });
    if (type === "embed_texts") {
      self.postMessage({ id, type: "result", data: await embedTexts(event.data.texts) });
    } else if (type === "embed_image") {
      self.postMessage({ id, type: "result", data: await embedImage(event.data.image) });
    } else {
      throw new Error(`Unknown request: ${type}`);
    }
  } catch (error) {
    console.error(error);
    self.postMessage({ id, type: "error", message: error instanceof Error ? error.message : String(error) });
  }
});
