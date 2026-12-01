import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import { ROADMAP_MARCOS, ROADMAP_STATUS, ROADMAP_STATUS_LABEL, ROADMAP_STATUS_TONE } from "@/lib/mock/roadmap";
import styles from "./page.module.css";

export default function MaisPage() {
  const total = ROADMAP_MARCOS.length;
  const concluidos = ROADMAP_MARCOS.filter((m) => m.status === ROADMAP_STATUS.CONCLUIDO).length;
  const emHomolog = ROADMAP_MARCOS.filter(
    (m) => m.status === ROADMAP_STATUS.HOMOLOGACAO || m.status === ROADMAP_STATUS.EM_ANDAMENTO
  ).length;
  const pct = Math.round((concluidos / total) * 100);

  return (
    <AppShell title="Marcos do projeto">
      <div className={styles.wrap}>
        {/* Cabeçalho: contexto à esquerda, progresso à direita */}
        <header className={styles.hero}>
          <div className={styles.heroText}>
            <p className={styles.kicker}>Roadmap contratual</p>
            <h2 className={styles.heroTitle}>
              Do alicerce à entrega, <span className={styles.gold}>marco a marco.</span>
            </h2>
            <p className={styles.heroLead}>
              Acompanhe o progresso do sistema por marco contratual — o que já foi entregue,
              o que está em homologação e o que ainda está planejado.
            </p>
          </div>

          <aside className={styles.progressCard} aria-label={`${concluidos} de ${total} marcos concluídos`}>
            <div className={styles.progressNums}>
              <strong>{concluidos}</strong>
              <span>/ {total}</span>
            </div>
            <p className={styles.progressLabel}>marcos concluídos</p>
            <div className={styles.track}>
              <div className={styles.fill} style={{ width: `${pct}%` }} />
            </div>
            <div className={styles.progressMeta}>
              <span>{pct}% entregue</span>
              {emHomolog > 0 ? <span>{emHomolog} em validação</span> : null}
            </div>
          </aside>
        </header>

        {/* Linha do tempo dos marcos */}
        <ol className={styles.timeline}>
          {ROADMAP_MARCOS.map((marco) => (
            <li key={marco.slug} className={styles.item} data-status={marco.status}>
              <Link href={`/painel/mais/${marco.slug}`} className={styles.card}>
                <span className={styles.dot} aria-hidden="true">
                  {marco.status === ROADMAP_STATUS.CONCLUIDO ? (
                    <Icon name="check" size={18} />
                  ) : (
                    String(marco.numero).padStart(2, "0")
                  )}
                </span>

                <div className={styles.cardBody}>
                  <div className={styles.cardTop}>
                    <span className={styles.marcoLabel}>Marco {marco.numero}</span>
                    <Badge tone={ROADMAP_STATUS_TONE[marco.status]}>
                      {ROADMAP_STATUS_LABEL[marco.status]}
                    </Badge>
                  </div>
                  <h3 className={styles.nome}>{marco.nome}</h3>
                  <p className={styles.resumo}>{marco.resumo}</p>
                  {marco.entregas?.length ? (
                    <p className={styles.entregasMeta}>
                      <Icon name="check" size={14} />
                      {marco.entregas.length} entregas
                    </p>
                  ) : null}
                </div>

                <span className={styles.chev} aria-hidden="true">
                  <Icon name="chevronRight" size={18} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </AppShell>
  );
}
