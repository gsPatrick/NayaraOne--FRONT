// Chamadas ao módulo de Condomínio da API real (Marco 10).
// Contrato: NayaraOne--API/src/features/condominiums/ (condominiums.service.js e
// condominiums.routes.js). Toda chamada passa por apiFetch (lib/api/client.js).

import { apiFetch } from "@/lib/api/client";

const STATUS_TO_LABEL = { ACTIVE: "Ativo", INACTIVE: "Inativo" };

// Mapeia a resposta da API para o formato das telas (nada é inventado; só renomeia/deriva).
export function mapCondominium(api) {
  if (!api) return null;
  return {
    id: api.id,
    name: api.name || "",
    condominiumType: api.condominiumType || "",
    managerName: api.managerName || "",
    zipCode: api.zipCode || "",
    street: api.street || "",
    number: api.number || "",
    district: api.district || "",
    city: api.city || "",
    state: api.state || "",
    observation: api.observation || "",
    latitude: api.latitude != null ? String(api.latitude) : "",
    longitude: api.longitude != null ? String(api.longitude) : "",
    monthlyFeeAmount: api.monthlyFeeAmount != null ? String(api.monthlyFeeAmount) : "",
    paymentDay: api.paymentDay != null ? String(api.paymentDay) : "",
    floors: api.floors != null ? String(api.floors) : "",
    isOwn: Boolean(api.isOwn),
    sendToSite: Boolean(api.sendToSite),
    landingPageSlug: api.landingPageSlug || "",
    status: api.status || "ACTIVE",
    statusLabel: STATUS_TO_LABEL[api.status] || api.status || "",
    // Campos promovidos do legado msys (igual ao sistema antigo).
    registerStatus: api.registerStatus || "",
    addressObservation: api.addressObservation || "",
    complementCondominium: api.complementCondominium || "",
    apartment: api.apartment || "",
    addressFloor: api.addressFloor || "",
    addressBlock: api.addressBlock || "",
    landLot: api.landLot || "",
    landBlock: api.landBlock || "",
    legacyNumber: api.legacyNumber || "",
    internalCeps: api.internalCeps || "",
    photoLocation: api.photoLocation || "BEFORE",
    hasManyCeps: Boolean(api.hasManyCeps),
    hasManyTowers: Boolean(api.hasManyTowers),
    noVisitAuthorization: Boolean(api.noVisitAuthorization),
    noPlatesAllowed: Boolean(api.noPlatesAllowed),
    streetLatitude: api.streetLatitude != null ? String(api.streetLatitude) : "",
    streetLongitude: api.streetLongitude != null ? String(api.streetLongitude) : "",
    streetHeading: api.streetHeading != null ? String(api.streetHeading) : "",
    streetPitch: api.streetPitch != null ? String(api.streetPitch) : "",
    streetZoom: api.streetZoom != null ? String(api.streetZoom) : "",
    towers: (api.towers || []).map((t) => ({ id: t.id, name: t.name })),
    characteristics: (api.characteristics || []).map((c) => ({ id: c.id, description: c.description, information: c.information || "" })),
    photos: (api.photos || []).map((p) => ({ id: p.id, url: p.url, sortOrder: p.sortOrder, hideOnSite: p.hideOnSite })),
    createdAt: api.createdAt,
  };
}

export async function listCondominiums() {
  const data = await apiFetch("/condominiums");
  return (data || []).map(mapCondominium);
}

export async function getCondominium(id) {
  const data = await apiFetch(`/condominiums/${id}`);
  return mapCondominium(data);
}

export async function createCondominium(payload) {
  const data = await apiFetch("/condominiums", { method: "POST", body: payload });
  return mapCondominium(data);
}

export async function updateCondominium(id, payload) {
  const data = await apiFetch(`/condominiums/${id}`, { method: "PATCH", body: payload });
  return mapCondominium(data);
}

export async function deleteCondominium(id) {
  return apiFetch(`/condominiums/${id}`, { method: "DELETE" });
}

export { STATUS_TO_LABEL };
