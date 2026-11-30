"use client";

// =============================================================================
// Saúde Geral (TESTE) — redesenho de layout em /painel/saude-geral-teste.
// Página 100% standalone com dados SIMULADOS (ver ./mock.js): nenhuma chamada de
// API, nada de lib/api. A página oficial (app/painel/analytics/saude) segue intacta.
// Reaproveita AppShell + as moléculas de UI do sistema (StatTile, Card, Icon,
// ColumnChart, PieChart, BarList, AreaChart) para manter a linguagem visual.
// =============================================================================

import AppShell from "@/components/organisms/AppShell/AppShell";
import StatTile from "@/components/molecules/StatTile/StatTile";
import Card from "@/components/molecules/Card/Card";
import Icon from "@/components/atoms/Icon/Icon";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import BarList from "@/components/molecules/BarList/BarList";
import AreaChart from "@/components/molecules/AreaChart/AreaChart";
import {
  OVERALL, KPIS, AREAS, STATUS, STATUS_DISTRIBUTION, LATENCY, RESPONSE_24H,
  DATA_QUALITY, QUEUES, INTEGRATIONS, INTEGRATION_STATUS, INSIGHTS,
  latencyColor, qualityColor, loadTone, toneColor,
} from "./mock";
import styles from "./page.module.css";

const ACCENT = { gold: styles.accGold, blue: styles.accBlue, teal: styles.accTeal, violet: styles.accViolet };

// Indicador radial do índice geral (SVG). A cor segue o semáforo, mas o número
// aparece sempre escrito no centro — a cor nunca é o único canal de informação.
function Gauge({ score, statusKey }) {
  const r = 60;
  const circumference = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  const dash = (pct / 100) * circumference;
  const s = STATUS[statusKey];
  return (
    <div className={styles.gauge} role="img" aria-label={`Índice de saúde ${score} de 100 — ${s.label.toLowerCase()}`}>
      <svg viewBox="0 0 148 148" className={styles.gaugeSvg} aria-hidden="true">
        <circle cx="74" cy="74" r={r} className={styles.gaugeTrack} />
        <circle cx="74" cy="74" r={r} className={styles.gaugeValue} style={{ stroke: s.ring, strokeDasharray: `${dash} ${circumference}` }} />
      </svg>
      <div className={styles.gaugeCenter}>
        <span className={styles.gaugeScore}>{score}</span>
        <span className={styles.gaugeMax}>/100</span>
      </div>
    </div>
  );
}

function AreaCard({ area }) {
  const s = STATUS[area.status];
  return (
    <article className={[styles.areaCard, styles[`area_${area.status}`]].join(" ")}>
      <div className={styles.areaHead}>
        <span className={styles.areaIconWrap}><Icon name={area.icon} size={20} /></span>
        <h4 className={styles.areaName}>{area.label}</h4>
        <span className={styles.pill}><Icon name={s.icon} size={13} /> {s.label}</span>
      </div>
      <div className={styles.areaMetaRow}>
        <span className={styles.areaMeta} data-alert={area.openAlerts > 0}>
          <Icon name="bell" size={13} /> <strong>{area.openAlerts}</strong> {area.openAlerts === 1 ? "alerta" : "alertas"}
        </span>
        <span className={styles.areaMeta}><Icon name="clock" size={13} /> atualizado {area.freshness}</span>
      </div>
      <p className={styles.areaReason}>{area.reason}</p>
      <div className={styles.miniGrid}>
        {area.kpis.map((k) => (
          <div className={styles.mini} key={k.label}>
            <span className={styles.miniLabel}>{k.label}</span>
            <span className={styles.miniValue} title={k.value}>{k.value}</span>
            <span className={styles.miniDelta} style={{ color: k.delta ? toneColor(k.tone) : "transparent" }} aria-hidden={k.delta ? undefined : "true"}>
              {k.delta || "·"}
            </span>
          </div>
        ))}
      </div>
    </article>
  );
}

