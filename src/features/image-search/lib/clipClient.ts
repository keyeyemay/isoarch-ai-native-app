import type { ProgressInfo } from "@huggingface/transformers";

type ProgressListener = (percent: number) => void;

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

/**
 * Обёртка над clip.worker.ts: запрос → Promise. Воркер (и вместе с ним модель SigLIP)
 * создаётся при первом обращении, то есть при первом поиске по картинке.
 */
class ClipClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private files = new Map<string, { loaded: number; total: number }>();
  private lastPercent = -1;
  onProgress: ProgressListener | null = null;

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL("../worker/clip.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => {
      if (data.type === "progress") return this.handleProgress(data.data as ProgressInfo);
      if (data.type === "ready") return this.report(100);
      const request = this.pending.get(data.id);
      if (!request) return;
      this.pending.delete(data.id);
      if (data.type === "result") request.resolve(data.data);
      else request.reject(new Error(data.message ?? "Ошибка модели"));
    };
    this.worker.onerror = (event) => {
      for (const request of this.pending.values()) request.reject(new Error(event.message || "Воркер модели упал"));
      this.pending.clear();
      this.worker?.terminate();
      this.worker = null;
    };
    return this.worker;
  }

  /** Суммарный прогресс по байтам всех файлов модели, не чаще чем раз в 1 %. */
  private handleProgress(info: ProgressInfo) {
    if (info.status !== "progress" || !("total" in info)) return;
    this.files.set(info.file, { loaded: info.loaded, total: info.total });
    let loaded = 0;
    let total = 0;
    for (const file of this.files.values()) {
      loaded += file.loaded;
      total += file.total;
    }
    this.report(total ? (loaded / total) * 100 : 0);
  }

  private report(percent: number) {
    const rounded = Math.floor(percent);
    if (rounded === this.lastPercent) return;
    this.lastPercent = rounded;
    this.onProgress?.(rounded);
  }

  private request<T>(message: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.getWorker().postMessage({ id, ...message }, transfer);
    });
  }

  embedTexts(texts: string[]) {
    return this.request<number[][]>({ type: "embed_texts", texts });
  }

  embedImage(image: Blob) {
    return this.request<number[]>({ type: "embed_image", image });
  }
}

export const clipClient = new ClipClient();
