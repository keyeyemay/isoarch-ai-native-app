import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { api } from "../../../shared/api";
import { getErrorMessage, getErrorStatus, isBackendUnavailable } from "../../../shared/lib/apiError";
import { withMediaSrc } from "../lib/mediaUrl";
import { ISOTOPIC_SIGNATURES_MOCK } from "./mock";
import type { AppliedSignatureFilter, IsotopicSignature, SignatureFilterInput } from "./types";

export const C13_MIN = -25;
export const C13_MAX = -10;
/** Карточек на странице каталога. Бэкенд допускает limit ≤ 100. */
export const PAGE_SIZE = 12;

export interface SignaturesState {
  filter: SignatureFilterInput;
  appliedFilter: AppliedSignatureFilter;
  list: IsotopicSignature[];
  currentPage: number;
  totalPages: number;
  total: number;
  current: IsotopicSignature | null;
  pending: number;
  error: string | null;
  isMock: boolean;
}

const initialFilter: SignatureFilterInput = { c13Max: String(C13_MAX), title: "", withEn: false };
const initialAppliedFilter: AppliedSignatureFilter = { c13Max: null, title: "", withEn: false };

const initialState: SignaturesState = {
  filter: initialFilter,
  appliedFilter: initialAppliedFilter,
  list: [],
  currentPage: 1,
  totalPages: 0,
  total: 0,
  current: null,
  pending: 0,
  error: null,
  isMock: false,
};

interface ThunkConfig {
  state: { signatures: SignaturesState };
  rejectValue: string;
}

/**
 * Фильтрация на клиенте — только для mock-данных (сервер недоступен).
 * С бэкендом фильтрует PostgreSQL: c13_max → delta_c13 <= x (индекс), filter → title ILIKE, with_en → description_en IS NOT NULL.
 */
export const filterSignatures = (items: IsotopicSignature[], { c13Max, title, withEn }: AppliedSignatureFilter) =>
  items.filter(
    (item) =>
      (c13Max === null || (item.delta_c13 !== null && item.delta_c13 <= c13Max)) &&
      item.title.toLowerCase().includes(title.trim().toLowerCase()) &&
      (!withEn || Boolean(item.description_en)),
  );

/** Параметры запроса из применённого фильтра: пустые значения не отправляются. */
export const filterQuery = ({ c13Max, title, withEn }: AppliedSignatureFilter) => ({
  ...(c13Max !== null && { c13_max: c13Max }),
  ...(title.trim() && { filter: title.trim() }),
  ...(withEn && { with_en: true }),
});

interface SignaturesPage {
  items: IsotopicSignature[];
  total: number;
  isMock: boolean;
}

const mockPage = (filter: AppliedSignatureFilter, page: number): SignaturesPage => {
  const items = filterSignatures(ISOTOPIC_SIGNATURES_MOCK, filter);
  return { items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: items.length, isMock: true };
};

/** Одна страница каталога: GET /services?c13_max=&filter=&with_en=&page=&limit=12. */
export const getSignaturesList = createAsyncThunk<SignaturesPage, void, ThunkConfig>(
  "signatures/getSignaturesList",
  async (_, { getState, rejectWithValue }) => {
    const { appliedFilter, currentPage } = getState().signatures;
    try {
      const { data } = await api.services.getServices({
        ...filterQuery(appliedFilter),
        page: currentPage,
        limit: PAGE_SIZE,
      });
      return { items: data.data.map(withMediaSrc), total: data.total, isMock: false };
    } catch (error) {
      if (isBackendUnavailable(error)) return mockPage(appliedFilter, currentPage);
      return rejectWithValue(getErrorMessage(error, "Не удалось загрузить сигнатуры"));
    }
  },
);

/** Страница «Подробнее»: GET /services/feed/{id}. */
export const getSignature = createAsyncThunk<{ item: IsotopicSignature; isMock: boolean }, number, ThunkConfig>(
  "signatures/getSignature",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.services.getFeedById(id);
      return { item: withMediaSrc(data), isMock: false };
    } catch (error) {
      if (isBackendUnavailable(error)) {
        const item = ISOTOPIC_SIGNATURES_MOCK.find((signature) => signature.id === id);
        if (item) return { item, isMock: true };
      }
      if (getErrorStatus(error) === 404) return rejectWithValue("Сигнатура не найдена");
      return rejectWithValue(getErrorMessage(error, "Не удалось загрузить сигнатуру"));
    }
  },
);

