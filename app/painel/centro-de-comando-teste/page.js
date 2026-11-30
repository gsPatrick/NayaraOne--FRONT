"use client";

// ============================================================================
// Centro de Comando (teste) — VERSÃO DE LAYOUT, 100% DADOS FICTÍCIOS.
// Página independente: não chama API, não importa nada de lib/api. Só reusa os
// moléculas/átomos reais do design system (Card, StatTile, ColumnChart,
// PieChart, BarList, Badge, Icon) para experimentar um layout novo e colorido.
// O Centro de Comando original (app/painel/centro-de-comando) fica intocado.
// ============================================================================

import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import StatTile from "@/components/molecules/StatTile/StatTile";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import BarList from "@/components/molecules/BarList/BarList";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import styles from "./page.module.css";

/* ----------------------------- DADOS FICTÍCIOS ---------------------------- */

const HEALTH = {
  score: 82,
  max: 100,
  status: "Saudável",
  delta: "+3 pts vs. semana passada",
  period: "Últimos 30 dias",
  company: "Grupo consolidado",
  updated: "hoje, 08:12",
};

const BRIEF =
  "Caixa livre subiu 4,1% na semana e cobre o pico de pagamentos da semana 4. Três obras seguem com atraso e a inadimplência subiu 0,6 p.p. — a NAY sugere acionar a régua de cobrança ainda hoje.";

const KPIS = [
  { label: "Caixa livre", value: "R$ 1,28M", delta: "▲ 4,1% em 30 dias", tone: "success", icon: "money" },
  { label: "A receber (30d)", value: "R$ 689 mil", delta: "12 contratos a liquidar", tone: "info", icon: "arrowDownCircle" },
  { label: "A pagar (30d)", value: "R$ 413 mil", delta: "Pico na semana 4", tone: "warning", icon: "arrowUpCircle" },
  { label: "Inadimplência", value: "4,8%", delta: "▲ 0,6 p.p. no mês", tone: "danger", icon: "scale" },
  { label: "Decisões na fila", value: "6", delta: "2 há mais de 1 dia", tone: "neutral", icon: "bell" },
];

const REVENUE = [
  { label: "Jun", value: 1020, displayValue: "1,02M", color: "var(--color-brand)", title: "Junho · R$ 1.020.000 realizados" },
  { label: "Jul", value: 1180, displayValue: "1,18M", color: "var(--color-brand)", title: "Julho · R$ 1.180.000 realizados" },
  { label: "Ago", value: 1010, displayValue: "1,01M", color: "var(--color-brand)", title: "Agosto · R$ 1.010.000 realizados" },
  { label: "Set", value: 1260, displayValue: "1,26M", color: "var(--color-brand)", title: "Setembro · R$ 1.260.000 realizados" },
  { label: "Out", value: 1240, displayValue: "1,24M", color: "var(--color-brand)", title: "Outubro · R$ 1.240.000 realizados" },
  { label: "Nov", value: 1395, displayValue: "1,40M", color: "var(--color-brand-active)", title: "Novembro (mês em curso) · R$ 1.395.000 até agora" },
];

const REVENUE_MIX = [
  { label: "Vendas", value: 46, displayValue: "46%", color: "var(--color-brand)" },
  { label: "Locação", value: 28, displayValue: "28%", color: "var(--color-info)" },
  { label: "Construção", value: 18, displayValue: "18%", color: "var(--color-success)" },
  { label: "Serviços", value: 8, displayValue: "8%", color: "var(--color-warning)" },
];

const PIPELINE = [
  { label: "Qualificação", value: 1320, displayValue: "R$ 1,32M", color: "var(--color-info)" },
  { label: "Visita / proposta", value: 890, displayValue: "R$ 890 mil", color: "var(--color-brand)" },
  { label: "Negociação", value: 2450, displayValue: "R$ 2,45M", color: "var(--color-warning)" },
  { label: "Fechamento", value: 760, displayValue: "R$ 760 mil", color: "var(--color-success)" },
];

const STUCK = [
  { label: "Estoque sem giro (90+ dias)", value: 31200, displayValue: "R$ 31,2 mil", color: "var(--color-warning)" },
  { label: "Parcelas vencidas sem régua", value: 24800, displayValue: "R$ 24,8 mil", color: "var(--color-danger)" },
  { label: "Adiantamentos sem nota", value: 15500, displayValue: "R$ 15,5 mil", color: "var(--color-info)" },
  { label: "Sinais de proposta expirados", value: 7500, displayValue: "R$ 7,5 mil", color: "var(--color-ink-muted)" },
];

