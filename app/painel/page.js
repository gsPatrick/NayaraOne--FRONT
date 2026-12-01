"use client";

// =============================================================================
// PAINEL — tela inicial. Design aprovado (hero enxuto, grade bento, gráficos
// coloridos e o mural NAY de Inteligência & Qualidade), alimentado 100% por DADOS
// REAIS. A carga segue o padrão único de estados (useAsyncState + AsyncState,
// M9-D940): cada seção só aparece com a permissão `can.*`, e a falha de uma seção
// só avisa ("Parte do painel não carregou") sem derrubar as demais.
// As 7 abas vivem em ./painelTabs.js e as peças de UI em ./painelShared.js.
// =============================================================================

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import { useCompany } from "@/lib/context/CompanyContext";
import Card from "@/components/molecules/Card/Card";
import Icon from "@/components/atoms/Icon/Icon";
import Tabs from "@/components/molecules/Tabs/Tabs";
import Alert from "@/components/molecules/Alert/Alert";
import AreaChart from "@/components/molecules/AreaChart/AreaChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { loadPainelOverview } from "./loadPainelOverview";
import { AVAILABILITY_STATUS_LABELS } from "@/lib/mock/properties";
import { STAGES } from "@/lib/mock/opportunities";
import { fetchActivityFeed } from "@/lib/api/audit";
import { ROLE_LABELS } from "@/lib/mock/people";
import { matchRadarToProperties } from "@/lib/radarMatching";
import { formatBRLCompact, isOverdue } from "@/lib/format";
import { hasPermission } from "@/lib/rbac/permissions";
import { GlassKpi, AccentStat, StickyNote, QualityGauge, paint, goldRamp, computeDataQuality, buildNayNotes } from "./painelShared";
import { buildPainelTabs } from "./painelTabs";
import styles from "./page.module.css";

const CLOSED_STAGES = ["ganho", "perdido"];
// Etapas do pipeline (funil) em ordem — exclui fechadas e nutrição.
const PIPELINE_STAGES = STAGES.filter((s) => !["ganho", "perdido", "nurture"].includes(s.key));
const STATUS_COLORS = { AVAILABLE: "var(--color-success)", RENTED: "var(--color-info)", SOLD: "var(--color-brand)", WITHDRAWN: "var(--color-warning)" };

const QUICK_ACTIONS = [
  { label: "Novo imóvel", href: "/painel/imoveis/novo", icon: "building", permission: "properties:create" },
  { label: "Novo contato", href: "/painel/pessoas/novo", icon: "users", permission: "people:create" },
  { label: "Novo radar", href: "/painel/radar/novo", icon: "radar", permission: "radar:create" },
  { label: "Nova empresa", href: "/painel/empresas/novo", icon: "layers", permission: "companies:create" },
];

