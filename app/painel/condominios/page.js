"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Input from "@/components/atoms/Input/Input";
import Select from "@/components/atoms/Select/Select";
import Checkbox from "@/components/atoms/Checkbox/Checkbox";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import Alert from "@/components/molecules/Alert/Alert";
import FormField from "@/components/molecules/FormField/FormField";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Table from "@/components/organisms/Table/Table";
import Modal from "@/components/organisms/Modal/Modal";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { toNumber } from "@/lib/format";
import {
  listCondominiums,
  createCondominium,
  updateCondominium,
  deleteCondominium,
} from "@/lib/api/condominios";
import styles from "./page.module.css";

const EMPTY_FORM = {
  name: "", condominiumType: "", managerName: "", status: "ACTIVE", registerStatus: "",
  landingPageSlug: "",
  zipCode: "", street: "", number: "", district: "", city: "", state: "",
  addressObservation: "", complementCondominium: "", apartment: "", addressFloor: "", addressBlock: "",
  landLot: "", landBlock: "", legacyNumber: "",
  monthlyFeeAmount: "", paymentDay: "", floors: "", latitude: "", longitude: "",
  streetLatitude: "", streetLongitude: "", streetHeading: "", streetPitch: "", streetZoom: "",
  isOwn: false, sendToSite: false,
  hasManyCeps: false, internalCeps: "", hasManyTowers: false,
  noVisitAuthorization: false, noPlatesAllowed: false, photoLocation: "BEFORE",
  observation: "",
  towers: [], characteristics: [], photos: [],
};

// Campo numérico opcional -> número via toNumber (nunca Number cru), só quando preenchido e válido.
function numOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = toNumber(value);
  return Number.isNaN(n) ? null : n;
}

function buildPayload(form) {
  return {
    name: form.name.trim(),
    condominiumType: form.condominiumType.trim() || null,
    managerName: form.managerName.trim() || null,
    status: form.status,
    zipCode: form.zipCode.trim() || null,
    street: form.street.trim() || null,
    number: form.number.trim() || null,
    district: form.district.trim() || null,
    city: form.city.trim() || null,
    state: form.state.trim() || null,
    monthlyFeeAmount: numOrNull(form.monthlyFeeAmount),
    paymentDay: numOrNull(form.paymentDay),
    floors: numOrNull(form.floors),
    latitude: numOrNull(form.latitude),
    longitude: numOrNull(form.longitude),
    isOwn: Boolean(form.isOwn),
    sendToSite: Boolean(form.sendToSite),
    // Campos do legado msys (igual ao sistema antigo).
    registerStatus: form.registerStatus || null,
    landingPageSlug: form.landingPageSlug.trim() || null,
    addressObservation: form.addressObservation.trim() || null,
    complementCondominium: form.complementCondominium.trim() || null,
    apartment: form.apartment.trim() || null,
    addressFloor: form.addressFloor.trim() || null,
    addressBlock: form.addressBlock.trim() || null,
    landLot: form.landLot.trim() || null,
    landBlock: form.landBlock.trim() || null,
    legacyNumber: form.legacyNumber.trim() || null,
    hasManyCeps: Boolean(form.hasManyCeps),
    internalCeps: form.internalCeps.trim() || null,
    hasManyTowers: Boolean(form.hasManyTowers),
    noVisitAuthorization: Boolean(form.noVisitAuthorization),
    noPlatesAllowed: Boolean(form.noPlatesAllowed),
    photoLocation: form.photoLocation || "BEFORE",
    streetLatitude: numOrNull(form.streetLatitude),
    streetLongitude: numOrNull(form.streetLongitude),
    streetHeading: numOrNull(form.streetHeading),
    streetPitch: numOrNull(form.streetPitch),
    streetZoom: numOrNull(form.streetZoom),
    observation: form.observation.trim() || null,
    towers: form.towers.filter((t) => t.name.trim()).map((t) => ({ name: t.name.trim() })),
    characteristics: form.characteristics
      .filter((c) => c.description.trim())
      .map((c) => ({ description: c.description.trim(), information: c.information.trim() || null })),
    photos: form.photos.filter((p) => p.url.trim()).map((p) => ({ url: p.url.trim(), hideOnSite: Boolean(p.hideOnSite) })),
  };
}

