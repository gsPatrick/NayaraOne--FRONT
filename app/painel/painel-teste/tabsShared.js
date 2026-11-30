"use client";

// =============================================================================
// PAINEL (TESTE) — dados MOCK e peças de UI compartilhadas pelas abas.
// Separado de tabs.js para manter cada arquivo com uma responsabilidade (< 400 linhas).
// =============================================================================

import StatTile from "@/components/molecules/StatTile/StatTile";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import styles from "./page.module.css";

// Paleta categórica validada (dataviz): azul / dourado / verde / vermelho.
const C = { blue: "#2563A6", gold: "#BE9130", green: "#1E7A4C", red: "#C0392B" };
const GRAD = [
  "linear-gradient(135deg,#3a2f1c,#b8873a)",
  "linear-gradient(135deg,#1c2a3a,#3a6ab8)",
  "linear-gradient(135deg,#2a1c3a,#8a3ab8)",
  "linear-gradient(135deg,#1c3a2a,#3ab86a)",
  "linear-gradient(135deg,#3a1c22,#b8453a)",
];

// ---- conjuntos de dados por aba ----
export const EVOLUCAO = [
  { label: "Jun", value: 14 }, { label: "Jul", value: 19 }, { label: "Ago", value: 16 },
  { label: "Set", value: 23 }, { label: "Out", value: 20 }, { label: "Nov", value: 27 },
];
export const STATUS = [
  { label: "Disponível", value: 48, color: "var(--color-success)" },
  { label: "Alugado", value: 61, color: "var(--color-info)" },
  { label: "Reservado", value: 14, color: "var(--color-warning)" },
  { label: "Em captação", value: 19, color: "var(--color-brand)" },
];
export const FUNIL = [
  { label: "Novo", value: 28, color: "#E3C06A" },
  { label: "Qualificado", value: 19, color: "#D0A845" },
  { label: "Proposta", value: 12, color: "#BE9130" },
  { label: "Negociação", value: 8, color: "#9C7627" },
  { label: "Fechamento", value: 5, color: "#7C5C1D" },
];
export const TIPO = [
  { label: "Apartamento", value: 58, color: C.blue },
  { label: "Casa", value: 39, color: C.gold },
  { label: "Terreno", value: 24, color: C.green },
  { label: "Comercial", value: 21, color: C.red },
];
export const CIDADES = [
  { label: "São Paulo", value: 64, color: C.blue },
  { label: "Campinas", value: 28, color: C.blue },
  { label: "Cotia", value: 19, color: C.blue },
  { label: "Santos", value: 17, color: C.blue },
  { label: "Guarulhos", value: 14, color: C.blue },
];
export const VALOR_TIPO = [
  { label: "Apartamento", value: 118, displayValue: "R$ 118 mi", color: C.green },
  { label: "Casa", value: 92, displayValue: "R$ 92 mi", color: C.green },
  { label: "Comercial", value: 48, displayValue: "R$ 48 mi", color: C.green },
  { label: "Terreno", value: 27, displayValue: "R$ 27 mi", color: C.green },
];
export const PAPEL = [
  { label: "Clientes", value: 540, color: C.blue },
  { label: "Proprietários", value: 310, color: C.gold },
  { label: "Locatários", value: 268, color: C.green },
  { label: "Fornecedores", value: 166, color: C.red },
];
export const PFPJ = [
  { label: "Pessoas físicas", value: 912, color: C.blue },
  { label: "Pessoas jurídicas", value: 372, color: C.gold },
];
export const GANHO = [
  { label: "Ganhas", value: 21, color: "var(--color-success)" },
  { label: "Perdidas", value: 13, color: "var(--color-danger)" },
  { label: "Em aberto", value: 52, color: "var(--color-info)" },
];
export const RESP = [
  { label: "Renata Souza", value: 18, color: C.green },
  { label: "João Pereira", value: 14, color: C.green },
  { label: "Marcos Lima", value: 11, color: C.green },
  { label: "Ana Prado", value: 9, color: C.green },
];
export const MATCHES = [
  { label: "João Mendes", value: 14, color: C.gold },
  { label: "Família Rezende", value: 11, color: C.gold },
  { label: "Construtora Vale", value: 9, color: C.gold },
  { label: "Marina Costa", value: 7, color: C.gold },
  { label: "Diego Martins", value: 5, color: C.gold },
];
export const COBERTURA = [
  { label: "Com match", value: 19, color: "var(--color-success)" },
  { label: "Sem match", value: 15, color: "var(--color-brand)" },
];
export const USERS_EMP = [
  { label: "Imóveis", value: 12, color: C.blue },
  { label: "Construções", value: 7, color: C.gold },
  { label: "Administração", value: 5, color: C.green },
];
export const UNID = [
  { label: "Imóveis", value: 3, color: C.blue },
  { label: "Construções", value: 2, color: C.gold },
  { label: "Administração", value: 2, color: C.green },
];
export const PAPEL_USERS = [
  { label: "Corretor", value: 9, color: C.blue },
  { label: "Financeiro", value: 4, color: C.gold },
  { label: "Gestor", value: 3, color: C.green },
  { label: "Admin", value: 3, color: C.red },
];
export const ATIVOS = [
  { label: "Ativos", value: 22, color: "var(--color-success)" },
  { label: "Suspensos", value: 2, color: "var(--color-danger)" },
];
export const RECENT_IMOVEIS = [
  { name: "Studio Moema", code: "IM-1042", city: "São Paulo", price: "R$ 7.800", suffix: "/mês", g: 1 },
  { name: "Edifício Aurora 302", code: "IM-1038", city: "São Paulo", price: "R$ 2,4 mi", g: 0 },
  { name: "Casa Alto da Lapa", code: "IM-1031", city: "São Paulo", price: "R$ 3,1 mi", g: 3 },
  { name: "Sala Comercial 12B", code: "IM-1029", city: "Campinas", price: "R$ 5.200", suffix: "/mês", g: 2 },
  { name: "Terreno Granja Viana", code: "IM-1024", city: "Cotia", price: "R$ 980 mil", g: 4 },
];
export const RECENT_CONTATOS = [
  { name: "Marina Costa", type: "Pessoa física · Cliente", status: "Ativo", tone: "success" },
  { name: "Construtora Vale", type: "Pessoa jurídica · Fornecedor", status: "Ativo", tone: "success" },
  { name: "Diego Martins", type: "Pessoa física · Lead", status: "Pendente", tone: "neutral" },
  { name: "Família Rezende", type: "Pessoa física · Cliente", status: "Ativo", tone: "success" },
];
export const RADAR_ALERTS = [
  { accent: "green", icon: "radar", title: "4 novos matches", text: "O radar de João Mendes recebeu imóveis compatíveis hoje." },
  { accent: "gold", icon: "clock", title: "Radares expirando", text: "2 perfis estão sem atividade há mais de 30 dias." },
  { accent: "blue", icon: "mapPin", title: "Região em alta", text: "Pico de buscas por imóveis em Campinas nesta semana." },
];
export const EMPRESAS = [
  { name: "Nayara Imóveis", units: 3, users: 12 },
  { name: "Nayara Construções", units: 2, users: 7 },
  { name: "Nayara Administração", units: 2, users: 5 },
];
export const USERS = [
  { id: "u1", name: "Renata Souza", email: "renata@nayara.com.br", role: "Corretor", status: "Ativo" },
  { id: "u2", name: "João Pereira", email: "joao@nayara.com.br", role: "Corretor", status: "Ativo" },
  { id: "u3", name: "Ana Prado", email: "ana@nayara.com.br", role: "Financeiro", status: "Ativo" },
  { id: "u4", name: "Marcos Lima", email: "marcos@nayara.com.br", role: "Gestor", status: "Suspenso" },
  { id: "u5", name: "Beatriz Nunes", email: "beatriz@nayara.com.br", role: "Admin", status: "Ativo" },
];
const ATIVIDADE = [
  { icon: "plus", title: "Renata Souza criou um imóvel", time: "Há 12 minutos" },
  { icon: "settings", title: "João Pereira atualizou uma oportunidade", time: "Há 1 hora" },
  { icon: "check", title: "Oportunidade fechada como ganha", time: "Hoje, 09:20" },
  { icon: "shield", title: "Admin alterou permissões de papel", time: "Hoje, 08:40" },
  { icon: "radar", title: "Novo radar cadastrado", time: "Hoje, 08:05" },
];
const VENCIDAS = [
  { name: "Camila Rezende", action: "Confirmar renda para análise", due: "Ontem 10:00" },
  { name: "Diego Martins", action: "Enviar catálogo de salas", due: "Há 2 dias" },
  { name: "Marina Costa", action: "Ligar para qualificar interesse", due: "Há 3 dias" },
  { name: "Família Rezende", action: "Retornar com proposta revisada", due: "Há 4 dias" },
];