export default function PainelPage() {
  // M9-D940: carregando, erro, sem acesso e sem conexão vêm do padrão único de estados; falha de uma seção só avisa.
  const painelQuery = useAsyncState(() => loadPainelOverview(), { key: "painel", isEmpty: () => false });
  const [noteFilter, setNoteFilter] = useState("todos");
  // Saudação com o nome de quem está logado + relógio ao vivo (atualiza a cada minuto).
  const { user } = useCompany();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  const overview = painelQuery.data;
  const can = useMemo(() => overview?.can || {}, [overview]);
  const failedSections = useMemo(() => overview?.failed || [], [overview]);
  const properties = useMemo(() => overview?.properties || [], [overview]);
  // PERF: o painel usa um RESUMO de pessoas (contagens + recentes) em vez da lista inteira.
  const peopleSummary = useMemo(() => overview?.peopleSummary || { total: 0, byType: { PF: 0, PJ: 0 }, byRole: {}, recent: [] }, [overview]);
  const peopleNames = useMemo(() => overview?.peopleNames || {}, [overview]);
  const duplicatePairs = useMemo(() => overview?.duplicatePairs || [], [overview]);
  const opportunities = useMemo(() => overview?.opportunities || [], [overview]);
  const radars = useMemo(() => overview?.radars || [], [overview]);
  const companies = useMemo(() => overview?.companies || [], [overview]);
  const users = useMemo(() => overview?.users || [], [overview]);

  const personName = (id) => peopleNames[id] || "Sem pessoa vinculada";

  // ---- Visão geral ----
  const activeProperties = useMemo(() => properties.filter((p) => p.availabilityStatus === "AVAILABLE"), [properties]);
  const openOpportunities = useMemo(() => opportunities.filter((o) => !CLOSED_STAGES.includes(o.stage)), [opportunities]);
  const overdueOpportunities = useMemo(
    () => openOpportunities.filter((o) => isOverdue(o.nextActionDueAt)).sort((a, b) => new Date(a.nextActionDueAt) - new Date(b.nextActionDueAt)),
    [openOpportunities]
  );
  const radarsWithMatch = useMemo(() => radars.filter((r) => matchRadarToProperties(r, properties).length > 0), [radars, properties]);
  // Atividade recente vem ENRIQUECIDA da API (GET /audit-log/feed) — não mais do mock.
  const [recentActivity, setRecentActivity] = useState([]);
  useEffect(() => {
    let alive = true;
    fetchActivityFeed({ limit: 6 }).then((rows) => { if (alive) setRecentActivity(rows); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // ---- Imóveis ----
  const propertiesByType = useMemo(() => {
    const counts = {};
    properties.forEach((p) => { counts[p.type] = (counts[p.type] || 0) + 1; });
    return Object.entries(counts).map(([label, value]) => ({ label, value }));
  }, [properties]);
  const propertiesByTypeChart = useMemo(() => paint(propertiesByType), [propertiesByType]);
  const propertiesByStatus = useMemo(() => {
    const counts = {};
    properties.forEach((p) => { counts[p.availabilityStatus] = (counts[p.availabilityStatus] || 0) + 1; });
    return counts;
  }, [properties]);
  const statusChart = useMemo(
    () => Object.entries(propertiesByStatus).map(([status, value]) => ({ label: AVAILABILITY_STATUS_LABELS[status] || status, value, color: STATUS_COLORS[status] || "var(--color-ink-muted)" })),
    [propertiesByStatus]
  );
  const totalPortfolioValue = useMemo(() => properties.reduce((sum, p) => sum + (p.activeOffer?.askingPrice || 0), 0), [properties]);
  // ÚLTIMOS MEXIDOS: ordena por updatedAt DESC (não createdAt) e pega os 5 mais recentes.
  const recentProperties = useMemo(
    () => [...properties].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)).slice(0, 5),
    [properties]
  );
  // Tendência REAL: novos imóveis por mês (createdAt) nos últimos 6 meses.
  const propertiesTrend = useMemo(() => {
    const now = new Date();
    const buckets = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), value: 0 });
    }
    const index = Object.fromEntries(buckets.map((b, i) => [b.key, i]));
    properties.forEach((p) => {
      const raw = p.createdAt || p.updatedAt;
      if (!raw) return;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (key in index) buckets[index[key]].value += 1;
    });
    return buckets;
  }, [properties]);

  // ---- Contatos (do resumo do servidor) ----
  const peopleTotal = peopleSummary.total;
  const peoplePF = peopleSummary.byType?.PF || 0;
  const peoplePJ = peopleSummary.byType?.PJ || 0;
  const peopleByRole = useMemo(
    () => Object.entries(peopleSummary.byRole || {}).map(([code, value]) => ({ label: ROLE_LABELS[code] || code, value, code })),
    [peopleSummary]
  );
  const peopleByRoleChart = useMemo(() => paint(peopleByRole), [peopleByRole]);
  const duplicatesCount = duplicatePairs.length;
  const recentPeople = peopleSummary.recent || [];

  // ---- CRM ----
  const oppByStage = useMemo(() => {
    const counts = {};
    opportunities.forEach((o) => { counts[o.stage] = (counts[o.stage] || 0) + 1; });
    return STAGES.map((s) => ({ label: s.label, value: counts[s.key] || 0, key: s.key }));
  }, [opportunities]);
  const funnelStages = useMemo(() => {
    const counts = {};
    opportunities.forEach((o) => { counts[o.stage] = (counts[o.stage] || 0) + 1; });
    return goldRamp(PIPELINE_STAGES.map((s) => ({ label: s.label, value: counts[s.key] || 0 })));
  }, [opportunities]);
  const wonOpportunities = useMemo(() => opportunities.filter((o) => o.stage === "ganho"), [opportunities]);
  const lostOpportunities = useMemo(() => opportunities.filter((o) => o.stage === "perdido"), [opportunities]);
  const winRate = wonOpportunities.length + lostOpportunities.length > 0
    ? Math.round((wonOpportunities.length / (wonOpportunities.length + lostOpportunities.length)) * 100)
    : 0;
  const oppResult = useMemo(() => [
    { label: "Ganhas", value: wonOpportunities.length, color: "var(--color-success)" },
    { label: "Perdidas", value: lostOpportunities.length, color: "var(--color-danger)" },
    { label: "Em aberto", value: openOpportunities.length, color: "var(--color-info)" },
  ], [wonOpportunities, lostOpportunities, openOpportunities]);

  // ---- Radar ----
  const radarsWithoutMatch = radars.length - radarsWithMatch.length;
  const totalMatches = useMemo(() => radars.reduce((sum, r) => sum + matchRadarToProperties(r, properties).length, 0), [radars, properties]);
  const recentRadars = useMemo(() => [...radars].slice(-5).reverse(), [radars]);

  // ---- Empresas & Unidades ----
  const activeCompanies = useMemo(() => companies.filter((c) => c.status === "ACTIVE"), [companies]);
  const totalUnits = useMemo(() => companies.reduce((sum, c) => sum + c.units.length, 0), [companies]);
  const usersByCompany = useMemo(
    () => companies.map((c) => ({ label: c.name, value: users.filter((u) => u.memberships.some((m) => m.company === c.name)).length })),
    [companies, users]
  );
  const unitsByCompany = useMemo(() => companies.map((c) => ({ label: c.name, value: c.units.length })), [companies]);

  // ---- Usuários ----
  const activeUsers = useMemo(() => users.filter((u) => u.status === "Ativo"), [users]);
  const usersByRole = useMemo(() => {
    const counts = {};
    users.forEach((u) => u.memberships.forEach((m) => { counts[m.role] = (counts[m.role] || 0) + 1; }));
    return Object.entries(counts).map(([label, value]) => ({ label, value }));
  }, [users]);

  if (!overview) {
    return (
      <AppShell title="Painel">
        <AsyncState result={painelQuery} loadingLabel="Carregando painel..." />
      </AppShell>
    );
  }

  const h = now.getHours();
  const greeting = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const firstName = (user?.name || user?.preferredName || "").trim().split(/\s+/)[0] || "";
  const rawDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long" }).format(now);
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1); // "Segunda-feira, 30 de novembro"
  const timeLabel = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(now);

  const quickActions = QUICK_ACTIONS.filter((action) => hasPermission(action.permission));

  // KPIs do hero e indicadores bento — reais e com o gate da sua origem.
  const heroKpis = [
    can.properties && { label: "Imóveis ativos", value: activeProperties.length, hint: `de ${properties.length} no portfólio` },
    can.opportunities && { label: "Oportunidades abertas", value: openOpportunities.length, hint: `${overdueOpportunities.length} com ação vencida` },
    can.people && { label: "Contatos", value: peopleTotal.toLocaleString("pt-BR"), hint: `${peoplePJ} PJ · ${peoplePF} PF` },
  ].filter(Boolean);

  const bentoStats = [
    can.properties && { accent: "gold", icon: "money", label: "Valor em portfólio", value: formatBRLCompact(totalPortfolioValue), trend: `${activeProperties.length} ativos de ${properties.length}`, trendTone: "neutral" },
    can.people && { accent: "blue", icon: "users", label: "Contatos", value: peopleTotal.toLocaleString("pt-BR"), trend: `${peoplePJ} PJ · ${peoplePF} PF`, trendTone: "neutral" },
    can.opportunities && { accent: "green", icon: "check", label: "Taxa de conversão", value: `${winRate}%`, trend: `${wonOpportunities.length} ganhas · ${lostOpportunities.length} perdidas`, trendTone: winRate >= 50 ? "success" : "neutral", trendIcon: winRate >= 50 ? "arrowUpCircle" : undefined },
    can.radars && { accent: "violet", icon: "radar", label: "Radares com match", value: radarsWithMatch.length, trend: `${totalMatches} matches`, trendTone: "neutral" },
    can.opportunities && { accent: "red", icon: "document", label: "Ações vencidas", value: overdueOpportunities.length, trend: overdueOpportunities.length > 0 ? "precisam de atenção" : "tudo em dia", trendTone: overdueOpportunities.length > 0 ? "danger" : "success", trendIcon: overdueOpportunities.length > 0 ? "clock" : undefined },
    can.companies && { accent: "teal", icon: "layers", label: "Empresas e unidades", value: `${companies.length} · ${totalUnits}`, trend: can.users ? `${users.length} usuários` : `${activeCompanies.length} ativas`, trendTone: "neutral" },
  ].filter(Boolean);

  const quality = computeDataQuality({ can, failedSections, properties, peopleTotal, duplicatesCount });
  const allNotes = buildNayNotes({
    can, failedSections, totalPortfolioValue, activeProperties, properties, winRate,
    wonOpportunities, lostOpportunities, radars, radarsWithMatch, totalMatches,
    overdueOpportunities, duplicatesCount, activeUsers, users,
  });
  const notes = allNotes.filter((n) => noteFilter === "todos" || n.kind === noteFilter);
  const hasCharts = can.properties || can.opportunities || can.people;

  const tabs = buildPainelTabs({
    can, analyticsAllowed: hasPermission("analytics:read"), personName,
    properties, opportunities, radars, companies, users,
    recentProperties, recentPeople, recentRadars, recentActivity,
    activeProperties, openOpportunities, overdueOpportunities,
    radarsWithMatch, radarsWithoutMatch, totalMatches,
    propertiesByStatus, totalPortfolioValue, propertiesByTypeChart, statusChart,
    peopleTotal, peoplePF, peoplePJ, duplicatesCount, peopleByRoleChart,
    oppByStage, wonOpportunities, lostOpportunities, winRate, funnelStages, oppResult,
    activeCompanies, totalUnits, usersByCompany, unitsByCompany,
    activeUsers, usersByRoleCount: usersByRole,
  });

  return (
    <AppShell title="Painel">
      <div className={styles.page}>
        {/* ---------- HERO (enxuto; sem "versão teste") ---------- */}
        <section className={styles.hero}>
          <span className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroMain}>
            <h1 className={styles.heroTitle}>{greeting}{firstName ? `, ${firstName}` : ""}!</h1>
            <p className={styles.heroSub}>{dateLabel} · {timeLabel}</p>
          </div>
          {heroKpis.length > 0 ? (
            <div className={styles.heroStats}>
              {heroKpis.map((k) => (
                <GlassKpi key={k.label} label={k.label} value={k.value} hint={k.hint} />
              ))}
            </div>
          ) : null}
        </section>

        {failedSections.length > 0 ? (
          <Alert tone="warning" title="Parte do painel não carregou">
            Algumas seções não puderam ser carregadas agora. As demais informações abaixo estão atualizadas.
          </Alert>
        ) : null}

        {quickActions.length > 0 ? (
          <div className={styles.quickActions}>
            {quickActions.map((action) => (
              <Link href={action.href} className={styles.quickAction} key={action.href}>
                <Icon name={action.icon} size={16} />
                {action.label}
              </Link>
            ))}
          </div>
        ) : null}

        {/* ---------- GRADE BENTO DE INDICADORES ---------- */}
        {bentoStats.length > 0 ? (
          <section className={styles.bento}>
            {bentoStats.map((s) => (
              <AccentStat key={s.label} accent={s.accent} icon={s.icon} label={s.label} value={s.value} trend={s.trend} trendTone={s.trendTone} trendIcon={s.trendIcon} />
            ))}
          </section>
        ) : null}

        {/* ---------- GRÁFICOS COLORIDOS (pares alinhados ao gate; linhas sempre cheias) ---------- */}
        {hasCharts ? (
          <section className={styles.charts}>
            {can.properties ? (
              <>
                <Card title="Imóveis por tipo" subtitle="Alterne a visualização" className={styles.cFeature}>
                  {propertiesByTypeChart.length ? <SwitchableChart items={propertiesByTypeChart} defaultType="donut" /> : <EmptyState compact title="Nenhum imóvel cadastrado ainda." />}
                </Card>
                <Card title="Portfólio por status" subtitle="Situação de disponibilidade" className={styles.cDonut}>
                  {statusChart.length ? <PieChart items={statusChart} donut /> : <EmptyState compact title="Sem imóveis para exibir." />}
                </Card>
                <Card title="Novos imóveis por mês" subtitle="Cadastros nos últimos 6 meses" className={styles.cWide}>
                  <AreaChart items={propertiesTrend} color="var(--color-brand)" />
                </Card>
              </>
            ) : null}
            {can.opportunities ? (
              <>
                <Card title="Funil de vendas" subtitle="Oportunidades por etapa" className={styles.cFeature}>
                  <ColumnChart items={funnelStages} />
                </Card>
                <Card title="Resultado das oportunidades" subtitle="Ganhas, perdidas e em aberto" className={styles.cDonut}>
                  <PieChart items={oppResult} donut />
                </Card>
              </>
            ) : null}
            {can.people ? (
              <Card title="Contatos por papel" subtitle="Distribuição da base" className={styles.cWide}>
                {peopleByRoleChart.length ? <ColumnChart items={peopleByRoleChart} /> : <EmptyState compact title="Nenhum contato cadastrado ainda." />}
              </Card>
            ) : null}
          </section>
        ) : null}

        {/* ---------- NAY · Inteligência & Qualidade dos dados ---------- */}
        {allNotes.length > 0 ? (
          <section className={styles.insights}>
            <header className={styles.insightsHead}>
              <div>
                <h2 className={styles.insightsTitle}>
                  <span className={styles.insightsSpark}><Icon name="shield" size={16} /></span>
                  NAY · Inteligência &amp; Qualidade dos dados
                </h2>
                <p className={styles.insightsSub}>Insights automáticos e pendências de cadastro, a partir dos seus dados reais.</p>
              </div>
              <div className={styles.filter} role="tablist" aria-label="Filtrar notas">
                {[
                  { key: "todos", label: "Todos" },
                  { key: "ia", label: "IA" },
                  { key: "qualidade", label: "Qualidade" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={noteFilter === f.key}
                    className={[styles.filterBtn, noteFilter === f.key ? styles.filterActive : ""].filter(Boolean).join(" ")}
                    onClick={() => setNoteFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </header>
            <div className={styles.board}>
              <QualityGauge score={quality.score} text={quality.text} badges={quality.badges} />
              <div className={styles.notes}>
                {notes.length > 0 ? notes.map((n) => <StickyNote key={n.id} note={n} />) : <EmptyState compact variant="search" title="Nenhuma nota neste filtro." />}
              </div>
            </div>
          </section>
        ) : null}

        {/* ---------- ABAS (./painelTabs.js) ---------- */}
        <section className={styles.tabsSection}>
          <Tabs items={tabs} />
        </section>
      </div>
    </AppShell>
  );
}