const PORTFOLIO = [
  { label: "Disponível", value: 52, displayValue: "52", color: "var(--color-success)" },
  { label: "Em negociação", value: 38, displayValue: "38", color: "var(--color-brand)" },
  { label: "Reservado", value: 24, displayValue: "24", color: "var(--color-info)" },
  { label: "Locado / vendido", value: 34, displayValue: "34", color: "var(--color-ink-muted)" },
];

const DECISIONS = [
  { type: "Aprovação financeira", tone: "warning", title: "Pagamento ao fornecedor Cimento Paulista", value: "R$ 48.320", who: "Diego Martins", age: "2 h", icon: "money" },
  { type: "Proposta da NAY", tone: "brand", title: "Renegociar 4 parcelas vencidas do contrato LC-0388", value: "R$ 6.240", who: "NAY", age: "1 dia", icon: "radar" },
  { type: "Ajuste de estoque", tone: "info", title: "Baixa por perda: 38 sacos de argamassa", value: "R$ 1.976", who: "Paulo Henrique", age: "5 h", icon: "layers" },
  { type: "Aprovação de regra", tone: "neutral", title: "Alçada de reembolso até R$ 1.500", value: "—", who: "Camila Duarte", age: "1 dia", icon: "shield" },
  { type: "Aprovação financeira", tone: "warning", title: "Estorno de comissão FC-2026-0394", value: "R$ 3.120", who: "Marina Albuquerque", age: "2 dias", icon: "money" },
];

const NAY = [
  { text: "Antecipar R$ 120 mil de recebíveis para cobrir o pico de pagamentos da semana 4.", source: "Fluxo de caixa · 12 semanas", conf: 86, tone: "brand" },
  { text: "Acionar a régua de cobrança para 9 contratos com atraso entre 15 e 30 dias.", source: "Financeiro · Cobrança", conf: 91, tone: "info" },
  { text: "Transferir 120 unidades de piso parado do depósito Norte para a obra Alameda.", source: "Estoque · Giro", conf: 72, tone: "success" },
];

const OBRAS = [
  { name: "Residencial Alameda 214", phase: "Acabamento", pct: 78, budget: "R$ 3,01M de 3,48M", late: 18 },
  { name: "Torre Jardins Comercial", phase: "Estrutura", pct: 46, budget: "R$ 4,12M de 9,20M", late: 0 },
  { name: "Galpão Logístico Cotia", phase: "Cobertura", pct: 89, budget: "R$ 4,39M de 4,60M", late: 9 },
  { name: "Reforma Edifício Aurora", phase: "Instalações", pct: 61, budget: "R$ 0,76M de 1,28M", late: 0 },
];

const ALERT_SUMMARY = [
  { label: "Crítico", count: 1, tone: "danger" },
  { label: "Alto", count: 2, tone: "warning" },
  { label: "Médio", count: 2, tone: "info" },
];

const ALERTS = [
  { sev: "Crítico", tone: "danger", text: "Obra Alameda 214 com 18 dias de atraso e medição bloqueada", when: "há 12 min", icon: "building" },
  { sev: "Alto", tone: "warning", text: "Conciliação bancária com 23 lançamentos sem par há 5 dias", when: "há 1 h", icon: "swapHorizontal" },
  { sev: "Alto", tone: "warning", text: "Certificado digital da matriz vence em 6 dias", when: "há 3 h", icon: "shield" },
  { sev: "Médio", tone: "info", text: "Integração com a Caixa respondeu lenta 4 vezes hoje", when: "há 4 h", icon: "refreshCcw" },
  { sev: "Médio", tone: "info", text: "3 contratos de locação sem índice de reajuste definido", when: "ontem", icon: "document" },
];

const FRESHNESS = [
  { source: "Financeiro (ERP)", when: "há 7 min", state: "Fresco", tone: "success" },
  { source: "Extratos bancários", when: "há 14 min", state: "Fresco", tone: "success" },
  { source: "CRM", when: "há 22 min", state: "Fresco", tone: "success" },
  { source: "Obras (medições)", when: "há 24 h", state: "Defasado", tone: "warning" },
  { source: "Estoque", when: "há 55 min", state: "Fresco", tone: "success" },
  { source: "Integração Caixa", when: "há 6 h", state: "Defasado", tone: "warning" },
];

/* ------------------------------- HELPERS ---------------------------------- */

function SectionHead({ icon, title, subtitle }) {
  return (
    <header className={styles.sectionHead}>
      <span className={styles.sectionIcon}><Icon name={icon} size={18} /></span>
      <div>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {subtitle ? <p className={styles.sectionSub}>{subtitle}</p> : null}
      </div>
    </header>
  );
}

