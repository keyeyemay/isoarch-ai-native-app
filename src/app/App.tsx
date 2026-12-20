import type { FC } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { DetailsPage } from "../pages/details";
import { TilesPage } from "../pages/tiles";
import { ROUTES } from "../shared/config/routes";
import { AppLayout } from "./AppLayout";

// HashRouter: собранное Tauri-приложение раздаёт index.html только по корню (tauri://localhost/),
// поэтому маршрут хранится после #, и перезагрузка окна (Cmd+R) не ломает «Подробнее».
export const App: FC = () => (
  <HashRouter>
    <Routes>
      <Route element={<AppLayout />}>
        <Route path={ROUTES.LIST} element={<TilesPage />} />
        <Route path={ROUTES.DETAILS} element={<DetailsPage />} />
        <Route path="*" element={<Navigate to={ROUTES.LIST} replace />} />
      </Route>
    </Routes>
  </HashRouter>
);