function QueueRow({ queue }) {
  const pct = Math.min(100, Math.round((queue.depth / queue.capacity) * 100));
  const tone = loadTone(pct);
  return (
    <div className={styles.queueRow}>
      <div className={styles.queueTop}>
        <span className={styles.queueName}>{queue.label}</span>
        <span className={styles.queueRate}>{queue.rate}</span>
      </div>
      <div className={styles.queueTrack}>
        <div className={styles.queueFill} style={{ width: `${Math.max(pct, 3)}%`, background: toneColor(tone) }} />
      </div>
      <div className={styles.queueMeta}>
        <span className={styles.queueDepth}>{queue.depth} / {queue.capacity} na fila</span>
        <span className={[styles.queueLoad, styles[`load_${tone}`]].join(" ")}>{pct}% da capacidade</span>
      </div>
    </div>
  );
}

function IntegrationCard({ integration }) {
  const s = INTEGRATION_STATUS[integration.status];
  return (
    <article className={[styles.intCard, ACCENT[integration.accent]].join(" ")}>
      <div className={styles.intTop}>
        <span className={styles.intIcon}><Icon name={integration.icon} size={19} /></span>
        <div className={styles.intHeadText}>
          <span className={styles.intName} title={integration.name}>{integration.name}</span>
          <span className={styles.intCat}>{integration.category}</span>
        </div>
      </div>
      <div className={styles.intBody}>
        <div className={styles.intStat}>
          <span className={styles.intStatLabel}>Latência</span>
          <span className={styles.intStatValue}>{integration.latency}</span>
        </div>
        <div className={styles.intStat}>
          <span className={styles.intStatLabel}>Sincronizado</span>
          <span className={styles.intStatValue}>{integration.sync}</span>
        </div>
        <span className={[styles.status, styles[`status_${s.tone}`]].join(" ")}><Icon name={s.icon} size={13} /> {s.label}</span>
      </div>
    </article>
  );
}

function Insight({ insight }) {
  return (
    <article className={[styles.insight, styles[`insight_${insight.tone}`]].join(" ")}>
      <div className={styles.insightTop}>
        <span className={styles.insightIconWrap}><Icon name={insight.icon} size={16} /></span>
        <span className={styles.insightTag}>{insight.tag}</span>
        <span className={styles.insightWhen}>{insight.when}</span>
      </div>
      <h4 className={styles.insightTitle}>{insight.title}</h4>
      <p className={styles.insightBody}>{insight.body}</p>
    </article>
  );
}

function LatencyLegend() {
  return (
    <div className={styles.legendInline}>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-success)" }} /> &lt; 200 ms ótimo</span>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-warning)" }} /> 200–500 ms aceitável</span>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-danger)" }} /> &gt; 500 ms alto</span>
    </div>
  );
}

function QualityLegend() {
  return (
    <div className={styles.legendInline}>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-success)" }} /> ≥ 95% ótimo</span>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-warning)" }} /> 88–94% atenção</span>
      <span className={styles.legendItem}><span className={styles.legendSwatch} style={{ background: "var(--color-danger)" }} /> &lt; 88% crítico</span>
    </div>
  );
}

