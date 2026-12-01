// Chamadas ao módulo de Contatos (Pessoas) da API real.
// Contrato confirmado em NayaraOne--API/src/features/people/ (person.service.js,
// personContacts/personDocuments/personRoles/personAddresses.service.js e people.routes.js).

import { apiFetch } from "@/lib/api/client";
import { formatTaxId } from "@/lib/format";

// A API guarda o documento só com dígitos em persons.tax_id_normalized; as telas mostram
// (e buscam por) o valor formatado, então a formatação acontece na fronteira do mapeamento.
// `taxIdRaw` fica disponível para quem precisa reenviar o valor à API.
export function mapPerson(apiPerson) {
  if (!apiPerson) return null;

  const addresses = apiPerson.addresses || [];
  const currentAddress = addresses.find((a) => a.isCurrent) || addresses[0] || null;

  return {
    id: apiPerson.id,
    personType: apiPerson.personType,
    legalName: apiPerson.legalName,
    preferredName: apiPerson.preferredName || "",
    photoUrl: apiPerson.photoUrl || null,
    taxIdRaw: apiPerson.taxIdNormalized || "",
    taxIdNormalized: formatTaxId(apiPerson.taxIdNormalized, apiPerson.personType),
    birthOrFoundationDate: apiPerson.birthOrFoundationDate,
    status: apiPerson.status,
    mergedInto: apiPerson.mergedIntoId || null,
    // Pessoa do grupo (DI-M9I-3): PROPRIA = cadastro base desta empresa; VINCULADA = base de outra empresa do grupo, vinculada a
    // esta (a API manda só a base e os dados desta empresa; a data exibida é a do vínculo).
    vinculo: apiPerson.vinculo?.origem || "PROPRIA",
    vinculadaEm: apiPerson.vinculo?.vinculadaEm || null,
    createdAt: apiPerson.created_at || apiPerson.createdAt || apiPerson.vinculo?.vinculadaEm || null,
    roles: (apiPerson.roles || []).map((r) => r.roleCode),
    // Marcas de revisão do cadastro (M3-01, DI-M3PE-1): ex. CPF/CNPJ antigo com dígito verificador inválido, que ninguém apaga.
    revisao: apiPerson.dataQuality?.revisao || [],
    contacts: (apiPerson.contacts || []).map((c) => ({
      id: c.id,
      type: c.contactType,
      value: c.valueNormalized,
      primary: !!c.isPrimary,
      // person_contacts.consent_status é nullable no banco; as telas só distinguem
      // CONSENTED de "ainda não consentido", então null vira PENDING na exibição.
      consentStatus: c.consentStatus || "PENDING",
    })),
    // person_documents não guarda o número do documento em coluna própria — guarda a
    // referência do arquivo (file_id) e os metadados de verificação. É o file_id que as
    // telas exibem como identificação do documento anexado.
    documents: (apiPerson.documents || []).map((d) => ({
      id: d.id,
      type: d.documentType,
      value: d.fileId,
      verificationStatus: d.verificationStatus,
      issuedAt: d.issuedAt,
      expiresAt: d.expiresAt,
      extractedData: d.extractedDataJson || null,
      createdAt: d.createdAt || d.created_at || null,
    })),
    address: currentAddress
      ? {
          zipCode: currentAddress.zipCode || "",
          street: currentAddress.street || "",
          number: currentAddress.number || "",
          complement: currentAddress.complement || "",
          neighborhood: currentAddress.neighborhood || "",
          city: currentAddress.city || "",
          state: currentAddress.state || "",
        }
      : null,
  };
}

export async function listPeople(filters = {}) {
  const query = new URLSearchParams();
  if (filters.personType && filters.personType !== "todos") query.set("personType", filters.personType);
  if (filters.status) query.set("status", filters.status);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const data = await apiFetch(`/people${suffix}`);
  return (data || []).map(mapPerson);
}

// PERF: variante paginada (servidor). Devolve { items, total, page, pageSize }. Use nas telas que
// listam para o usuário navegar — evita baixar as milhares de pessoas de uma vez.
export async function listPeoplePage({ page = 1, pageSize = 20, personType, status, search, role } = {}) {
  const query = new URLSearchParams();
  query.set("page", String(page));
  query.set("limit", String(pageSize));
  if (personType && personType !== "todos") query.set("personType", personType);
  if (status) query.set("status", status);
  if (search && search.trim()) query.set("search", search.trim());
  if (role && role !== "todos") query.set("role", role);
  const { data, pagination } = await apiFetch(`/people?${query.toString()}`, { envelope: true });
  return {
    items: (data || []).map(mapPerson),
    total: pagination?.total ?? (data || []).length,
    page: pagination?.page ?? page,
    pageSize: pagination?.pageSize ?? pageSize,
  };
}

