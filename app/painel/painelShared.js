"use client";

// =============================================================================
// PAINEL — peças de UI e helpers de cor compartilhados pela página e pelas abas.
// Só apresentação (sem dados): recebe tudo por props. Mantém page.js enxuto e cada
// arquivo com uma responsabilidade (padrão de componentes, < 400 linhas).
// =============================================================================

import Link from "next/link";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Badge from "@/components/atoms/Badge/Badge";
import StatTile from "@/components/molecules/StatTile/StatTile";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { formatBRLCompact } from "@/lib/format";
import styles from "./page.module.css";

// Paleta categórica VALIDADA (dataviz): colorblind-safe em fundo claro, sempre com
// rótulo direto + legenda (nunca a cor sozinha). Azul / dourado / verde / vermelho + 2 de apoio.
export const CAT = { blue: "#2563A6", gold: "#BE9130", green: "#1E7A4C", red: "#C0392B", violet: "#6D4AA8", teal: "#0E7C86" };
const CAT_CYCLE = [CAT.blue, CAT.gold, CAT.green, CAT.red, CAT.violet, CAT.teal];
// Rampa SEQUENCIAL dourada (claro -> escuro) para etapas ordenadas (funil).
const GOLD_RAMP = ["#E3C06A", "#D0A845", "#BE9130", "#9C7627", "#7C5C1D"];

// Gradientes de reserva para a vitrine de imóveis SEM foto de capa.
export const GRAD = [
  "linear-gradient(135deg,#3a2f1c,#b8873a)",
  "linear-gradient(135deg,#1c2a3a,#3a6ab8)",
  "linear-gradient(135deg,#2a1c3a,#8a3ab8)",
  "linear-gradient(135deg,#1c3a2a,#3ab86a)",
  "linear-gradient(135deg,#3a1c22,#b8453a)",
];

export function hashCode(str = "") {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) hash = (hash << 5) - hash + str.charCodeAt(i);
  return hash;
}

// Pinta uma série categórica com a paleta validada (respeita cores já definidas).
export function paint(items, cycle = CAT_CYCLE) {
  return (items || []).map((it, i) => ({ ...it, color: it.color || cycle[i % cycle.length] }));
}

// Pinta uma série ordenada (funil) com a rampa dourada sequencial.
export function goldRamp(items) {
  const list = items || [];
  const last = GOLD_RAMP.length - 1;
  const span = Math.max(1, list.length - 1);
  return list.map((it, i) => ({ ...it, color: it.color || GOLD_RAMP[Math.min(last, Math.round((i / span) * last))] }));
}