export default function SaudeGeralTestePage() {
  const counts = OVERALL.counts;
  const latencyItems = LATENCY.map((l) => ({ label: l.label, value: l.value, color: latencyColor(l.value), displayValue: `${l.value} ms` }));
  const qualityItems = DATA_QUALITY.map((d) => ({ label: d.label, value: d.value, color: qualityColor(d.value), displayValue: `${d.value}%` }));

  return (
    <AppShell title="Saúde Geral (teste)">
      <div className={styles.page}>
        {/* HERO — índice geral + resumo dos semáforos */}
        <section className={styles.hero}>
          <div className={styles.heroLeft}>
            <span className={styles.eyebrow}><Icon name="shield" size={14} /> Saúde do sistema</span>
            <h2 className={styles.heroTitle}>{OVERALL.headline}</h2>
            <p className={styles.heroSub}>{OVERALL.summary} Atualizado {OVERALL.updatedAgo} · posição em {OVERALL.asOf}.</p>
            <div className={styles.heroChips}>
              <span className={styles.chip}><span className={styles.chipDot} style={{ background: "var(--color-success)" }} /><strong>{counts.verde}</strong> operacionais</span>
              <span className={styles.chip}><span className={styles.chipDot} style={{ background: "var(--color-warning)" }} /><strong>{counts.amarelo}</strong> em atenção</span>
              <span className={styles.chip}><span className={styles.chipDot} style={{ background: "var(--color-danger)" }} /><strong>{counts.vermelho}</strong> {counts.vermelho === 1 ? "crítica" : "críticas"}</span>
            </div>
          </div>
          <div className={styles.heroRight}>
            <Gauge score={OVERALL.score} statusKey={OVERALL.statusKey} />
            <span className={styles.gaugeCaption}>Índice de saúde</span>
          </div>
        </section>

        {/* FAIXA DE KPIs GLOBAIS */}
        <div className={styles.kpiGrid}>
          {KPIS.map((k) => (
            <StatTile key={k.label} label={k.label} value={k.value} delta={k.delta} tone={k.tone} icon={k.icon} />
          ))}
        </div>

        {/* SEMÁFORO POR ÁREA */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>Semáforo por área</h3>
            <span className={styles.sectionSub}>Pior sinal entre alertas, qualidade do dado e limites de KPI</span>
          </div>
          <div className={styles.areaGrid}>
            {AREAS.map((a) => <AreaCard key={a.key} area={a} />)}
          </div>
        </section>

        {/* DESEMPENHO & DISPONIBILIDADE */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>Desempenho e disponibilidade</h3>
            <span className={styles.sectionSub}>Últimas 24 horas</span>
          </div>
          <div className={styles.chartsGrid}>
            <Card title="Áreas por semáforo" subtitle="Distribuição do status atual">
              <PieChart items={STATUS_DISTRIBUTION} />
            </Card>
            <Card title="Latência p95 por serviço" subtitle="Menor é melhor — meta abaixo de 500 ms">
              <ColumnChart items={latencyItems} />
              <LatencyLegend />
            </Card>
          </div>
          <Card title="Tempo de resposta p95 — 24 h" subtitle="Pico ao meio-dia, sempre dentro da meta">
            <AreaChart items={RESPONSE_24H} color="var(--color-info)" />
            <span className={styles.chartNote}><Icon name="clock" size={14} /> Média 189 ms no período · meta 250 ms · pico 232 ms às 12h</span>
          </Card>
        </section>

        {/* QUALIDADE DO DADO + FILAS */}
        <div className={styles.splitGrid}>
          <Card title="Qualidade do dado por módulo" subtitle="Registros válidos e completos">
            <BarList items={qualityItems} />
            <QualityLegend />
          </Card>
          <Card title="Filas e workers" subtitle="Profundidade atual vs. capacidade">
            <div className={styles.queueList}>
              {QUEUES.map((q) => <QueueRow key={q.label} queue={q} />)}
            </div>
          </Card>
        </div>

        {/* INTEGRAÇÕES */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>Integrações</h3>
            <span className={styles.sectionSub}>7 de 8 conectores online · NF-e degradada</span>
          </div>
          <div className={styles.integrationsGrid}>
            {INTEGRATIONS.map((it) => <IntegrationCard key={it.name} integration={it} />)}
          </div>
        </section>

        {/* LEITURA DA NAY (IA) — post-its */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>NAY · leitura inteligente</h3>
            <span className={styles.sectionSub}>Sinais e recomendações a partir dos dados do sistema</span>
          </div>
          <div className={styles.insightsGrid}>
            {INSIGHTS.map((it) => <Insight key={it.title} insight={it} />)}
          </div>
        </section>

        <span className={styles.footerNote}>
          <Icon name="eye" size={14} /> Dados simulados — página de teste de layout em /painel/saude-geral-teste
        </span>
      </div>
    </AppShell>
  );
}
