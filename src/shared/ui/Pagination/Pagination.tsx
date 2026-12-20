import "./Pagination.css";
import type { FC } from "react";
import { Pagination as BootstrapPagination } from "react-bootstrap";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  /** Сколько соседних страниц показывать слева и справа от текущей */
  siblings?: number;
}

type PageItem = number | "start-ellipsis" | "end-ellipsis";

/** 1 … 4 5 [6] 7 8 … 8334: при 100 000 записей все номера страниц не выводятся. */
const getPageItems = (currentPage: number, totalPages: number, siblings: number): PageItem[] => {
  const from = Math.max(2, currentPage - siblings);
  const to = Math.min(totalPages - 1, currentPage + siblings);
  const items: PageItem[] = [1];
  if (from > 2) items.push(from === 3 ? 2 : "start-ellipsis");
  for (let page = from; page <= to; page++) items.push(page);
  if (to < totalPages - 1) items.push(to === totalPages - 2 ? totalPages - 1 : "end-ellipsis");
  if (totalPages > 1) items.push(totalPages);
  return items;
};

export const Pagination: FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  disabled = false,
  siblings = 1,
}) => {
  if (totalPages <= 1) {
    return null;
  }

  const go = (page: number) => {
    if (!disabled && page >= 1 && page <= totalPages && page !== currentPage) onPageChange(page);
  };
  const isFirst = currentPage <= 1;
  const isLast = currentPage >= totalPages;

  return (
    <BootstrapPagination className="app-pagination" aria-label="Страницы каталога">
      <BootstrapPagination.First onClick={() => go(1)} disabled={disabled || isFirst} title="Первая страница" />
      <BootstrapPagination.Prev
        onClick={() => go(currentPage - 1)}
        disabled={disabled || isFirst}
        title="Предыдущая страница"
      />
      {getPageItems(currentPage, totalPages, siblings).map((item) =>
        typeof item === "number" ? (
          <BootstrapPagination.Item
            key={item}
            active={item === currentPage}
            disabled={disabled && item !== currentPage}
            onClick={() => go(item)}
          >
            {item}
          </BootstrapPagination.Item>
        ) : (
          <BootstrapPagination.Ellipsis key={item} disabled />
        ),
      )}
      <BootstrapPagination.Next
        onClick={() => go(currentPage + 1)}
        disabled={disabled || isLast}
        title="Следующая страница"
      />
      <BootstrapPagination.Last onClick={() => go(totalPages)} disabled={disabled || isLast} title="Последняя страница" />
    </BootstrapPagination>
  );
};
