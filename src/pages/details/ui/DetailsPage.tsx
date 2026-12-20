import "../../../shared/ui/page.css";
import "./DetailsPage.css";
import { useEffect, type FC } from "react";
import { Alert, Button } from "react-bootstrap";
import { useNavigate, useParams } from "react-router-dom";
import {
  formatDelta,
  getSignature,
  useCurrentSignature,
  useSignaturesError,
  useSignaturesIsMock,
  useSignaturesLoading,
} from "../../../entities/isotopic-signature";
import { DEFAULT_IMAGE } from "../../../shared/config/media";
import { ROUTES } from "../../../shared/config/routes";
import { useAppDispatch } from "../../../shared/lib/redux";
import { useFallbackSrc } from "../../../shared/lib/useFallbackSrc";
import { HeartIcon } from "../../../shared/ui/icons";
import { TopNav } from "../../../widgets/top-nav";

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "—";

/** Страница «Подробнее»: GET /services/feed/{id} — фото, описания на русском и английском, изотопы. */
export const DetailsPage: FC = () => {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const signature = useCurrentSignature();
  const loading = useSignaturesLoading();
  const error = useSignaturesError();
  const isMock = useSignaturesIsMock();
  const image = useFallbackSrc(signature?.image_url, DEFAULT_IMAGE);

  useEffect(() => {
    const value = Number(id);
    if (Number.isInteger(value) && value > 0) dispatch(getSignature(value));
  }, [dispatch, id]);

  return (
    <>
      <TopNav />
      <main className="page-main details">
        <Button variant="link" className="details__back" onClick={() => navigate(ROUTES.LIST)}>
          ← Список услуг
        </Button>

        {error && !loading && <Alert variant="danger">{error}</Alert>}
        {isMock && signature && <Alert variant="warning">Сервер недоступен — показаны демонстрационные данные</Alert>}

        {signature && (
          <article className="details__card">
            <div className="details__image-wrap">
              <img className="details__image" src={image.src} alt={signature.title} onError={image.onError} />
            </div>
            <div className="details__body">
              <h1 className="details__title">{signature.title}</h1>
              <div className="details__chips">
                <span className="details__chip details__chip--c13">δ¹³C {formatDelta(signature.delta_c13)}</span>
                <span className="details__chip">δ¹⁵N {formatDelta(signature.delta_n15)}</span>
                <span className="details__likes">
                  <HeartIcon /> {signature.likes_count}
                </span>
              </div>

              <h2 className="details__subtitle">Описание исследования</h2>
              <p className="details__text">{signature.description || "—"}</p>

              <h2 className="details__subtitle">Краткое описание (EN) для поиска по фото</h2>
              <p className="details__text details__text--en">
                {signature.description_en || "Нет — услуга не участвует в поиске по картинке"}
              </p>

              <dl className="details__meta">
                <dt>Опубликовано</dt>
                <dd>{formatDate(signature.formed_at ?? signature.created_at)}</dd>
                <dt>Номер услуги</dt>
                <dd>{signature.id}</dd>
              </dl>
            </div>
          </article>
        )}
      </main>
    </>
  );
};
