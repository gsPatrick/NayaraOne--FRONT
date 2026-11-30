"use client";

// =============================================================================
// PAINEL (TESTE) — conteúdo das ABAS, desenhadas como mini-telas.
// Cada aba: indicadores + um gráfico "herói" colorido + satélites (donut/ranking),
// com hierarquia visual. Layout em linhas sempre cheias (8/4, 2 col, 3 col) e os
// cards de gráfico preenchem a altura (classes fillV/fillDonut) para não sobrar vão.
// Dados e peças compartilhadas ficam em ./tabsShared.js.
// =============================================================================

import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import BarList from "@/components/molecules/BarList/BarList";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import AreaChart from "@/components/molecules/AreaChart/AreaChart";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import Table from "@/components/organisms/Table/Table";
import styles from "./page.module.css";
import {
  EVOLUCAO, STATUS, FUNIL, TIPO, CIDADES, VALOR_TIPO, PAPEL, PFPJ, GANHO, RESP,
  MATCHES, COBERTURA, USERS_EMP, UNID, PAPEL_USERS, ATIVOS, RECENT_CONTATOS,
  RADAR_ALERTS, EMPRESAS, USERS,
  TabStatGrid, Headline, MiniRow, OverdueList, ActivityList, RecentImoveis,
  CompanyCard, AlertNote,
} from "./tabsShared";

const visaoGeral = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Imóveis ativos", value: 48, tone: "success", icon: "building" },
        { label: "Oportunidades abertas", value: 52, tone: "info", icon: "chart" },
        { label: "Radares com match", value: 19, icon: "radar" },
        { label: "Ações vencidas", value: 5, tone: "danger", icon: "document" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Novas oportunidades" subtitle="Entradas no funil por mês" className={styles.fillV}>
        <Headline value="27 em novembro" badge="+35% vs. out" />
        <AreaChart items={EVOLUCAO} color="var(--color-brand)" />
      </Card>
      <Card title="Portfólio por status" subtitle="Situação de disponibilidade" className={styles.fillDonut}>
        <PieChart items={STATUS} donut />
      </Card>
    </div>
    <div className={styles.tabTwo}>
      <Card title="Pipeline por etapa" subtitle="Oportunidades no funil" className={styles.fillV}>
        <BarList items={FUNIL} />
      </Card>
      <Card title="Atividade recente" subtitle="Últimas movimentações">
        <ActivityList />
      </Card>
    </div>
  </div>
);

const imoveis = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Total de imóveis", value: 142, icon: "building" },
        { label: "Disponíveis", value: 48, tone: "success", icon: "check" },
        { label: "Alugados", value: 61, tone: "info", icon: "document" },
        { label: "Valor em portfólio", value: "R$ 284,7 mi", icon: "money" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Imóveis por tipo" subtitle="Alterne a visualização" className={styles.fillV}>
        <SwitchableChart items={TIPO} defaultType="donut" />
      </Card>
      <Card title="Disponibilidade" subtitle="Status do portfólio" className={styles.fillDonut}>
        <PieChart items={STATUS} donut />
      </Card>
    </div>
    <div className={styles.tabTwo}>
      <Card title="Imóveis por cidade" subtitle="Onde está o portfólio" className={styles.fillV}>
        <BarList items={CIDADES} />
      </Card>
      <Card title="Valor por tipo" subtitle="Soma das ofertas ativas" className={styles.fillV}>
        <BarList items={VALOR_TIPO} />
      </Card>
    </div>
    <Card title="Cadastrados recentemente" subtitle="Últimos imóveis adicionados ao portfólio">
      <RecentImoveis />
    </Card>
  </div>
);

const contatos = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Total de contatos", value: "1.284", icon: "users" },
        { label: "Pessoas físicas", value: 912, icon: "users" },
        { label: "Pessoas jurídicas", value: 372, icon: "layers" },
        { label: "Possíveis duplicatas", value: 7, tone: "warning", icon: "shield" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Contatos por papel" subtitle="Clientes, proprietários, locatários e fornecedores" className={styles.fillV}>
        <Headline value="1.284 contatos" badge="+58 no mês" />
        <ColumnChart items={PAPEL} />
      </Card>
      <Card title="Pessoa física × jurídica" subtitle="Composição da base" className={styles.fillDonut}>
        <PieChart items={PFPJ} donut />
      </Card>
    </div>
    <Card title="Cadastrados recentemente" subtitle="Últimos contatos adicionados">
      <div className={styles.miniList}>
        {RECENT_CONTATOS.map((c) => (
          <MiniRow key={c.name} avatarName={c.name} title={c.name} subtitle={c.type} right={<Badge tone={c.tone}>{c.status}</Badge>} />
        ))}
      </div>
    </Card>
  </div>
);

