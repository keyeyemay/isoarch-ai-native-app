export { API_BASE_URL } from "./target";
import { MINIO_PUBLIC_ORIGIN } from "./target";

export const BASE_PATH = import.meta.env.BASE_URL;

/** Бэкенд отдаёт ссылки на MinIO от своего имени (localhost) — приложение переписывает их на IP сети. */
export const MINIO_INTERNAL_ORIGIN = "http://localhost:9000";
export const MINIO_ORIGIN = MINIO_PUBLIC_ORIGIN;
