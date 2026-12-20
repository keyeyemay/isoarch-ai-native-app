import { API_BASE_URL } from "../config/api";

interface CORSFetchConfig {
  include?: (string | RegExp)[];
  exclude?: (string | RegExp)[];
}

declare global {
  interface Window {
    /** Внедряется tauri-plugin-cors-fetch (только внутри Tauri, при app.withGlobalTauri = true). */
    CORSFetch?: { config: (config: CORSFetchConfig) => void };
    __TAURI_INTERNALS__?: unknown;
  }
}

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * Через Rust (без CORS WebView) идут только запросы к API веб-сервиса по IP сети.
 * Картинки MinIO грузятся тегом <img>, модель SigLIP — из сборки внутри Web Worker: их прокси не касается.
 */
export const setupTauriFetch = () => {
  // Только плоские поля: в v5.0.0 плагина вложенный request ломает его _deepMerge (ReferenceError: deepMerge).
  window.CORSFetch?.config({ include: [API_BASE_URL] });
};
