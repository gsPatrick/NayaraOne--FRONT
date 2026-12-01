"use client";

import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import StatTile from "@/components/molecules/StatTile/StatTile";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import Table from "@/components/organisms/Table/Table";
import CrmNavMenu from "@/components/molecules/CrmNavMenu/CrmNavMenu";
import { getCrmDashboard, fromApiStage, stageLabelPt, LOST_REASON_LABELS, listOutcomeReasons } from "@/lib/api/crm";
import { lostReasonLabels } from "../opportunityRules";
import { STAGES } from "@/lib/mock/opportunities";
import { formatBRL, formatDateTime } from "@/lib/format";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import styles from "./page.module.css";

const PROPOSAL_STATUS_LABELS = {
  DRAFT: "Rascunho",
  SENT: "Enviada",
  UNDER_NEGOTIATION: "Em negociação",
  ACCEPTED: "Aceita",
  REJECTED: "Recusada",
  EXPIRED: "Expirada",
};

function stageLabel(apiStage) {
  const key = fromApiStage(apiStage);
  return STAGES.find((s) => s.key === key)?.label || stageLabelPt(apiStage);
}

export default function CrmDashboardPage() {
  // M9-D850: carregando, vazio real, 403, sem conexão e "tentar de novo" vêm do padrão único de estados.
  // Os números vêm do escopo de carteira de quem vê (corretor: só a carteira dele; M3-17). Os rótulos dos motivos são os
  // configurados pela empresa (GET /crm/outcome-reasons).
  const dashboardQuery = useAsyncState(async () => {
    const [data, catalog] = await Promise.all([getCrmDashboard(), listOutcomeReasons()]);
    return { ...data, reasonLabels: { ...LOST_REASON_LABELS, ...lostReasonLabels(catalog) } };
  }, { key: "crm-dashboard" });
  // Blindagem: a API pode devolver o dashboard parcial (ex.: sem oportunidades/propostas
  // quando a carteira está vazia). Normaliza com defaults pra nunca quebrar o render.
  const raw = dashboardQuery.data || {};
  const dashboard = {
    generatedAt: null,
    conversionRate: null,
    ...raw,
    opportunities: { total: 0, open: 0, closed: {}, byStage: {}, ...(raw.opportunities || {}) },
    proposals: { total: 0, acceptedValue: 0, byStatus: {}, ...(raw.proposals || {}) },
    staleOpportunities: { count: 0, items: [], ...(raw.staleOpportunities || {}) },
    topLostReasons: raw.topLostReasons || [],
    avgTimeInStageByStageDays: raw.avgTimeInStageByStageDays || {},
    reasonLabels: raw.reasonLabels || {},
  };

  return (
    <AppShell title="Painel de indicadores">
      <AsyncState result={dashboardQuery} loadingLabel="Carregando indicadores..." emptyTitle="Sem dados" emptyDescription="Nenhum indicador disponível.">
        {() => (
        <>
          <div className={styles.grid}>
            <StatTile label="Oportunidades no total" value={dashboard.opportunities.total} tone="neutral" icon="chart" />
            <StatTile label="Em aberto" value={dashboard.opportunities.open} tone="info" icon="clock" />
            <StatTile
              label="Taxa de conversão"
              value={dashboard.conversionRate != null ? `${(dashboard.conversionRate * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "Sem conversões ainda"}
              tone="success"
              icon="check"
            />
            <StatTile label="Valor de propostas aceitas" value={formatBRL(dashboard.proposals.acceptedValue)} tone="success" icon="money" />
          </div>

          <div className={styles.row}>
            <Card title="Oportunidades por etapa" subtitle="Contagem por etapa do funil, incluindo etapas terminais">
              {Object.keys(dashboard.opportunities.byStage).length === 0 ? (
                <EmptyState icon="chart" title="Sem oportunidades" description="Nenhuma oportunidade cadastrada ainda." />
              ) : (
                <div className={styles.barList}>
                  {Object.entries(dashboard.opportunities.byStage).map(([stage, total]) => {
                    const max = Math.max(...Object.values(dashboard.opportunities.byStage), 1);
                    return (
                      <div className={styles.barRow} key={stage}>
                        <span className={styles.barLabel}>{stageLabel(stage)}</span>
                        <div className={styles.barTrack}>
                          <div className={styles.barFill} style={{ width: `${(total / max) * 100}%` }} />
                        </div>
                        <span className={styles.barValue}>{total}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card title="Fechamentos" subtitle="Ganhos, perdas e desistências">
              <div className={styles.closedGrid}>
                <StatTile label="Ganhas" value={dashboard.opportunities.closed.won} tone="success" icon="check" />
                <StatTile label="Perdidas" value={dashboard.opportunities.closed.lost} tone="danger" icon="close" />
                <StatTile label="Desistências (entre as perdidas)" value={dashboard.opportunities.closed.withdrawn} tone="neutral" icon="ban" />
              </div>
            </Card>
          </div>

          <div className={styles.row}>
            <Card title="Principais motivos de perda" subtitle="Agregado sobre o motivo estruturado de perda">
              {dashboard.topLostReasons.length === 0 ? (
                <EmptyState icon="chart" title="Sem perdas registradas" description="Nenhuma oportunidade perdida com motivo registrado." />
              ) : (
                <div className={styles.barList}>
                  {dashboard.topLostReasons.map((r) => (
                    <div className={styles.barRow} key={r.reason}>
                      <span className={styles.barLabel}>
                        {r.inEnum ? (dashboard.reasonLabels[r.reason] || r.reason) : r.reason}
                        {!r.inEnum ? <Badge tone="neutral" className={styles.legacyBadge}>legado</Badge> : null}
                      </span>
                      <span className={styles.barValue}>{r.total}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Propostas por status" subtitle={`${dashboard.proposals.total} propostas no total`}>
              {Object.keys(dashboard.proposals.byStatus).length === 0 ? (
                <EmptyState icon="signature" title="Sem propostas" description="Nenhuma proposta cadastrada ainda." />
              ) : (
                <div className={styles.barList}>
                  {Object.entries(dashboard.proposals.byStatus).map(([status, total]) => (
                    <div className={styles.barRow} key={status}>
                      <span className={styles.barLabel}>{PROPOSAL_STATUS_LABELS[status] || status}</span>
                      <span className={styles.barValue}>{total}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className={styles.row}>
            <Card
              title="Oportunidades estagnadas"
              subtitle="Abertas, com próxima ação vencida"
            >
              {dashboard.staleOpportunities.count === 0 ? (
                <EmptyState icon="check" title="Nenhuma estagnada" description="Toda oportunidade aberta tem próxima ação em dia." />
              ) : (
                <>
                  <p className={styles.staleCount}>{dashboard.staleOpportunities.count} oportunidade(s) sem atividade</p>
                  <Table
                    columns={[
                      { key: "stage", label: "Etapa", render: (r) => stageLabel(r.stage) },
                      { key: "nextAction", label: "Próxima ação" },
                      { key: "nextActionDueAt", label: "Venceu em", render: (r) => formatDateTime(r.nextActionDueAt) },
                    ]}
                    rows={dashboard.staleOpportunities.items}
                    emptyMessage="Nenhuma oportunidade estagnada."
                  />
                </>
              )}
            </Card>

            <Card title="Tempo médio parado por etapa" subtitle="Dias desde a última mudança de estágio — oportunidades abertas">
              {Object.keys(dashboard.avgTimeInStageByStageDays).length === 0 ? (
                <EmptyState icon="clock" title="Sem dados" description="Nenhuma oportunidade aberta no momento." />
              ) : (
                <div className={styles.barList}>
                  {Object.entries(dashboard.avgTimeInStageByStageDays).map(([stage, info]) => (
                    <div className={styles.stageTimeRow} key={stage}>
                      <span className={styles.barLabel}>{stageLabel(stage)}</span>
                      <span className={styles.barValue}>{info.avgDays.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}d ({info.total})</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <p className={styles.generatedAt}>Gerado em {formatDateTime(dashboard.generatedAt)}</p>
        </>
        )}
      </AsyncState>

      <StickyActionBar>
        <CrmNavMenu />
      </StickyActionBar>
    </AppShell>
  );
}
