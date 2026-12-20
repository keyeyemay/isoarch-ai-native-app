export const ROUTES = {
  LIST: "/",
  DETAILS: "/services/:id",
} as const;

export const detailsPath = (id: number) => `/services/${id}`;

/** Пункты нижней панели навигации как в SPA. Гостю в нативном приложении доступна только «Плитка». */
export const TAB_LABELS = {
  FEED: "Лента",
  ADD: "Добавление",
  LIST: "Плитка",
  LOGIN: "Вход",
} as const;
