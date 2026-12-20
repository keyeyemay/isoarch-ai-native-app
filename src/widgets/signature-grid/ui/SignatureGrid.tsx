import "./SignatureGrid.css";
import type { FC, ReactNode } from "react";
import { Button, Col, Row } from "react-bootstrap";
import { SignatureTile, type IsotopicSignature } from "../../../entities/isotopic-signature";

interface Props {
  signatures: IsotopicSignature[];
  loading: boolean;
  onOpen: (id: number) => void;
  onReset?: () => void;
  emptyText?: string;
  /** Блок для конкретной карточки (сходство при поиске по картинке). */
  renderExtra?: (item: IsotopicSignature) => ReactNode;
}

const GRID_COLUMNS = { xs: 2, sm: 3, md: 3, lg: 3, xl: 4 } as const;

export const SignatureGrid: FC<Props> = ({
  signatures,
  loading,
  onOpen,
  onReset,
  emptyText = "Ничего не найдено по заданному фильтру",
  renderExtra,
}) => (
  <div className="grid">
    {signatures.length > 0 && (
      <Row {...GRID_COLUMNS} className="grid__row">
        {signatures.map((item) => (
          <Col key={item.id} className="grid__col">
            <SignatureTile {...item} onOpen={() => onOpen(item.id)} extra={renderExtra?.(item)} />
          </Col>
        ))}
      </Row>
    )}

    {!signatures.length && !loading && (
      <div className="empty-state">
        <p>{emptyText}</p>
        {onReset && (
          <Button variant="secondary" size="sm" onClick={onReset}>
            Сбросить
          </Button>
        )}
      </div>
    )}
  </div>
);
