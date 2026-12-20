/** Первые 4 компоненты вектора и его размер — для наглядности на защите. */
export const embeddingPreview = (vector: number[] | null | undefined) =>
  vector ? `[${vector.slice(0, 4).map((n) => n.toFixed(3)).join(", ")}, …] · ${vector.length}` : "";
