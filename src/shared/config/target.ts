/**
 * Адрес веб-сервиса в локальной сети. Собранное Tauri-приложение не запускает Vite-сервер,
 * поэтому прокси нет: все запросы и картинки идут напрямую на IP ноутбука с бэкендом (не localhost).
 *
 * IP меняется вместе с сетью: `npm run set-host [IP]` обновляет его здесь,
 * в CSP (src-tauri/tauri.conf.json) и в разрешениях (src-tauri/capabilities/default.json).
 * Сверить с консолью сервера: `ipconfig getifaddr en0` (macOS) / `ipconfig` (Windows).
 */
export const BACKEND_HOST = "100.65.160.170";

export const API_PORT = 8000; // FastAPI (uvicorn --host 0.0.0.0)
export const MINIO_PORT = 9000; // MinIO S3 API, картинки услуг

export const API_BASE_URL = `http://${BACKEND_HOST}:${API_PORT}`;
export const MINIO_PUBLIC_ORIGIN = `http://${BACKEND_HOST}:${MINIO_PORT}`;
