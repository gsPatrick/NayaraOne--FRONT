// Busca FEDERADA de entidades reais para a paleta global: consulta vários módulos da API
// em paralelo e devolve resultados já no formato da paleta ({ label, href, icon, group }).
import { listPropertiesPage } from "@/lib/api/properties";
import { listPeoplePage } from "@/lib/api/people";
import { listCondominiums } from "@/lib/api/condominios";
import { listProjects } from "@/lib/api/construction";
import { listUsers } from "@/lib/api/users";
import { listContractsPage } from "@/lib/api/legalContracts";
import { listOpportunities } from "@/lib/api/crm";
import { listCompanies } from "@/lib/api/companies";

export function normalize(s) {
  return (s ?? "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Match fuzzy: acento-insensível, por inclusão OU por subsequência (os caracteres da busca
// aparecem na ordem). Ex.: "cncl" acha "Conciliação".
export function fuzzyMatch(nq, text) {
  if (!nq) return true;
  const nt = normalize(text);
  if (nt.includes(nq)) return true;
  let i = 0;
  for (let k = 0; k < nt.length && i < nq.length; k += 1) {
    if (nt[k] === nq[i]) i += 1;
  }
  return i === nq.length;
}

function toArray(r) {
  if (Array.isArray(r)) return r;
  return r?.items || r?.data || [];
}

// Pontuação para ranquear: match exato > começa com > palavra começa com > contém > grupo contém > subsequência.
export function scoreMatch(nq, label, group = "") {
  if (!nq) return 0;
  const nt = normalize(label);
  if (nt === nq) return 1000;
  if (nt.startsWith(nq)) return 850;
  if (nt.split(/[\s—·/,|()-]+/).some((w) => w.startsWith(nq))) return 700;
  if (nt.includes(nq)) return 500;
  if (normalize(group).includes(nq)) return 300;
  if (fuzzyMatch(nq, nt)) return 150;
  return 0;
}

// Consulta imóveis, contatos, condomínios e obras de uma vez. Falha de um módulo não derruba os outros.
export async function searchEntities(query) {
  const q = (query || "").trim();
  if (q.length < 2) return [];
  const nq = normalize(q);

  const tasks = [
    listPropertiesPage({ search: q, pageSize: 6 })
      .then((r) => toArray(r).map((p) => {
        const cover = typeof p.coverPhoto === "string" ? p.coverPhoto : (p.coverPhoto?.url || p.coverPhoto?.src || null);
        return {
          label: [p.name || p.code || p.type || "Imóvel", p.neighborhood || p.city].filter(Boolean).join(" · "),
          href: p.id ? `/painel/imoveis/${p.id}` : "/painel/imoveis",
          icon: "building",
          thumb: cover,
          group: "Imóveis",
        };
      }))
      .catch(() => []),
    listUsers()
      .then((r) => toArray(r).filter((u) => fuzzyMatch(nq, `${u.name || ""} ${u.email || ""}`)).slice(0, 6).map((u) => ({
        label: u.name || u.email || "Usuário",
        href: "/painel/usuarios",
        icon: "users",
        thumb: u.avatarUrl || null,
        group: "Usuários",
      })))
      .catch(() => []),
    listPeoplePage({ search: q, pageSize: 6 })
      .then((r) => toArray(r).map((p) => ({
        label: p.name || p.legalName || "Contato",
        href: p.id ? `/painel/pessoas/${p.id}` : "/painel/pessoas",
        icon: "users",
        thumb: p.photoUrl || null,
        group: "Contatos",
      })))
      .catch(() => []),
    listCondominiums()
      .then((r) => toArray(r).filter((c) => fuzzyMatch(nq, c.name)).slice(0, 6).map((c) => ({
        label: c.name || "Condomínio",
        href: c.id ? `/painel/condominios/${c.id}` : "/painel/condominios",
        icon: "building",
        group: "Condomínios",
      })))
      .catch(() => []),
    listProjects()
      .then((r) => toArray(r).filter((o) => fuzzyMatch(nq, o.name || o.title)).slice(0, 6).map((o) => ({
        label: o.name || o.title || "Obra",
        href: "/painel/obras",
        icon: "building",
        group: "Obras",
      })))
      .catch(() => []),
    listContractsPage({ search: q, pageSize: 6 })
      .then((r) => toArray(r).map((c) => ({
        label: c.code || c.number || c.title || c.name || [c.type, c.propertyTitle].filter(Boolean).join(" · ") || "Contrato",
        href: c.id ? `/painel/contratos/lista/${c.id}` : "/painel/contratos/lista",
        icon: "document",
        group: "Contratos",
      })))
      .catch(() => []),
    listOpportunities()
      .then((r) => toArray(r)
        .map((o) => ({
          label: o.title || o.name || [o.personName, o.propertyTitle || o.propertyName].filter(Boolean).join(" · ") || "Oportunidade",
          href: o.id ? `/painel/crm/${o.id}` : "/painel/crm",
          icon: "chart",
          group: "CRM",
        }))
        .filter((x) => fuzzyMatch(nq, x.label))
        .slice(0, 6))
      .catch(() => []),
    listCompanies()
      .then((r) => toArray(r).filter((c) => fuzzyMatch(nq, c.name || c.legalName)).slice(0, 6).map((c) => ({
        label: c.name || c.legalName || "Empresa",
        href: c.id ? `/painel/empresas/${c.id}` : "/painel/empresas",
        icon: "building",
        group: "Empresas",
      })))
      .catch(() => []),
  ];

  const all = await Promise.all(tasks);
  return all.flat();
}
