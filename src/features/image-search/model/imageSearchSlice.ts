import { createAsyncThunk, createSelector, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import {
  filterQuery,
  withMediaSrc,
  type IsotopicSignature,
  type SignaturesState,
} from "../../../entities/isotopic-signature";
import { api } from "../../../shared/api";
import { getErrorMessage } from "../../../shared/lib/apiError";
import { clipClient } from "../lib/clipClient";
import { cosineSimilarity } from "../lib/math";
import {
  CLIP_THRESHOLD,
  CLIP_TOP_K,
  THRESHOLD_MAX,
  THRESHOLD_MIN,
  TOP_K_MAX,
  TOP_K_MIN,
} from "../config";

/** Кешированный эмбеддинг описания: text нужен, чтобы пересчитать вектор, если описание изменили в БД. */
export interface CachedTextEmbedding {
  text: string;
  vector: number[];
}

export interface ScoredId {
  id: number;
  score: number;
}

export type SearchStage = "idle" | "candidates" | "texts" | "image" | "done" | "error";

export interface ImageSearchState {
  /** Эмбеддинги описаний по id услуги: считаются один раз при первом поиске и живут до закрытия приложения. */
  textEmbeddings: Record<number, CachedTextEmbedding>;
  modelProgress: number;
  modelLoaded: boolean;
  stage: SearchStage;
  /** Услуги с description_en под текущим фильтром каталога. */
  candidates: IsotopicSignature[];
  /** Все кандидаты, отсортированные по сходству; порог и TopK применяются в селекторе. */
  scores: ScoredId[];
  imageEmbedding: number[] | null;
  /** Сколько описаний векторизовано в последнем поиске (0 — всё взято из кеша Redux). */
  lastComputed: number;
  threshold: number;
  topK: number;
  error: string | null;
}

const initialState: ImageSearchState = {
  textEmbeddings: {},
  modelProgress: 0,
  modelLoaded: false,
  stage: "idle",
  candidates: [],
  scores: [],
  imageEmbedding: null,
  lastComputed: 0,
  threshold: CLIP_THRESHOLD,
  topK: CLIP_TOP_K,
  error: null,
};

interface RootLike {
  signatures: SignaturesState;
  imageSearch: ImageSearchState;
}

interface SearchResult {
  candidates: IsotopicSignature[];
  scores: ScoredId[];
  imageEmbedding: number[];
  computed: number;
}

/**
 * Поиск похожих карточек по картинке:
 * 1. GET /services/clip-candidates — услуги с английским описанием под текущим фильтром каталога;
 * 2. эмбеддинги описаний, которых нет в Redux (или текст которых изменился), считаются в воркере и кешируются;
 * 3. эмбеддинг картинки;
 * 4. косинусное сходство с каждым описанием, сортировка по убыванию.
 */
export const searchByImage = createAsyncThunk<SearchResult, Blob, { state: RootLike; rejectValue: string }>(
  "imageSearch/searchByImage",
  async (image, { getState, dispatch, rejectWithValue }) => {
    clipClient.onProgress = (percent) => dispatch(modelProgress(percent));
    try {
      dispatch(setStage("candidates"));
      const { appliedFilter } = getState().signatures;
      // with_en у кандидатов подразумевается всегда.
      const { with_en: _withEn, ...query } = filterQuery(appliedFilter);
      const { data } = await api.services.getClipCandidates(query);
      const candidates = data.data.filter((item) => item.description_en).map(withMediaSrc);

      const cache = getState().imageSearch.textEmbeddings;
      const missing = candidates.filter((item) => cache[item.id]?.text !== item.description_en);
      if (missing.length) {
        dispatch(setStage("texts"));
        const texts = missing.map((item) => item.description_en!);
        const vectors = await clipClient.embedTexts(texts);
        dispatch(textEmbeddingsComputed(missing.map((item, i) => ({ id: item.id, text: texts[i], vector: vectors[i] }))));
      }

      dispatch(setStage("image"));
      const imageEmbedding = await clipClient.embedImage(image);

      const embeddings = getState().imageSearch.textEmbeddings;
      const scores = candidates
        .map((item) => ({ id: item.id, score: cosineSimilarity(imageEmbedding, embeddings[item.id].vector) }))
        .sort((a, b) => b.score - a.score);
      return { candidates, scores, imageEmbedding, computed: missing.length };
    } catch (error) {
      if (error instanceof Error && !("isAxiosError" in error)) return rejectWithValue(error.message);
      return rejectWithValue(getErrorMessage(error, "Не удалось загрузить услуги для поиска"));
    }
  },
);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const imageSearchSlice = createSlice({
  name: "imageSearch",
  initialState,
  reducers: {
    modelProgress(state, { payload }: PayloadAction<number>) {
      state.modelProgress = payload;
      if (payload >= 100) state.modelLoaded = true;
    },
    setStage(state, { payload }: PayloadAction<SearchStage>) {
      state.stage = payload;
    },
    textEmbeddingsComputed(state, { payload }: PayloadAction<({ id: number } & CachedTextEmbedding)[]>) {
      for (const { id, text, vector } of payload) state.textEmbeddings[id] = { text, vector };
    },
    setThreshold(state, { payload }: PayloadAction<number>) {
      state.threshold = clamp(payload, THRESHOLD_MIN, THRESHOLD_MAX);
    },
    setTopK(state, { payload }: PayloadAction<number>) {
      state.topK = clamp(Math.round(payload) || TOP_K_MIN, TOP_K_MIN, TOP_K_MAX);
    },
    /** Сброс результатов; кеш эмбеддингов описаний остаётся. */
    resetSearch(state) {
      state.stage = "idle";
      state.candidates = [];
      state.scores = [];
      state.imageEmbedding = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchByImage.pending, (state) => {
        state.error = null;
        state.scores = [];
        state.imageEmbedding = null;
      })
      .addCase(searchByImage.fulfilled, (state, { payload }) => {
        state.stage = "done";
        state.modelLoaded = true;
        state.candidates = payload.candidates;
        state.scores = payload.scores;
        state.imageEmbedding = payload.imageEmbedding;
        state.lastComputed = payload.computed;
      })
      .addCase(searchByImage.rejected, (state, { payload }) => {
        state.stage = "error";
        state.error = payload ?? "Ошибка поиска по картинке";
      });
  },
});

export const { modelProgress, setStage, textEmbeddingsComputed } = imageSearchSlice.actions;
export const {
  setThreshold: setThresholdAction,
  setTopK: setTopKAction,
  resetSearch: resetSearchAction,
} = imageSearchSlice.actions;

export interface ImageSearchHit {
  item: IsotopicSignature;
  score: number;
  embedding: number[] | undefined;
}

const selectState = (state: { imageSearch: ImageSearchState }) => state.imageSearch;

/** Результаты: сходство ≥ порога, не более TopK, по убыванию сходства. */
export const selectImageSearchHits = createSelector([selectState], (state): ImageSearchHit[] => {
  const byId = new Map(state.candidates.map((item) => [item.id, item]));
  return state.scores
    .filter(({ score }) => score >= state.threshold)
    .slice(0, state.topK)
    .map(({ id, score }) => ({ item: byId.get(id)!, score, embedding: state.textEmbeddings[id]?.vector }));
});

export const useImageSearch = () => useSelector(selectState);
export const useImageSearchHits = () => useSelector(selectImageSearchHits);

export default imageSearchSlice.reducer;
