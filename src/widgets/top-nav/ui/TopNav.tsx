import "./TopNav.css";
import type { FC } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../../shared/config/api";
import { ROUTES } from "../../../shared/config/routes";
import { LogoIcon } from "../../../shared/ui/icons";

export const TopNav: FC = () => (
  <header className="top-nav">
    <Link to={ROUTES.LIST} className="top-nav__logo">
      <LogoIcon />
      IsoArch AI
    </Link>
    <span className="top-nav__user" title="Адрес веб-сервиса в локальной сети">
      Гость · {API_BASE_URL.replace("http://", "")}
    </span>
  </header>
);
