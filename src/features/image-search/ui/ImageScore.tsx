import type { FC } from "react";
import { embeddingPreview } from "../lib/embeddingPreview";

interface Props {
  score: number;
  text: string | null | undefined;
  embedding: number[] | undefined;
}

/** Сходство карточки с картинкой запроса и английское описание, по которому оно посчитано. */
export const ImageScore: FC<Props> = ({ score, text, embedding }) => (
  <div className="image-score">
    <div>
      Сходство: <span className="image-score__value">{score.toFixed(3)}</span>
    </div>
    {text && <div className="image-score__text">“{text}”</div>}
    {embedding && <div className="image-score__vector">{embeddingPreview(embedding)}</div>}
  </div>
);
