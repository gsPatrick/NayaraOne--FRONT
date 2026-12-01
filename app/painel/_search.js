import { NAV_SECTIONS } from "@/app/painel/_nav";

// Slug de aba (sem acento, minúsculo, hífens) — usado no deep-link ?tab= das Configurações.
export function tabSlug(label = "") {
  return label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Índice de navegação COMPLETO: cada módulo do menu + TODAS as suas sub-páginas (children),
// agrupadas pelo nome do módulo. Assim a busca global acha qualquer tela do sistema.
const MODULE_RESULTS = NAV_SECTIONS.flatMap((section) =>
  section.items
    .filter((item) => !item.soon)
    .flatMap((item) => {
      const self = { label: item.label, href: item.href, icon: item.icon || "document", group: "Módulos" };
      const children = (item.children || [])
        .filter((c) => !c.soon)
        .map((c) => ({ label: c.label, href: c.href, icon: item.icon || "document", group: item.label }));
      return [self, ...children];
    })
);

// Abas de Configurações (telas de ajuste da empresa).
const CONFIG_TABS = [
  "Aparência", "Cobrança", "Financeiro", "Locação e Jurídico", "Segurança", "Pessoas",
  "Imóveis e CRM", "Integrações", "Registro de integrações", "Governança", "IA NAY",
  "CRM: carteira e exportação", "CRM", "Marketing", "BI e Centro de Comando",
].map((label) => ({ label, href: `/painel/configuracoes?tab=${tabSlug(label)}`, icon: "settings", group: "Configurações" }));

// Perfil do usuário + atividades (telas pessoais).
const PERSONAL_RESULTS = [
  { label: "Meu perfil", href: "/painel/perfil", icon: "users", group: "Conta" },
  { label: "Atividades", href: "/painel/atividades", icon: "clock", group: "Conta" },
];

// Exemplos de entidades — hoje apontam para a listagem do módulo (ainda não há rota de
// detalhe por item). Quando a busca ligar na API real, cada entrada vira uma chamada ao
// endpoint de busca por entidade.
const ENTITY_RESULTS = [
  { label: "Edifício Aurora — Apto 302", href: "/painel/imoveis", icon: "building", group: "Imóveis" },
  { label: "Cobertura Vista Verde — Apto 1801", href: "/painel/imoveis", icon: "building", group: "Imóveis" },
  { label: "Sala Comercial Centro — 12B", href: "/painel/imoveis", icon: "building", group: "Imóveis" },
  { label: "Marina Costa", href: "/painel/pessoas", icon: "users", group: "Contatos" },
  { label: "Renata Souza", href: "/painel/pessoas", icon: "users", group: "Contatos" },
  { label: "João Pereira (proprietário)", href: "/painel/pessoas", icon: "users", group: "Contatos" },
  { label: "Oportunidade — Marina Costa · Zona Sul", href: "/painel/crm", icon: "chart", group: "CRM" },
  { label: "Contrato #4021 — Edifício Aurora", href: "/painel/crm", icon: "document", group: "CRM" },
  { label: "Radar — Apartamento 2 quartos, Zona Sul", href: "/painel/radar", icon: "radar", group: "Radar" },
];

export const SEARCH_INDEX = [...MODULE_RESULTS, ...CONFIG_TABS, ...PERSONAL_RESULTS, ...ENTITY_RESULTS];
