"use client";

import { useEffect, useRef, useState } from "react";
import { reportLookupProblem } from "@/lib/asyncState/lookup";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Card from "@/components/molecules/Card/Card";
import Modal from "@/components/organisms/Modal/Modal";
import FileViewerModal from "@/components/organisms/FileViewerModal/FileViewerModal";
import Alert from "@/components/molecules/Alert/Alert";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import FormField from "@/components/molecules/FormField/FormField";
import FileDropInput from "@/components/molecules/FileDropInput/FileDropInput";
import Input from "@/components/atoms/Input/Input";
import Select from "@/components/atoms/Select/Select";
import { SkeletonDetail } from "@/components/molecules/SkeletonPatterns/SkeletonPatterns";
import ProtectedValue from "@/components/molecules/ProtectedValue/ProtectedValue";
import {
  ROLE_TONE,
  ROLE_LABELS,
  STATUS_LABELS,
  STATUS_TONE,
  CONTACT_TYPE_LABELS,
  CONTACT_TYPE_ICON,
  CONSENT_LABELS,
  DOCUMENT_TYPE_LABELS,
  VERIFICATION_LABELS,
  VERIFICATION_TONE,
} from "@/lib/mock/people";
import { OWNER_ROLE_LABELS, AVAILABILITY_STATUS_LABELS } from "@/lib/mock/properties";
import { listPeoplePage, getPerson, listPersonConsents, consentByChannel, listDuplicatePairs, deletePerson, mergePeople, ingestPersonDocument, updateDocument, uploadPersonPhoto, deletePersonPhoto } from "@/lib/api/people";
import { listPropertiesLean } from "@/lib/api/properties";
import { formatDate, toNumber } from "@/lib/format";
import { buildGoogleMapsUrl, buildGoogleMapsEmbedUrl } from "@/lib/maps";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import ReloadAlert from "@/components/molecules/ReloadAlert/ReloadAlert";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { createLatestGuard } from "@/lib/asyncState/latest";
import styles from "./page.module.css";
import VinculoAviso from "./VinculoAviso";
import { textoClassificacao, textoMotores } from "@/lib/people/documentoLeitura";

const GRADIENTS = [
  "linear-gradient(135deg, #17130F 0%, #3A2E14 100%)",
  "linear-gradient(135deg, #0F0C0A 0%, #8A6620 100%)",
  "linear-gradient(135deg, #3A2E14 0%, #BE9130 100%)",
  "linear-gradient(135deg, #17130F 0%, #A97D28 100%)",
];

// Foto do contato — mesmo fluxo do avatar do usuário (app/painel/perfil/page.js): o cliente
// reduz a imagem para caber no teto de 400KB antes de mandar o data URL.
const MAX_PHOTO_BYTES = 400 * 1024;
const MAX_PHOTO_DIM = 512;

function dataUrlBytes(dataUrl) {
  const base64 = (dataUrl.split(",")[1] || "");
  return Math.floor((base64.length * 3) / 4);
}

async function downscaleImage(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    el.src = dataUrl;
  });
  const scale = Math.min(1, MAX_PHOTO_DIM / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  let quality = 0.9;
  let out = canvas.toDataURL("image/jpeg", quality);
  while (dataUrlBytes(out) > MAX_PHOTO_BYTES && quality > 0.3) {
    quality -= 0.1;
    out = canvas.toDataURL("image/jpeg", quality);
  }
  return out;
}

function buildContactHref(contact) {
  if (contact.type === "WHATSAPP") return `https://wa.me/${contact.value.replace(/\D/g, "")}`;
  if (contact.type === "PHONE") return `tel:${contact.value.replace(/\D/g, "")}`;
  if (contact.type === "EMAIL") return `mailto:${contact.value}`;
  return null;
}