function toForm(c) {
  if (!c) return { ...EMPTY_FORM };
  return {
    ...EMPTY_FORM,
    ...c,
    towers: (c.towers || []).map((t) => ({ name: t.name || "" })),
    characteristics: (c.characteristics || []).map((x) => ({ description: x.description || "", information: x.information || "" })),
    photos: (c.photos || []).map((p) => ({ url: p.url || "", hideOnSite: Boolean(p.hideOnSite) })),
  };
}

export default function CondominiosPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [actionError, setActionError] = useState("");
  const [editing, setEditing] = useState(null); // {mode: 'create'|'edit', form, id}
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const condosQuery = useAsyncState(
    async () => {
      const data = await listCondominiums();
      setItems(data);
      return data;
    },
    { key: "condominios", isEmpty: (d) => (d || []).length === 0 }
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => `${c.name} ${c.city} ${c.district}`.toLowerCase().includes(q));
  }, [items, query]);

  function openCreate() {
    setActionError("");
    setEditing({ mode: "create", id: null, form: { ...EMPTY_FORM } });
  }
  function openEdit(c) {
    setActionError("");
    setEditing({ mode: "edit", id: c.id, form: toForm(c) });
  }

  function patchForm(patch) {
    setEditing((prev) => ({ ...prev, form: { ...prev.form, ...patch } }));
  }

  async function handleSave() {
    if (!editing.form.name.trim()) {
      setActionError("Informe o nome do condomínio.");
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      const payload = buildPayload(editing.form);
      if (editing.mode === "create") {
        const created = await createCondominium(payload);
        setItems((prev) => [created, ...prev]);
      } else {
        const updated = await updateCondominium(editing.id, payload);
        setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      }
      setEditing(null);
    } catch (err) {
      setActionError(err?.message || "Não foi possível salvar o condomínio.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setActionError("");
    try {
      await deleteCondominium(deleteTarget.id);
      setItems((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err?.message || "Não foi possível excluir o condomínio.");
    } finally {
      setDeleting(false);
    }
  }

  const columns = [
    { key: "name", label: "Condomínio", render: (row) => (
      <div
        role="button"
        tabIndex={0}
        className={styles.rowButton}
        onClick={() => router.push(`/painel/condominios/${row.id}`)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            router.push(`/painel/condominios/${row.id}`);
          }
        }}
      >
        <div className={styles.nameCell}>
          <span className={styles.nameMain}>{row.name}</span>
          {row.condominiumType ? <span className={styles.nameSub}>{row.condominiumType}</span> : null}
        </div>
      </div>
    ) },
    { key: "city", label: "Cidade", render: (row) => [row.city, row.state].filter(Boolean).join(" / ") || "—" },
    { key: "managerName", label: "Síndico/Administradora", render: (row) => row.managerName || "—" },
    { key: "photos", label: "Fotos", render: (row) => (row.photos?.length ? `${row.photos.length}` : "0") },
    { key: "status", label: "Status", render: (row) => (
      <Badge tone={row.status === "ACTIVE" ? "success" : "neutral"}>{row.statusLabel}</Badge>
    ) },
    { key: "actions", label: "", render: (row) => (
      <RowActions onEdit={() => openEdit(row)} onDelete={() => setDeleteTarget(row)} />
    ) },
  ];

  return (
    <AppShell title="Condomínios">
      {actionError ? (
        <div className={styles.fixedAlert}>
          <Alert tone="danger" title="Ação não concluída">{actionError}</Alert>
        </div>
      ) : null}

      <div className={styles.toolbar}>
        <SearchInput
          placeholder="Buscar por nome, cidade ou bairro..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button onClick={openCreate} className={styles.createBtn}>
          <Icon name="plus" size={16} /> Novo condomínio
        </Button>
      </div>

      <AsyncState
        result={condosQuery}
        loadingLabel="Carregando condomínios…"
        emptyTitle="Nenhum condomínio cadastrado"
        emptyDescription="Cadastre o primeiro condomínio para começar."
        emptyAction={{ label: "Novo condomínio", onClick: openCreate }}
      >
        {() => <Table columns={columns} rows={filtered} emptyMessage="Nenhum condomínio encontrado." />}
      </AsyncState>

      <CondominiumFormModal
        editing={editing}
        saving={saving}
        onClose={() => setEditing(null)}
        onPatch={patchForm}
        onSave={handleSave}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir condomínio"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Excluir</Button>
          </>
        }
      >
        <p>Tem certeza que deseja excluir <strong>{deleteTarget?.name}</strong>? Esta ação não pode ser desfeita.</p>
      </Modal>
    </AppShell>
  );
}

