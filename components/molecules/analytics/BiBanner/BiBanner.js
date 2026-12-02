"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/atoms/Icon/Icon";
import Modal from "@/components/organisms/Modal/Modal";
import { metricTitle } from "@/lib/analytics/ptLabels";
import { formatDateTime } from "@/lib/format";
import styles from "./BiBanner.module.css";

// Módulo (prefixo do código do indicador, ex.: "crm.opportunities_won") → tela onde o dado é atualizado.
const DOMAIN_ROUTE = {
  crm: { label: "Ir para o CRM", href: "/painel/crm" },
  finance: { label: "Ir para o Financeiro", href: "/painel/financeiro" },
  financeiro: { label: "Ir para o Financeiro", href: "/painel/financeiro" },
  legal: { label: "Ir para Contratos", href: "/painel/contratos" },
  contract: { label: "Ir para Contratos", href: "/painel/contratos" },
  contracts: { label: "Ir para Contratos", href: "/painel/contratos" },
  property: { label: "Ir para Imóveis", href: "/painel/imoveis" },
  properties: { label: "Ir para Imóveis", href: "/painel/imoveis" },
  people: { label: "Ir para Contatos", href: "/painel/pessoas" },
  radar: { label: "Ir para o Radar", href: "/painel/radar" },
  construction: { label: "Ir para Obras", href: "/painel/obras" },
  obras: { label: "Ir para Obras", href: "/painel/obras" },
  inventory: { label: "Ir para o Estoque", href: "/painel/estoque" },
  estoque: { label: "Ir para o Estoque", href: "/painel/estoque" },
  ai: { label: "Ir para a NAY", href: "/painel/crm/nay" },
  nay: { label: "Ir para a NAY", href: "/painel/crm/nay" },
  billing: { label: "Ir para o Financeiro", href: "/painel/financeiro" },
  fiscal: { label: "Ir para o Financeiro", href: "/painel/financeiro" },
  correspondent: { label: "Ir para o Correspondente", href: "/painel/correspondente" },
};
const routeForMetric = (code = "") => DOMAIN_ROUTE[String(code).split(/[.:_-]/)[0]] || null;

// Detalhe (modal) de um indicador que não está confiável: por quê, quando a fonte foi
// atualizada e o que fazer. Tudo a partir do que o servidor manda (nada é calculado aqui).
function QualityDetail({ metric }) {
  return (
    <div className={styles.detail}>
      <div className={styles.detailBadges}>
        <span className={styles.detailKind}><Icon name="shield" size={13} /> Qualidade dos dados</span>
        {metric.reason ? <span className={styles.detailReason}>{metric.reason}</span> : null}
      </div>

      <section className={styles.detailSection}>
        <h4 className={styles.detailLabel}>Por que este indicador não está confiável</h4>
        <p className={styles.detailText}>
          {metric.detail
            || "A fonte deste indicador está incompleta, desatualizada ou antiga — o número exibido pode não refletir a realidade atual."}
        </p>
      </section>

      <section className={styles.detailSection}>
        <h4 className={styles.detailLabel}>Última atualização da fonte</h4>
        <p className={styles.detailText}>
          {metric.lastUpdateAt ? formatDateTime(metric.lastUpdateAt) : "Nunca registrada."}
        </p>
      </section>

      <section className={styles.detailSection}>
        <h4 className={styles.detailLabel}>O que fazer</h4>
        <p className={styles.detailText}>
          Atualize ou registre o dado na tela do módulo correspondente a este indicador. Assim que a
          fonte for atualizada, ele volta a ser considerado confiável e sai desta lista. Até lá,
          confira os números antes de tomar decisões com base neles.
        </p>
      </section>

      <p className={styles.detailCode}>Código técnico: {metric.metricCode}</p>
    </div>
  );
}

// M9-D634/M9-D697 — faixa de qualidade: o primeiro bloco de todo painel de BI. Lista, antes dos números, os indicadores que não estão confiáveis
// (dado incompleto, desatualizado ou antigo). Tudo vem pronto do servidor; sem aviso, mostra só a confirmação. Cada nota abre um detalhe (modal).
export default function BiBanner({ widget }) {
  const banner = widget.banner;
  const [selected, setSelected] = useState(null);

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
            <button key={m.metricCode} type="button" className={styles.note} onClick={() => setSelected(m)}>
              <header className={styles.noteHead}>
                <span className={styles.noteIcon} aria-hidden="true"><Icon name="clock" size={16} /></span>
                <span className={styles.noteKind}>Qualidade</span>
                {m.reason ? <span className={styles.noteMetric}>{m.reason}</span> : null}
              </header>
              <h4 className={styles.noteTitle} title={m.metricCode}>{metricTitle(m.metricCode, m.title)}</h4>
              {detailText ? (
                <p className={styles.noteBody} data-bi-banner-detail>{detailText}</p>
              ) : null}
              <span className={styles.noteChevron} aria-hidden="true"><Icon name="chevronRight" size={14} /></span>
              <span className={styles.noteFold} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? metricTitle(selected.metricCode, selected.title) : ""}
        size="lg"
        footer={selected && routeForMetric(selected.metricCode) ? (
          <Link href={routeForMetric(selected.metricCode).href} className={styles.detailCta} onClick={() => setSelected(null)}>
            {routeForMetric(selected.metricCode).label} <Icon name="chevronRight" size={16} />
          </Link>
        ) : null}
      >
        {selected ? <QualityDetail metric={selected} /> : null}
      </Modal>
    </section>
  );
}
