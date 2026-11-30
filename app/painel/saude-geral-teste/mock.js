// =============================================================================
// Saúde Geral (TESTE) — dados 100% SIMULADOS para a página de redesign de layout.
// Nada aqui vem da API nem de lib/api: é tudo hardcoded, só para dar vida ao novo
// visual em /painel/saude-geral-teste. A página de produção (analytics/saude)
// continua intacta e é a fonte oficial.
// =============================================================================

// Semáforo de cada área (a cor NUNCA vai sozinha: sempre com ícone + palavra).
export const STATUS = {
  VERDE: { label: "Operacional", tone: "success", icon: "check", ring: "#19B35B" },
  AMARELO: { label: "Atenção", tone: "warning", icon: "bell", ring: "#F3A712" },
  VERMELHO: { label: "Crítico", tone: "danger", icon: "ban", ring: "#E2504E" },
  CINZA: { label: "Sem dados", tone: "neutral", icon: "minus", ring: "#9AA0A6" },
};

export const INTEGRATION_STATUS = {
  online: { label: "Online", tone: "success", icon: "check" },
  degraded: { label: "Degradada", tone: "warning", icon: "bell" },
  offline: { label: "Offline", tone: "danger", icon: "ban" },
};

export const OVERALL = {
  score: 96,
  statusKey: "VERDE",
  headline: "Operacional",
  summary: "Todos os serviços críticos no ar. Uma área pede atenção e outra está em alerta.",
  updatedAgo: "há 2 min",
  asOf: "30/11/2026 · 07h38",
  counts: { verde: 5, amarelo: 2, vermelho: 1, cinza: 0 },
};

// Faixa do topo — indicadores globais (viram StatTile).
export const KPIS = [
  { label: "Disponibilidade 30d", value: "99,94%", delta: "+0,03 pt vs. mês anterior", tone: "success", icon: "shield" },
  { label: "Latência p95 (API)", value: "182 ms", delta: "dentro da meta (< 250 ms)", tone: "success", icon: "clock" },
  { label: "Taxa de erro 24h", value: "0,23%", delta: "estável nas últimas 6 h", tone: "success", icon: "chart" },
  { label: "Jobs na fila", value: "181", delta: "e-mails acima do normal", tone: "warning", icon: "layers" },
  { label: "Integrações online", value: "7/8", delta: "NF-e degradada", tone: "warning", icon: "swapHorizontal" },
  { label: "Qualidade do dado", value: "94%", delta: "-2 pts na semana", tone: "info", icon: "check" },
];

