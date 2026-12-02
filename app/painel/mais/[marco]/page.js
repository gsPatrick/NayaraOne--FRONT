import Link from "next/link";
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
  const index = ROADMAP_MARCOS.findIndex((m) => m.slug === marco.slug);
  const prev = index > 0 ? ROADMAP_MARCOS[index - 1] : null;
  const next = index < total - 1 ? ROADMAP_MARCOS[index + 1] : null;

  const isDone = marco.status === ROADMAP_STATUS.CONCLUIDO;
  const doneCount = ROADMAP_MARCOS.filter((m) => m.status === ROADMAP_STATUS.CONCLUIDO).length;
  const sectionTitle = isDone
    ? "O que foi entregue"
    : marco.status === ROADMAP_STATUS.PLANEJADO
      ? "Escopo planejado"
      : "Escopo do marco";

  return (
    <AppShell title={`Marco ${marco.numero}`} backHref="/painel/mais">
      <div className={styles.wrap}>
        {/* Trilha dos 10 marcos — contexto e navegação rápida */}
        <nav className={styles.rail} aria-label="Marcos do projeto">
          <ol className={styles.railTrack}>
            {ROADMAP_MARCOS.map((m) => {
              const current = m.slug === marco.slug;
              return (
                <li key={m.slug} className={styles.railItem}>
                  <Link
                    href={`/painel/mais/${m.slug}`}
                    className={[styles.railDot, current ? styles.railDotCurrent : ""].filter(Boolean).join(" ")}
                    data-status={m.status}
                    title={`Marco ${m.numero} — ${m.nome}`}
                    aria-current={current ? "page" : undefined}
                  >
                    {m.status === ROADMAP_STATUS.CONCLUIDO && !current ? <Icon name="check" size={13} /> : m.numero}
                  </Link>
                </li>
              );
            })}
          </ol>
          <p className={styles.railLabel}>{doneCount} de {total} marcos concluídos</p>
        </nav>

        <header className={styles.hero} data-status={marco.status}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroHead}>
            <span className={styles.node} aria-hidden="true">
              {isDone ? <Icon name="check" size={28} /> : String(marco.numero).padStart(2, "0")}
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
              <h3 className={styles.sectionTitle}>
                <span className={styles.sectionDot} aria-hidden="true" />
                {sectionTitle}
              </h3>
              <span className={styles.count}>{marco.entregas.length} itens</span>
            </div>
            <ul className={styles.entregas}>
              {marco.entregas.map((item) => (
                <li key={item} className={styles.entrega}>
                  <span className={styles.marker} aria-hidden="true">
                    {isDone ? <Icon name="check" size={14} /> : null}
                  </span>
                  <span className={styles.entregaText}>{item}</span>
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

        {/* Navegação entre marcos */}
        <nav className={styles.pager} aria-label="Navegar entre marcos">
          {prev ? (
            <Link href={`/painel/mais/${prev.slug}`} className={styles.pagerLink}>
              <Icon name="chevronRight" size={16} className={styles.pagerIconPrev} />
              <span className={styles.pagerInner}>
                <span className={styles.pagerKicker}>Marco {prev.numero}</span>
                <span className={styles.pagerName}>{prev.nome}</span>
              </span>
            </Link>
          ) : <span />}
          {next ? (
            <Link href={`/painel/mais/${next.slug}`} className={[styles.pagerLink, styles.pagerNext].join(" ")}>
              <span className={styles.pagerInner}>
                <span className={styles.pagerKicker}>Marco {next.numero}</span>
                <span className={styles.pagerName}>{next.nome}</span>
              </span>
              <Icon name="chevronRight" size={16} />
            </Link>
          ) : <span />}
        </nav>
      </div>
    </AppShell>
  );
}