function hashCode(str = "") {
  let hash = 0;
  for (let i = 0; i < String(str).length; i++) {
    hash = (hash << 5) - hash + String(str).charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

// "" = o tipo é decidido pela etapa de classificação da API (nome do arquivo e conteúdo; CAD-05, DI-M3PE-6).
const DOC_READER_TYPES = {
  "": "Identificar pelo conteúdo",
  RG: "RG",
  CIN: "CIN",
  CNH: "CNH",
  IR: "Imposto de Renda",
  HOLERITE: "Holerite",
  BANK_STATEMENT: "Extrato bancário",
  OTHER: "Outro",
};
const DOC_FIELD_LABELS = {
  name: "Nome",
  taxId: "CPF/CNPJ",
  income: "Renda",
  accountNumber: "Conta",
  issuedAt: "Emissão",
  expiresAt: "Validade",
};
const DOC_ENGINE_LABELS = {
  pdftotext: "texto do PDF",
  tesseract: "reconhecimento de imagem (OCR)",
};

function maskTaxId(digits) {
  const d = String(digits).replace(/\D/g, "");
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return String(digits);
}

// Mesmos campos críticos do servidor (documentIngestion.service): o servidor é quem barra; aqui só se oferece o preenchimento.
const CRITICAL_FIELDS_BY_TYPE = {
  RG: ["name"], CIN: ["name"], CNH: ["name", "issuedAt", "expiresAt"], IR: ["name", "taxId", "income"],
  HOLERITE: ["name", "income"], BANK_STATEMENT: ["name", "accountNumber"], CPF: ["name", "taxId"], RG_CPF: ["name", "taxId"], CNPJ: ["taxId"],
};

// Campos lidos + os críticos que a leitura não achou, em branco, para quem revisa informar conferindo o arquivo original.
function withCriticalFields(editable, documentType) {
  const present = new Set(editable.filter((f) => f.value !== "").map((f) => f.key));
  const missing = (CRITICAL_FIELDS_BY_TYPE[String(documentType || "").toUpperCase()] || []).filter((key) => !present.has(key));
  return [...editable.filter((f) => f.value !== ""), ...missing.map((key) => ({ key, value: "" }))];
}

function toEditableFields(fields) {
  return Object.entries(fields || {}).map(([key, value]) => ({
    key,
    value:
      key === "income" && typeof value === "number"
        ? value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : key === "taxId"
          ? maskTaxId(value)
          : key === "issuedAt" || key === "expiresAt"
            ? String(value).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1")
            : String(value),
  }));
}

export default function PersonDetailPage({ params }) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [merging, setMerging] = useState(false);
  // GAP REAL CORRIGIDO (auditoria externa Abacus AI, 11/10/2026 — Marco 3, CRMX-002): o botão
  // de mesclagem só aparecia quando o detector automático de duplicata encontrava um par
  // (duplicatePartner). Quando os dois cadastros não batiam na heurística de dedup (nome/CPF
  // bem diferentes, mas mesmo cliente), não existia NENHUM caminho na interface para mesclar
  // manualmente — exatamente o que a auditoria reportou ("nenhum botão, ação ou tela de
  // Mesclar/Merge encontrado"). Este estado cobre a busca manual.
  const [manualSearchOpen, setManualSearchOpen] = useState(false);
  const [manualQuery, setManualQuery] = useState("");

  // PERF: busca manual de merge no servidor (nome OU documento), com debounce. Abaixo de 2 chars, limpa.
  useEffect(() => {
    const term = manualQuery.trim();
    if (term.length < 2) { setManualResults([]); return undefined; }
    let cancelled = false;
    const t = setTimeout(() => {
      listPeoplePage({ search: term, pageSize: 8 })
        .then((res) => { if (!cancelled) setManualResults(res.items || []); })
        .catch((err) => { if (!cancelled) { reportLookupProblem("a busca de contatos", err); setManualResults([]); } });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [manualQuery]);
  const [manualPartner, setManualPartner] = useState(null);

  // A ficha só vale para o id da rota: se params.id mudar sem remontar, o registro antigo não aparece.
  const [loadedPerson, setPerson] = useState(null);
  const person = loadedPerson && String(loadedPerson.id) === String(params.id) ? loadedPerson : null;
  // PERF: não baixamos mais a base inteira de pessoas (10–31s). Os parceiros de duplicata/merge são
  // resolvidos por id (getPerson, poucos) e a busca manual de merge usa busca no servidor.
  const [partnerById, setPartnerById] = useState({});
  const [manualResults, setManualResults] = useState([]);
  const [duplicatePairs, setDuplicatePairs] = useState([]);
  const [properties, setProperties] = useState([]);
  const [consents, setConsents] = useState({});
  const [actionError, setActionError] = useState("");
  const [canonicalId, setCanonicalId] = useState(null);
  const [viewerFileId, setViewerFileId] = useState(null);

  // Foto do contato (espelha o avatar do usuário): preview otimista, com o botão de câmera no
  // Avatar grande do cabeçalho.
  const [photoUrl, setPhotoUrl] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef(null);
  useEffect(() => { setPhotoUrl(loadedPerson?.photoUrl || null); }, [loadedPerson?.id, loadedPerson?.photoUrl]);

  const [docOpen, setDocOpen] = useState(false);
  const [docType, setDocType] = useState("RG");
  const [docFile, setDocFile] = useState(null);
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState("");
  const [docResult, setDocResult] = useState(null);

  // M9-D850: a ficha carrega pelo padrão de estados (carregando, 403, sem conexão, tentar de novo).
  // Precisa da pessoa, dos pares de duplicata, das demais pessoas (para exibir o nome do par/canônico)
  // e dos imóveis (para o card "Imóveis vinculados", que casa por property_owners.person_id).
  const latest = useRef(createLatestGuard()).current;
  const personQuery = useAsyncState(
    async () => {
      const isLatest = latest.begin(); // troca rápida de id: só a resposta mais recente grava o estado
      const [apiPerson, pairs, apiProperties, apiConsents] = await Promise.all([
        getPerson(params.id),
        listDuplicatePairs(),
        listPropertiesLean(),
        listPersonConsents(params.id),
      ]);
      // Resolve só o parceiro de duplicata (do par que inclui esta pessoa) e o cadastro canônico
      // (se esta já foi mesclada) — por id, não a base inteira.
      const pair = (pairs || []).find((pr) => pr.includes(apiPerson.id));
      const partnerId = pair ? pair.find((id) => id !== apiPerson.id) : null;
      const partnerIds = [partnerId, apiPerson.mergedInto].filter(Boolean);
      const partners = await Promise.all(partnerIds.map((id) => getPerson(id).catch((err) => { reportLookupProblem("o contato vinculado", err); return null; })));
      if (isLatest()) {
        setConsents(consentByChannel(apiConsents));
        setPerson(apiPerson);
        const map = {};
        partnerIds.forEach((id, i) => { if (partners[i]) map[id] = partners[i]; });
        setPartnerById(map);
        setDuplicatePairs(pairs);
        setProperties(apiProperties);
      }
      return apiPerson;
    },
    { deps: [params.id], isEmpty: () => false }
  );

  if (personQuery.status === "LOADING" && !person) {
    return (
      <AppShell title="Contato" backHref="/painel/pessoas">
        <SkeletonDetail sections={6} />
      </AppShell>
    );
  }

  // 403 na recarga: a ficha antiga some (nunca fica visível dado que o usuário não pode mais ver).
  if (!person || personQuery.status === "PERMISSION_DENIED") {
    return (
      <AppShell title="Contato" backHref="/painel/pessoas">
        {personQuery.error && personQuery.error.status !== 404 ? (
          <AsyncState result={personQuery} />
        ) : (
          <Alert tone="danger" title="Não foi possível carregar o contato">Contato não encontrado.</Alert>
        )}
      </AppShell>
    );
  }

  const linkedProperties = properties.filter((prop) => prop.owners.some((owner) => owner.personId === person.id));

  const duplicatePair = duplicatePairs.find((pair) => pair.includes(person.id));
  const duplicatePartnerId = duplicatePair ? duplicatePair.find((id) => id !== person.id) : null;
  const duplicatePartner = duplicatePartnerId ? partnerById[duplicatePartnerId] : null;
  // BUG REAL CORRIGIDO (auditoria externa, 14/10/2026): a ordem estava invertida —
  // "duplicatePartner || manualPartner" fazia a sugestão automática de duplicata SEMPRE
  // vencer, mesmo quando o usuário tinha acabado de escolher outra pessoa pela busca manual
  // ("Mesclar com outro cadastro"). Resultado: a tela de confirmação podia mostrar uma pessoa
  // diferente da que o usuário selecionou. manualPartner só é setado por uma ação explícita do
  // usuário (openManualMerge, ou limpo para null pelo botão de duplicata automática), então ele
  // tem que vencer quando presente.
  const mergePartner = manualPartner || duplicatePartner;
  const mergedIntoPerson = person.mergedInto ? partnerById[person.mergedInto] : null;
  const selectedCanonicalId = canonicalId || person.id;

  // PERF: a busca manual de merge (por nome OU CPF/CNPJ) roda no SERVIDOR (listPeoplePage já busca
  // nos dois), com debounce — não varre mais a base inteira carregada no front. O efeito abaixo
  // preenche `manualResults`; aqui só removemos a própria pessoa e os cadastros já mesclados.
  const manualSearchResults = manualResults.filter((p) => p.id !== person.id && p.status !== "MERGED").slice(0, 8);

  function openDocumentReader() {
    setDocType("RG");
    setDocFile(null);
    setDocError("");
    setDocResult(null);
    setDocOpen(true);
  }

  function openDocumentReview(d) {
    const data = d.extractedData || {};
    setDocError("");
    setDocFile(null);
    setDocResult({
      documentId: d.id,
      documentType: d.type,
      pending: d.verificationStatus === "PENDING",
      confidence: data.confidence ?? 0,
      illegible: !!data.illegible,
      engine: data.extractionMeta?.engine || "",
      source: data.extractionMeta?.source || "",
      fields: withCriticalFields(toEditableFields(data.fields), d.type),
      data,
    });
    setDocOpen(true);
  }

  async function handleReadDocument() {
    if (!docFile) return;
    setDocBusy(true);
    setDocError("");
    try {
      const result = await ingestPersonDocument(person.id, docFile, docType);
      const doc = result.document;
      const data = doc.extractedDataJson || {};
      setDocResult({
        documentId: doc.id,
        documentType: doc.documentType,
        pending: true,
        confidence: data.confidence ?? 0,
        illegible: !!data.illegible,
        engine: data.extractionMeta?.engine || "",
        source: data.extractionMeta?.source || "",
        fields: withCriticalFields(toEditableFields(data.fields), doc.documentType),
        data,
        taskOpened: !!result.pendingTask,
      });
      setDocBusy(false);
      setPerson(await getPerson(person.id));
    } catch (err) {
      setDocError(err?.message || "Não foi possível ler o documento.");
    } finally {
      setDocBusy(false);
    }
  }

  async function handleReviewDocument(status) {
    setDocBusy(true);
    setDocError("");
    try {
      const fields = {};
      for (const f of docResult.fields) {
        if (f.value === "") continue;
        fields[f.key] =
          f.key === "income"
            ? toNumber(f.value)
            : f.key === "taxId"
              ? f.value.replace(/\D/g, "")
              : f.key === "issuedAt" || f.key === "expiresAt"
                ? f.value.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1")
                : f.value;
      }
      await updateDocument(person.id, docResult.documentId, {
        verificationStatus: status,
        extractedDataJson: { ...(docResult.data || {}), fields, reviewedByHuman: true },
      });
      setPerson(await getPerson(person.id));
      setDocOpen(false);
    } catch (err) {
      setDocError(err?.message || "Não foi possível registrar a revisão do documento.");
    } finally {
      setDocBusy(false);
    }
  }

  async function handlePhotoFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
        reader.readAsDataURL(file);
      });
      let dataUrl = rawDataUrl;
      if (dataUrlBytes(dataUrl) > MAX_PHOTO_BYTES) dataUrl = await downscaleImage(rawDataUrl);
      const result = await uploadPersonPhoto(person.id, dataUrl);
      const url = result?.photoUrl || null;
      setPhotoUrl(url);
      setPerson((prev) => (prev ? { ...prev, photoUrl: url } : prev));
    } catch (err) {
      setPhotoError(err?.message || "Não foi possível atualizar a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleRemovePhoto() {
    setPhotoError("");
    setPhotoBusy(true);
    try {
      await deletePersonPhoto(person.id);
      setPhotoUrl(null);
      setPerson((prev) => (prev ? { ...prev, photoUrl: null } : prev));
    } catch (err) {
      setPhotoError(err?.message || "Não foi possível remover a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function openManualMerge(candidate) {
    setManualPartner(candidate);
    setManualSearchOpen(false);
    setManualQuery("");
    setCanonicalId(person.id);
    setMergeOpen(true);
  }

  async function handleDelete() {
    setDeleting(true);
    setActionError("");
    try {
      await deletePerson(person.id);
      router.push("/painel/pessoas");
    } catch (err) {
      setActionError(err?.message || "Não foi possível excluir o contato.");
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  async function handleMerge() {
    if (!mergePartner) return;
    setMerging(true);
    setActionError("");
    // POST /people/:canonicalId/merge — o operador escolhe qual cadastro fica como canônico
    // (decisão deliberada, não automática); a API remapeia as referências do absorvido,
    // marca-o como MERGED e publica o evento person.merged. Trata o erro de CPFs conflitantes
    // (CRM-TS-002 — merge bloqueado pela API) com mensagem clara em vez de deixar passar genérico.
    const absorbedId = selectedCanonicalId === person.id ? mergePartner.id : person.id;
    try {
      await mergePeople(selectedCanonicalId, absorbedId);
      if (absorbedId === person.id) {
        setPerson((prev) => ({ ...prev, status: "MERGED", mergedInto: selectedCanonicalId }));
      } else {
        setDuplicatePairs((prev) => prev.filter((pair) => !pair.includes(absorbedId)));
      }
      setMergeOpen(false);
      setManualPartner(null);
    } catch (err) {
      const code = err?.code;
      const message =
        code === "PERSON_MERGE_CONFLICT"
          ? "Não é possível mesclar: os dois cadastros têm CPF/CNPJ diferentes e preenchidos — isso indicaria pessoas diferentes, não um duplicado. Revise antes de tentar de novo."
          : code === "PERSON_MERGE_CONFLICT_ACTIVE_CONTRACT"
            ? "Não é possível mesclar: um dos cadastros tem contrato ativo vinculado que impede a fusão. Resolva o contrato antes de tentar de novo."
            : err?.message || "Não foi possível mesclar os cadastros.";
      setActionError(message);
      setMergeOpen(false);
    } finally {
      setMerging(false);
    }
  }

  // Pessoa do grupo vinculada a esta empresa (DI-M9I-3): a base é da outra empresa; aqui não se exclui nem se mescla.
  const vinculada = person.vinculo === "VINCULADA";

  return (
    <AppShell title={person.legalName} backHref="/painel/pessoas">
      <div className={styles.wrap}>
        <ReloadAlert result={personQuery} />
        <div className={styles.topRow}>
          <div className={styles.badges}>
            <div className={styles.avatarWrap}>
              <Avatar name={person.legalName} src={photoUrl} size="lg" className={styles.headerAvatar} />
              {person.vinculo !== "VINCULADA" && person.status !== "MERGED" ? (
                <>
                  <button
                    type="button"
                    className={styles.cameraBtn}
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoBusy}
                    aria-label="Alterar foto"
                    title="Alterar foto"
                  >
                    <Icon name="image" size={14} />
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className={styles.fileInput}
                    onChange={handlePhotoFile}
                  />
                </>
              ) : null}
            </div>
            <div className={styles.headerNameBlock}>
              <span className={styles.headerName}>{person.legalName}</span>
              <span className={styles.headerType}>{person.personType === "PF" ? "Pessoa física" : "Pessoa jurídica"}</span>
              {person.vinculo !== "VINCULADA" && person.status !== "MERGED" && photoUrl ? (
                <button type="button" className={styles.removePhotoBtn} onClick={handleRemovePhoto} disabled={photoBusy}>
                  Remover foto
                </button>
              ) : null}
              {photoError ? <span className={styles.photoError}>{photoError}</span> : null}
            </div>
          </div>
          <div className={styles.actions}>
            {duplicatePartner && person.status !== "MERGED" && !vinculada ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setManualPartner(null);
                  setMergeOpen(true);
                }}
              >
                <Icon name="layers" size={16} /> Mesclar cadastros (duplicata detectada)
              </Button>
            ) : null}
            {person.status !== "MERGED" && !vinculada ? (
              <Button variant="secondary" onClick={() => setManualSearchOpen(true)}>
                <Icon name="layers" size={16} /> Mesclar com outro cadastro
              </Button>
            ) : null}
            {person.status !== "MERGED" ? (
              <Button variant="secondary" onClick={() => router.push(`/painel/pessoas/${person.id}/editar`)}>
                <Icon name="pencil" size={16} /> {vinculada ? "Editar dados desta empresa" : "Editar"}
              </Button>
            ) : null}
            {!vinculada ? (
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Icon name="trash" size={16} /> Excluir
              </Button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div className={styles.mergedAlert}>
            <Alert tone="danger" title="Ação não concluída">{actionError}</Alert>
          </div>
        ) : null}

        <VinculoAviso person={person} onUnlinked={() => router.push("/painel/pessoas")} />

        {(person.revisao || []).map((marca) => (
          <div className={styles.mergedAlert} key={marca.key}>
            <Alert tone="warning" title="Cadastro para revisar">{marca.label}</Alert>
          </div>
        ))}

        {person.status === "MERGED" && mergedIntoPerson ? (
          <div className={styles.mergedAlert}>
            <Alert tone="warning" title="Cadastro mesclado">
              Este cadastro foi mesclado com{" "}
              <a className={styles.mergedLink} href={`/painel/pessoas/${mergedIntoPerson.id}`}>{mergedIntoPerson.legalName}</a>
              . Consulte o cadastro canônico para dados atualizados.
            </Alert>
          </div>
        ) : null}

        {duplicatePartner && person.status !== "MERGED" ? (
          <div className={styles.mergedAlert}>
            <Alert tone="warning" title="Possível duplicata detectada">
              Este cadastro compartilha nome e telefone com <strong>{duplicatePartner.legalName}</strong>. Revise
              antes de manter os dois cadastros ativos.
            </Alert>
          </div>
        ) : null}

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <Card title="Sobre o contato">
              <div className={styles.aboutGrid}>
                <div>
                  <p className={styles.fieldLabel}>Nome {person.personType === "PJ" ? "/ Razão social" : "completo"}</p>
                  <p className={styles.fieldValue}>{person.legalName}</p>
                </div>
                {person.preferredName ? (
                  <div>
                    <p className={styles.fieldLabel}>{person.personType === "PJ" ? "Nome fantasia" : "Nome preferido"}</p>
                    <p className={styles.fieldValue}>{person.preferredName}</p>
                  </div>
                ) : null}
                <div>
                  <p className={styles.fieldLabel}>{person.personType === "PJ" ? "CNPJ" : "CPF"}</p>
                  <p className={styles.fieldValue}><ProtectedValue classification="RESTRICTED" resourceType="people.person" resourceId={person.id} field="taxIdNormalized" value={person.taxIdNormalized} /></p>
                </div>
                <div>
                  <p className={styles.fieldLabel}>{person.personType === "PF" ? "Nascimento" : "Fundação"}</p>
                  <p className={styles.fieldValue}>{person.birthOrFoundationDate ? <ProtectedValue classification="HIGH" resourceType="people.person" resourceId={person.id} field="birthOrFoundationDate" value={person.birthOrFoundationDate} copyButton={false}>{formatDate(person.birthOrFoundationDate)}</ProtectedValue> : "Sem data cadastrada"}</p>
                </div>
                <div>
                  <p className={styles.fieldLabel}>Cadastrado em</p>
                  <p className={styles.fieldValue}>{formatDate(person.createdAt)}</p>
                </div>
              </div>
            </Card>

            <Card title="Contatos">
              {person.contacts.length === 0 ? (
                <EmptyState icon="phone" title="Sem contatos" description="Nenhum contato cadastrado para esta pessoa ainda." />
              ) : (
              <div className={styles.list}>
                {person.contacts.map((c) => {
                  const href = buildContactHref(c);
                  const rowContent = (
                    <>
                      <span className={styles.listRowLeft}>
                        <Icon name={CONTACT_TYPE_ICON[c.type] || "phone"} size={14} />
                        <span>{CONTACT_TYPE_LABELS[c.type] || c.type}: <ProtectedValue classification="HIGH" resourceType="people.person" resourceId={c.id || person.id} field="valueNormalized" value={c.value} copyButton={false} /></span>
                      </span>
                      <span className={styles.listRowRight}>
                        {c.primary ? <span className={styles.primaryTag}>Principal</span> : null}
                        {(() => {
                          // O opt-out de marketing é registrado por canal (histórico de consentimentos), não no contato.
                          const vigente = consents[c.type]?.status;
                          const estado = vigente || c.consentStatus;
                          const tom = estado === "OPT_OUT" ? styles.consentOut : estado === "CONSENTED" || estado === "OPT_IN" ? styles.consentOk : styles.consentPending;
                          const icone = estado === "OPT_OUT" ? "close" : estado === "CONSENTED" || estado === "OPT_IN" ? "check" : "bell";
                          return (
                            <span className={[styles.consentTag, tom].join(" ")}>
                              <Icon name={icone} size={12} />
                              {CONSENT_LABELS[estado] || estado}
                            </span>
                          );
                        })()}
                      </span>
                    </>
                  );
                  return href ? (
                    <a
                      href={href}
                      target={c.type === "EMAIL" || c.type === "PHONE" ? undefined : "_blank"}
                      rel={c.type === "WHATSAPP" ? "noopener noreferrer" : undefined}
                      className={[styles.listRow, styles.listRowLink].join(" ")}
                      key={c.id || `${c.type}-${c.value}`}
                    >
                      {rowContent}
                    </a>
                  ) : (
                    <div className={styles.listRow} key={c.id || `${c.type}-${c.value}`}>
                      {rowContent}
                    </div>
                  );
                })}
              </div>
              )}
            </Card>

            <Card
              title="Documentos"
              actions={
                <Button size="sm" variant="secondary" onClick={openDocumentReader}>
                  <Icon name="document" size={14} /> Ler documento automaticamente
                </Button>
              }
            >
              {person.documents.length > 0 ? (
                <div className={styles.list}>
                  {person.documents.map((d) => (
                    <div className={styles.listRow} key={d.id || `${d.type}-${d.value}`}>
                      <span className={styles.listRowLeft}>
                        <Icon name="document" size={14} />
                        <span>{DOCUMENT_TYPE_LABELS[d.type] || d.type}{d.createdAt ? ` — enviado em ${formatDate(d.createdAt)}` : ""}</span>
                      </span>
                      <span className={styles.listRowLeft}>
                        <button
                          type="button"
                          className={styles.mediaViewBtn}
                          onClick={() => setViewerFileId(d.value)}
                        >
                          <Icon name="eye" size={14} /> Visualizar
                        </button>
                        <Badge tone={VERIFICATION_TONE[d.verificationStatus] || "neutral"}>
                          {VERIFICATION_LABELS[d.verificationStatus] || d.verificationStatus}
                        </Badge>
                      </span>
                      {d.extractedData ? (
                        <span className={styles.meta} style={{ display: "block", width: "100%" }}>
                          {d.extractedData.illegible
                            ? "Documento ilegível: a leitura automática não extraiu dados."
                            : `Leitura automática com confiança de ${Math.round((d.extractedData.confidence || 0) * 100)}%.`}{" "}
                          {textoClassificacao(d.extractedData)} {textoMotores(d.extractedData)}{" "}
                          {d.verificationStatus === "PENDING" ? (
                            <button type="button" className={styles.mediaViewBtn} onClick={() => openDocumentReview(d)}>
                              Revisar dados
                            </button>
                          ) : null}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon="document" title="Sem documentos" description="Nenhum documento adicional cadastrado." />
              )}
            </Card>

            <Card title="Endereço">
              {person.address ? (
                <>
                  <p className={styles.meta}>
                    {person.address.street || "Rua sem cadastro"}{person.address.number ? `, ${person.address.number}` : ""}
                    {person.address.complement ? ` — ${person.address.complement}` : ""}
                  </p>
                  <p className={styles.meta}>
                    {person.address.neighborhood}, {person.address.city} — {person.address.state} · CEP {person.address.zipCode}
                  </p>
                  <div className={styles.mapEmbed}>
                    <iframe
                      src={buildGoogleMapsEmbedUrl(person.address)}
                      title="Localização do contato"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                  <a
                    href={buildGoogleMapsUrl(person.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.mapLink}
                  >
                    <Icon name="mapPin" size={16} />
                    Ver no Google Maps
                  </a>
                </>
              ) : (
                <EmptyState icon="mapPin" title="Sem endereço" description="Nenhum endereço cadastrado para este contato." />
              )}
            </Card>
          </div>

          <div className={styles.sideCol}>
            <Card title="Resumo">
              <div className={styles.summaryList}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Tipo</span>
                  <span className={styles.summaryValue}>{person.personType === "PF" ? "Pessoa física" : "Pessoa jurídica"}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Status</span>
                  <Badge tone={STATUS_TONE[person.status] || "neutral"}>{STATUS_LABELS[person.status] || person.status}</Badge>
                </div>
                <div className={[styles.summaryRow, styles.summaryRowRoles].join(" ")}>
                  <span className={styles.summaryLabel}>Papéis</span>
                  <div className={styles.summaryRoles}>
                    {person.roles.length === 0 ? (
                      <span className={styles.summaryValue}>Sem papel definido</span>
                    ) : (
                      person.roles.map((role) => (
                        <Badge key={role} tone={ROLE_TONE[role] || "neutral"}>{ROLE_LABELS[role] || role}</Badge>
                      ))
                    )}
                  </div>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Imóveis vinculados</span>
                  <span className={styles.summaryValue}>{linkedProperties.length}</span>
                </div>
              </div>
            </Card>

            <Card title="Imóveis vinculados">
              {linkedProperties.length > 0 ? (
                <div className={styles.linkedPropertiesGrid}>
                  {linkedProperties.map((prop) => {
                    const owner = prop.owners.find((o) => o.personId === person.id);
                    return (
                      <Link href={`/painel/imoveis/${prop.id}`} className={styles.linkedPropertyCard} key={prop.id}>
                        <div
                          className={styles.linkedPropertyThumb}
                          style={{ background: GRADIENTS[Math.abs(hashCode(prop.id)) % GRADIENTS.length] }}
                        >
                          <Icon name="building" size={18} />
                        </div>
                        <div className={styles.linkedPropertyInfo}>
                          <span className={styles.linkedPropertyName}>{prop.name}</span>
                          <span className={styles.linkedPropertyMeta}>Cód. {prop.internalCode} · {prop.neighborhood}, {prop.city}</span>
                          <div className={styles.linkedPropertyTags}>
                            <Badge tone="neutral">{OWNER_ROLE_LABELS[owner?.roleCode] || owner?.roleCode}</Badge>
                            <Badge tone="neutral">{AVAILABILITY_STATUS_LABELS[prop.availabilityStatus] || prop.availabilityStatus}</Badge>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <EmptyState icon="building" title="Sem imóveis vinculados" description="Nenhum imóvel vinculado a este contato ainda." />
              )}
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Excluir contato"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Excluir contato</Button>
          </>
        }
      >
        <p className={styles.description}>
          Tem certeza que deseja excluir <strong>{person.legalName}</strong>? Esta ação não pode ser desfeita.
        </p>
      </Modal>

      <Modal
        open={manualSearchOpen}
        onClose={() => {
          setManualSearchOpen(false);
          setManualQuery("");
        }}
        title="Mesclar com outro cadastro"
      >
        <p className={styles.description}>
          Busque pelo nome ou CPF/CNPJ do outro cadastro que representa a mesma pessoa. O
          sistema não mescla automaticamente — você confirma qual cadastro fica como canônico
          na próxima etapa.
        </p>
        <input
          type="text"
          autoFocus
          placeholder="Nome ou CPF/CNPJ..."
          value={manualQuery}
          onChange={(event) => setManualQuery(event.target.value)}
          className={styles.manualSearchInput}
        />
        <div className={styles.manualSearchResults}>
          {manualQuery.trim().length < 2 ? (
            <p className={styles.manualSearchHint}>Digite ao menos 2 caracteres para buscar.</p>
          ) : manualSearchResults.length === 0 ? (
            <p className={styles.manualSearchHint}>Nenhum cadastro encontrado para “{manualQuery}”.</p>
          ) : (
            manualSearchResults.map((candidate) => (
              <button
                type="button"
                key={candidate.id}
                className={styles.manualSearchResultItem}
                onClick={() => openManualMerge(candidate)}
              >
                <span className={styles.compareName}>{candidate.legalName}</span>
                <span className={styles.compareMeta}>{candidate.taxIdNormalized ? <ProtectedValue classification="RESTRICTED" resourceType="people.person" resourceId={candidate.id} field="taxIdNormalized" value={candidate.taxIdNormalized} /> : "Sem CPF/CNPJ cadastrado"}</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      <Modal
        open={mergeOpen}
        onClose={() => {
          setMergeOpen(false);
          setManualPartner(null);
        }}
        title="Mesclar cadastros"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setMergeOpen(false);
                setManualPartner(null);
              }}
            >
              Cancelar
            </Button>
            <Button onClick={handleMerge} loading={merging}>Confirmar mesclagem</Button>
          </>
        }
      >
        {mergePartner ? (
          <>
            <p className={styles.description}>
              Escolha qual cadastro deve permanecer como canônico. O outro será marcado como
              mesclado; documentos, contatos e demais referências são remapeados para o canônico,
              e a ação fica registrada no histórico de auditoria.
            </p>
            <div className={styles.compareGrid}>
              {[person, mergePartner].map((p) => {
                const isSelected = p.id === selectedCanonicalId;
                return (
                  <button
                    type="button"
                    key={p.id}
                    className={[styles.compareCard, isSelected ? styles.compareCardSelected : ""].filter(Boolean).join(" ")}
                    onClick={() => setCanonicalId(p.id)}
                  >
                    <span className={styles.compareCardHeader}>
                      {isSelected ? (
                        <Badge tone="brand">Manter como canônico</Badge>
                      ) : (
                        <span className={styles.compareCardPick}>Escolher este</span>
                      )}
                    </span>
                    <p className={styles.compareName}>{p.legalName}</p>
                    <p className={styles.compareMeta}><ProtectedValue classification="RESTRICTED" resourceType="people.person" resourceId={p.id} field="taxIdNormalized" value={p.taxIdNormalized} /></p>
                    <p className={styles.compareMeta}>Cadastrado em {formatDate(p.createdAt)}</p>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={docOpen}
        onClose={() => !docBusy && setDocOpen(false)}
        title={docResult ? "Dados lidos do documento" : "Ler documento automaticamente"}
        footer={
          docResult ? (
            docResult.pending ? (
              <>
                <Button variant="secondary" onClick={() => handleReviewDocument("REJECTED")} disabled={docBusy}>Rejeitar documento</Button>
                <Button onClick={() => handleReviewDocument("VERIFIED")} loading={docBusy} disabled={docResult.illegible}>
                  Confirmar dados e validar
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setDocOpen(false)}>Fechar</Button>
            )
          ) : (
            <>
              <Button variant="secondary" onClick={() => setDocOpen(false)} disabled={docBusy}>Cancelar</Button>
              <Button onClick={handleReadDocument} loading={docBusy} disabled={!docFile}>Enviar e ler</Button>
            </>
          )
        }
      >
        {docError ? <Alert tone="danger">{docError}</Alert> : null}
        {!docResult ? (
          <>
            <FormField label="Tipo de documento" htmlFor="doc-type">
              <Select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value)}>
                {Object.entries(DOC_READER_TYPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </Select>
            </FormField>
            <FormField label="Arquivo" helper="PDF ou imagem. O arquivo passa pelo antivírus antes de ser guardado.">
              <FileDropInput
                id="doc-file"
                accept="image/*,application/pdf"
                uploading={docBusy}
                fileNames={docFile ? [docFile.name] : []}
                onFiles={(files) => setDocFile(files[0] || null)}
                onRemove={() => setDocFile(null)}
              />
            </FormField>
          </>
        ) : (
          <>
            {docResult.illegible ? (
              <Alert tone="warning" title="Documento ilegível">
                A leitura automática não conseguiu extrair dados. Nenhum dado foi inventado e uma pendência de revisão foi aberta.
              </Alert>
            ) : (
              <Alert tone="info" title="Revise antes de validar">
                Origem: {DOC_ENGINE_LABELS[docResult.engine] || "leitura automática"} · confiança de {Math.round((docResult.confidence || 0) * 100)}%.
                Os dados só ficam validados depois da sua confirmação.
              </Alert>
            )}
            {textoClassificacao(docResult.data) || textoMotores(docResult.data) ? (
              <p className={styles.meta}>{textoClassificacao(docResult.data)} {textoMotores(docResult.data)}</p>
            ) : null}
            {!docResult.illegible && docResult.fields.length === 0 ? (
              <p className={styles.meta}>Nenhum campo conhecido foi encontrado no texto do documento.</p>
            ) : null}
            {docResult.fields.map((f, index) => (
              <FormField key={f.key} label={DOC_FIELD_LABELS[f.key] || f.key} htmlFor={`doc-field-${f.key}`} helper={f.value === "" && docResult.pending ? "A leitura não encontrou este dado. Confira no arquivo original e preencha para poder validar." : undefined}>
                <Input
                  id={`doc-field-${f.key}`}
                  value={f.value}
                  disabled={!docResult.pending}
                  onChange={(e) => setDocResult((r) => ({ ...r, fields: r.fields.map((x, i) => (i === index ? { ...x, value: e.target.value } : x)) }))}
                />
              </FormField>
            ))}
          </>
        )}
      </Modal>

      <FileViewerModal
        open={!!viewerFileId}
        onClose={() => setViewerFileId(null)}
        fileId={viewerFileId}
      />
    </AppShell>
  );
}
