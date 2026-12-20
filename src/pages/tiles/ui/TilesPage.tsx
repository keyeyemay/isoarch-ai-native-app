import "../../../shared/ui/page.css";
import "./TilesPage.css";
import { useEffect, type FC } from "react";
import { Alert, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import {
  applyFilterAction,
  getSignaturesList,
  resetFilterAction,
  setC13InputAction,
  setCurrentPageAction,
  setTitleInputAction,
  setWithEnInputAction,
  useAppliedSignatureFilter,
  useSignatureFilter,
  useSignatures,
  useSignaturesCurrentPage,
  useSignaturesError,
  useSignaturesIsMock,
  useSignaturesLoading,
  useSignaturesTotal,
  useSignaturesTotalPages,
} from "../../../entities/isotopic-signature";
import { C13Filter } from "../../../features/c13-filter";
import {
  ImageScore,
  ImageSearchPanel,
  resetSearchAction,
  useImageSearch,
  useImageSearchHits,
} from "../../../features/image-search";
import { detailsPath } from "../../../shared/config/routes";
import { API_BASE_URL } from "../../../shared/config/api";
import { useAppDispatch } from "../../../shared/lib/redux";
import { Pagination } from "../../../shared/ui/Pagination";
import { SignatureGrid } from "../../../widgets/signature-grid";
import { TopNav } from "../../../widgets/top-nav";

/** Страница «Список услуг»: каталог с фильтрами и пагинацией + поиск похожих карточек по фото. */
export const TilesPage: FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const signatures = useSignatures();
  const filter = useSignatureFilter();
  const appliedFilter = useAppliedSignatureFilter();
  const loading = useSignaturesLoading();
  const error = useSignaturesError();
  const isMock = useSignaturesIsMock();
  const currentPage = useSignaturesCurrentPage();
  const totalPages = useSignaturesTotalPages();
  const total = useSignaturesTotal();

  const search = useImageSearch();
  const hits = useImageSearchHits();
  const searchActive = search.stage !== "idle";

  // Страница или применённый фильтр изменились — запрос одной страницы каталога.
  useEffect(() => {
    dispatch(getSignaturesList());
  }, [dispatch, currentPage, appliedFilter]);

  const handleApply = () => {
    dispatch(applyFilterAction());
    dispatch(resetSearchAction()); // кандидаты поиска зависят от фильтра — результаты устарели
  };
  const handleReset = () => {
    dispatch(resetFilterAction());
    dispatch(resetSearchAction());
  };
  const handlePageChange = (page: number) => {
    dispatch(setCurrentPageAction(page));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const handleOpen = (id: number) => navigate(detailsPath(id));

  return (
    <>
      <TopNav />
      <main className="page-main">
        <div className="page-header">
          <h1 className="page-title">Изотопные сигнатуры</h1>
          <div className="page-title__bar" />
        </div>

        <div className="tiles-layout">
          <div className="tiles-layout__filters">
            <C13Filter
              c13Value={filter.c13Max}
              title={filter.title}
              withEn={filter.withEn}
              setC13Value={(value) => dispatch(setC13InputAction(value))}
              setTitle={(value) => dispatch(setTitleInputAction(value))}
              setWithEn={(value) => dispatch(setWithEnInputAction(value))}
              onApply={handleApply}
              onReset={handleReset}
              isApplied={appliedFilter.c13Max !== null || appliedFilter.title !== "" || appliedFilter.withEn}
              disabled={loading}
            />
            <ImageSearchPanel />
          </div>
          {(isMock || error) && (
            <div className="tiles-layout__alerts">
            {isMock && (
              <Alert variant="warning" className="page-alert">
                Сервер {API_BASE_URL} недоступен — показаны демонстрационные данные
              </Alert>
            )}
            {error && <Alert variant="danger" className="page-alert">{error}</Alert>}
            </div>
          )}

          <section className="tiles-layout__grid" aria-label="Каталог сигнатур">
            {searchActive ? (
              <>
                <div className="tiles-layout__summary tiles-layout__summary--search">
                  <span>
                    Похожие по фото: {hits.length} из {search.candidates.length} услуг с описанием EN · порог{" "}
                    {search.threshold.toFixed(2)} · Top {search.topK}
                  </span>
                  <Button size="sm" variant="link" onClick={() => dispatch(resetSearchAction())}>
                    ← к каталогу
                  </Button>
                </div>
                <SignatureGrid
                  signatures={search.stage === "done" ? hits.map((hit) => hit.item) : []}
                  loading={search.stage !== "done"}
                  onOpen={handleOpen}
                  emptyText="Нет услуг со сходством выше порога — уменьшите порог или загрузите другое фото"
                  renderExtra={(item) => {
                    const hit = hits.find((entry) => entry.item.id === item.id);
                    return hit && <ImageScore score={hit.score} text={item.description_en} embedding={hit.embedding} />;
                  }}
                />
              </>
            ) : (
              <>
                {totalPages > 0 && (
                  <p className="tiles-layout__summary">
                    Найдено {total.toLocaleString("ru-RU")} · страница {currentPage.toLocaleString("ru-RU")} из{" "}
                    {totalPages.toLocaleString("ru-RU")}
                  </p>
                )}
                <SignatureGrid signatures={signatures} loading={loading} onOpen={handleOpen} onReset={handleReset} />
                <nav className="tiles-layout__pagination" aria-label="Пагинация каталога">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                    disabled={loading}
                  />
                </nav>
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
};