export async function getPerson(id) {
  return mapPerson(await apiFetch(`/people/${id}`));
}

// PERF: resumo da base (contagens + recentes) para o painel, sem baixar todas as pessoas.
export async function getPeopleSummary() {
  const d = await apiFetch(`/people/summary`);
  return {
    total: d?.total || 0,
    byType: d?.byType || { PF: 0, PJ: 0 },
    byRole: d?.byRole || {},
    recent: (d?.recent || []).map((p) => ({
      id: p.id,
      legalName: p.legalName,
      preferredName: p.preferredName,
      personType: p.personType,
      status: p.status,
      createdAt: p.createdAt,
      primaryContact: p.primaryContact
        ? { type: p.primaryContact.contactType || p.primaryContact.type, value: p.primaryContact.value }
        : null,
    })),
  };
}

// PERF: "cartões" de pessoa (nome + documento formatado + tipo) para um conjunto de ids conhecidos,
// sem baixar a base inteira. Para telas que exibem nome E CPF/CNPJ de pessoas citadas em outros
// registros (ex.: tabela de radares). Devolve um mapa id -> { id, legalName, taxIdNormalized, ... }.
export async function getPeopleCards(ids = []) {
  const clean = [...new Set(ids.filter(Boolean))];
  if (clean.length === 0) return {};
  const data = await apiFetch(`/people/cards?ids=${encodeURIComponent(clean.join(","))}`);
  const map = {};
  (data || []).forEach((p) => {
    map[p.id] = {
      id: p.id,
      personType: p.personType,
      legalName: p.legalName,
      preferredName: p.preferredName || "",
      taxIdRaw: p.taxIdNormalized || "",
      taxIdNormalized: formatTaxId(p.taxIdNormalized, p.personType),
      status: p.status,
    };
  });
  return map;
}

// PERF: resolve nomes de um conjunto de ids (cartões do painel), sem baixar a lista inteira.
export async function getPeopleNames(ids = []) {
  const clean = [...new Set(ids.filter(Boolean))];
  if (clean.length === 0) return {};
  return (await apiFetch(`/people/names?ids=${encodeURIComponent(clean.join(","))}`)) || {};
}

// GET /people/:id/consents devolve o histórico (append-only) de opt-in/opt-out por canal e finalidade,
// do mais recente ao mais antigo. O estado vigente de cada (canal, finalidade) é a primeira linha dele.
export async function listPersonConsents(id) {
  const data = await apiFetch(`/people/${id}/consents`);
  return (data || []).map((c) => ({
    id: c.id,
    channel: c.channel,
    purpose: c.purpose,
    status: c.status,
    recordedAt: c.recordedAt || c.recorded_at || null,
  }));
}

// Resume, por canal (EMAIL, PHONE, WHATSAPP), o consentimento de marketing vigente: qualquer finalidade
// em OPT_OUT vale como opt-out do canal; senão, OPT_IN; senão, sem registro (null).
export function consentByChannel(consents) {
  const latest = new Map();
  for (const c of consents || []) {
    const key = `${c.channel}|${c.purpose}`;
    if (!latest.has(key)) latest.set(key, c);
  }
  const out = {};
  for (const c of latest.values()) {
    const cur = out[c.channel];
    if (c.status === "OPT_OUT") out[c.channel] = { status: "OPT_OUT", recordedAt: c.recordedAt };
    else if (!cur) out[c.channel] = { status: "OPT_IN", recordedAt: c.recordedAt };
  }
  return out;
}

// GET /people/duplicates devolve [{contactType, value, personIds:[...]}] — pares de cadastros
// que compartilham o mesmo contato primário (critério de dedup "match médio" da API).
export async function listDuplicatePairs() {
  const data = await apiFetch("/people/duplicates");
  return (data || []).map((group) => group.personIds);
}

// Deduplicação ANTES de criar (livro §4, CRMX-010; DI-M3PE-4): o que o cadastro encontraria, sem gravar a pessoa.
export async function checkPersonDuplicates(draft) {
  return apiFetch("/people/duplicates/check", { method: "POST", body: draft });
}

// Catálogo de papéis da empresa (parâmetro people.papeis; os cinco do livro sempre presentes; DI-M3PE-2).
export async function listPersonRoleCatalog() {
  const data = await apiFetch("/people/roles-catalog");
  return Array.isArray(data) ? data : [];
}

