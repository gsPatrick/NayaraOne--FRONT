"use client";

// =============================================================================
// PAINEL (TESTE) — versão de redesenho do painel principal.
// Página 100% autônoma, só para comparação visual: todos os números são MOCK,
// nada de API nem de lib/api. O painel original (app/painel/page.js) segue intacto.
//
// Foco do redesenho: TOPO / corpo principal (hero enxuto, grade de indicadores,
// gráficos coloridos e o destaque de IA + Qualidade de dados em "notas adesivas").
// A seção de ABAS é desenhada em ./tabs.js, na mesma linguagem visual.
// =============================================================================

import { useState } from "react";
import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import Tabs from "@/components/molecules/Tabs/Tabs";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import AreaChart from "@/components/molecules/AreaChart/AreaChart";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import styles from "./page.module.css";
import { TESTE_TABS } from "./tabs";

// Formatador local (mock) — evita qualquer import de dados/formatação de negócio.
const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const formatBRL = (v) => brl0.format(v);
const compactBRL = (v) =>
  v >= 1_000_000 ? `R$ ${(v / 1_000_000).toFixed(1).replace(".", ",")} mi` : formatBRL(v);

// -----------------------------------------------------------------------------
// MOCK — números realistas inventados para a demonstração.
// -----------------------------------------------------------------------------
const MOCK = {
  faturamentoMes: 2_810_000,
  faturamentoDelta: 18, // % vs mês anterior
  portfolioValor: 284_700_000,
  imoveisTotal: 142,
  imoveisAtivos: 48,
  contatosTotal: 1284,
  contatosPF: 912,
  contatosPJ: 372,
  oportunidadesAbertas: 52,
  acoesVencidas: 5,
  taxaConversao: 62,
  radaresComMatch: 19,
  totalMatches: 73,
  empresas: 3,
  unidades: 7,
  usuarios: 24,
  qualidadeScore: 92,
};

// Paleta categórica VALIDADA (dataviz: colorblind-safe em fundo claro, com rótulos
// diretos + legenda + gaps cobrindo os WARNs de contraste do dourado e do par verde↔vermelho).
const CAT = { blue: "#2563A6", gold: "#BE9130", green: "#1E7A4C", red: "#C0392B" };

const CHART_TIPO = [
  { label: "Apartamento", value: 58, color: CAT.blue },
  { label: "Casa", value: 39, color: CAT.gold },
  { label: "Terreno", value: 24, color: CAT.green },
  { label: "Comercial", value: 21, color: CAT.red },
];

// Status de disponibilidade usa as cores de STATUS reservadas (com rótulo, nunca cor sozinha).
const CHART_STATUS = [
  { label: "Disponível", value: 48, color: "var(--color-success)" },
  { label: "Alugado", value: 61, color: "var(--color-info)" },
  { label: "Reservado", value: 14, color: "var(--color-warning)" },
  { label: "Em captação", value: 19, color: "var(--color-brand)" },
];

const CHART_PAPEL = [
  { label: "Clientes", value: 540, color: CAT.blue },
  { label: "Proprietários", value: 310, color: CAT.gold },
  { label: "Locatários", value: 268, color: CAT.green },
  { label: "Fornecedores", value: 166, color: CAT.red },
];

// Funil (etapas ordenadas = magnitude) usa rampa SEQUENCIAL dourada (claro → escuro).
const CHART_FUNIL = [
  { label: "Novo", value: 28, color: "#E3C06A" },
  { label: "Qualificado", value: 19, color: "#D0A845" },
  { label: "Proposta", value: 12, color: "#BE9130" },
  { label: "Negociação", value: 8, color: "#9C7627" },
  { label: "Fechamento", value: 5, color: "#7C5C1D" },
];

const CHART_FATURAMENTO = [
  { label: "Jun", value: 1820 },
  { label: "Jul", value: 2140 },
  { label: "Ago", value: 1990 },
  { label: "Set", value: 2560 },
  { label: "Out", value: 2380 },
  { label: "Nov", value: 2810 },
];

