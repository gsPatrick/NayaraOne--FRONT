// Cor por categoria de atividade (vem enriquecida da API: GET /audit-log/feed).
// Usado no card do painel e na página de Atividades para manter o visual consistente.
export const ACTIVITY_CAT_COLOR = {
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

export function activityColor(category) {
  return ACTIVITY_CAT_COLOR[category] || ACTIVITY_CAT_COLOR.other;
}
