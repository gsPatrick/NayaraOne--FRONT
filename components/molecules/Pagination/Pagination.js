import Icon from "@/components/atoms/Icon/Icon";
import styles from "./Pagination.module.css";

// Paginação em blocos de 10: mostra 1–10, e ao avançar pra página 11 passa a mostrar 11–20, e assim por diante.
function buildPageWindow(page, totalPages) {
  const blockSize = 10;
  const block = Math.floor((Math.max(1, page) - 1) / blockSize);
  const start = block * blockSize + 1;
  const end = Math.min(start + blockSize - 1, totalPages);
  const pages = [];
  for (let i = start; i <= end; i++) pages.push(i);
  return pages;
}

export default function Pagination({
  page = 1,
  totalPages = 1,
  onChange = () => {},
  pageSize,
  pageSizeOptions = [5, 10, 15, 20, 25],
  onPageSizeChange,
}) {
  const items = buildPageWindow(page, totalPages);
  const showPageSize = pageSize !== undefined && typeof onPageSizeChange === "function";

  // Sem o que paginar (0 ou 1 página): não renderiza a barra. Cobre os três casos que incomodavam —
  // durante o loading (ainda sem dados) ela não flutua no meio/topo da tela; na lista vazia some; e
  // numa página única não aparece à toa. Só mostra quando há de fato mais de uma página.
  if (!totalPages || totalPages <= 1) return null;

  return (
    <nav className={styles.wrap} aria-label="Paginação">
      <button className={styles.step} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <Icon name="chevronRight" size={15} className={styles.stepIconPrev} />
        Anterior
      </button>
      <ul className={styles.pages}>
        {items.map((p, idx) =>
          p === "..." ? (
            <li key={`dots-${idx}`} className={styles.dots} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <button
                className={[styles.page, p === page ? styles.active : ""].filter(Boolean).join(" ")}
                onClick={() => onChange(p)}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </button>
            </li>
          )
        )}
      </ul>
      <button className={styles.step} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Próxima
        <Icon name="chevronRight" size={15} />
      </button>
      {showPageSize && (
        <label className={styles.pageSize}>
          Itens por página:
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      )}
    </nav>
  );
}
