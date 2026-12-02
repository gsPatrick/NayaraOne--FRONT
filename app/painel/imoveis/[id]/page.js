"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import Select from "@/components/atoms/Select/Select";
import Input from "@/components/atoms/Input/Input";
import FormField from "@/components/molecules/FormField/FormField";
import Card from "@/components/molecules/Card/Card";
import Modal from "@/components/organisms/Modal/Modal";
import ConfirmAction from "@/components/molecules/ConfirmAction/ConfirmAction";
import Alert from "@/components/molecules/Alert/Alert";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import PriceHistoryTimeline from "@/components/molecules/PriceHistoryTimeline/PriceHistoryTimeline";
import PortalListingsCard from "@/components/organisms/PortalListingsCard/PortalListingsCard";
import MediaQualityReview from "@/components/molecules/MediaQualityReview/MediaQualityReview";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import PropertyDocumentsPanel from "@/components/organisms/PropertyFilesPanel/PropertyDocumentsPanel";
import PropertyMediaManager from "@/components/organisms/PropertyFilesPanel/PropertyMediaManager";
import OfferHistoryList from "@/components/organisms/PropertyFilesPanel/OfferHistoryList";
import { mapMedia } from "@/lib/api/properties";
import { SkeletonDetail } from "@/components/molecules/SkeletonPatterns/SkeletonPatterns";
import {
  FEATURE_LABELS,
  PUBLICATION_STATUS_LABELS,
  AVAILABILITY_STATUS_LABELS,
  OFFER_TYPE_LABELS,
  OFFER_STATUS_LABELS,
  OWNER_ROLE_LABELS,
  INTERNAL_OCCURRENCE_TYPE_LABELS,
  REG_IMO_001,
} from "@/lib/mock/properties";
import {
  getProperty,
  deleteProperty,
  publishOffer,
  listOccurrences,
  createOccurrence,
  listPriceHistory,
  listPropertiesLean,
  createOffer,
  getPropertyIptu,
  savePropertyIptu,
} from "@/lib/api/properties";
import { getPerson } from "@/lib/api/people";
import { formatBRL, toNumber } from "@/lib/format";
import { buildGoogleMapsUrl, buildGoogleMapsEmbedUrl, buildGoogleMapsDirectionsUrl, buildAddressLine } from "@/lib/maps";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import ReloadAlert from "@/components/molecules/ReloadAlert/ReloadAlert";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { createLatestGuard } from "@/lib/asyncState/latest";
import styles from "./page.module.css";

import { lookupFallback } from "@/lib/asyncState/lookup";
const AVAILABILITY_TONE = { AVAILABLE: "success", RENTED: "info", SOLD: "brand", WITHDRAWN: "neutral" };
const OFFER_STATUS_TONE = { ACTIVE: "success", PAUSED: "warning", CLOSED: "neutral" };
const REG_TONE = { Regularizado: "success", "Em análise": "warning", Pendente: "danger" };

const GRADIENTS = [
  "linear-gradient(135deg, #17130F 0%, #3A2E14 100%)",
  "linear-gradient(135deg, #0F0C0A 0%, #8A6620 100%)",
  "linear-gradient(135deg, #3A2E14 0%, #BE9130 100%)",
  "linear-gradient(135deg, #17130F 0%, #A97D28 100%)",
];

