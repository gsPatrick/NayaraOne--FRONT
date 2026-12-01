"use client";

import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import {
  getOpportunity,
  listOpportunityTimeline,
  stageLabelPt,
} from "@/lib/api/crm";
import { getPeopleNames } from "@/lib/api/people";
import { listPropertiesLean } from "@/lib/api/properties";
import { apiFetch } from "@/lib/api/client";
import { leadSourceLabel } from "@/lib/labels/leadSource";
import { formatBRL, formatDateTime } from "@/lib/format";
import styles from "./page.module.css";

const TEMPERATURE = {
  HOT: { label: "Quente", tone: "danger" },
  WARM: { label: "Morna", tone: "warning" },
  COLD: { label: "Fria", tone: "info" },
};

const STAGE_TONE = { ganho: "success", perdido: "danger" };

const TIMELINE_LABELS = {
  OPPORTUNITY_CREATED: "Oportunidade criada",
  STAGE_CHANGE: "Etapa alterada",
  VISIT_SCHEDULED: "Visita agendada",
  MESSAGE_SENT: "Mensagem registrada",
  FINANCING_STATUS: "Atualização de financiamento",
};

function timelineLabel(event) {
  if (event.type === "STAGE_CHANGE") {
    const from = stageLabelPt(event.data?.fromStage);
    const to = stageLabelPt(event.data?.toStage);
    return `Etapa alterada de "${from}" para "${to}"`;
  }
  return TIMELINE_LABELS[event.type] || event.type;
}

function InfoRow({ label, children }) {
  return (
    <div className={styles.infoRow}>
      <dt className={styles.infoLabel}>{label}</dt>
      <dd className={styles.infoValue}>{children}</dd>
    </div>
  );
}

export default function OpportunityDetailPage({ params }) {
  const query = useAsyncState(
    async () => {
      const opportunity = await getOpportunity(params.id);
      if (!opportunity) return { opportunity: null, timeline: [], names: {}, properties: [], users: [] };
      const [timeline, names, properties, users] = await Promise.all([
        listOpportunityTimeline(params.id).catch(() => []),
        getPeopleNames([opportunity.personId]).catch(() => ({})),
        listPropertiesLean().catch(() => []),
        apiFetch("/users").catch(() => []),
      ]);
      return { opportunity, timeline: timeline || [], names: names || {}, properties: properties || [], users: users || [] };
    },
    { deps: [params.id], isEmpty: () => false }
  );

  // Blindagem contra dado parcial/nulo: tudo tem default e o acesso é opcional.
  const data = query.data || {};
  const opp = data.opportunity || {};
  const timeline = data.timeline || [];
  const personName = data.names?.[opp.personId] || "Sem pessoa vinculada";
  const property = (data.properties || []).find((p) => p.id === opp.propertyId) || null;
  const owner = (data.users || []).find((u) => u.id === opp.ownerUserId) || null;
  const temp = TEMPERATURE[opp.temperature] || null;
  const stageName = stageLabelPt(opp.stage);

  return (
    <AppShell title={personName} backHref="/painel/crm">
      <AsyncState
        result={query}
        loadingLabel="Carregando oportunidade…"
        emptyTitle="Oportunidade não encontrada"
        emptyDescription="Não foi possível localizar esta oportunidade."
      >
        {() =>
          data.opportunity ? (
            <div className={styles.wrap}>
              <header className={styles.header}>
                <Avatar name={personName} size="lg" className={styles.headerAvatar} />
                <div className={styles.headerInfo}>
                  <h2 className={styles.headerName}>{personName}</h2>
                  <p className={styles.headerSub}>{property ? property.name : "Sem imóvel vinculado"}</p>
                  <div className={styles.headerBadges}>
                    <Badge tone={STAGE_TONE[opp.stage] || "brand"}>{stageName}</Badge>
                    {temp ? <Badge tone={temp.tone}>{temp.label}</Badge> : null}
                    {opp.expectedValue != null ? <Badge tone="neutral">{formatBRL(opp.expectedValue)}</Badge> : null}
                  </div>
                </div>
              </header>

              <div className={styles.grid}>
                <div className={styles.mainCol}>
                  <Card title="Informações">
                    <dl className={styles.infoList}>
                      <InfoRow label="Pessoa">{personName}</InfoRow>
                      <InfoRow label="Imóvel">
                        {property ? (
                          <Link href={`/painel/imoveis/${property.id}`} className={styles.link}>{property.name}</Link>
                        ) : (
                          "Sem imóvel vinculado"
                        )}
                      </InfoRow>
                      <InfoRow label="Etapa"><Badge tone={STAGE_TONE[opp.stage] || "brand"}>{stageName}</Badge></InfoRow>
                      <InfoRow label="Temperatura">{temp ? <Badge tone={temp.tone}>{temp.label}</Badge> : "Não informada"}</InfoRow>
                      <InfoRow label="Valor esperado">{opp.expectedValue != null ? formatBRL(opp.expectedValue) : "Não informado"}</InfoRow>
                      <InfoRow label="Responsável">{owner ? owner.name : "Sem responsável definido"}</InfoRow>
                      <InfoRow label="Origem do lead">{opp.leadSource ? leadSourceLabel(opp.leadSource) : "Não informada"}</InfoRow>
                      <InfoRow label="Próxima ação">{opp.nextAction || "Nenhuma ação definida"}</InfoRow>
                      <InfoRow label="Prazo da próxima ação">{opp.nextActionDueAt ? formatDateTime(opp.nextActionDueAt) : "Sem prazo"}</InfoRow>
                      <InfoRow label="Criada em">{opp.createdAt ? formatDateTime(opp.createdAt) : "—"}</InfoRow>
                      {opp.wonReason ? <InfoRow label="Motivo do ganho">{opp.wonReason}</InfoRow> : null}
                      {opp.lostReason ? <InfoRow label="Motivo da perda">{opp.lostReason}</InfoRow> : null}
                      {opp.financingStatus ? <InfoRow label="Status do financiamento">{opp.financingStatus}</InfoRow> : null}
                    </dl>
                  </Card>
                </div>

                <div className={styles.sideCol}>
                  <Card title="Linha do tempo">
                    {timeline.length ? (
                      <ul className={styles.timeline}>
                        {timeline.map((event) => (
                          <li key={event.id} className={styles.timelineItem}>
                            <span className={styles.timelineIcon}><Icon name="clock" size={14} /></span>
                            <div className={styles.timelineBody}>
                              <span className={styles.timelineLabel}>{timelineLabel(event)}</span>
                              <span className={styles.timelineWhen}>{event.occurredAt ? formatDateTime(event.occurredAt) : "—"}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState variant="activity" title="Sem eventos" description="Nenhum evento registrado para esta oportunidade." compact />
                    )}
                  </Card>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState title="Oportunidade não encontrada" description="Não foi possível localizar esta oportunidade." />
          )
        }
      </AsyncState>
    </AppShell>
  );
}
