"use client";

// =============================================================================
// PAINEL — conteúdo das 7 ABAS, no layout reforçado aprovado (gráfico herói +
// satélites, grades sempre cheias) porém alimentado 100% por DADOS REAIS.
// buildPainelTabs(ctx) recebe os números já derivados em page.js e devolve só a
// apresentação. Cada aba segue o gate `can.*` exatamente como o painel real.
// =============================================================================

import Link from "next/link";
import Card from "@/components/molecules/Card/Card";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import UserAvatar from "@/components/molecules/UserAvatar/UserAvatar";
import BarList from "@/components/molecules/BarList/BarList";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import Table from "@/components/organisms/Table/Table";
import CommandCenter from "@/components/organisms/CommandCenter/CommandCenter"; // M9-D685
import { matchRadarToProperties, PROPERTY_TYPE_LABELS } from "@/lib/radarMatching";
import { STATUS_TONE, STATUS_LABELS } from "@/lib/mock/people";
import { ACTION_LABELS, ENTITY_TYPE_LABELS } from "@/lib/mock/auditLog";
import { formatBRL, formatBRLCompact, formatDateTime } from "@/lib/format";
import { TabStatGrid, Headline, MiniRow, PropertyShowcase, CompanyCard, AlertNote, paint, CAT } from "./painelShared";
import styles from "./page.module.css";

// Rotas reais por tipo de entidade (atividade recente) — preserva os hrefs do painel.
const ENTITY_HREF = {
  Property: (id) => `/painel/imoveis/${id}`,
  Person: (id) => `/painel/pessoas/${id}`,
  Company: (id) => `/painel/empresas/${id}`,
  User: (id) => `/painel/usuarios/${id}`,
  PropertyRadar: (id) => `/painel/radar/${id}`,
};
const ACTION_ICON = { CREATE: "plus", UPDATE: "settings", DELETE: "trash", LOGIN: "logout", STATUS_CHANGE: "shield" };

// Cor por categoria de atividade (vem da API): fundo suave + cor do ícone.
const ACTIVITY_CAT_COLOR = {
  create: { soft: "var(--color-success-soft)", strong: "var(--color-success)" },
  update: { soft: "var(--color-info-soft)", strong: "var(--color-info)" },
  delete: { soft: "var(--color-danger-soft)", strong: "var(--color-danger)" },
  status: { soft: "var(--color-warning-soft)", strong: "var(--color-warning)" },
  auth: { soft: "var(--color-brand-soft)", strong: "var(--color-brand-active)" },
  finance: { soft: "var(--color-brand-soft)", strong: "var(--color-brand-active)" },
  property: { soft: "var(--color-brand-soft)", strong: "var(--color-brand-active)" },
  legal: { soft: "var(--color-info-soft)", strong: "var(--color-info)" },
  crm: { soft: "var(--color-info-soft)", strong: "var(--color-info)" },
  people: { soft: "var(--color-success-soft)", strong: "var(--color-success)" },
  compras: { soft: "var(--color-warning-soft)", strong: "var(--color-warning)" },
  marketing: { soft: "var(--color-info-soft)", strong: "var(--color-info)" },
  integration: { soft: "var(--color-canvas-sunken)", strong: "var(--color-ink-soft)" },
  ia: { soft: "var(--color-brand-soft)", strong: "var(--color-brand-active)" },
  governance: { soft: "var(--color-canvas-sunken)", strong: "var(--color-ink-soft)" },
  other: { soft: "var(--color-canvas-sunken)", strong: "var(--color-ink-muted)" },
};