function FreshChip({ children, tone = "success" }) {
  return <Badge tone={tone}>{children}</Badge>;
}

function DecisionRow({ d }) {
  return (
    <li className={styles.decision}>
      <span className={[styles.decisionIcon, styles[`i_${d.tone}`]].join(" ")}><Icon name={d.icon} size={16} /></span>
      <div className={styles.decisionBody}>
        <div className={styles.decisionTop}>
          <Badge tone={d.tone}>{d.type}</Badge>
          <span className={styles.decisionAge}><Icon name="clock" size={12} /> {d.age}</span>
        </div>
        <p className={styles.decisionTitle}>{d.title}</p>
        <p className={styles.decisionMeta}>Solicitado por {d.who}</p>
      </div>
      <span className={styles.decisionValue}>{d.value}</span>
    </li>
  );
}

function NayNote({ r }) {
  return (
    <article className={[styles.nayNote, styles[`note_${r.tone}`]].join(" ")}>
      <div className={styles.nayPin}><Icon name="radar" size={14} /> Sugestão NAY</div>
      <p className={styles.nayText}>{r.text}</p>
      <div className={styles.nayFoot}>
        <span className={styles.naySource}>{r.source}</span>
        <span className={styles.confWrap} title={`Confiança do modelo: ${r.conf}%`}>
          <span className={styles.confMeter}><span className={styles.confBar} style={{ width: `${r.conf}%` }} /></span>
          <span className={styles.confLabel}>{r.conf}%</span>
        </span>
      </div>
    </article>
  );
}

function ObraRow({ o }) {
  const tone = o.late > 14 ? "danger" : o.late > 0 ? "warning" : "success";
  const fill = o.late > 14 ? "var(--color-danger)" : o.late > 0 ? "var(--color-warning)" : "var(--color-success)";
  return (
    <li className={styles.obra}>
      <div className={styles.obraTop}>
        <span className={styles.obraName}>{o.name}</span>
        <Badge tone={tone}>{o.late > 0 ? `${o.late} dias de atraso` : "No prazo"}</Badge>
      </div>
      <div className={styles.obraTrack}><span className={styles.obraFill} style={{ width: `${o.pct}%`, background: fill }} /></div>
      <div className={styles.obraFoot}>
        <span>{o.phase} · {o.pct}%</span>
        <span>{o.budget}</span>
      </div>
    </li>
  );
}

function AlertRow({ a }) {
  return (
    <li className={styles.alert}>
      <span className={[styles.alertIcon, styles[`i_${a.tone}`]].join(" ")}><Icon name={a.icon} size={16} /></span>
      <div className={styles.alertBody}>
        <p className={styles.alertText}>{a.text}</p>
        <p className={styles.alertFoot}><Badge tone={a.tone}>{a.sev}</Badge> <span className={styles.alertWhen}>{a.when}</span></p>
      </div>
    </li>
  );
}

/* --------------------------------- PAGE ----------------------------------- */