// Notas adesivas — IA (insights) + Qualidade de dados. O destaque visual da página.
const NOTES = [
  { id: "n1", kind: "ia", accent: "gold", icon: "chart", title: "Faturamento em alta", body: "Novembro fechou 18% acima de outubro — o melhor mês do semestre.", metric: "+18%", metricTone: "success" },
  { id: "n2", kind: "ia", accent: "blue", icon: "building", title: "Imóveis premium parados", body: "3 imóveis acima de R$ 2 mi estão sem visita há mais de 20 dias.", cta: "Ver imóveis", href: "/painel/imoveis" },
  { id: "n3", kind: "ia", accent: "green", icon: "check", title: "Conversão subindo", body: "A taxa de conversão do funil chegou a 62%, alta de 7 p.p. no trimestre.", metric: "62%", metricTone: "success" },
  { id: "n4", kind: "ia", accent: "violet", icon: "radar", title: "Novos matches hoje", body: "O radar de João Mendes recebeu 4 imóveis compatíveis nas últimas horas.", cta: "Abrir radar", href: "/painel/radar" },
  { id: "n5", kind: "qualidade", accent: "amber", icon: "users", title: "Possíveis duplicatas", body: "7 contatos com nome e telefone muito parecidos aguardam revisão.", cta: "Revisar", href: "/painel/pessoas" },
  { id: "n6", kind: "qualidade", accent: "red", icon: "mapPin", title: "Endereços incompletos", body: "12 imóveis estão sem CEP — isso trava a geolocalização no Radar.", cta: "Corrigir", href: "/painel/imoveis" },
  { id: "n7", kind: "qualidade", accent: "blue", icon: "mail", title: "Contatos sem e-mail", body: "23 pessoas não têm e-mail cadastrado e ficam fora dos disparos.", cta: "Completar", href: "/painel/pessoas" },
  { id: "n8", kind: "qualidade", accent: "green", icon: "shield", title: "Documentação em dia", body: "98% dos contratos ativos estão com a documentação completa e validada.", metric: "98%", metricTone: "success" },
];

// -----------------------------------------------------------------------------
// Peças de UI locais da página de teste.
// -----------------------------------------------------------------------------
function GlassKpi({ label, value, delta, hint }) {
  return (
    <div className={styles.glassKpi}>
      <span className={styles.glassLabel}>{label}</span>
      <span className={styles.glassValueRow}>
        <span className={styles.glassValue}>{value}</span>
        {delta ? <span className={styles.glassDelta}>{delta}</span> : null}
      </span>
      {hint ? <span className={styles.glassHint}>{hint}</span> : null}
    </div>
  );
}