// ---------- Hero (KPIs de vidro, sem caixa) ----------
export function GlassKpi({ label, value, delta, hint }) {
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

// ---------- Grade bento de indicadores (card com acento colorido) ----------
export function AccentStat({ accent, icon, label, value, trend, trendTone = "neutral", trendIcon }) {
  return (
    <div className={[styles.stat, styles[accent]].filter(Boolean).join(" ")}>
      <span className={styles.statChip}>
        <Icon name={icon} size={18} />
      </span>
      <div className={styles.statBody}>
        <span className={styles.statLabel}>{label}</span>
        <span className={styles.statValue}>{value}</span>
        {trend ? (
          <span className={[styles.statTrend, styles[`trend_${trendTone}`]].filter(Boolean).join(" ")}>
            {trendIcon ? <Icon name={trendIcon} size={13} /> : null}
            {trend}
          </span>
        ) : null}
      </div>
    </div>
  );
}

// ---------- NAY — nota adesiva (insight de IA ou pendência de qualidade) ----------
export function StickyNote({ note }) {
  return (
    <article className={[styles.note, styles[`note_${note.accent}`]].filter(Boolean).join(" ")}>
      <header className={styles.noteHead}>
        <span className={styles.noteIcon}>
          <Icon name={note.icon} size={16} />
        </span>
        <span className={styles.noteKind}>{note.kind === "ia" ? "NAY · IA" : "Qualidade"}</span>
        {note.metric ? (
          <span className={[styles.noteMetric, styles[`metric_${note.metricTone || "neutral"}`]].filter(Boolean).join(" ")}>{note.metric}</span>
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

// ---------- NAY — medidor de saúde dos dados (anel conic) ----------
export function QualityGauge({ score, title = "Saúde dos dados", text, badges = [] }) {
  return (
    <div className={styles.quality}>
      <div className={styles.gauge} style={{ "--val": `${Math.max(0, Math.min(100, score))}%` }}>
        <div className={styles.gaugeHole}>
          <span className={styles.gaugeValue}>{score}</span>
          <span className={styles.gaugeUnit}>/100</span>
        </div>
      </div>
      <div className={styles.qualityInfo}>
        <h4 className={styles.qualityTitle}>{title}</h4>
        {text ? <p className={styles.qualityText}>{text}</p> : null}
        {badges.length > 0 ? (
          <div className={styles.qualityBadges}>
            {badges.map((b) => (
              <Badge key={b.label} tone={b.tone || "neutral"}>{b.label}</Badge>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------- Abas — grade de indicadores (auto-fit: nunca deixa vão por permissão) ----------
export function TabStatGrid({ items }) {
  return (
    <div className={styles.tabGrid}>
      {items.map((it) => (
        <StatTile key={it.label} label={it.label} value={it.value} delta={it.delta} tone={it.tone} icon={it.icon} />
      ))}
    </div>
  );
}

export function Headline({ value, badge, tone = "success" }) {
  return (
    <div className={styles.areaHeadline}>
      <span className={styles.areaValue}>{value}</span>
      {badge ? <Badge tone={tone}>{badge}</Badge> : null}
    </div>
  );
}

// Linha de lista: vira <Link> quando há href (preserva as rotas reais), senão <div>.
// `avatar` (nó pronto, ex.: UserAvatar clicável) tem prioridade sobre avatarName/icon.
export function MiniRow({ href, icon, avatar, avatarName, title, subtitle, right, iconStyle }) {
  const inner = (
    <>
      {avatar ? (
        avatar
      ) : avatarName ? (
        <Avatar name={avatarName} size="sm" />
      ) : (
        <span className={styles.miniIcon} style={iconStyle}><Icon name={icon} size={16} /></span>
      )}
      <div className={styles.miniInfo}>
        <span className={styles.miniTitle}>{title}</span>
        {subtitle ? <span className={styles.miniSubtitle}>{subtitle}</span> : null}
      </div>
      {right ? <span className={styles.miniRight}>{right}</span> : null}
    </>
  );
  return href ? (
    <Link href={href} className={styles.miniRow}>{inner}</Link>
  ) : (
    <div className={styles.miniRow}>{inner}</div>
  );
}

// ---------- Vitrine de imóveis (ÚLTIMOS MEXIDOS) — FOTO real via coverPhoto ----------
export function PropertyShowcase({ items }) {
  if (!items || items.length === 0) {
    return <EmptyState compact title="Nenhum imóvel cadastrado ainda." />;
  }
  return (
    <div className={styles.recent}>
      {items.map((p) => (
        <Link key={p.id} href={`/painel/imoveis/${p.id}`} className={styles.pcard}>
          <div className={styles.pthumb} style={p.coverPhoto ? undefined : { background: GRAD[Math.abs(hashCode(p.id)) % GRAD.length] }}>
            {p.coverPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.coverPhoto} alt={p.name} className={styles.pthumbImg} />
            ) : (
              <Icon name="building" size={22} />
            )}
          </div>
          <div className={styles.pinfo}>
            <span className={styles.pname}>{p.name || "Imóvel sem nome"}</span>
            <span className={styles.pmeta}>{[p.internalCode, p.city].filter(Boolean).join(" · ") || "Sem código"}</span>
            <span className={styles.pprice}>
              {p.priceLabel}
              {p.suffix ? <span className={styles.psuffix}>{p.suffix}</span> : null}
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}

// ---------- Abas — cartão de empresa ----------
export function CompanyCard({ href, name, units, users, active = true }) {
  return (
    <Link href={href || "#"} className={styles.coCard}>
      <span className={styles.coIcon}><Icon name="layers" size={18} /></span>
      <span className={styles.coName}>{name}</span>
      <div className={styles.coStats}>
        <span className={styles.coStat}><strong>{units}</strong> unidade{units === 1 ? "" : "s"}</span>
        <span className={styles.coStat}><strong>{users}</strong> usuário{users === 1 ? "" : "s"}</span>
      </div>
      <Badge tone={active ? "success" : "neutral"}>{active ? "Ativa" : "Inativa"}</Badge>
    </Link>
  );
}

// ---------- Abas — mini-card de alerta colorido (Radar) ----------
export function AlertNote({ accent, icon, title, text }) {
  return (
    <div className={[styles.alertCard, styles[accent]].filter(Boolean).join(" ")}>
      <span className={styles.alertIcon}><Icon name={icon} size={16} /></span>
      <div className={styles.alertBody}>
        <span className={styles.alertTitle}>{title}</span>
        <span className={styles.alertText}>{text}</span>
      </div>
    </div>
  );
}

// =============================================================================
// NAY — Inteligência & Qualidade dos dados: tudo derivado de sinais REAIS.
// Cada item respeita a permissão da sua origem; nada de número inventado.
// =============================================================================

// Índice de completude do cadastro (0–100) a partir de fotos, ofertas e duplicatas reais.
export function computeDataQuality(ctx) {
  const { can, failedSections, properties, peopleTotal, duplicatesCount } = ctx;
  const ratios = [];
  const badges = [];
  if (can.properties && properties.length > 0) {
    const withPhoto = properties.filter((p) => p.coverPhoto).length;
    const withOffer = properties.filter((p) => p.activeOffer).length;
    ratios.push(withPhoto / properties.length, withOffer / properties.length);
    badges.push({ tone: withPhoto === properties.length ? "success" : "warning", label: `Fotos ${Math.round((withPhoto / properties.length) * 100)}%` });
    badges.push({ tone: withOffer === properties.length ? "success" : "warning", label: `Ofertas ${Math.round((withOffer / properties.length) * 100)}%` });
  }
  if (can.people && peopleTotal > 0) {
    ratios.push(Math.max(0, 1 - duplicatesCount / peopleTotal));
    badges.push({ tone: duplicatesCount > 0 ? "warning" : "success", label: `Duplicatas ${duplicatesCount}` });
  }
  if (failedSections.length > 0) ratios.push(0.5);
  const score = ratios.length > 0 ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100) : 100;
  const text = failedSections.length > 0
    ? "Parte do painel não carregou agora; o índice considera só o que veio. Resolva as notas ao lado para subir."
    : "Índice de completude do cadastro (fotos, ofertas e duplicatas). Resolva as notas ao lado para chegar perto de 100.";
  return { score, text, badges };
}

// Mural de notas da NAY (insights de IA + pendências de qualidade), só com sinais reais.
export function buildNayNotes(ctx) {
  const {
    can, failedSections, totalPortfolioValue, activeProperties, properties, winRate,
    wonOpportunities, lostOpportunities, radars, radarsWithMatch, totalMatches,
    overdueOpportunities, duplicatesCount, activeUsers, users,
  } = ctx;
  const notes = [];
  // --- IA (insights) ---
  if (can.properties) {
    notes.push({ id: "ia-portfolio", kind: "ia", accent: "gold", icon: "money", title: "Portfólio consolidado", body: `O portfólio soma ${formatBRLCompact(totalPortfolioValue)} em ${activeProperties.length} imóveis ativos de ${properties.length}.`, cta: "Ver imóveis", href: "/painel/imoveis" });
  }
  if (can.opportunities && wonOpportunities.length + lostOpportunities.length > 0) {
    notes.push({ id: "ia-conversao", kind: "ia", accent: "green", icon: "check", title: "Conversão do funil", body: `${wonOpportunities.length} oportunidades ganhas e ${lostOpportunities.length} perdidas — conversão em ${winRate}%.`, metric: `${winRate}%`, metricTone: winRate >= 50 ? "success" : "neutral" });
  }
  if (can.radars && radars.length > 0) {
    notes.push({ id: "ia-radar", kind: "ia", accent: "violet", icon: "radar", title: "Radares com match", body: `${radarsWithMatch.length} de ${radars.length} radares têm imóveis compatíveis (${totalMatches} no total).`, cta: "Abrir radar", href: "/painel/radar" });
  }
  if (can.opportunities) {
    notes.push(overdueOpportunities.length > 0
      ? { id: "ia-acoes", kind: "ia", accent: "amber", icon: "clock", title: "Ações a retomar", body: `${overdueOpportunities.length} oportunidade${overdueOpportunities.length === 1 ? "" : "s"} com a próxima ação vencida esperando retorno.`, cta: "Ver CRM", href: "/painel/crm" }
      : { id: "ia-acoes-ok", kind: "ia", accent: "green", icon: "check", title: "Funil em dia", body: "Nenhuma oportunidade com ação vencida no momento — a equipe está em dia." });
  }
  // --- Qualidade dos dados ---
  if (can.people) {
    notes.push(duplicatesCount > 0
      ? { id: "q-dup", kind: "qualidade", accent: "amber", icon: "users", title: "Possíveis duplicatas", body: `${duplicatesCount} par${duplicatesCount === 1 ? "" : "es"} de contatos com dados muito parecidos aguardam revisão.`, cta: "Revisar", href: "/painel/pessoas" }
      : { id: "q-dup-ok", kind: "qualidade", accent: "green", icon: "users", title: "Contatos sem duplicatas", body: "Nenhum par de contatos aparentemente duplicado — a base está limpa." });
  }
  if (can.properties) {
    const semFoto = properties.filter((p) => !p.coverPhoto).length;
    if (semFoto > 0) notes.push({ id: "q-foto", kind: "qualidade", accent: "blue", icon: "image", title: "Imóveis sem foto", body: `${semFoto} imóve${semFoto === 1 ? "l" : "is"} ainda sem foto de capa — aparecem sem imagem na vitrine.`, cta: "Completar", href: "/painel/imoveis" });
    const semOferta = properties.filter((p) => !p.activeOffer).length;
    if (semOferta > 0) notes.push({ id: "q-oferta", kind: "qualidade", accent: "red", icon: "document", title: "Imóveis sem oferta", body: `${semOferta} imóve${semOferta === 1 ? "l" : "is"} sem oferta ativa — ficam fora das buscas por preço.`, cta: "Revisar", href: "/painel/imoveis" });
  }
  if (failedSections.length > 0) {
    notes.push({ id: "q-falha", kind: "qualidade", accent: "red", icon: "shield", title: "Parte do painel não carregou", body: `${failedSections.length} seção(ões) não carregaram agora; os demais números estão atualizados.` });
  } else if (can.users && users.length > 0) {
    notes.push({ id: "q-users", kind: "qualidade", accent: "green", icon: "shield", title: "Equipe com acesso", body: `${activeUsers.length} de ${users.length} usuário${users.length === 1 ? "" : "s"} com acesso ativo e em dia.` });
  }
  return notes;
}