export function buildPainelTabs(ctx) {
  const {
    can, analyticsAllowed, personName,
    properties, opportunities, radars, companies, users,
    recentProperties, recentPeople, recentRadars, recentActivity,
    activeProperties, openOpportunities, overdueOpportunities,
    radarsWithMatch, radarsWithoutMatch, totalMatches,
    propertiesByStatus, totalPortfolioValue, propertiesByTypeChart, statusChart,
    peopleTotal, peoplePF, peoplePJ, duplicatesCount, peopleByRoleChart,
    oppByStage, wonOpportunities, lostOpportunities, winRate, funnelStages, oppResult,
    activeCompanies, totalUnits, usersByCompany, unitsByCompany,
    activeUsers, usersByRoleCount,
  } = ctx;

  // ---- agregados exclusivos das abas (dos mesmos arrays reais) ----
  const cityCounts = {};
  properties.forEach((p) => { const c = p.city || "Sem cidade"; cityCounts[c] = (cityCounts[c] || 0) + 1; });
  const propertiesByCity = paint(Object.entries(cityCounts).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 5), [CAT.blue]);

  const valueByTypeMap = {};
  properties.forEach((p) => { if (p.activeOffer?.askingPrice) valueByTypeMap[p.type] = (valueByTypeMap[p.type] || 0) + p.activeOffer.askingPrice; });
  const valueByType = Object.entries(valueByTypeMap).map(([label, value]) => ({ label, value, displayValue: formatBRLCompact(value), color: CAT.green })).sort((a, b) => b.value - a.value);

  const pfpjChart = [
    { label: "Pessoas físicas", value: peoplePF, color: CAT.blue },
    { label: "Pessoas jurídicas", value: peoplePJ, color: CAT.gold },
  ];

  const oppByStageChart = paint(oppByStage.filter((s) => s.value > 0), [CAT.blue]);

  const radarMatchesTop = paint(
    radars.map((r) => ({ label: personName(r.personId), value: matchRadarToProperties(r, properties).length }))
      .filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 5),
    [CAT.gold]
  );
  const coberturaChart = [
    { label: "Com match", value: radarsWithMatch.length, color: "var(--color-success)" },
    { label: "Sem match", value: radarsWithoutMatch, color: "var(--color-brand)" },
  ];
  const topRadar = radarMatchesTop[0];
  const radarAlerts = [
    { accent: "green", icon: "radar", title: `${radarsWithMatch.length} com match`, text: `${totalMatches} imóveis compatíveis distribuídos entre os radares ativos.` },
    { accent: "gold", icon: "clock", title: `${radarsWithoutMatch} sem match`, text: "Perfis de busca ainda sem imóvel compatível na base." },
    topRadar
      ? { accent: "blue", icon: "mapPin", title: "Radar em destaque", text: `${topRadar.label} lidera com ${topRadar.value} match${topRadar.value === 1 ? "" : "es"}.` }
      : { accent: "blue", icon: "mapPin", title: "Sem destaques", text: "Nenhum radar com match para destacar no momento." },
  ];

  const companyCards = companies.map((c) => ({ id: c.id, name: c.name, units: c.units.length, users: usersByCompany.find((x) => x.label === c.name)?.value || 0, active: c.status === "ACTIVE" }));
  const unitsByCompanyChart = paint(unitsByCompany, [CAT.blue]);
  const usersByCompanyChart = paint(usersByCompany, [CAT.gold]);

  const usersByRoleChart = paint(usersByRoleCount);
  const ativosChart = [
    { label: "Ativos", value: activeUsers.length, color: "var(--color-success)" },
    { label: "Suspensos", value: users.length - activeUsers.length, color: "var(--color-danger)" },
  ];

  const showcaseItems = recentProperties.map((p) => ({
    id: p.id, name: p.name, internalCode: p.internalCode, city: p.city, coverPhoto: p.coverPhoto,
    priceLabel: p.activeOffer ? formatBRL(p.activeOffer.askingPrice) : "Sem oferta ativa",
    suffix: p.activeOffer?.offerType === "RENT" ? "/mês" : null,
  }));

  // ---- listas reutilizadas (ações vencidas + atividade) ----
  const overdueList = (
    <div className={styles.miniList}>
      {overdueOpportunities.slice(0, 5).map((o) => (
        <MiniRow key={o.id} href="/painel/crm" avatarName={personName(o.personId)} title={personName(o.personId)} subtitle={o.nextAction} right={<span className={styles.due}>{formatDateTime(o.nextActionDueAt)}</span>} />
      ))}
    </div>
  );
  // Atividade recente já vem ENRIQUECIDA da API (title, category, icon, entity.href).
  const activityList = (
    <div className={styles.miniList}>
      {recentActivity.map((entry) => {
        const c = ACTIVITY_CAT_COLOR[entry.category] || ACTIVITY_CAT_COLOR.other;
        return (
          <MiniRow
            key={entry.id}
            icon={entry.icon || "document"}
            iconStyle={{ background: c.soft, color: c.strong }}
            avatar={entry.actor?.id ? (
              <UserAvatar name={entry.actor.name || entry.actorName} avatarUrl={entry.actor.avatarUrl} userId={entry.actor.id} size="sm" />
            ) : null}
            title={entry.title}
            subtitle={entry.detail ? `${formatDateTime(entry.occurredAt)} · ${entry.detail}` : formatDateTime(entry.occurredAt)}
            right={entry.entity?.href ? <Link href={entry.entity.href} className={styles.activityLink}>ver</Link> : null}
          />
        );
      })}
    </div>
  );

  // ---- ABA: Visão geral (gate misto; constrói as linhas conforme a permissão) ----
  const visaoGeral = (
    <div className={styles.tabPane}>
      {analyticsAllowed ? <CommandCenter /> : null}
      <TabStatGrid items={[
        can.properties && { label: "Imóveis ativos", value: activeProperties.length, tone: "success", icon: "building" },
        can.opportunities && { label: "Oportunidades abertas", value: openOpportunities.length, tone: "info", icon: "chart" },
        can.radars && { label: "Radares com match", value: radarsWithMatch.length, icon: "radar" },
        can.opportunities && { label: "Ações vencidas", value: overdueOpportunities.length, tone: overdueOpportunities.length > 0 ? "danger" : "success", icon: "document" },
      ].filter(Boolean)} />
      {can.opportunities ? (
        <div className={styles.tab8_4}>
          <Card title="Funil de vendas" subtitle="Oportunidades por etapa" className={styles.fillV}>
            <Headline value={`${winRate}% de conversão`} badge={`${wonOpportunities.length} ganhas · ${lostOpportunities.length} perdidas`} tone={winRate >= 50 ? "success" : "warning"} />
            <ColumnChart items={funnelStages} />
          </Card>
          <Card title="Resultado" subtitle="Ganhas, perdidas e em aberto" className={styles.fillDonut}>
            <PieChart items={oppResult} donut />
          </Card>
        </div>
      ) : null}
      <div className={can.opportunities ? styles.tabTwo : undefined}>
        {can.opportunities ? (
          <Card title="Ações vencidas" subtitle={overdueOpportunities.length === 0 ? "Nenhuma pendência no momento" : "Oportunidades com próxima ação atrasada"}>
            {overdueOpportunities.length === 0 ? (
              <EmptyState variant="done" title="Tudo em dia" description="Nenhuma ação vencida no momento — bom trabalho." compact />
            ) : overdueList}
          </Card>
        ) : null}
        <Card title="Atividade recente" subtitle="Últimas movimentações da equipe">
          {recentActivity.length === 0 ? (
            <EmptyState variant="activity" title="Sem atividade recente" description="As ações da equipe (cadastros, atualizações e mais) aparecem aqui." compact />
          ) : activityList}
        </Card>
      </div>
    </div>
  );

  // ---- ABA: Imóveis ----
  const imoveis = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Total de imóveis", value: properties.length, icon: "building" },
        { label: "Disponíveis", value: propertiesByStatus.AVAILABLE || 0, tone: "success", icon: "check" },
        { label: "Alugados", value: propertiesByStatus.RENTED || 0, tone: "info", icon: "document" },
        { label: "Valor em portfólio", value: formatBRLCompact(totalPortfolioValue), icon: "money" },
      ]} />
      <div className={styles.tab8_4}>
        <Card title="Imóveis por tipo" subtitle="Alterne a visualização" className={styles.fillV}>
          {propertiesByTypeChart.length ? <SwitchableChart items={propertiesByTypeChart} defaultType="donut" /> : <EmptyState compact title="Nenhum imóvel cadastrado ainda." />}
        </Card>
        <Card title="Disponibilidade" subtitle="Status do portfólio" className={styles.fillDonut}>
          {statusChart.length ? <PieChart items={statusChart} donut /> : <EmptyState compact title="Sem imóveis para exibir." />}
        </Card>
      </div>
      <div className={styles.tabTwo}>
        <Card title="Imóveis por cidade" subtitle="Onde está o portfólio" className={styles.fillV}>
          {propertiesByCity.length ? <BarList items={propertiesByCity} /> : <EmptyState compact title="Sem cidades cadastradas ainda." />}
        </Card>
        <Card title="Valor por tipo" subtitle="Soma das ofertas ativas" className={styles.fillV}>
          {valueByType.length ? <BarList items={valueByType} /> : <EmptyState compact title="Sem ofertas ativas cadastradas." />}
        </Card>
      </div>
      <Card title="Últimos mexidos" subtitle="Imóveis atualizados recentemente">
        <PropertyShowcase items={showcaseItems} />
      </Card>
    </div>
  );

  // ---- ABA: Contatos ----
  const contatos = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Total de contatos", value: peopleTotal.toLocaleString("pt-BR"), icon: "users" },
        { label: "Pessoas físicas", value: peoplePF, icon: "users" },
        { label: "Pessoas jurídicas", value: peoplePJ, icon: "layers" },
        { label: "Possíveis duplicatas", value: duplicatesCount, tone: duplicatesCount > 0 ? "warning" : "success", icon: "shield" },
      ]} />
      <div className={styles.tab8_4}>
        <Card title="Contatos por papel" subtitle="Clientes, proprietários, locatários e fornecedores" className={styles.fillV}>
          <Headline value={`${peopleTotal.toLocaleString("pt-BR")} contatos`} />
          {peopleByRoleChart.length ? <ColumnChart items={peopleByRoleChart} /> : <EmptyState compact title="Sem papéis cadastrados ainda." />}
        </Card>
        <Card title="Pessoa física × jurídica" subtitle="Composição da base" className={styles.fillDonut}>
          {peopleTotal > 0 ? <PieChart items={pfpjChart} donut /> : <EmptyState compact title="Nenhum contato cadastrado ainda." />}
        </Card>
      </div>
      <Card title="Cadastrados recentemente" subtitle="Últimos contatos adicionados">
        {recentPeople.length === 0 ? <EmptyState compact title="Nenhum contato cadastrado ainda." /> : (
          <div className={styles.miniList}>
            {recentPeople.map((p) => (
              <MiniRow key={p.id} href={`/painel/pessoas/${p.id}`} avatarName={p.legalName} title={p.legalName} subtitle={p.personType === "PF" ? "Pessoa física" : "Pessoa jurídica"} right={<Badge tone={STATUS_TONE[p.status] || "neutral"}>{STATUS_LABELS[p.status] || p.status}</Badge>} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  // ---- ABA: CRM ----
  const crm = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Oportunidades no funil", value: opportunities.length, icon: "chart" },
        { label: "Abertas", value: openOpportunities.length, tone: "info", icon: "chart" },
        { label: "Taxa de conversão", value: `${winRate}%`, delta: `${wonOpportunities.length} ganhas · ${lostOpportunities.length} perdidas`, tone: winRate >= 50 ? "success" : "warning", icon: "check" },
        { label: "Ações vencidas", value: overdueOpportunities.length, tone: overdueOpportunities.length > 0 ? "danger" : "success", icon: "document" },
      ]} />
      <div className={styles.tab8_4}>
        <Card title="Funil de vendas" subtitle="Oportunidades por etapa" className={styles.fillV}>
          <Headline value={`${winRate}% de conversão`} badge={`${openOpportunities.length} em aberto`} tone={winRate >= 50 ? "success" : "warning"} />
          <ColumnChart items={funnelStages} />
        </Card>
        <Card title="Resultado" subtitle="Ganhas, perdidas e em aberto" className={styles.fillDonut}>
          <PieChart items={oppResult} donut />
        </Card>
      </div>
      <div className={styles.tabTwo}>
        <Card title="Oportunidades por etapa" subtitle="Distribuição no funil" className={styles.fillV}>
          {oppByStageChart.length ? <BarList items={oppByStageChart} /> : <EmptyState compact title="Nenhuma oportunidade cadastrada ainda." />}
        </Card>
        <Card title="Ações vencidas" subtitle="Precisam de retorno imediato">
          {overdueOpportunities.length === 0 ? <EmptyState compact title="Nenhuma ação vencida." /> : overdueList}
        </Card>
      </div>
    </div>
  );

  // ---- ABA: Radar ----
  const radar = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Radares ativos", value: radars.length, icon: "radar" },
        { label: "Com match", value: radarsWithMatch.length, tone: "success", icon: "check" },
        { label: "Sem match", value: radarsWithoutMatch, tone: "neutral", icon: "radar" },
        { label: "Total de matches", value: totalMatches, tone: "info", icon: "chart" },
      ]} />
      <div className={styles.tab8_4}>
        <Card title="Radares com mais matches" subtitle="Top perfis de busca" className={styles.fillV}>
          {radarMatchesTop.length ? <BarList items={radarMatchesTop} /> : <EmptyState compact title="Nenhum radar com match no momento." />}
        </Card>
        <Card title="Cobertura" subtitle="Perfis com e sem resultado" className={styles.fillDonut}>
          {radars.length ? <PieChart items={coberturaChart} donut /> : <EmptyState compact title="Nenhum radar cadastrado ainda." />}
        </Card>
      </div>
      <Card title="Radares recentes" subtitle="Perfis de busca e resultados">
        {recentRadars.length === 0 ? <EmptyState compact title="Nenhum radar cadastrado ainda." /> : (
          <div className={styles.miniList}>
            {recentRadars.map((r) => {
              const matches = matchRadarToProperties(r, properties);
              return (
                <MiniRow key={r.id} href={`/painel/radar/${r.id}`} avatarName={personName(r.personId)} title={personName(r.personId)} subtitle={`${r.criteriaJson.city || "Qualquer local"} · ${PROPERTY_TYPE_LABELS[r.criteriaJson.propertyType] || r.criteriaJson.propertyType || "Qualquer tipo"}`} right={<Badge tone={matches.length > 0 ? "success" : "neutral"}>{matches.length} match{matches.length === 1 ? "" : "es"}</Badge>} />
              );
            })}
          </div>
        )}
      </Card>
      <div className={styles.tabTrio}>
        {radarAlerts.map((a) => <AlertNote key={a.title} accent={a.accent} icon={a.icon} title={a.title} text={a.text} />)}
      </div>
    </div>
  );

  // ---- ABA: Empresas & Unidades ----
  const empresas = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Empresas", value: companies.length, icon: "layers" },
        { label: "Ativas", value: activeCompanies.length, tone: "success", icon: "check" },
        { label: "Unidades", value: totalUnits, icon: "layers" },
        can.users && { label: "Usuários vinculados", value: users.length, icon: "users" },
      ].filter(Boolean)} />
      <div className={styles.tab8_4}>
        <Card title="Unidades por empresa" subtitle="Distribuição de filiais" className={styles.fillV}>
          {unitsByCompanyChart.length ? <ColumnChart items={unitsByCompanyChart} /> : <EmptyState compact title="Sem unidades cadastradas." />}
        </Card>
        <Card title="Usuários por empresa" subtitle="Equipe vinculada" className={styles.fillDonut}>
          {can.users && usersByCompanyChart.some((x) => x.value > 0) ? <PieChart items={usersByCompanyChart} donut /> : <EmptyState compact title="Equipe por empresa indisponível." />}
        </Card>
      </div>
      <div className={styles.tabTrio}>
        {companyCards.length ? companyCards.map((c) => (
          <CompanyCard key={c.id} href={`/painel/empresas/${c.id}`} name={c.name} units={c.units} users={c.users} active={c.active} />
        )) : <EmptyState compact title="Nenhuma empresa cadastrada ainda." />}
      </div>
    </div>
  );

  // ---- ABA: Usuários ----
  const usuarios = (
    <div className={styles.tabPane}>
      <TabStatGrid items={[
        { label: "Usuários", value: users.length, icon: "users" },
        { label: "Ativos", value: activeUsers.length, tone: "success", icon: "check" },
        { label: "Suspensos", value: users.length - activeUsers.length, tone: users.length - activeUsers.length > 0 ? "danger" : "success", icon: "ban" },
        { label: "Papéis distintos", value: usersByRoleCount.length, icon: "shield" },
      ]} />
      <div className={styles.tab8_4}>
        <Card title="Usuários por papel" subtitle="Distribuição de acessos" className={styles.fillV}>
          {usersByRoleChart.length ? <ColumnChart items={usersByRoleChart} /> : <EmptyState compact title="Sem papéis cadastrados." />}
        </Card>
        <Card title="Ativos × suspensos" subtitle="Situação das contas" className={styles.fillDonut}>
          {users.length ? <PieChart items={ativosChart} donut /> : <EmptyState compact title="Nenhum usuário cadastrado ainda." />}
        </Card>
      </div>
      <Card title="Equipe com acesso" subtitle="Usuários do sistema">
        <Table
          columns={[
            { key: "name", label: "Usuário", render: (r) => <Link href={`/painel/usuarios/${r.id}`} className={styles.cellUser}><Avatar name={r.name} size="sm" /> {r.name}</Link> },
            { key: "email", label: "E-mail" },
            { key: "role", label: "Papel", render: (r) => <Badge tone="neutral">{r.memberships?.map((m) => m.role).filter(Boolean).join(", ") || "Sem papel"}</Badge> },
            { key: "status", label: "Status", render: (r) => <Badge tone={r.status === "Ativo" ? "success" : "danger"}>{r.status}</Badge> },
          ]}
          rows={users}
        />
      </Card>
    </div>
  );

  return [
    { label: "Visão geral", content: visaoGeral },
    can.properties ? { label: "Imóveis", content: imoveis } : null,
    can.people ? { label: "Contatos", content: contatos } : null,
    can.opportunities ? { label: "CRM", content: crm } : null,
    can.radars ? { label: "Radar", content: radar } : null,
    can.companies ? { label: "Empresas & Unidades", content: empresas } : null,
    can.users ? { label: "Usuários", content: usuarios } : null,
  ].filter(Boolean);
}
