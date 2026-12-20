import type { ServiceResponse } from "../../../shared/api";

export type IsotopicSignature = ServiceResponse;

/** Значения полей фильтра, как их ввёл гость (ещё не применены). */
export interface SignatureFilterInput {
  c13Max: string;
  title: string;
  withEn: boolean;
}

/** Применённый фильтр: уходит в запрос GET /services (и в /services/clip-candidates). */
export interface AppliedSignatureFilter {
  c13Max: number | null;
  title: string;
  withEn: boolean;
}

