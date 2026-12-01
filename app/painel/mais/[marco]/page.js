import { notFound } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { ROADMAP_MARCOS, ROADMAP_STATUS, ROADMAP_STATUS_LABEL, ROADMAP_STATUS_TONE, getMarcoBySlug } from "@/lib/mock/roadmap";
import styles from "./page.module.css";

export function generateStaticParams() {
  return ROADMAP_MARCOS.map((marco) => ({ marco: marco.slug }));
}

export default function MarcoDetalhePage({ params }) {
  const marco = getMarcoBySlug(params.marco);
  if (!marco) notFound();

  const total = ROADMAP_MARCOS.length;
  const isDone = marco.status === ROADMAP_STATUS.CONCLUIDO;
  const sectionTitle = isDone
    ? "O que foi entregue"
    : marco.status === ROADMAP_STATUS.PLANEJADO
      ? "Escopo planejado"
      : "Escopo do marco";

  return (
    <AppShell title={`Marco ${marco.numero}`} backHref="/painel/mais">
      <div className={styles.wrap}>
        <header className={styles.hero} data-status={marco.status}>
          <div className={styles.heroHead}>
            <span className={styles.node} aria-hidden="true">
              {isDone ? <Icon name="check" size={26} /> : String(marco.numero).padStart(2, "0")}
            </span>
            <div className={styles.heroMeta}>
              <p className={styles.kicker}>Marco {marco.numero} de {total}</p>
              <Badge tone={ROADMAP_STATUS_TONE[marco.status]}>{ROADMAP_STATUS_LABEL[marco.status]}</Badge>
            </div>
          </div>
          <h2 className={styles.nome}>{marco.nome}</h2>
          <p className={styles.resumo}>{marco.resumo}</p>
        </header>

        {marco.entregas.length > 0 ? (
          <section className={styles.section} data-status={marco.status}>
            <div className={styles.sectionHead}>
              <h3 className={styles.sectionTitle}>{sectionTitle}</h3>
              <span className={styles.count}>{marco.entregas.length} itens</span>
            </div>
            <ul className={styles.entregas}>
              {marco.entregas.map((item) => (
                <li key={item}>
                  <span className={styles.marker} aria-hidden="true">
                    {isDone ? <Icon name="check" size={13} /> : null}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <EmptyState
            title={marco.status === ROADMAP_STATUS.PLANEJADO ? "Marco ainda não iniciado" : "Sem itens registrados"}
            description="Este marco está planejado no contrato, mas seu desenvolvimento ainda não começou."
          />
        )}
      </div>
    </AppShell>
  );
}
