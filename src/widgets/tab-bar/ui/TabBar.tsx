import "./TabBar.css";
import type { FC, ReactNode } from "react";
import { Nav } from "react-bootstrap";
import { NavLink } from "react-router-dom";
import { ROUTES, TAB_LABELS } from "../../../shared/config/routes";
import { AddIcon, FeedIcon, LoginIcon, TilesIcon } from "../../../shared/ui/icons";

const DisabledTab: FC<{ icon: ReactNode; label: string }> = ({ icon, label }) => (
  <Nav.Link as="span" disabled title="Недоступно в приложении для гостя">
    {icon}
    {label}
  </Nav.Link>
);

/**
 * Нижняя панель навигации как в SPA (ЛР5–ЛР7). Нативное приложение для гостя состоит из плитки
 * и страницы «Подробнее», поэтому «Лента», «Добавление» и «Вход» показаны неактивными.
 */
export const TabBar: FC = () => (
  <Nav as="nav" className="tab-bar">
    <DisabledTab icon={<FeedIcon />} label={TAB_LABELS.FEED} />
    <DisabledTab icon={<AddIcon />} label={TAB_LABELS.ADD} />
    {/* «Подробнее» открывается из плитки — пункт остаётся активным и там. */}
    <Nav.Link as={NavLink} to={ROUTES.LIST} className="active">
      <TilesIcon />
      {TAB_LABELS.LIST}
    </Nav.Link>
    <DisabledTab icon={<LoginIcon />} label={TAB_LABELS.LOGIN} />
  </Nav>
);