function hashCode(str = "") {
  let hash = 0;
  for (let i = 0; i < String(str).length; i++) {
    hash = (hash << 5) - hash + String(str).charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

export default function PropertyDetailPage({ params }) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // A ficha só vale para o id da rota: se params.id mudar sem remontar, o registro antigo não aparece.
  const [loadedProperty, setProperty] = useState(null);
  const property = loadedProperty && String(loadedProperty.id) === String(params.id) ? loadedProperty : null;
  const [actionError, setActionError] = useState("");
  const [ownedByCount, setOwnedByCount] = useState({});
  const [publishBlockedMessage, setPublishBlockedMessage] = useState("");

  const [occurrenceForm, setOccurrenceForm] = useState({ type: "OWNER_NOTE", description: "" });
  // GAP REAL CORRIGIDO (auditoria externa Abacus AI, 11/10/2026 — Marco 3, CRMX-004 "Oferta
  // separada"): a interface só permitia UMA finalidade por imóvel — tanto o card de detalhe
  // só mostrava a 1ª oferta ativa encontrada (property.activeOffer), quanto não havia nenhum
  // caminho para criar uma SEGUNDA oferta (ex.: RENT) num imóvel que já tinha uma oferta ativa
  // (ex.: SALE). O backend já suporta isso nativamente (property/offer são entidades
  // separadas, supersede só compete dentro do MESMO offerType) — faltava só a interface.
  const [newOfferOpen, setNewOfferOpen] = useState(false);
  const [newOfferSaving, setNewOfferSaving] = useState(false);
  const [newOfferError, setNewOfferError] = useState("");
  const [newOfferForm, setNewOfferForm] = useState({ offerType: "RENT", askingPrice: "", conditions: "" });
  const [mediaIndex, setMediaIndex] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [addressCopied, setAddressCopied] = useState(false);

  // IPTU do imóvel (1:1): carregado por GET /properties/:id/iptu e salvo (upsert) por PUT.
  const IPTU_EMPTY = { registrationNumber: "", description: "", installmentValue: "", annualValue: "", installments: "", percentage: "", observation: "" };
  const [iptuForm, setIptuForm] = useState(IPTU_EMPTY);
  const [iptuSaving, setIptuSaving] = useState(false);
  const [iptuError, setIptuError] = useState("");
  const [iptuSaved, setIptuSaved] = useState(false);

  // M9-D850: a ficha carrega pelo padrão de estados (carregando, 403, sem conexão, tentar de novo); 404 mostra "Imóvel não encontrado".
  const propertyQuery = useAsyncState(
    async () => {
      const [apiProperty, occurrences, priceHistory] = await Promise.all([
        getProperty(params.id),
        listOccurrences(params.id).catch(lookupFallback("as ocorrências do imóvel")),
        listPriceHistory(params.id).catch(lookupFallback("o histórico de preços")),
      ]);
      if (!apiProperty) return null;

      // BUG REAL CORRIGIDO (auditoria Claude Browser, rodada final, 13/10/2026): o cartão
      // "Proprietários" aparecia com nome e avatar vazios — `getPerson` (mapPerson) devolve
      // o nome no campo `legalName`, não `name` (que nunca existiu no objeto retornado pela
      // API mapeada), então `person?.name` sempre resolvia para string vazia.
      const ownerNames = await Promise.all(
        (apiProperty.owners || []).map((owner) =>
          owner.personId
            ? getPerson(owner.personId)
                .then((person) => person?.legalName || person?.preferredName || "")
                .catch(() => "")
            : Promise.resolve("")
        )
      );

      // O fetcher apenas RETORNA os dados compostos (como as demais telas). Antes ele chamava
      // setProperty() AQUI DENTRO: isso re-renderizava e re-disparava o load() do padrão de estados,
      // criando um laço de re-busca — invisível em banco local, mas, contra o banco remoto (7-10s por
      // ida), segurava a ficha em "Carregando imóvel…". A escrita no estado local vai para o useEffect abaixo.
      return {
        ...apiProperty,
        owners: (apiProperty.owners || []).map((owner, i) => ({ ...owner, name: ownerNames[i] })),
        internalOccurrences: occurrences.map((occ) => ({
          id: occ.id,
          type: occ.occurrenceType,
          description: occ.description,
          date: occ.createdAt,
        })),
        priceHistory,
      };
    },
    { deps: [params.id], isEmpty: () => false }
  );

  // Sincroniza a leitura para o estado local (que as ações da ficha mutam: publicar, adicionar mídia…),
  // FORA do fetcher, para não re-disparar o load(). Só grava o resultado do id da rota atual.
  useEffect(() => {
    if (propertyQuery.data && String(propertyQuery.data.id) === String(params.id)) {
      setProperty(propertyQuery.data);
    }
  }, [propertyQuery.data, params.id]);

  // A contagem "N imóveis vinculados" por proprietário precisa varrer todos os imóveis. Carrega em
  // SEGUNDO PLANO para não bloquear a ficha: contra banco remoto, listar tudo levava dezenas de
  // segundos e segurava a tela em "Carregando imóvel…". A ficha aparece assim que o imóvel carrega;
  // a contagem preenche depois (até lá cada proprietário mostra 0, sem erro).
  useEffect(() => {
    let alive = true;
    listPropertiesLean()
      .then((all) => {
        if (!alive) return;
        const counts = {};
        for (const p of all || []) {
          for (const o of p.owners || []) {
            if (o.personId) counts[o.personId] = (counts[o.personId] || 0) + 1;
          }
        }
        setOwnedByCount(counts);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Carrega o IPTU do imóvel (pode não existir ainda: form fica em branco para o primeiro cadastro).
  useEffect(() => {
    let alive = true;
    setIptuForm(IPTU_EMPTY);
    getPropertyIptu(params.id)
      .then((iptu) => {
        if (alive && iptu) setIptuForm({ ...IPTU_EMPTY, ...iptu });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [params.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleCopyAddress() {
    const line = buildAddressLine(property.address);
    navigator.clipboard?.writeText(line).then(() => {
      setAddressCopied(true);
      window.setTimeout(() => setAddressCopied(false), 2000);
    });
  }

  const mediaCount = property?.media?.length || 0;
  // A mídia pode ser removida na própria ficha (PropertyMediaManager): o índice do banner nunca passa do fim da lista.
  const safeMediaIndex = mediaCount ? Math.min(mediaIndex, mediaCount - 1) : 0;

  function prevMedia(event) {
    event?.stopPropagation();
    setMediaIndex((i) => (i - 1 + mediaCount) % mediaCount);
  }

  function nextMedia(event) {
    event?.stopPropagation();
    setMediaIndex((i) => (i + 1) % mediaCount);
  }

  useEffect(() => {
    if (!galleryOpen) return;
    function onKey(e) {
      if (e.key === "Escape") setGalleryOpen(false);
      if (e.key === "ArrowLeft") prevMedia();
      if (e.key === "ArrowRight") nextMedia();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (propertyQuery.status === "LOADING" && !property) {
    return (
      <AppShell title="Carregando imóvel..." backHref="/painel/imoveis">
        <div className={styles.wrap}>
          <SkeletonDetail sections={9} />
        </div>
      </AppShell>
    );
  }

  // 403 na recarga: a ficha antiga some (nunca fica visível dado que o usuário não pode mais ver).
  if (!property || propertyQuery.status === "PERMISSION_DENIED") {
    return (
      <AppShell title="Imóvel" backHref="/painel/imoveis">
        <div className={styles.wrap}>
          {propertyQuery.error && propertyQuery.error.status !== 404 ? (
            <AsyncState result={propertyQuery} />
          ) : (
            <Alert tone="danger" title="Não foi possível carregar o imóvel">Imóvel não encontrado.</Alert>
          )}
        </div>
      </AppShell>
    );
  }

  // M9-D852 (linha 4): a exclusão passa pelo ConfirmAction (impacto calculado pelo servidor + "Entendi o impacto").
  async function handleDelete(confirmation) {
    await deleteProperty(property.id, confirmation);
    router.push("/painel/imoveis");
  }

  function handleConfirmEdit() {
    router.push(`/painel/imoveis/${property.id}/editar`);
  }

  async function handlePublish() {
    if (!property.activeOffer) {
      setPublishBlockedMessage("É necessário ter uma oferta ativa para publicar este imóvel.");
      return;
    }
    try {
      await publishOffer(property.activeOffer.id);
      setPublishBlockedMessage("");
      setProperty((prev) => ({ ...prev, publicationStatus: "PUBLISHED" }));
    } catch (err) {
      setPublishBlockedMessage(
        err?.message || `Publicação bloqueada pela regra ${REG_IMO_001.code}.`
      );
    }
  }

  async function handleAddOccurrence(event) {
    event.preventDefault();
    if (!occurrenceForm.description.trim()) return;
    try {
      const created = await createOccurrence(property.id, {
        occurrenceType: occurrenceForm.type,
        description: occurrenceForm.description.trim(),
      });
      setProperty((prev) => ({
        ...prev,
        internalOccurrences: [
          { id: created.id, type: created.occurrenceType, description: created.description, date: created.createdAt },
          ...(prev.internalOccurrences || []),
        ],
      }));
      setOccurrenceForm({ type: "OWNER_NOTE", description: "" });
    } catch (err) {
      setActionError(err?.message || "Não foi possível registrar a ocorrência.");
    }
  }

  async function handleSaveIptu(event) {
    event.preventDefault();
    setIptuError("");
    setIptuSaved(false);
    setIptuSaving(true);
    try {
      const saved = await savePropertyIptu(property.id, {
        registrationNumber: iptuForm.registrationNumber?.trim() || null,
        description: iptuForm.description?.trim() || null,
        installmentValue: iptuForm.installmentValue === "" ? null : toNumber(iptuForm.installmentValue),
        annualValue: iptuForm.annualValue === "" ? null : toNumber(iptuForm.annualValue),
        installments: iptuForm.installments === "" ? null : Number(iptuForm.installments),
        percentage: iptuForm.percentage === "" ? null : toNumber(iptuForm.percentage),
        observation: iptuForm.observation?.trim() || null,
      });
      if (saved) setIptuForm({ ...IPTU_EMPTY, ...saved });
      setIptuSaved(true);
    } catch (err) {
      setIptuError(err?.message || "Não foi possível salvar o IPTU.");
    } finally {
      setIptuSaving(false);
    }
  }

  const offer = property.activeOffer;
  const activeOffers = (property.offers || []).filter((o) => o.status === "ACTIVE");
  const activeOfferTypes = new Set(activeOffers.map((o) => o.offerType));
  const availableOfferTypes = ["SALE", "RENT", "SEASONAL"].filter((t) => !activeOfferTypes.has(t));

  async function handleCreateOffer(event) {
    event.preventDefault();
    setNewOfferError("");
    const price = toNumber(newOfferForm.askingPrice);
    if (Number.isNaN(price) || price <= 0) {
      setNewOfferError("Informe o preço da nova oferta (maior que zero).");
      return;
    }
    setNewOfferSaving(true);
    try {
      const created = await createOffer(property.id, {
        offerType: newOfferForm.offerType,
        askingPrice: price,
        conditions: newOfferForm.conditions && newOfferForm.conditions.trim() ? newOfferForm.conditions.trim() : null,
      });
      setProperty((prev) => ({
        ...prev,
        offers: [created, ...(prev.offers || [])],
        activeOffer: prev.activeOffer || created,
      }));
      setNewOfferOpen(false);
      setNewOfferForm({ offerType: availableOfferTypes[0] || "RENT", askingPrice: "", conditions: "" });
    } catch (err) {
      setNewOfferError(err?.message || "Não foi possível criar a nova oferta.");
    } finally {
      setNewOfferSaving(false);
    }
  }

  return (
    <AppShell title={property.name} backHref="/painel/imoveis">
      <div className={styles.wrap}>
        <ReloadAlert result={propertyQuery} />
        <div className={styles.topRow}>
          <div className={styles.badges}>
            <span className={styles.internalCode}>Cód. {property.internalCode}</span>
            <Badge tone={AVAILABILITY_TONE[property.availabilityStatus] || "neutral"}>
              {AVAILABILITY_STATUS_LABELS[property.availabilityStatus] || property.availabilityStatus}
            </Badge>
            <span className={styles.publicationBadge}>
              {PUBLICATION_STATUS_LABELS[property.publicationStatus] || property.publicationStatus}
            </span>
            <Badge tone="neutral">{property.type}</Badge>
          </div>
          <div className={styles.actions}>
            {property.publicationStatus !== "PUBLISHED" ? (
              <Button variant="secondary" onClick={handlePublish}>
                <Icon name="check" size={16} /> Publicar imóvel
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Icon name="settings" size={16} /> Editar
            </Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              <Icon name="trash" size={16} /> Excluir
            </Button>
          </div>
        </div>

        {publishBlockedMessage ? (
          <div className={styles.publishAlert}>
            <Alert tone="warning">{publishBlockedMessage}</Alert>
          </div>
        ) : null}

        {actionError ? (
          <div className={styles.publishAlert}>
            <Alert tone="danger">{actionError}</Alert>
          </div>
        ) : null}

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <Card title="Sobre o imóvel">
              <p className={styles.meta}>
                {property.neighborhood}, {property.city} · {property.areaM2} m²
                {property.bedrooms ? ` · ${property.bedrooms} dormitórios` : ""}
                {property.parkingSpots ? ` · ${property.parkingSpots} vaga(s)` : ""}
              </p>
              <p className={styles.description}>{property.description}</p>
            </Card>

            <Card title="Proprietários">
              {property.owners.length === 0 ? (
                <EmptyState icon="user" title="Sem proprietários" description="Nenhum proprietário cadastrado para este imóvel ainda." />
              ) : (
              <div className={styles.ownerProfileList}>
                {property.owners.map((owner) => {
                  const linkedCount = owner.personId ? ownedByCount[owner.personId] || 0 : 0;
                  return (
                    <div className={styles.ownerProfile} key={owner.id}>
                      <Avatar name={owner.name} size="xl" />
                      <div className={styles.ownerProfileInfo}>
                        <span className={styles.ownerProfileName}>{owner.name}</span>
                        <p className={styles.ownerProfileDesc}>
                          {OWNER_ROLE_LABELS[owner.roleCode] || owner.roleCode} · {owner.percentage}% de participação
                          {owner.validFrom ? ` · desde ${new Date(owner.validFrom).toLocaleDateString("pt-BR")}` : ""}
                        </p>
                        {owner.personId ? (
                          <p className={styles.ownerProfileCount}>
                            {linkedCount} imóve{linkedCount === 1 ? "l vinculado" : "is vinculados"}
                          </p>
                        ) : null}
                      </div>
                      {owner.personId ? (
                        <Button variant="secondary" size="sm" href={`/painel/pessoas/${owner.personId}`}>
                          Ver perfil
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              )}
            </Card>

            <PortalListingsCard propertyId={property.id} />

            <Card title="Localização">
              <p className={styles.meta}>
                {property.address?.street || "Sem rua cadastrada"}{property.address?.number ? `, ${property.address.number}` : ""}
                {property.address?.complement ? ` — ${property.address.complement}` : ""}
              </p>
              <p className={styles.meta}>
                {property.address?.neighborhood}, {property.address?.city} — {property.address?.state} · CEP {property.address?.zipCode}
              </p>
              {property.address?.latitude == null || property.address?.longitude == null ? (
                <div className={styles.locationHint}>
                  <Icon name="mapPin" size={14} />
                  <span>Sem ponto exato no mapa. Adicione a latitude/longitude para fixar a localização.</span>
                  <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>Adicionar localização</Button>
                </div>
              ) : null}
              <div className={styles.mapEmbed}>
                <iframe
                  src={buildGoogleMapsEmbedUrl(property.address)}
                  title="Localização do imóvel"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className={styles.mapActions}>
                <a
                  href={buildGoogleMapsUrl(property.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.mapAction}
                >
                  <Icon name="mapPin" size={14} />
                  Ver no Google Maps
                </a>
                <a
                  href={buildGoogleMapsDirectionsUrl(property.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.mapAction}
                >
                  <Icon name="chevronRight" size={14} />
                  Como chegar
                </a>
                <button type="button" className={styles.mapAction} onClick={handleCopyAddress}>
                  <Icon name={addressCopied ? "check" : "document"} size={14} />
                  {addressCopied ? "Endereço copiado" : "Copiar endereço"}
                </button>
              </div>
            </Card>

            <Card title="Características">
              {property.features ? (
                <>
                  <div className={styles.chipRow}>
                    {Object.entries(FEATURE_LABELS)
                      .filter(([key]) => property.features[key])
                      .map(([key]) => (
                        <Badge tone="neutral" key={key}>{FEATURE_LABELS[key]}</Badge>
                      ))}
                    {Object.entries(FEATURE_LABELS).every(([key]) => !property.features[key]) ? (
                      <span className={styles.description}>Nenhuma comodidade cadastrada.</span>
                    ) : null}
                  </div>
                  <p className={styles.meta}>
                    {property.features.constructionYear ? `Construído em ${property.features.constructionYear}` : "Sem ano de construção cadastrado"}
                    {` · ${property.features.coveredParkingSpots || 0} vaga(s) coberta(s)`}
                    {` · ${property.features.uncoveredParkingSpots || 0} vaga(s) descoberta(s)`}
                  </p>
                </>
              ) : (
                <EmptyState icon="layers" title="Sem características" description="Nenhuma característica cadastrada para este imóvel." />
              )}
            </Card>

            <Card title="Documentação">
              {property.documentation ? (
                <div className={styles.docGrid}>
                  <div>
                    <p className={styles.docLabel}>Matrícula</p>
                    <p className={styles.docValue}>{property.documentation.registryNumber || "Sem número de matrícula"}</p>
                  </div>
                  <div>
                    <p className={styles.docLabel}>Cartório</p>
                    <p className={styles.docValue}>{property.documentation.registryOffice || "Sem cartório"}</p>
                  </div>
                  <div>
                    <p className={styles.docLabel}>IPTU</p>
                    <p className={styles.docValue}>{property.documentation.iptuNumber || "Sem número de IPTU"}</p>
                  </div>
                  <div>
                    <p className={styles.docLabel}>Condomínio</p>
                    <p className={styles.docValue}>{property.documentation.condoFee ? formatBRL(property.documentation.condoFee) : "Sem taxa de condomínio"}</p>
                  </div>
                  <div>
                    <p className={styles.docLabel}>Situação</p>
                    <Badge tone={REG_TONE[property.documentation.regularizationStatus] || "neutral"}>
                      {property.documentation.regularizationStatus || "Sem situação de regularização"}
                    </Badge>
                  </div>
                </div>
              ) : (
                <EmptyState icon="document" title="Sem documentação" description="Nenhuma documentação cadastrada para este imóvel." />
              )}
              <PropertyDocumentsPanel
                propertyId={property.id}
                documents={property.documents || []}
                onChange={(documents, result) =>
                  setProperty((prev) => ({ ...prev, documents, ...(result?.unpublished ? { publicationStatus: "INACTIVE" } : {}) }))
                }
              />
            </Card>

            <Card title="IPTU">
              <form className={styles.docGrid} onSubmit={handleSaveIptu}>
                <FormField label="Inscrição" htmlFor="iptu-registration">
                  <Input
                    id="iptu-registration"
                    maxLength={120}
                    value={iptuForm.registrationNumber || ""}
                    onChange={(e) => setIptuForm({ ...iptuForm, registrationNumber: e.target.value })}
                  />
                </FormField>
                <FormField label="Descrição" htmlFor="iptu-description">
                  <Input
                    id="iptu-description"
                    value={iptuForm.description || ""}
                    onChange={(e) => setIptuForm({ ...iptuForm, description: e.target.value })}
                  />
                </FormField>
                <FormField label="Valor da parcela (R$)" htmlFor="iptu-installment-value">
                  <DecimalInput
                    id="iptu-installment-value"
                    placeholder="0,00"
                    value={iptuForm.installmentValue}
                    onChange={(e) => setIptuForm({ ...iptuForm, installmentValue: e.target.value })}
                  />
                </FormField>
                <FormField label="Valor anual (R$)" htmlFor="iptu-annual-value">
                  <DecimalInput
                    id="iptu-annual-value"
                    placeholder="0,00"
                    value={iptuForm.annualValue}
                    onChange={(e) => setIptuForm({ ...iptuForm, annualValue: e.target.value })}
                  />
                </FormField>
                <FormField label="Nº de parcelas" htmlFor="iptu-installments">
                  <Input
                    id="iptu-installments"
                    type="number"
                    min="0"
                    step="1"
                    value={iptuForm.installments}
                    onChange={(e) => setIptuForm({ ...iptuForm, installments: e.target.value })}
                  />
                </FormField>
                <FormField label="Percentual (%)" htmlFor="iptu-percentage">
                  <DecimalInput
                    id="iptu-percentage"
                    placeholder="0,00"
                    value={iptuForm.percentage}
                    onChange={(e) => setIptuForm({ ...iptuForm, percentage: e.target.value })}
                  />
                </FormField>
                <FormField label="Observação" htmlFor="iptu-observation">
                  <Input
                    id="iptu-observation"
                    value={iptuForm.observation || ""}
                    onChange={(e) => setIptuForm({ ...iptuForm, observation: e.target.value })}
                  />
                </FormField>
                {iptuError ? <Alert tone="danger" title="Não foi possível salvar o IPTU">{iptuError}</Alert> : null}
                {iptuSaved && !iptuError ? <Alert tone="success" title="IPTU salvo">As informações de IPTU foram salvas.</Alert> : null}
                <Button type="submit" disabled={iptuSaving}>
                  {iptuSaving ? "Salvando..." : "Salvar IPTU"}
                </Button>
              </form>
            </Card>

            <Card title="Histórico de preço">
              <PriceHistoryTimeline entries={property.priceHistory} />
            </Card>

            <Card
              className={styles.internalCard}
              title="Ocorrências internas"
              actions={<span className={styles.internalUseBadge}><Icon name="shield" size={12} /> Uso interno</span>}
            >
              {property.internalOccurrences?.length > 0 ? (
                <div className={styles.occurrenceList}>
                  {property.internalOccurrences.map((occ) => (
                    <div className={styles.occurrenceRow} key={occ.id}>
                      <div className={styles.occurrenceHeader}>
                        <Badge tone="neutral">{INTERNAL_OCCURRENCE_TYPE_LABELS[occ.type] || occ.type}</Badge>
                        <span className={styles.occurrenceDate}>
                          {new Date(occ.date).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                      <p className={styles.occurrenceDescription}>{occ.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon="document" title="Sem ocorrências internas" description="Nenhuma ocorrência interna registrada." />
              )}

              <form className={styles.occurrenceForm} onSubmit={handleAddOccurrence}>
                <p className={styles.occurrenceFormTitle}>Registrar nova ocorrência</p>
                <div className={styles.occurrenceFormRow}>
                  <Select
                    className={styles.occurrenceTypeSelect}
                    value={occurrenceForm.type}
                    onChange={(e) => setOccurrenceForm({ ...occurrenceForm, type: e.target.value })}
                    aria-label="Tipo de ocorrência"
                  >
                    {Object.entries(INTERNAL_OCCURRENCE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </Select>
                </div>
                <textarea
                  className={styles.occurrenceTextarea}
                  rows={2}
                  placeholder="Descreva a ocorrência..."
                  value={occurrenceForm.description}
                  onChange={(e) => setOccurrenceForm({ ...occurrenceForm, description: e.target.value })}
                  aria-label="Descrição da ocorrência"
                />
                <button type="submit" className={styles.occurrenceSubmitBtn}>
                  <Icon name="plus" size={14} /> Adicionar ocorrência
                </button>
              </form>
            </Card>

            <Card title="Galeria de mídia">
              {mediaCount > 0 ? (
                <div className={styles.gallery}>
                  <div
                    className={styles.galleryMain}
                    role="button"
                    tabIndex={0}
                    onClick={() => setGalleryOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setGalleryOpen(true);
                      }
                    }}
                    aria-label="Ampliar mídia"
                    style={{ background: GRADIENTS[Math.abs(hashCode(property.id + safeMediaIndex)) % GRADIENTS.length] }}
                  >
                    {property.media[safeMediaIndex].type !== "video" && /^https?:\/\//.test(property.media[safeMediaIndex].storageKey || "") ? (
                      <img
                        src={property.media[safeMediaIndex].storageKey}
                        alt=""
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <Icon name={property.media[safeMediaIndex].type === "video" ? "video" : "image"} size={28} />
                    )}
                    {property.media[safeMediaIndex].type === "video" ? <span className={styles.mediaBadge}>Vídeo</span> : null}
                    <span className={styles.galleryExpand}><Icon name="search" size={14} /></span>
                  </div>

                  {mediaCount > 1 ? (
                    <div className={styles.galleryThumbs}>
                      {property.media.map((item, i) => (
                        <button
                          type="button"
                          key={`${item.type}-${i}`}
                          className={[styles.galleryThumb, i === safeMediaIndex ? styles.galleryThumbActive : ""].filter(Boolean).join(" ")}
                          onClick={() => setMediaIndex(i)}
                          aria-label={`Ver mídia ${i + 1}`}
                          aria-current={i === safeMediaIndex ? "true" : undefined}
                          style={{ background: GRADIENTS[Math.abs(hashCode(property.id + i)) % GRADIENTS.length] }}
                        >
                          {item.type !== "video" && /^https?:\/\//.test(item.storageKey || "") ? (
                            <img
                              src={item.storageKey}
                              alt=""
                              loading="lazy"
                              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            <Icon name={item.type === "video" ? "video" : "image"} size={14} />
                          )}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <EmptyState icon="image" title="Sem mídia" description="Nenhuma mídia cadastrada para este imóvel." />
              )}
              <PropertyMediaManager
                propertyId={property.id}
                media={property.media || []}
                selected={property.media?.[safeMediaIndex]}
                onAdded={(created) => setProperty((prev) => ({ ...prev, media: [...(prev.media || []), mapMedia(created)] }))}
                onRemoved={(mediaId, result) =>
                  setProperty((prev) => ({
                    ...prev,
                    media: (prev.media || []).filter((m) => m.id !== mediaId),
                    ...(result?.unpublished ? { publicationStatus: "INACTIVE" } : {}),
                  }))
                }
              />
            </Card>
          </div>

          <div className={styles.sideCol}>
            <Card
              title={activeOffers.length > 1 ? "Ofertas ativas" : "Oferta ativa"}
              actions={
                availableOfferTypes.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setNewOfferForm({ offerType: availableOfferTypes[0], askingPrice: "", conditions: "" });
                      setNewOfferError("");
                      setNewOfferOpen(true);
                    }}
                  >
                    <Icon name="plus" size={14} /> Nova oferta
                  </Button>
                ) : null
              }
            >
              {activeOffers.length > 0 ? (
                <div className={styles.offerList}>
                  {activeOffers.map((o) => (
                    <div className={styles.offerBox} key={o.id}>
                      <p className={styles.offerPrice}>
                        {formatBRL(o.askingPrice)}
                        {o.offerType !== "SALE" ? <span className={styles.offerSuffix}>/mês</span> : null}
                      </p>
                      <p className={styles.offerType}>{OFFER_TYPE_LABELS[o.offerType]}</p>
                      <Badge tone={OFFER_STATUS_TONE[o.status] || "neutral"}>{OFFER_STATUS_LABELS[o.status] || o.status}</Badge>

                      {o.confidentialMinPrice != null ? (
                        <div className={styles.confidentialBox}>
                          <Icon name="shield" size={12} />
                          <span className={styles.confidentialLabel}>Confidencial</span>
                          <span className={styles.confidentialValue}>{formatBRL(o.confidentialMinPrice)}</span>
                        </div>
                      ) : null}

                      <div className={styles.offerChips}>
                        {o.acceptsFinancing ? <Badge tone="info">Aceita financiamento</Badge> : null}
                        {o.acceptsTrade ? <Badge tone="info">Aceita permuta</Badge> : null}
                      </div>
                      {o.conditions ? <p className={styles.offerValidity}>Condições: {o.conditions}</p> : null}

                      {o.validFrom || o.validUntil ? (
                        <p className={styles.offerValidity}>
                          Vigência: {o.validFrom ? new Date(o.validFrom).toLocaleDateString("pt-BR") : "Sem data de início"}
                          {o.validUntil ? ` até ${new Date(o.validUntil).toLocaleDateString("pt-BR")}` : " (indeterminada)"}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon="money" title="Sem oferta ativa" description="Nenhuma oferta ativa cadastrada para este imóvel no momento." />
              )}
              <OfferHistoryList offers={property.offers || []} />
            </Card>

            {mediaCount > 0 ? (
              <Card title="Fotos e vídeos" padded={false} className={styles.mediaCard}>
                <div
                  className={styles.miniBanner}
                  role="button"
                  tabIndex={0}
                  onClick={() => setGalleryOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setGalleryOpen(true);
                    }
                  }}
                  aria-label="Ver galeria de mídia em tela cheia"
                  style={{ background: GRADIENTS[Math.abs(hashCode(property.id + safeMediaIndex)) % GRADIENTS.length] }}
                >
                  {property.media[safeMediaIndex].type !== "video" && /^https?:\/\//.test(property.media[safeMediaIndex].storageKey || "") ? (
                    <img
                      src={property.media[safeMediaIndex].storageKey}
                      alt={property.media[safeMediaIndex].label || ""}
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <Icon name={property.media[safeMediaIndex].type === "video" ? "video" : "image"} size={24} className={styles.miniBannerIcon} />
                  )}
                  {property.media[safeMediaIndex].type === "video" ? (
                    <span className={styles.mediaBadge}>Vídeo</span>
                  ) : null}

                  {mediaCount > 1 ? (
                    <>
                      <button type="button" className={[styles.miniBannerNav, styles.miniBannerNavPrev].join(" ")} onClick={prevMedia} aria-label="Mídia anterior">
                        <Icon name="chevronRight" size={14} className={styles.miniBannerNavIconPrev} />
                      </button>
                      <button type="button" className={[styles.miniBannerNav, styles.miniBannerNavNext].join(" ")} onClick={nextMedia} aria-label="Próxima mídia">
                        <Icon name="chevronRight" size={14} />
                      </button>
                      <div className={styles.miniBannerDots} aria-hidden="true">
                        {property.media.map((_, i) => (
                          <span key={i} className={[styles.miniBannerDot, i === safeMediaIndex ? styles.miniBannerDotActive : ""].filter(Boolean).join(" ")} />
                        ))}
                      </div>
                    </>
                  ) : null}

                  <span className={styles.miniBannerExpand}>
                    <Icon name="search" size={14} />
                  </span>
                </div>
                <MediaQualityReview
                  propertyId={property.id}
                  media={property.media[safeMediaIndex]}
                  onReviewed={(mediaId, qualityStatus) =>
                    setProperty((prev) => ({ ...prev, media: prev.media.map((m) => (m.id === mediaId ? { ...m, qualityStatus } : m)) }))
                  }
                />
              </Card>
            ) : null}
          </div>
        </div>
      </div>

      {galleryOpen && mediaCount > 0 ? (
        <div className={styles.galleryOverlay} onMouseDown={(e) => { if (e.target === e.currentTarget) setGalleryOpen(false); }}>
          <div className={styles.galleryModal} role="dialog" aria-modal="true" aria-label="Galeria de mídia">
            <div className={styles.galleryHeader}>
              <span className={styles.galleryCounter}>{mediaIndex + 1} / {mediaCount}</span>
              <button type="button" className={styles.galleryClose} onClick={() => setGalleryOpen(false)} aria-label="Fechar">
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className={styles.galleryStage}>
              {mediaCount > 1 ? (
                <button type="button" className={[styles.galleryNav, styles.galleryNavPrev].join(" ")} onClick={prevMedia} aria-label="Mídia anterior">
                  <Icon name="chevronRight" size={22} className={styles.galleryNavIconPrev} />
                </button>
              ) : null}

              <div
                className={styles.galleryMedia}
                style={{ background: GRADIENTS[Math.abs(hashCode(property.id + safeMediaIndex)) % GRADIENTS.length] }}
              >
                {property.media[safeMediaIndex].type !== "video" && /^https?:\/\//.test(property.media[safeMediaIndex].storageKey || "") ? (
                  <img
                    src={property.media[safeMediaIndex].storageKey}
                    alt={property.media[safeMediaIndex].label || ""}
                    style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <Icon name={property.media[safeMediaIndex].type === "video" ? "video" : "image"} size={48} />
                )}
              </div>

              {mediaCount > 1 ? (
                <button type="button" className={[styles.galleryNav, styles.galleryNavNext].join(" ")} onClick={nextMedia} aria-label="Próxima mídia">
                  <Icon name="chevronRight" size={22} />
                </button>
              ) : null}
            </div>

            <p className={styles.galleryLabel}>{property.media[safeMediaIndex].label}</p>

            {mediaCount > 1 ? (
              <div className={styles.galleryThumbs}>
                {property.media.map((item, index) => (
                  <button
                    type="button"
                    key={`${item.type}-${index}`}
                    className={[styles.galleryThumb, index === mediaIndex ? styles.galleryThumbActive : ""].filter(Boolean).join(" ")}
                    onClick={() => setMediaIndex(index)}
                    style={{ overflow: "hidden", background: GRADIENTS[Math.abs(hashCode(property.id + index)) % GRADIENTS.length] }}
                    aria-label={item.label}
                  >
                    {item.type !== "video" && /^https?:\/\//.test(item.storageKey || "") ? (
                      <img src={item.storageKey} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <Icon name={item.type === "video" ? "video" : "image"} size={14} />
                    )}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmAction
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Excluir imóvel"
        confirmLabel="Excluir imóvel"
        target={{ method: "GET", path: `/properties/${property.id}/impact` }}
        onConfirm={handleDelete}
      />

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar imóvel"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleConfirmEdit}>Continuar para edição</Button>
          </>
        }
      >
        <p className={styles.description}>
          Você será redirecionado para a página de edição de <strong>{property.name}</strong>. Deseja continuar?
        </p>
      </Modal>

      <Modal
        open={newOfferOpen}
        onClose={() => setNewOfferOpen(false)}
        title="Nova oferta"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewOfferOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleCreateOffer} loading={newOfferSaving}>Criar oferta</Button>
          </>
        }
      >
        <p className={styles.description}>
          Venda e locação são ofertas separadas do mesmo imóvel — criar esta oferta não duplica
          o cadastro de <strong>{property.name}</strong>, só adiciona outra finalidade ativa
          (ex.: o imóvel pode estar à venda e para locação ao mesmo tempo).
        </p>
        {newOfferError ? (
          <Alert tone="danger" title="Não foi possível criar a oferta">{newOfferError}</Alert>
        ) : null}
        {availableOfferTypes.length === 0 ? (
          <Alert tone="info" title="Todas as finalidades já têm oferta ativa">
            Este imóvel já tem uma oferta ativa para venda, locação e temporada.
          </Alert>
        ) : (
          <form className={styles.formGrid} onSubmit={handleCreateOffer}>
            <FormField label="Tipo de oferta" htmlFor="new-offer-type">
              <Select
                id="new-offer-type"
                value={newOfferForm.offerType}
                onChange={(e) => setNewOfferForm({ ...newOfferForm, offerType: e.target.value })}
              >
                {availableOfferTypes.map((value) => (
                  <option key={value} value={value}>{OFFER_TYPE_LABELS[value]}</option>
                ))}
              </Select>
            </FormField>
            <FormField label={`Preço (R$${newOfferForm.offerType !== "SALE" ? "/mês" : ""})`} htmlFor="new-offer-price" required>
              <DecimalInput
                id="new-offer-price"
                placeholder="0,00"
                value={newOfferForm.askingPrice}
                onChange={(e) => setNewOfferForm({ ...newOfferForm, askingPrice: e.target.value })}
              />
            </FormField>
            <FormField label="Condições da oferta" htmlFor="new-offer-conditions" helper="Entrada, prazo, reajuste, o que está incluso etc.">
              <Input
                id="new-offer-conditions"
                maxLength={4000}
                value={newOfferForm.conditions || ""}
                onChange={(e) => setNewOfferForm({ ...newOfferForm, conditions: e.target.value })}
              />
            </FormField>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