// Uma linha por área, com o semáforo e 3 mini-KPIs cada.
export const AREAS = [
  {
    key: "financeiro", label: "Centro Financeiro", icon: "money", status: "VERDE",
    openAlerts: 0, freshness: "há 3 min", reason: "Conciliação bancária do dia concluída sem divergências.",
    kpis: [
      { label: "Conciliação", value: "100%", delta: "fechou o dia", tone: "success" },
      { label: "Inadimplência", value: "2,1%", delta: "-0,3 pt", tone: "success" },
      { label: "A receber hoje", value: "R$ 184k", tone: "neutral" },
    ],
  },
  {
    key: "contratos", label: "Contratos & Locação", icon: "signature", status: "VERDE",
    openAlerts: 0, freshness: "há 6 min", reason: "Reajustes do mês aplicados; vistorias em dia.",
    kpis: [
      { label: "Vigentes", value: "428", tone: "neutral" },
      { label: "Reajustes/mês", value: "17", delta: "100% aplicados", tone: "success" },
      { label: "Vistorias", value: "9", delta: "agendadas", tone: "neutral" },
    ],
  },
  {
    key: "crm", label: "CRM & Vendas", icon: "users", status: "VERDE",
    openAlerts: 1, freshness: "há 1 min", reason: "Funil saudável; poucas ações vencidas.",
    kpis: [
      { label: "Oportunidades", value: "134", tone: "neutral" },
      { label: "Conversão", value: "38%", delta: "+4 pt", tone: "success" },
      { label: "Ações vencidas", value: "6", delta: "revisar", tone: "warning" },
    ],
  },
  {
    key: "juridico", label: "Jurídico", icon: "scale", status: "VERDE",
    openAlerts: 0, freshness: "há 22 min", reason: "Nenhum prazo fatal nos próximos 7 dias.",
    kpis: [
      { label: "Processos ativos", value: "12", tone: "neutral" },
      { label: "Prazos 7d", value: "3", delta: "sob controle", tone: "success" },
      { label: "SLA respostas", value: "Em dia", tone: "success" },
    ],
  },
  {
    key: "bi", label: "BI & Integrações", icon: "chart", status: "VERDE",
    openAlerts: 1, freshness: "há 2 min", reason: "Sincronizações acima de 98%; eventos fluindo.",
    kpis: [
      { label: "Painéis", value: "24", tone: "neutral" },
      { label: "Sincronização", value: "98,7%", delta: "saudável", tone: "success" },
      { label: "Eventos/min", value: "1.240", tone: "neutral" },
    ],
  },
  {
    key: "imoveis", label: "Imóveis", icon: "building", status: "AMARELO",
    openAlerts: 2, freshness: "há 14 min", reason: "Mídia e geolocalização pendentes em parte do portfólio.",
    kpis: [
      { label: "Ativos", value: "512", tone: "neutral" },
      { label: "Fotos pendentes", value: "38", delta: "revisar", tone: "warning" },
      { label: "Sem geo", value: "11", delta: "completar", tone: "warning" },
    ],
  },
  {
    key: "obras", label: "Obras & Pós-obra", icon: "layers", status: "AMARELO",
    openAlerts: 3, freshness: "há 41 min", reason: "Duas obras atrasadas aguardando replanejamento.",
    kpis: [
      { label: "Em andamento", value: "7", tone: "neutral" },
      { label: "Atrasadas", value: "2", delta: "replanejar", tone: "warning" },
      { label: "Medições", value: "Pendente", tone: "warning" },
    ],
  },
  {
    key: "estoque", label: "Estoque & Patrimônio", icon: "home", status: "VERMELHO",
    openAlerts: 4, freshness: "há 2 h", reason: "Itens abaixo do mínimo e inventário vencido.",
    kpis: [
      { label: "Itens críticos", value: "5", delta: "abaixo do mínimo", tone: "danger" },
      { label: "Divergência", value: "3,4%", delta: "acima do limite", tone: "danger" },
      { label: "Inventário", value: "há 38 dias", delta: "vencido", tone: "danger" },
    ],
  },
];

// Áreas por semáforo (donut). É status, então segue o verde/amarelo/vermelho/cinza.
export const STATUS_DISTRIBUTION = [
  { label: "Operacional", value: 5, color: "var(--color-success)", displayValue: "5" },
  { label: "Atenção", value: 2, color: "var(--color-warning)", displayValue: "2" },
  { label: "Crítico", value: 1, color: "var(--color-danger)", displayValue: "1" },
];

// Latência p95 por serviço (ms) — menor é melhor; cor pela faixa de saúde.
export const LATENCY = [
  { label: "Autenticação", value: 150 },
  { label: "API", value: 182 },
  { label: "Banco", value: 96 },
  { label: "Fila", value: 240 },
  { label: "Busca", value: 310 },
  { label: "Webhooks", value: 410 },
  { label: "Relatórios", value: 540 },
];

// Tempo de resposta p95 nas últimas 24h (ms) — uma série só.
export const RESPONSE_24H = [
  { label: "00h", value: 168 },
  { label: "04h", value: 160 },
  { label: "08h", value: 176 },
  { label: "12h", value: 232 },
  { label: "16h", value: 214 },
  { label: "20h", value: 190 },
  { label: "agora", value: 182 },
];

// Qualidade do dado por módulo (%) — cor pela faixa.
export const DATA_QUALITY = [
  { label: "Financeiro", value: 97 },
  { label: "Imóveis", value: 96 },
  { label: "Pessoas", value: 91 },
  { label: "Contratos", value: 89 },
  { label: "Estoque", value: 85 },
];

