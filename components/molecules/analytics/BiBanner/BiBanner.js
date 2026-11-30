import Icon from "@/components/atoms/Icon/Icon";
import { metricTitle } from "@/lib/analytics/ptLabels";
import { formatDateTime } from "@/lib/format";
import styles from "./BiBanner.module.css";

// M9-D634/M9-D697 — faixa de qualidade: o primeiro bloco de todo painel de BI. Lista, antes dos números, os indicadores que não estão confiáveis
// (dado incompleto, desatualizado ou antigo). Tudo vem pronto do servidor; sem aviso, mostra só a confirmação.
// Mesmo idioma visual do cartão "NAY · Inteligência & Qualidade dos dados": painel dourado + mural de notas adesivas.
export default function BiBanner({ widget }) {
  const banner = widget.banner;
  if (!banner) return null;

  // Tudo certo: selo discreto e verde, sem poluir o topo do painel.
  if (!banner.visible) {
    return (
      <p className={styles.ok} data-bi-banner="ok">
        <span className={styles.okDot} aria-hidden="true">
          <Icon name="check" size={13} />
        </span>
        {banner.message}
      </p>
    );
  }

  const metrics = banner.degradedMetrics || [];
  return (
    <section className={styles.insights} data-bi-banner="attention">
      <header className={styles.insightsHead}>
        <h3 className={styles.insightsTitle}>
          <span className={styles.insightsSpark}><Icon name="shield" size={16} /></span>
          Qualidade dos dados
        </h3>
        <p className={styles.insightsSub}>{banner.message}</p>
      </header>

      <div className={styles.notes}>
        {metrics.map((m) => {
          const detailText = [
            m.detail || "",
            m.lastUpdateAt ? `Última atualização: ${formatDateTime(m.lastUpdateAt)}.` : (m.lastUpdateAt === undefined ? "" : "Sem atualização registrada."),
          ].filter(Boolean).join(" ");
          return (
            <article key={m.metricCode} className={styles.note}>
              <header className={styles.noteHead}>
                <span className={styles.noteIcon} aria-hidden="true"><Icon name="clock" size={16} /></span>
                <span className={styles.noteKind}>Qualidade</span>
                {m.reason ? <span className={styles.noteMetric}>{m.reason}</span> : null}
              </header>
              <h4 className={styles.noteTitle} title={m.metricCode}>{metricTitle(m.metricCode, m.title)}</h4>
              {detailText ? (
                <p className={styles.noteBody} data-bi-banner-detail>{detailText}</p>
              ) : null}
              <span className={styles.noteFold} aria-hidden="true" />
            </article>
          );
        })}
      </div>
    </section>
  );
}
