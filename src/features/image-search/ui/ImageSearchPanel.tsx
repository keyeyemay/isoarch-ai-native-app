import "./ImageSearchPanel.css";
import { useEffect, useRef, useState, type ChangeEvent, type FC } from "react";
import { Alert, Button, Form, ProgressBar } from "react-bootstrap";
import { useAppDispatch } from "../../../shared/lib/redux";
import { embeddingPreview } from "../lib/embeddingPreview";
import { THRESHOLD_MAX, THRESHOLD_MIN, TOP_K_MAX, TOP_K_MIN } from "../config";
import {
  resetSearchAction,
  searchByImage,
  setThresholdAction,
  setTopKAction,
  useImageSearch,
  type SearchStage,
} from "../model/imageSearchSlice";

const STAGE_LABEL: Partial<Record<SearchStage, string>> = {
  candidates: "Загрузка услуг с английским описанием…",
  texts: "Вычисление эмбеддингов описаний…",
  image: "Вычисление эмбеддинга картинки…",
};


export const ImageSearchPanel: FC = () => {
  const dispatch = useAppDispatch();
  const state = useImageSearch();
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }, [imageUrl]);

  const busy = state.stage === "candidates" || state.stage === "texts" || state.stage === "image";
  const loadingModel = busy && !state.modelLoaded && state.stage !== "candidates";

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageUrl(URL.createObjectURL(file));
    dispatch(searchByImage(file));
  };

  const handleReset = () => {
    setImageUrl(null);
    dispatch(resetSearchAction());
    if (inputRef.current) inputRef.current.value = "";
  };

  const cachedCount = Object.keys(state.textEmbeddings).length;

  return (
    <section className="image-search" aria-label="Поиск по картинке">
      <h2 className="image-search__title">Поиск по фото</h2>
      <p className="image-search__hint">
        Загрузите изображение — SigLIP сравнит его с английскими описаниями услуг.
      </p>

      <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFile} />

      <div className="image-search__row">
        {imageUrl ? (
          <img src={imageUrl} alt="Запрос" className="image-search__preview" />
        ) : (
          <div className="image-search__placeholder">Нет фото</div>
        )}
        <div className="image-search__actions">
          <Button size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? "Поиск…" : "Загрузить фото"}
          </Button>
          <Button size="sm" variant="outline-danger" onClick={handleReset} disabled={busy || state.stage === "idle"}>
            Сбросить
          </Button>
        </div>
      </div>

      {loadingModel && (
        <div className="image-search__progress">
          <span>Загрузка нейросети (один раз за сеанс)</span>
          <ProgressBar now={state.modelProgress} label={`${state.modelProgress}%`} animated />
        </div>
      )}
      {busy && STAGE_LABEL[state.stage] && <p className="image-search__stage">{STAGE_LABEL[state.stage]}</p>}
      {state.error && <Alert variant="danger" className="image-search__alert">{state.error}</Alert>}

      <div className="image-search__params">
        <Form.Label htmlFor="clip-threshold" className="image-search__label">
          Порог сходства: <strong>{state.threshold.toFixed(2)}</strong>
        </Form.Label>
        <Form.Range
          id="clip-threshold"
          min={THRESHOLD_MIN}
          max={THRESHOLD_MAX}
          step={0.01}
          value={state.threshold}
          onChange={(event) => dispatch(setThresholdAction(Number(event.target.value)))}
        />
        <Form.Label htmlFor="clip-topk" className="image-search__label">
          Top K: <strong>{state.topK}</strong>
        </Form.Label>
        <Form.Range
          id="clip-topk"
          min={TOP_K_MIN}
          max={TOP_K_MAX}
          step={1}
          value={state.topK}
          onChange={(event) => dispatch(setTopKAction(Number(event.target.value)))}
        />
      </div>

      <dl className="image-search__debug">
        <dt>Эмбеддингов описаний в Redux</dt>
        <dd>
          {cachedCount}
          {state.stage === "done" && ` (в этом поиске вычислено: ${state.lastComputed})`}
        </dd>
        {state.imageEmbedding && (
          <>
            <dt>Эмбеддинг картинки</dt>
            <dd className="image-search__vector">{embeddingPreview(state.imageEmbedding)}</dd>
          </>
        )}
      </dl>
    </section>
  );
};