// Filas e workers — profundidade atual vs. capacidade; a carga define a cor.
export const QUEUES = [
  { label: "E-mails transacionais", depth: 118, capacity: 200, rate: "320/min" },
  { label: "Webhooks de integração", depth: 41, capacity: 300, rate: "90/min" },
  { label: "Indexação de busca", depth: 12, capacity: 120, rate: "60/min" },
  { label: "Geração de relatórios", depth: 7, capacity: 50, rate: "12/min" },
  { label: "Antivírus (ClamAV)", depth: 3, capacity: 40, rate: "8/min" },
];

export const INTEGRATIONS = [
  { name: "Open Finance — Banco do Brasil", category: "Bancário", accent: "gold", icon: "money", status: "online", latency: "210 ms", sync: "há 1 min" },
  { name: "Clicksign", category: "Assinatura", accent: "violet", icon: "signature", status: "online", latency: "180 ms", sync: "há 4 min" },
  { name: "Correios — CEP & Frete", category: "Logística", accent: "teal", icon: "mapPin", status: "online", latency: "140 ms", sync: "há 2 min" },
  { name: "WhatsApp Business", category: "Mensageria", accent: "teal", icon: "phone", status: "online", latency: "95 ms", sync: "há 30 s" },
  { name: "NF-e — Prefeitura", category: "Fiscal", accent: "blue", icon: "document", status: "degraded", latency: "2,1 s", sync: "há 12 min" },
  { name: "Serasa — Crédito", category: "Crédito", accent: "blue", icon: "shield", status: "online", latency: "320 ms", sync: "há 8 min" },
  { name: "Portal de Imóveis", category: "Publicação", accent: "gold", icon: "building", status: "online", latency: "260 ms", sync: "há 5 min" },
  { name: "Backup & Storage", category: "Infra", accent: "violet", icon: "layers", status: "online", latency: "70 ms", sync: "há 15 min" },
];

// Leitura da NAY (IA do Nayara One) — apresentada como "post-its", nunca como lista crua.
export const INSIGHTS = [
  {
    tone: "warning", tag: "Capacidade", icon: "layers", when: "há 6 min",
    title: "Fila de e-mails subiu 38% nas últimas 3 horas",
    body: "No ritmo atual a fila esvazia em ~18 min. Se passar de 70% da capacidade, subir um worker evita atraso de notificação.",
  },
  {
    tone: "warning", tag: "Qualidade do dado", icon: "users", when: "há 20 min",
    title: "CPF/CNPJ válido em Pessoas caiu para 91%",
    body: "142 contatos sem documento validado — 37 foram criados esta semana pela importação do portal.",
  },
  {
    tone: "info", tag: "Integração", icon: "swapHorizontal", when: "há 12 min",
    title: "NF-e da prefeitura respondendo em 2,1 s",
    body: "Acima do limite de 1 s. O reprocessamento automático está ativo e nenhuma nota foi perdida até agora.",
  },
  {
    tone: "success", tag: "Contratos", icon: "signature", when: "há 1 h",
    title: "Reajustes do mês 100% aplicados",
    body: "17 contratos reajustados pelo índice vigente. A próxima leva é em 05/12, com 9 contratos.",
  },
  {
    tone: "info", tag: "Previsão", icon: "chart", when: "há 2 min",
    title: "Pico de uso previsto para sexta, 17h",
    body: "O padrão das últimas 6 semanas aponta +40% de acessos. Pré-aquecer o cache às 16h30 mantém a latência na meta.",
  },
];

// ---- faixas de cor (a cor sempre acompanha rótulo/valor visível) ----
export function latencyColor(ms) {
  if (ms < 200) return "var(--color-success)";
  if (ms <= 500) return "var(--color-warning)";
  return "var(--color-danger)";
}

export function qualityColor(pct) {
  if (pct >= 95) return "var(--color-success)";
  if (pct >= 88) return "var(--color-warning)";
  return "var(--color-danger)";
}

export function loadTone(pct) {
  if (pct >= 70) return "danger";
  if (pct >= 40) return "warning";
  return "success";
}

export function toneColor(tone) {
  return {
    success: "var(--color-success)",
    warning: "var(--color-warning)",
    danger: "var(--color-danger)",
    info: "var(--color-info)",
    neutral: "var(--color-ink-muted)",
  }[tone] || "var(--color-ink-muted)";
}
