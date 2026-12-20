import { MINIO_INTERNAL_ORIGIN, MINIO_ORIGIN } from "../../../shared/config/api";
import type { IsotopicSignature } from "../model/types";

/** http://localhost:9000/<bucket>/<key> → http://<IP сети>:9000/<bucket>/<key>; заглушки /static/ — локальный файл. */
export const toMediaSrc = (url: string): string => {
  if (url.startsWith(MINIO_INTERNAL_ORIGIN)) return MINIO_ORIGIN + url.slice(MINIO_INTERNAL_ORIGIN.length);
  if (url.startsWith("/static/")) return "";
  return url;
};

export const withMediaSrc = (signature: IsotopicSignature): IsotopicSignature => ({
  ...signature,
  image_url: toMediaSrc(signature.image_url),
  video_url: toMediaSrc(signature.video_url),
});