const crm = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Oportunidades no funil", value: 86, icon: "chart" },
        { label: "Abertas", value: 52, tone: "info", icon: "chart" },
        { label: "Taxa de conversão", value: "62%", delta: "21 ganhas · 13 perdidas", tone: "success", icon: "check" },
        { label: "Ações vencidas", value: 5, tone: "danger", icon: "document" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Funil de vendas" subtitle="Oportunidades por etapa" className={styles.fillV}>
        <Headline value="62% de conversão" badge="+7 p.p. no trimestre" />
        <ColumnChart items={FUNIL} />
      </Card>
      <Card title="Resultado" subtitle="Ganhas, perdidas e em aberto" className={styles.fillDonut}>
        <PieChart items={GANHO} donut />
      </Card>
    </div>
    <div className={styles.tabTwo}>
      <Card title="Oportunidades por responsável" subtitle="Carga atual da equipe" className={styles.fillV}>
        <BarList items={RESP} />
      </Card>
      <Card title="Ações vencidas" subtitle="Precisam de retorno imediato">
        <OverdueList />
      </Card>
    </div>
  </div>
);

const radar = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Radares ativos", value: 34, icon: "radar" },
        { label: "Com match", value: 19, tone: "success", icon: "check" },
        { label: "Sem match", value: 15, tone: "neutral", icon: "radar" },
        { label: "Total de matches", value: 73, tone: "info", icon: "chart" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Radares com mais matches" subtitle="Top perfis de busca" className={styles.fillV}>
        <BarList items={MATCHES} />
      </Card>
      <Card title="Cobertura" subtitle="Perfis com e sem resultado" className={styles.fillDonut}>
        <PieChart items={COBERTURA} donut />
      </Card>
    </div>
    <div className={styles.tabTrio}>
      {RADAR_ALERTS.map((a) => (
        <AlertNote key={a.title} accent={a.accent} icon={a.icon} title={a.title} text={a.text} />
      ))}
    </div>
  </div>
);

const empresas = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Empresas", value: 3, icon: "layers" },
        { label: "Ativas", value: 3, tone: "success", icon: "check" },
        { label: "Unidades", value: 7, icon: "layers" },
        { label: "Usuários vinculados", value: 24, icon: "users" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Usuários por empresa" subtitle="Equipe vinculada" className={styles.fillV}>
        <ColumnChart items={USERS_EMP} />
      </Card>
      <Card title="Unidades por empresa" subtitle="Distribuição de filiais" className={styles.fillDonut}>
        <PieChart items={UNID} donut />
      </Card>
    </div>
    <div className={styles.tabTrio}>
      {EMPRESAS.map((e) => (
        <CompanyCard key={e.name} name={e.name} units={e.units} users={e.users} />
      ))}
    </div>
  </div>
);

const usuarios = (
  <div className={styles.tabPane}>
    <TabStatGrid
      items={[
        { label: "Usuários", value: 24, icon: "users" },
        { label: "Ativos", value: 22, tone: "success", icon: "check" },
        { label: "Suspensos", value: 2, tone: "danger", icon: "ban" },
        { label: "Papéis distintos", value: 6, icon: "shield" },
      ]}
    />
    <div className={styles.tab8_4}>
      <Card title="Usuários por papel" subtitle="Distribuição de acessos" className={styles.fillV}>
        <ColumnChart items={PAPEL_USERS} />
      </Card>
      <Card title="Ativos × suspensos" subtitle="Situação das contas" className={styles.fillDonut}>
        <PieChart items={ATIVOS} donut />
      </Card>
    </div>
    <Card title="Equipe com acesso" subtitle="Usuários do sistema">
      <Table
        columns={[
          { key: "name", label: "Usuário", render: (r) => <span className={styles.cellUser}><Avatar name={r.name} size="sm" /> {r.name}</span> },
          { key: "email", label: "E-mail" },
          { key: "role", label: "Papel", render: (r) => <Badge tone="neutral">{r.role}</Badge> },
          { key: "status", label: "Status", render: (r) => <Badge tone={r.status === "Ativo" ? "success" : "danger"}>{r.status}</Badge> },
        ]}
        rows={USERS}
      />
    </Card>
  </div>
);

export const TESTE_TABS = [
  { label: "Visão geral", content: visaoGeral },
  { label: "Imóveis", content: imoveis },
  { label: "Contatos", content: contatos },
  { label: "CRM", content: crm },
  { label: "Radar", content: radar },
  { label: "Empresas & Unidades", content: empresas },
  { label: "Usuários", content: usuarios },
];