function CommandCenterTeste() {
  return (
    <div className={styles.page}>
      {/* HERO — saúde geral + briefing da NAY (preto + dourado, identidade Nayara) */}
      <section className={styles.hero}>
        <span className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.healthBlock}>
          <span className={styles.semaphore} aria-hidden="true" />
          <div>
            <p className={styles.heroLabel}>Saúde geral do grupo</p>
            <p className={styles.score}>{HEALTH.score}<span>/ {HEALTH.max}</span></p>
            <div className={styles.heroBadges}>
              <span className={styles.statusPill}>{HEALTH.status}</span>
              <span className={styles.scoreDelta}><Icon name="arrowUpCircle" size={14} /> {HEALTH.delta}</span>
            </div>
          </div>
        </div>
        <div className={styles.heroBrief}>
          <p className={styles.briefKicker}><Icon name="radar" size={14} /> Briefing da NAY · Diretoria</p>
          <p className={styles.briefText}>{BRIEF}</p>
          <div className={styles.heroChips}>
            <span className={styles.chip}><Icon name="calendar" size={13} /> {HEALTH.period}</span>
            <span className={styles.chip}><Icon name="building" size={13} /> {HEALTH.company}</span>
            <span className={styles.chip}><Icon name="clock" size={13} /> Atualizado {HEALTH.updated}</span>
          </div>
        </div>
      </section>

      {/* INDICADORES-CHAVE */}
      <section className={styles.section}>
        <SectionHead icon="chart" title="Indicadores-chave" subtitle="As seis perguntas do dono, em números." />
        <div className={styles.kpiGrid}>
          {KPIS.map((k) => (
            <StatTile key={k.label} label={k.label} value={k.value} delta={k.delta} tone={k.tone} icon={k.icon} />
          ))}
        </div>
      </section>

      {/* VISÃO FINANCEIRA & COMERCIAL */}
      <section className={styles.section}>
        <SectionHead icon="money" title="Visão financeira & comercial" subtitle="Para onde o dinheiro vai e de onde ele vem." />
        <div className={styles.grid2}>
          <Card title="Faturamento mensal" subtitle="Receita realizada · últimos 6 meses" actions={<FreshChip>Fresco · 7 min</FreshChip>}>
            <ColumnChart items={REVENUE} />
          </Card>
          <Card title="Composição da receita" subtitle="Participação por linha de negócio" actions={<FreshChip tone="info">CRM · 22 min</FreshChip>}>
            <PieChart items={REVENUE_MIX} />
          </Card>
          <Card title="Pipeline comercial" subtitle="Valor em negociação por etapa do funil" actions={<FreshChip tone="info">CRM · 22 min</FreshChip>}>
            <BarList items={PIPELINE} />
          </Card>
          <Card title="Dinheiro parado ou perdido" subtitle="Onde há valor sem giro — oportunidade de recuperação" actions={<FreshChip tone="warning">Multi-origem</FreshChip>}>
            <BarList items={STUCK} />
          </Card>
        </div>
      </section>

      {/* DECISÕES & INTELIGÊNCIA NAY */}
      <section className={styles.section}>
        <SectionHead icon="bell" title="Decisões & inteligência NAY" subtitle="O que espera por você e o que a NAY recomenda." />
        <div className={styles.grid2}>
          <Card title="Aguardando sua decisão" subtitle="6 itens na fila · 2 há mais de um dia" padded={false}>
            <ul className={styles.decisionList}>
              {DECISIONS.map((d, i) => <DecisionRow key={i} d={d} />)}
            </ul>
          </Card>
          <Card title="Recomendações da NAY" subtitle="Sugestões geradas pela IA · confirme antes de aplicar" actions={<FreshChip tone="brand">IA</FreshChip>}>
            <div className={styles.nayGrid}>
              {NAY.map((r, i) => <NayNote key={i} r={r} />)}
            </div>
          </Card>
        </div>
      </section>

      {/* OPERAÇÃO & RISCOS */}
      <section className={styles.section}>
        <SectionHead icon="shield" title="Operação & riscos" subtitle="Obras, carteira e o que pode virar problema." />
        <div className={styles.grid3}>
          <Card title="Obras em andamento" subtitle="Avanço físico e consumo de orçamento" padded={false}>
            <ul className={styles.obraList}>
              {OBRAS.map((o) => <ObraRow key={o.name} o={o} />)}
            </ul>
          </Card>
          <Card title="Carteira de imóveis" subtitle="148 imóveis ativos por situação">
            <PieChart items={PORTFOLIO} />
          </Card>
          <Card title="Alertas ativos" subtitle="Monitoramento em tempo real" padded={false}>
            <div className={styles.sevRow}>
              {ALERT_SUMMARY.map((s) => (
                <span key={s.label} className={[styles.sevPill, styles[`sev_${s.tone}`]].join(" ")}>
                  <strong>{s.count}</strong> {s.label}
                </span>
              ))}
            </div>
            <ul className={styles.alertList}>
              {ALERTS.map((a, i) => <AlertRow key={i} a={a} />)}
            </ul>
          </Card>
        </div>
      </section>

      {/* QUALIDADE DOS DADOS */}
      <section className={styles.section}>
        <SectionHead icon="refreshCcw" title="Qualidade dos dados" subtitle="Frescor de cada fonte que alimenta este painel." />
        <Card padded={false}>
          <div className={styles.freshGrid}>
            {FRESHNESS.map((f) => (
              <div key={f.source} className={styles.fresh}>
                <div>
                  <p className={styles.freshSource}>{f.source}</p>
                  <p className={styles.freshWhen}>{f.when}</p>
                </div>
                <Badge tone={f.tone}>{f.state}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <p className={styles.footnote}>
        Página de teste de layout · todos os números são fictícios · o Centro de Comando oficial continua em /painel/centro-de-comando.
      </p>
    </div>
  );
}

export default function CentroDeComandoTestePage() {
  return (
    <AppShell title="Centro de Comando (teste)">
      <CommandCenterTeste />
    </AppShell>
  );
}
