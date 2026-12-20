import { API_BASE_URL } from "../config/api";
import { Api } from "./Api";

/**
 * Гостевой клиент: без cookie. adapter "fetch" — запросы идут через window.fetch,
 * который в Tauri перехватывает tauri-plugin-cors-fetch и выполняет из Rust (без CORS браузера).
 */
export const api = new Api({
  baseURL: API_BASE_URL,
  adapter: "fetch",
  timeout: 15000,
});

export type { ClipCandidatesResponse, ServicePageResponse, ServiceResponse } from "./Api";