function CondominiumFormModal({ editing, saving, onClose, onPatch, onSave }) {
  if (!editing) return null;
  const { form, mode } = editing;

  const setList = (key, list) => onPatch({ [key]: list });
  const addRow = (key, row) => setList(key, [...form[key], row]);
  const removeRow = (key, idx) => setList(key, form[key].filter((_, i) => i !== idx));
  const patchRow = (key, idx, patch) => setList(key, form[key].map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={mode === "create" ? "Novo condomínio" : "Editar condomínio"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={onSave} loading={saving}>{mode === "create" ? "Cadastrar" : "Salvar"}</Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <FormField label="Nome" htmlFor="cond-name" required className={styles.colFull}>
          <Input id="cond-name" value={form.name} onChange={(e) => onPatch({ name: e.target.value })} />
        </FormField>
        <FormField label="Tipo" htmlFor="cond-type">
          <Input id="cond-type" value={form.condominiumType} onChange={(e) => onPatch({ condominiumType: e.target.value })} placeholder="Apartamentos, Casas..." />
        </FormField>
        <FormField label="Síndico / Administradora" htmlFor="cond-manager">
          <Input id="cond-manager" value={form.managerName} onChange={(e) => onPatch({ managerName: e.target.value })} />
        </FormField>
        <FormField label="Status (registro)" htmlFor="cond-status">
          <Select id="cond-status" value={form.status} onChange={(e) => onPatch({ status: e.target.value })}>
            <option value="ACTIVE">Ativo</option>
            <option value="INACTIVE">Inativo</option>
          </Select>
        </FormField>
        <FormField label="Status (empreendimento)" htmlFor="cond-register-status">
          <Select id="cond-register-status" value={form.registerStatus} onChange={(e) => onPatch({ registerStatus: e.target.value })}>
            <option value="">—</option>
            <option value="condominium">Condomínio</option>
            <option value="launch">Lançamento</option>
            <option value="allotment">Loteamento</option>
            <option value="plant">Planta</option>
          </Select>
        </FormField>
        <FormField label="Url landing page" htmlFor="cond-landing" className={styles.colFull}>
          <Input id="cond-landing" value={form.landingPageSlug} onChange={(e) => onPatch({ landingPageSlug: e.target.value })} placeholder="slug-da-landing-page" />
        </FormField>

        <FormField label="CEP" htmlFor="cond-zip">
          <Input id="cond-zip" value={form.zipCode} onChange={(e) => onPatch({ zipCode: e.target.value })} />
        </FormField>
        <FormField label="Rua" htmlFor="cond-street" className={styles.colFull}>
          <Input id="cond-street" value={form.street} onChange={(e) => onPatch({ street: e.target.value })} />
        </FormField>
        <FormField label="Número" htmlFor="cond-number">
          <Input id="cond-number" value={form.number} onChange={(e) => onPatch({ number: e.target.value })} />
        </FormField>
        <FormField label="Bairro" htmlFor="cond-district">
          <Input id="cond-district" value={form.district} onChange={(e) => onPatch({ district: e.target.value })} />
        </FormField>
        <FormField label="Cidade" htmlFor="cond-city">
          <Input id="cond-city" value={form.city} onChange={(e) => onPatch({ city: e.target.value })} />
        </FormField>
        <FormField label="Estado" htmlFor="cond-state">
          <Input id="cond-state" value={form.state} onChange={(e) => onPatch({ state: e.target.value })} />
        </FormField>
        <FormField label="Complemento (endereço)" htmlFor="cond-addr-obs" className={styles.colFull}>
          <Input id="cond-addr-obs" value={form.addressObservation} onChange={(e) => onPatch({ addressObservation: e.target.value })} placeholder="Ex.: Andar 2º apt 122 Bloco 18" />
        </FormField>
        <FormField label="Apartamento" htmlFor="cond-apt">
          <Input id="cond-apt" value={form.apartment} onChange={(e) => onPatch({ apartment: e.target.value })} />
        </FormField>
        <FormField label="Andar" htmlFor="cond-addr-floor">
          <Input id="cond-addr-floor" value={form.addressFloor} onChange={(e) => onPatch({ addressFloor: e.target.value })} />
        </FormField>
        <FormField label="Bloco" htmlFor="cond-addr-block">
          <Input id="cond-addr-block" value={form.addressBlock} onChange={(e) => onPatch({ addressBlock: e.target.value })} />
        </FormField>
        <FormField label="Lote" htmlFor="cond-lot">
          <Input id="cond-lot" value={form.landLot} onChange={(e) => onPatch({ landLot: e.target.value })} />
        </FormField>
        <FormField label="Quadra" htmlFor="cond-quadra">
          <Input id="cond-quadra" value={form.landBlock} onChange={(e) => onPatch({ landBlock: e.target.value })} />
        </FormField>
        <FormField label="Complemento no condomínio" htmlFor="cond-compl">
          <Input id="cond-compl" value={form.complementCondominium} onChange={(e) => onPatch({ complementCondominium: e.target.value })} />
        </FormField>
        <FormField label="Nº do condomínio (legado)" htmlFor="cond-legacy-num">
          <Input id="cond-legacy-num" value={form.legacyNumber} onChange={(e) => onPatch({ legacyNumber: e.target.value })} />
        </FormField>

        <FormField label="Valor do condomínio (R$)" htmlFor="cond-fee">
          <DecimalInput id="cond-fee" value={form.monthlyFeeAmount} onChange={(e) => onPatch({ monthlyFeeAmount: e.target.value })} />
        </FormField>
        <FormField label="Dia de pagamento" htmlFor="cond-pay">
          <DecimalInput id="cond-pay" value={form.paymentDay} onChange={(e) => onPatch({ paymentDay: e.target.value })} />
        </FormField>
        <FormField label="Andares" htmlFor="cond-floors">
          <DecimalInput id="cond-floors" value={form.floors} onChange={(e) => onPatch({ floors: e.target.value })} />
        </FormField>
        <FormField label="Latitude" htmlFor="cond-lat">
          <DecimalInput id="cond-lat" value={form.latitude} onChange={(e) => onPatch({ latitude: e.target.value })} allowNegative />
        </FormField>
        <FormField label="Longitude" htmlFor="cond-lng">
          <DecimalInput id="cond-lng" value={form.longitude} onChange={(e) => onPatch({ longitude: e.target.value })} allowNegative />
        </FormField>

        <div className={[styles.colFull, styles.checkRow].join(" ")}>
          <Checkbox id="cond-own" label="Possui administradora própria" checked={form.isOwn} onChange={(e) => onPatch({ isOwn: e.target.checked })} />
          <Checkbox id="cond-site" label="Enviar para o site" checked={form.sendToSite} onChange={(e) => onPatch({ sendToSite: e.target.checked })} />
          <Checkbox id="cond-novisit" label="Não necessita de autorização para visita" checked={form.noVisitAuthorization} onChange={(e) => onPatch({ noVisitAuthorization: e.target.checked })} />
          <Checkbox id="cond-noplates" label="Não permite colocação de placas" checked={form.noPlatesAllowed} onChange={(e) => onPatch({ noPlatesAllowed: e.target.checked })} />
          <Checkbox id="cond-manytowers" label="Possui várias torres" checked={form.hasManyTowers} onChange={(e) => onPatch({ hasManyTowers: e.target.checked })} />
          <Checkbox id="cond-manyceps" label="Possui vários CEPs" checked={form.hasManyCeps} onChange={(e) => onPatch({ hasManyCeps: e.target.checked })} />
        </div>
        {form.hasManyCeps ? (
          <FormField label="Nº dos CEPs" htmlFor="cond-internal-ceps" className={styles.colFull}>
            <Input id="cond-internal-ceps" value={form.internalCeps} onChange={(e) => onPatch({ internalCeps: e.target.value })} placeholder="CEPs separados por vírgula" />
          </FormField>
        ) : null}

        <FormField label="Localização das fotos" htmlFor="cond-photo-loc">
          <Select id="cond-photo-loc" value={form.photoLocation} onChange={(e) => onPatch({ photoLocation: e.target.value })}>
            <option value="BEFORE">Antes das fotos do imóvel</option>
            <option value="AFTER">Depois das fotos do imóvel</option>
          </Select>
        </FormField>
        <FormField label="Street View — Latitude" htmlFor="cond-slat">
          <DecimalInput id="cond-slat" value={form.streetLatitude} onChange={(e) => onPatch({ streetLatitude: e.target.value })} allowNegative />
        </FormField>
        <FormField label="Street View — Longitude" htmlFor="cond-slng">
          <DecimalInput id="cond-slng" value={form.streetLongitude} onChange={(e) => onPatch({ streetLongitude: e.target.value })} allowNegative />
        </FormField>
        <FormField label="Street View — Heading" htmlFor="cond-sheading">
          <DecimalInput id="cond-sheading" value={form.streetHeading} onChange={(e) => onPatch({ streetHeading: e.target.value })} allowNegative />
        </FormField>
        <FormField label="Street View — Pitch" htmlFor="cond-spitch">
          <DecimalInput id="cond-spitch" value={form.streetPitch} onChange={(e) => onPatch({ streetPitch: e.target.value })} allowNegative />
        </FormField>
        <FormField label="Street View — Zoom" htmlFor="cond-szoom">
          <DecimalInput id="cond-szoom" value={form.streetZoom} onChange={(e) => onPatch({ streetZoom: e.target.value })} allowNegative />
        </FormField>

        <FormField label="Observação" htmlFor="cond-obs" className={styles.colFull}>
          <textarea id="cond-obs" className={styles.textarea} rows={3} value={form.observation} onChange={(e) => onPatch({ observation: e.target.value })} />
        </FormField>

        <RepeatableSection
          title="Torres"
          addLabel="Adicionar torre"
          rows={form.towers}
          onAdd={() => addRow("towers", { name: "" })}
          onRemove={(i) => removeRow("towers", i)}
          renderRow={(row, i) => (
            <Input value={row.name} placeholder="Nome da torre" onChange={(e) => patchRow("towers", i, { name: e.target.value })} />
          )}
        />
        <RepeatableSection
          title="Características"
          addLabel="Adicionar característica"
          rows={form.characteristics}
          onAdd={() => addRow("characteristics", { description: "", information: "" })}
          onRemove={(i) => removeRow("characteristics", i)}
          renderRow={(row, i) => (
            <div className={styles.charRow}>
              <Input value={row.description} placeholder="Descrição" onChange={(e) => patchRow("characteristics", i, { description: e.target.value })} />
              <Input value={row.information} placeholder="Informação" onChange={(e) => patchRow("characteristics", i, { information: e.target.value })} />
            </div>
          )}
        />
        <RepeatableSection
          title="Fotos (URL)"
          addLabel="Adicionar foto"
          rows={form.photos}
          onAdd={() => addRow("photos", { url: "", hideOnSite: false })}
          onRemove={(i) => removeRow("photos", i)}
          renderRow={(row, i) => (
            <div className={styles.photoRow}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {row.url ? <img src={row.url} alt="" className={styles.thumb} /> : null}
              <Input value={row.url} placeholder="https://..." onChange={(e) => patchRow("photos", i, { url: e.target.value })} />
              <Checkbox label="Ocultar no site" checked={row.hideOnSite} onChange={(e) => patchRow("photos", i, { hideOnSite: e.target.checked })} />
            </div>
          )}
        />
      </div>
    </Modal>
  );
}

function RepeatableSection({ title, addLabel, rows, onAdd, onRemove, renderRow }) {
  return (
    <div className={styles.repeatable}>
      <div className={styles.repeatableHead}>
        <span className={styles.repeatableTitle}>{title}</span>
        <Button variant="secondary" size="sm" onClick={onAdd}><Icon name="plus" size={14} /> {addLabel}</Button>
      </div>
      {rows.length === 0 ? <p className={styles.repeatableEmpty}>Nenhum item.</p> : null}
      {rows.map((row, i) => (
        <div key={i} className={styles.repeatableRow}>
          <div className={styles.repeatableField}>{renderRow(row, i)}</div>
          <button type="button" className={styles.removeBtn} aria-label="Remover" onClick={() => onRemove(i)}>
            <Icon name="trash" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