const thunks = [getSignaturesList, getSignature] as const;

const signaturesSlice = createSlice({
  name: "signatures",
  initialState,
  reducers: {
    setC13Input(state, { payload }: PayloadAction<string>) {
      state.filter.c13Max = payload;
    },
    setTitleInput(state, { payload }: PayloadAction<string>) {
      state.filter.title = payload;
    },
    setWithEnInput(state, { payload }: PayloadAction<boolean>) {
      state.filter.withEn = payload;
    },
    setCurrentPage(state, { payload }: PayloadAction<number>) {
      state.currentPage = Math.max(1, Math.trunc(payload) || 1);
    },
    applyFilter(state) {
      const value = Number(state.filter.c13Max);
      const c13Max =
        state.filter.c13Max === "" || Number.isNaN(value) ? C13_MAX : Math.min(C13_MAX, Math.max(C13_MIN, value));
      state.filter.c13Max = String(c13Max);
      // Граница C13_MAX = «без ограничения»: параметр не отправляется.
      state.appliedFilter = {
        c13Max: c13Max === C13_MAX ? null : c13Max,
        title: state.filter.title.trim(),
        withEn: state.filter.withEn,
      };
      state.currentPage = 1;
    },
    resetFilter(state) {
      state.filter = initialFilter;
      state.appliedFilter = { ...initialAppliedFilter };
      state.currentPage = 1;
    },
    clearCurrent(state) {
      state.current = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getSignaturesList.fulfilled, (state, { payload }) => {
        state.list = payload.items;
        state.total = payload.total;
        state.totalPages = Math.ceil(payload.total / PAGE_SIZE);
        state.isMock = payload.isMock;
      })
      .addCase(getSignature.pending, (state) => {
        state.current = null;
      })
      .addCase(getSignature.fulfilled, (state, { payload }) => {
        state.current = payload.item;
        state.isMock = payload.isMock;
      })
      .addMatcher(isPending(...thunks), (state) => {
        state.pending += 1;
        state.error = null;
      })
      .addMatcher(isFulfilled(...thunks), (state) => {
        state.pending -= 1;
      })
      .addMatcher(isRejected(...thunks), (state, { payload }) => {
        state.pending -= 1;
        state.error = typeof payload === "string" ? payload : "Ошибка запроса";
      });
  },
});

interface StateWithSignatures {
  signatures: SignaturesState;
}

const useSignaturesSelector = <T,>(selector: (state: SignaturesState) => T) =>
  useSelector((state: StateWithSignatures) => selector(state.signatures));

export const useSignatures = () => useSignaturesSelector((state) => state.list);
export const useCurrentSignature = () => useSignaturesSelector((state) => state.current);
export const useSignatureFilter = () => useSignaturesSelector((state) => state.filter);
export const useAppliedSignatureFilter = () => useSignaturesSelector((state) => state.appliedFilter);
export const useSignaturesLoading = () => useSignaturesSelector((state) => state.pending > 0);
export const useSignaturesError = () => useSignaturesSelector((state) => state.error);
export const useSignaturesIsMock = () => useSignaturesSelector((state) => state.isMock);
export const useSignaturesCurrentPage = () => useSignaturesSelector((state) => state.currentPage);
export const useSignaturesTotalPages = () => useSignaturesSelector((state) => state.totalPages);
export const useSignaturesTotal = () => useSignaturesSelector((state) => state.total);

export const {
  setC13Input: setC13InputAction,
  setTitleInput: setTitleInputAction,
  setWithEnInput: setWithEnInputAction,
  setCurrentPage: setCurrentPageAction,
  applyFilter: applyFilterAction,
  resetFilter: resetFilterAction,
  clearCurrent: clearCurrentAction,
} = signaturesSlice.actions;

export default signaturesSlice.reducer;