export async function createPerson(payload) {
  return mapPerson(await apiFetch("/people", { method: "POST", body: payload }));
}

export async function updatePerson(id, payload) {
  return mapPerson(await apiFetch(`/people/${id}`, { method: "PATCH", body: payload }));
}

// POST /people/links — CPF/CNPJ que já tem cadastro em outra empresa do grupo vira vínculo a esta empresa (permissão
// people:link). O nome precisa conferir com o do cadastro; contatos, endereço, papéis e documentos do corpo ficam desta empresa.
export async function linkPerson(payload) {
  return mapPerson(await apiFetch("/people/links", { method: "POST", body: payload }));
}

// POST /people/:id/unlink — desfaz o vínculo desta empresa com a pessoa (motivo obrigatório; fica na auditoria).
export async function unlinkPerson(id, reason) {
  return apiFetch(`/people/${id}/unlink`, { method: "POST", body: { reason } });
}

export async function deletePerson(id) {
  return apiFetch(`/people/${id}`, { method: "DELETE" });
}

// Foto do contato — espelha o avatar do usuário (lib/api/users.js). imageDataUrl: data URL
// (png/jpeg/webp), <= 400KB.
// POST /people/:id/photo { imageDataUrl } -> { photoUrl }
export async function uploadPersonPhoto(id, imageDataUrl) {
  return apiFetch(`/people/${id}/photo`, { method: "POST", body: { imageDataUrl } });
}

// DELETE /people/:id/photo -> { photoUrl: null }
export async function deletePersonPhoto(id) {
  return apiFetch(`/people/${id}/photo`, { method: "DELETE" });
}

// POST /people/:id/merge — :id é o cadastro canônico (o que permanece) e o body traz o
// absorvido, que passa a status MERGED com as referências remapeadas pela API.
export async function mergePeople(canonicalId, absorbedId) {
  return apiFetch(`/people/${canonicalId}/merge`, { method: "POST", body: { absorbedId } });
}

// --- Sub-recursos (roles/contacts/documents) — updatePerson só cobre os campos do próprio
// Person; papéis, contatos e documentos são geridos por esses endpoints dedicados (usados pela
// tela de edição, que faz diff contra o estado carregado em vez de recriar tudo). ---

// mapPerson só devolve roleCode (string) — os outros lugares que já usam person.roles fazem
// .includes(code), então preservamos esse formato lá. A edição precisa do id de cada papel pra
// poder remover um específico, daí esse fetch à parte em vez de mudar o mapper compartilhado.
export async function listPersonRoles(personId) {
  const data = await apiFetch(`/people/${personId}/roles`);
  return (data || []).map((r) => ({ id: r.id, roleCode: r.roleCode }));
}

export async function createRole(personId, payload) {
  return apiFetch(`/people/${personId}/roles`, { method: "POST", body: payload });
}

export async function removeRole(personId, roleId) {
  return apiFetch(`/people/${personId}/roles/${roleId}`, { method: "DELETE" });
}

export async function createContact(personId, payload) {
  return apiFetch(`/people/${personId}/contacts`, { method: "POST", body: payload });
}

export async function updateContact(personId, contactId, payload) {
  return apiFetch(`/people/${personId}/contacts/${contactId}`, { method: "PATCH", body: payload });
}

export async function removeContact(personId, contactId) {
  return apiFetch(`/people/${personId}/contacts/${contactId}`, { method: "DELETE" });
}

export async function createDocument(personId, payload) {
  return apiFetch(`/people/${personId}/documents`, { method: "POST", body: payload });
}

export async function updateDocument(personId, documentId, payload) {
  return apiFetch(`/people/${personId}/documents/${documentId}`, { method: "PATCH", body: payload });
}

export async function removeDocument(personId, documentId) {
  return apiFetch(`/people/${personId}/documents/${documentId}`, { method: "DELETE" });
}

// Leitura automática do documento (antivírus → hash → OCR → dados sugeridos). A validação humana
// é um passo separado (updateDocument com verificationStatus).
export async function ingestPersonDocument(personId, file, documentType) {
  const contentBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",").pop());
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo selecionado."));
    reader.readAsDataURL(file);
  });
  return apiFetch(`/people/${personId}/documents/ingest`, {
    method: "POST",
    body: { fileName: file.name, mimeType: file.type || "application/octet-stream", documentType, contentBase64 },
  });
}