// ---- peças de UI ----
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

export function MiniRow({ icon, avatarName, title, subtitle, right }) {
  return (
    <div className={styles.miniRow}>
      {avatarName ? (
        <Avatar name={avatarName} size="sm" />
      ) : (
        <span className={styles.miniIcon}><Icon name={icon} size={16} /></span>
      )}
      <div className={styles.miniInfo}>
        <span className={styles.miniTitle}>{title}</span>
        {subtitle ? <span className={styles.miniSubtitle}>{subtitle}</span> : null}
      </div>
      {right ? <span className={styles.miniRight}>{right}</span> : null}
    </div>
  );
}

export const OverdueList = () => (
  <div className={styles.miniList}>
    {VENCIDAS.map((o) => (
      <MiniRow key={o.name} avatarName={o.name} title={o.name} subtitle={o.action} right={<span className={styles.due}>{o.due}</span>} />
    ))}
  </div>
);

export const ActivityList = () => (
  <div className={styles.miniList}>
    {ATIVIDADE.map((a) => (
      <MiniRow key={a.title} icon={a.icon} title={a.title} subtitle={a.time} />
    ))}
  </div>
);

export const RecentImoveis = () => (
  <div className={styles.recent}>
    {RECENT_IMOVEIS.map((p) => (
      <div key={p.code} className={styles.pcard}>
        <div className={styles.pthumb} style={{ background: GRAD[p.g] }}><Icon name="building" size={22} /></div>
        <div className={styles.pinfo}>
          <span className={styles.pname}>{p.name}</span>
          <span className={styles.pmeta}>{p.code} · {p.city}</span>
          <span className={styles.pprice}>{p.price}{p.suffix ? <span className={styles.psuffix}>{p.suffix}</span> : null}</span>
        </div>
      </div>
    ))}
  </div>
);

export function CompanyCard({ name, units, users }) {
  return (
    <div className={styles.coCard}>
      <span className={styles.coIcon}><Icon name="layers" size={18} /></span>
      <span className={styles.coName}>{name}</span>
      <div className={styles.coStats}>
        <span className={styles.coStat}><strong>{units}</strong> unidades</span>
        <span className={styles.coStat}><strong>{users}</strong> usuários</span>
      </div>
      <Badge tone="success">Ativa</Badge>
    </div>
  );
}

export function AlertNote({ accent, icon, title, text }) {
  return (
    <div className={[styles.alertCard, styles[accent]].join(" ")}>
      <span className={styles.alertIcon}><Icon name={icon} size={16} /></span>
      <div className={styles.alertBody}>
        <span className={styles.alertTitle}>{title}</span>
        <span className={styles.alertText}>{text}</span>
      </div>
    </div>
  );
}
