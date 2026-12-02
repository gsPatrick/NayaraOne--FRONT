"use client";

import { useState } from "react";
import Modal from "@/components/organisms/Modal/Modal";
import FreshnessBadge from "@/components/molecules/analytics/FreshnessBadge/FreshnessBadge";
import { incompleteReason, metricTooltip } from "@/lib/analytics/panelText";
import { metricTitle } from "@/lib/analytics/ptLabels";
import styles from "./MetricDetailModal.module.css";

// Detalhe (modal) de um indicador do painel: estado de atualização, por que está incompleto (ou descrição),
// o que fazer e o código técnico. Tudo a partir do que a API devolve (nada é calculado aqui).
function MetricDetail({ widget }) {
  const metric = widget.metric || {};
  const incomplete = metric.incomplete;
  return (
    <div className={styles.detail}>
      <div className={styles.detailBadges}>
        <FreshnessBadge metric={metric} />
        {metric.valueNatureLabel ? <span className={styles.detailNature}>{metric.valueNatureLabel}</span> : null}
      </div>

      {!incomplete && metric.formatted ? (
        <section className={styles.detailSection}>
          <h4 className={styles.detailLabel}>Valor atual</h4>
          <p className={styles.detailValue}>{metric.formatted}</p>
        </section>
      ) : null}

      <section className={styles.detailSection}>
        <h4 className={styles.detailLabel}>{incomplete ? "Por que está incompleto" : "Sobre este indicador"}</h4>
        <p className={styles.detailText}>{incomplete ? incompleteReason(metric) : metricTooltip(widget, metric)}</p>
      </section>

      {incomplete ? (
        <section className={styles.detailSection}>
          <h4 className={styles.detailLabel}>O que fazer</h4>
          <p className={styles.detailText}>
            Registre ou atualize o dado na origem deste indicador. Assim que a fonte for gravada para a
            data do painel, o número aparece aqui e o indicador sai de &quot;Dado incompleto&quot;.
          </p>
        </section>
      ) : null}

      <p className={styles.detailCode}>Código técnico: {widget.metricCode}</p>
    </div>
  );
}

// Hook: deixa o card inteiro abrir o detalhe em modal. Cliques em links/botões internos (Ver detalhe,
// link do widget) seguem seu próprio caminho. Devolve as props pro <article> e o <Modal> pronto pra renderizar.
export function useMetricCardModal(widget) {
  const [open, setOpen] = useState(false);
  const onClick = (e) => { if (e.target.closest("a, button")) return; setOpen(true); };
  const onKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); }
  };
  const cardProps = { role: "button", tabIndex: 0, onClick, onKeyDown, "data-clickable": "true" };
  const modal = (
    <Modal open={open} onClose={() => setOpen(false)} title={metricTitle(widget.metricCode, widget.title)} size="lg">
      {open ? <MetricDetail widget={widget} /> : null}
    </Modal>
  );
  return { cardProps, modal };
}
