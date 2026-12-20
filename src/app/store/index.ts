import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { signaturesReducer } from "../../entities/isotopic-signature";
import { imageSearchReducer } from "../../features/image-search";

export const store = configureStore({
  reducer: combineReducers({
    signatures: signaturesReducer,
    // Эмбеддинги описаний (по 768 чисел) кешируются здесь — проверки сериализуемости для них отключены.
    imageSearch: imageSearchReducer,
  }),
  middleware: (getDefault) =>
    getDefault({
      immutableCheck: { ignoredPaths: ["imageSearch.textEmbeddings", "imageSearch.imageEmbedding"] },
      serializableCheck: { ignoredPaths: ["imageSearch.textEmbeddings", "imageSearch.imageEmbedding"] },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