function AccentStat({ accent, icon, label, value, trend, trendTone = "neutral", trendIcon }) {
  return (
    <div className={[styles.stat, styles[accent]].join(" ")}>
      <span className={styles.statChip}>
        <Icon name={icon} size={18} />
      </span>
      <div className={styles.statBody}>
        <span className={styles.statLabel}>{label}</span>
        <span className={styles.statValue}>{value}</span>
        {trend ? (
          <span className={[styles.statTrend, styles[`trend_${trendTone}`]].join(" ")}>
            {trendIcon ? <Icon name={trendIcon} size={13} /> : null}
            {trend}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function StickyNote({ note }) {
  return (
    <article className={[styles.note, styles[`note_${note.accent}`]].join(" ")}>
      <header className={styles.noteHead}>
        <span className={styles.noteIcon}>
          <Icon name={note.icon} size={16} />
        </span>
        <span className={styles.noteKind}>{note.kind === "ia" ? "NAY · IA" : "Qualidade"}</span>
        {note.metric ? (
          <span className={[styles.noteMetric, styles[`metric_${note.metricTone || "neutral"}`]].join(" ")}>{note.metric}</span>
        ) : null}
      </header>
      <h4 className={styles.noteTitle}>{note.title}</h4>
      <p className={styles.noteBody}>{note.body}</p>
      {note.cta ? (
        <Link href={note.href || "#"} className={styles.noteCta}>
          {note.cta} <Icon name="chevronRight" size={14} />
        </Link>
      ) : null}
      <span className={styles.noteFold} aria-hidden="true" />
    </article>
  );
}

function QualityGauge({ score }) {
  return (
    <div className={styles.quality}>
      <div className={styles.gauge} style={{ "--val": `${score}%` }}>
        <div className={styles.gaugeHole}>
          <span className={styles.gaugeValue}>{score}</span>
          <span className={styles.gaugeUnit}>/100</span>
        </div>
      </div>
      <div className={styles.qualityInfo}>
        <h4 className={styles.qualityTitle}>Saúde dos dados</h4>
        <p className={styles.qualityText}>
          Base consistente. Resolver as notas de qualidade ao lado leva o índice para perto de 100.
        </p>
        <div className={styles.qualityBadges}>
          <Badge tone="success">Cadastros 96%</Badge>
          <Badge tone="warning">Pendências 4%</Badge>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
export default function PainelTestePage() {
  // Filtro do mural de notas (Todos / IA / Qualidade) — toque interativo.
  const [noteFilter, setNoteFilter] = useState("todos");
  const notes = NOTES.filter((n) => noteFilter === "todos" || n.kind === noteFilter);

  return (
    <AppShell title="Painel (teste)">
      <div className={styles.page}>
        {/* ---------- HERO / BRIEFING (enxuto) ---------- */}
        <section className={styles.hero}>
          <span className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroMain}>
            <span className={styles.heroEyebrow}>
              <Icon name="chart" size={13} /> Painel · versão teste
            </span>
            <h1 className={styles.heroTitle}>Bom dia, Nayara.</h1>
          </div>

          <div className={styles.heroStats}>
            <GlassKpi label="Faturamento do mês" value={compactBRL(MOCK.faturamentoMes)} delta="+18%" hint="vs. outubro" />
            <GlassKpi label="Oportunidades abertas" value={MOCK.oportunidadesAbertas} hint={`${MOCK.acoesVencidas} com ação vencida`} />
            <GlassKpi label="Imóveis ativos" value={MOCK.imoveisAtivos} hint={`de ${MOCK.imoveisTotal} no portfólio`} />
          </div>
        </section>

        {/* ---------- GRADE BENTO DE INDICADORES (3 × 2, sem órfão) ---------- */}
        <section className={styles.bento}>
          <AccentStat accent="gold" icon="money" label="Valor em portfólio" value={compactBRL(MOCK.portfolioValor)} trend="+4,2% no mês" trendTone="success" trendIcon="arrowUpCircle" />
          <AccentStat accent="blue" icon="users" label="Contatos" value={MOCK.contatosTotal.toLocaleString("pt-BR")} trend={`${MOCK.contatosPJ} PJ · ${MOCK.contatosPF} PF`} trendTone="neutral" />
          <AccentStat accent="green" icon="check" label="Taxa de conversão" value={`${MOCK.taxaConversao}%`} trend="+7 p.p. no trimestre" trendTone="success" trendIcon="arrowUpCircle" />
          <AccentStat accent="violet" icon="radar" label="Radares com match" value={MOCK.radaresComMatch} trend={`${MOCK.totalMatches} matches`} trendTone="neutral" />
          <AccentStat accent="red" icon="document" label="Ações vencidas" value={MOCK.acoesVencidas} trend="precisam de atenção" trendTone="danger" trendIcon="clock" />
          <AccentStat accent="teal" icon="layers" label="Empresas e unidades" value={`${MOCK.empresas} · ${MOCK.unidades}`} trend={`${MOCK.usuarios} usuários`} trendTone="neutral" />
        </section>

        {/* ---------- GRÁFICOS COLORIDOS ---------- */}
        <section className={styles.charts}>
          <Card title="Imóveis por tipo" subtitle="Alterne a visualização" className={styles.cFeature}>
            <SwitchableChart items={CHART_TIPO} defaultType="donut" />
          </Card>

          <Card title="Portfólio por status" subtitle="Situação de disponibilidade" className={styles.cDonut}>
            <PieChart items={CHART_STATUS} donut />
          </Card>

          <Card title="Faturamento mensal" subtitle="Últimos 6 meses · R$ mil" className={styles.cArea}>
            <div className={styles.areaHeadline}>
              <span className={styles.areaValue}>{compactBRL(MOCK.faturamentoMes)}</span>
              <Badge tone="success">+{MOCK.faturamentoDelta}% vs. out</Badge>
            </div>
            <AreaChart items={CHART_FATURAMENTO} color="var(--color-brand)" />
          </Card>

          <Card title="Funil de vendas" subtitle="Oportunidades por etapa" className={styles.cFunnel}>
            <ColumnChart items={CHART_FUNIL} />
          </Card>

          <Card title="Contatos por papel" subtitle="Distribuição da base" className={styles.cRoles}>
            <ColumnChart items={CHART_PAPEL} />
          </Card>
        </section>

        {/* ---------- DESTAQUE: IA + QUALIDADE DE DADOS (mural de notas) ---------- */}
        <section className={styles.insights}>
          <header className={styles.insightsHead}>
            <div>
              <h2 className={styles.insightsTitle}>
                <span className={styles.insightsSpark}><Icon name="shield" size={16} /></span>
                NAY Inteligência &amp; Qualidade dos dados
              </h2>
              <p className={styles.insightsSub}>Insights automáticos e pendências de cadastro, em um mural de lembretes.</p>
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
            <QualityGauge score={MOCK.qualidadeScore} />
            <div className={styles.notes}>
              {notes.map((n) => (
                <StickyNote key={n.id} note={n} />
              ))}
            </div>
          </div>
        </section>

        {/* ---------- ABAS (desenhadas em ./tabs.js) ---------- */}
        <section className={styles.tabsSection}>
          <Tabs items={TESTE_TABS} />
        </section>
      </div>
    </AppShell>
  );
}
