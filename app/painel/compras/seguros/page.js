"use client";

import { useEffect, useRef, useState } from "react";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Table from "@/components/organisms/Table/Table";
import Badge from "@/components/atoms/Badge/Badge";
import Button from "@/components/atoms/Button/Button";
import Input from "@/components/atoms/Input/Input";
import Select from "@/components/atoms/Select/Select";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import Icon from "@/components/atoms/Icon/Icon";
import Alert from "@/components/molecules/Alert/Alert";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import Modal from "@/components/organisms/Modal/Modal";
import FormField from "@/components/molecules/FormField/FormField";
import FileViewerModal from "@/components/organisms/FileViewerModal/FileViewerModal";
import useConfirm from "@/components/organisms/ConfirmDialog/useConfirm";
import {
  listInsurancePolicies, getInsurancePolicy, createInsurancePolicy,
  quoteInsurancePolicy, issueInsurancePolicy, cancelInsurancePolicy, openInsuranceClaim, submitInsuranceClaim,
  attachInsurancePolicyDocument, listInsurancePolicyDocuments,
  listInsurancePolicyInstallments, payInsurancePolicyInstallment,
} from "@/lib/api/procurement";
import { uploadFile, listContracts } from "@/lib/api/legal";
import { listPropertiesLean } from "@/lib/api/properties";
import { listFinancialEntriesPage } from "@/lib/api/finance";
import { getPeopleNames } from "@/lib/api/people";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import { reportLookupProblem } from "@/lib/asyncState/lookup";
import { formatDate, formatDateTime, formatBRL, toNumber, formatContractLabel } from "@/lib/format";

import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
const POLICY_STATUS_LABELS = { DRAFT: "Rascunho", QUOTED: "Cotada", ISSUED: "Emitida", ACTIVE: "Ativa", EXPIRED: "Expirada", CANCELED: "Cancelada" };
const POLICY_STATUS_TONE = { DRAFT: "neutral", QUOTED: "info", ISSUED: "info", ACTIVE: "success", EXPIRED: "warning", CANCELED: "danger" };
const CLAIM_ELIGIBLE_STATUSES = ["ACTIVE", "ISSUED"];

// BUG GRAVE REAL CORRIGIDO (auditoria Marco 7 "reval", 2026-10-16): o nome interno do adapter
// simulado ("sandbox") vazava direto pra UI porque row.provider vinha preenchido com esse valor
// técnico (nunca falsy, então o fallback "Simulação" nunca era usado). Mapeia nomes técnicos de
// provider pra rótulo legível em português.
function providerLabel(provider) {
  if (!provider || provider === "sandbox") return "Simulação";
  return provider;
}

// GAP REAL CORRIGIDO (auditoria contrato Marco 7, 2026-10-07 — vigência da apólice): a API agora
// bloqueia sinistro novo em apólice vencida (INSURANCE_POLICY_EXPIRED) e um job marca a apólice
// como EXPIRED. Entre o vencimento e a próxima execução do job o status gravado ainda pode ser
// ACTIVE — a API devolve `isExpired` derivado da data, e o front usa isso (com fallback local
// pela data, fuso São Paulo, mesmo critério da API: expiryDate é o último dia coberto) pra já
// mostrar "Expirada" e esconder o formulário de sinistro novo.
function todaySaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function isPolicyExpired(policy) {
  if (!policy) return false;
  if (policy.status === "EXPIRED" || policy.isExpired === true) return true;
  return Boolean(policy.expiryDate) && String(policy.expiryDate).slice(0, 10) < todaySaoPaulo();
}
function displayPolicyStatus(policy) {
  return CLAIM_ELIGIBLE_STATUSES.includes(policy.status) && isPolicyExpired(policy) ? "EXPIRED" : policy.status;
}
function PolicyStatusBadge({ policy }) {
  const status = displayPolicyStatus(policy);
  return <Badge tone={POLICY_STATUS_TONE[status]}>{POLICY_STATUS_LABELS[status] || status}</Badge>;
}

const CLAIM_STATUS_LABELS = { OPEN: "Aberto", SUBMITTED: "Submetido", UNDER_REVIEW: "Em análise", APPROVED: "Aprovado", REJECTED: "Rejeitado", SETTLED: "Liquidado" };
const CLAIM_STATUS_TONE = { OPEN: "neutral", SUBMITTED: "info", UNDER_REVIEW: "warning", APPROVED: "success", REJECTED: "danger", SETTLED: "success" };
const CLAIM_EVENT_LABELS = { OPENED: "Sinistro aberto", SUBMITTED: "Submetido", REJECTED: "Rejeitado", SETTLED: "Liquidado" };

// Modais desta tela usam mais respiro que o padrão (size="lg" + gap maior entre campos) —
// o conteúdo de apólice (cobertura, vínculos, sinistros, parcelas, documentos) é denso o
// bastante pra ficar "grudado" com o espaçamento default do Modal/FormField.
const FORM_GAP_STYLE = { display: "flex", flexDirection: "column", gap: "var(--space-5)" };
const SECTION_STYLE = { marginTop: "var(--space-6)", paddingTop: "var(--space-5)", borderTop: "1px solid var(--color-border)" };

// PERF (30/11/2026): antes a tela baixava TODOS os ~13 mil lançamentos SETTLED de uma vez só pra
// preencher este seletor de baixa de parcela legada (parcelas sem lançamento de prêmio vinculado).
// Agora é um type-ahead com busca no servidor (descrição) + debounce, mantendo a MESMA trava de
// segurança: só lançamentos a pagar (PAYABLE) de valor idêntico ao da parcela ficam selecionáveis.
function SettledEntryPicker({ amount, value, onChange }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) { setMatches([]); return undefined; }
    let cancelled = false;
    const cents = Math.round(toNumber(amount) * 100);
    const t = setTimeout(() => {
      listFinancialEntriesPage({ status: "SETTLED", nature: "PAYABLE", search: term, pageSize: 20 })
        .then((res) => {
          if (cancelled) return;
          setMatches((res.items || []).filter((e) => e.nature === "PAYABLE" && Math.round(toNumber(e.amount) * 100) === cents));
        })
        .catch((error) => { reportLookupProblem("os lançamentos liquidados", error); if (!cancelled) setMatches([]); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, amount]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, width: 320 }}>
      <Input placeholder="Buscar lançamento liquidado pela descrição..." value={query} onChange={(e) => setQuery(e.target.value)} />
      <Select value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{query.trim().length < 2 ? "Digite para buscar o lançamento..." : matches.length ? "Selecione o lançamento liquidado..." : "Nenhum lançamento liquidado de mesmo valor encontrado"}</option>
        {matches.map((e) => (
          <option key={e.id} value={e.id}>{e.description} — {formatBRL(e.amount)}</option>
        ))}
      </Select>
    </div>
  );
}

export default function SegurosPage() {
  const { confirm, ConfirmDialog } = useConfirm();
  const [policies, setPolicies] = useState([]);
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // BUG REAL CORRIGIDO (auditoria contratual, 2026-10-07): o formulário deixava criar uma
  // apólice inteiramente vazia (nenhum campo era obrigatório no front, e o backend aceita
  // coverageSummary ausente) — coverageSummary agora é obrigatório antes de salvar.
  const [form, setForm] = useState({ coverageSummary: "", propertyId: "", contractId: "", partyPersonId: "", partyName: "", partyRole: "INSURED" });
  const [properties, setProperties] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [peopleNames, setPeopleNames] = useState({});
  const [formOptionsUnavailable, setFormOptionsUnavailable] = useState({ properties: false, contracts: false });

  const [detailModal, setDetailModal] = useState(null); // { policy }
  const [claimForm, setClaimForm] = useState({ description: "", claimAmount: "" });
  const [documents, setDocuments] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [viewerFile, setViewerFile] = useState(null);
  const [installments, setInstallments] = useState([]);
  const [detailLoading, setDetailLoading] = useState({ installments: false, documents: false });
  // Race fix (auditoria M7): id da apólice aberta no detalhe — respostas de requests de outra
  // apólice (abertas/fechadas antes) são descartadas em vez de sobrescrever o estado atual.
  const currentPolicyIdRef = useRef(null);
  const [payForm, setPayForm] = useState({}); // { [installmentId]: financialEntryId }

  // GAP REAL CORRIGIDO (auditoria Marco 7, 2026-10-08): quoteInsurancePolicy ia com payload
  // vazio — insurance.service.js#quotePolicy repassa o quoteRequest pro adapter, que usa
  // estimatedValue pra calcular o prêmio (ver SandboxInsuranceAdapter.quote em
  // InsuranceAdapter.js: premiumAmount = estimatedValue * 0.01). Sem isso o prêmio sandbox
  // sempre caía no fallback fixo de 100, e providers reais (Porto/Yelum) recebiam cotação sem
  // nenhum dado pra calcular de verdade.
  const [quoteTarget, setQuoteTarget] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ estimatedValue: "" });

  // GAP REAL CORRIGIDO (auditoria Marco 7, 2026-10-08): issueInsurancePolicy sempre calculava
  // effectiveDate/expiryDate como hoje+1 ano no handler, sem input visível, e nunca enviava
  // installmentsCount (sempre 1 parcela) — issuePolicy em insurance.service.js aceita os três
  // campos reais no payload.
  const [issueTarget, setIssueTarget] = useState(null);
  const [issueForm, setIssueForm] = useState({ effectiveDate: "", expiryDate: "", installmentsCount: "1" });

  async function loadDocuments(policyId) {
    setDetailLoading((s) => ({ ...s, documents: true }));
    try {
      const docs = await listInsurancePolicyDocuments(policyId);
      if (currentPolicyIdRef.current !== policyId) return;
      setDocuments(docs || []);
    } catch (err) {
      if (currentPolicyIdRef.current !== policyId) return;
      setActionError(err?.message || "Não foi possível carregar os documentos da apólice.");
    } finally {
      if (currentPolicyIdRef.current === policyId) setDetailLoading((s) => ({ ...s, documents: false }));
    }
  }

  async function loadInstallments(policyId) {
    setDetailLoading((s) => ({ ...s, installments: true }));
    try {
      const data = await listInsurancePolicyInstallments(policyId);
      if (currentPolicyIdRef.current !== policyId) return;
      setInstallments(data || []);
    } catch (err) {
      if (currentPolicyIdRef.current !== policyId) return;
      setActionError(err?.message || "Não foi possível carregar as parcelas da apólice.");
    } finally {
      if (currentPolicyIdRef.current === policyId) setDetailLoading((s) => ({ ...s, installments: false }));
    }
  }

  function closeDetail() {
    currentPolicyIdRef.current = null;
    setDetailModal(null);
    setDocuments([]);
    setInstallments([]);
    setPayForm({});
    setDetailLoading({ installments: false, documents: false });
  }

  async function handlePayInstallment(installmentId, linkedEntryId) {
    const financialEntryId = linkedEntryId || (payForm[installmentId] || "").trim();
    if (!financialEntryId) return;
    setBusyId(installmentId);
    setActionError("");
    try {
      await payInsurancePolicyInstallment(installmentId, financialEntryId);
      await loadInstallments(detailModal.policy.id);
      setPayForm((p) => ({ ...p, [installmentId]: "" }));
    } catch (err) {
      setActionError(err?.message || "Não foi possível dar baixa na parcela.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleUploadDocument(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !detailModal) return;
    setUploadingDoc(true);
    setActionError("");
    try {
      const uploaded = await uploadFile(file);
      await attachInsurancePolicyDocument(detailModal.policy.id, uploaded.id);
      await loadDocuments(detailModal.policy.id);
    } catch (err) {
      setActionError(err?.message || "Não foi possível anexar o documento.");
    } finally {
      setUploadingDoc(false);
    }
  }

  // BUG REAL CORRIGIDO (auditoria Marco 7 "final2", 18/10/2026): as apólices eram carregadas num
  // Promise.all junto com imóveis, contratos e pessoas — usados só pra exibir nomes e preencher o
  // formulário de criação. Sem legal:read, listContracts falhava e derrubava a tela inteira:
  // "Permissão ausente: legal:read" seguido de "Nenhuma apólice encontrada". Agora as apólices
  // carregam sozinhas (a API já devolve os nomes de imóvel, contrato e segurado) e as listas do
  // formulário carregam à parte; se uma delas falhar, só aquele seletor fica indisponível.
  // M9-D850: as apólices carregam pelo padrão de estados (carregando, 403, sem conexão, tentar de novo); falha nunca vira "nenhuma apólice".
  const policiesQuery = useAsyncState(
    async () => {
      const data = await listInsurancePolicies();
      setPolicies(data || []);
      // PERF (30/11/2026): não baixa mais a base inteira de pessoas — resolve só os nomes dos segurados/
      // beneficiários citados nas apólices (getPeopleNames), como apoio ao nome que a API já devolve.
      const ids = (data || []).flatMap((p) => (p.parties || []).map((party) => party.personId)).filter(Boolean);
      getPeopleNames(ids).then((names) => setPeopleNames(names || {})).catch((error) => reportLookupProblem("as pessoas", error));
      return { policies: data || [] };
    },
    { isEmpty: () => false }
  );
  function loadFormOptions() {
    Promise.allSettled([listPropertiesLean(), listContracts()]).then(([props, contrs]) => {
      setProperties(props.status === "fulfilled" ? props.value || [] : []);
      setContracts(contrs.status === "fulfilled" ? contrs.value || [] : []);
      setFormOptionsUnavailable({
        properties: props.status === "rejected",
        contracts: contrs.status === "rejected",
      });
    });
  }
  function load() { policiesQuery.reload(); loadFormOptions(); }
  useEffect(() => { loadFormOptions(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreate() {
    if (!form.coverageSummary.trim()) {
      setActionError('O campo "Resumo da cobertura" é obrigatório.');
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      await createInsurancePolicy({
        coverageSummary: form.coverageSummary.trim(),
        propertyId: form.propertyId || undefined,
        contractId: form.contractId || undefined,
        parties: form.partyPersonId ? [{ personId: form.partyPersonId, partyRole: form.partyRole }] : undefined,
      });
      setCreateOpen(false);
      setForm({ coverageSummary: "", propertyId: "", contractId: "", partyPersonId: "", partyName: "", partyRole: "INSURED" });
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível criar a apólice.");
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(row) {
    setActionError("");
    // Limpa o detalhe anterior ANTES de buscar o novo: nunca mostra parcelas/documentos de outra apólice.
    currentPolicyIdRef.current = row.id;
    setDocuments([]);
    setInstallments([]);
    setPayForm({});
    setDetailLoading({ installments: true, documents: true });
    try {
      const policy = await getInsurancePolicy(row.id);
      if (currentPolicyIdRef.current !== row.id) return;
      setDetailModal({ policy });
      loadDocuments(policy.id);
      loadInstallments(policy.id);
    } catch (err) {
      if (currentPolicyIdRef.current !== row.id) return;
      currentPolicyIdRef.current = null;
      setDetailLoading({ installments: false, documents: false });
      setActionError(err?.message || "Não foi possível abrir a apólice.");
    }
  }

  function openQuote(id) {
    setQuoteForm({ estimatedValue: "" });
    setQuoteTarget(id);
  }

  async function handleQuote() {
    const id = quoteTarget;
    const estimatedValue = quoteForm.estimatedValue ? toNumber(quoteForm.estimatedValue) : null;
    if (!estimatedValue || estimatedValue <= 0) {
      setActionError('O campo "Valor estimado" é obrigatório e precisa ser maior que zero para cotar.');
      return;
    }
    setBusyId(id);
    setActionError("");
    try {
      await quoteInsurancePolicy(id, { estimatedValue });
      setQuoteTarget(null);
      const policy = await getInsurancePolicy(id);
      currentPolicyIdRef.current = policy.id;
      setDetailModal({ policy });
      loadDocuments(policy.id);
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível cotar a apólice.");
    } finally {
      setBusyId(null);
    }
  }

  function openIssue(id) {
    const today = new Date();
    const nextYear = new Date(today);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setIssueForm({
      effectiveDate: today.toISOString().slice(0, 10),
      expiryDate: nextYear.toISOString().slice(0, 10),
      installmentsCount: "1",
    });
    setIssueTarget(id);
  }

  // Revisão Marco 7 (19/10/2026, B8): a vigência é obrigatória na emissão (a API recusa sem ela —
  // sem data de fim não há alerta de renovação). A tela não envia mais "undefined" silencioso.
  const issueValidityError = !issueForm.effectiveDate || !issueForm.expiryDate
    ? "Informe o início e o fim da vigência."
    : issueForm.expiryDate <= issueForm.effectiveDate
      ? "O fim da vigência precisa ser depois do início."
      : "";

  async function handleIssue() {
    const id = issueTarget;
    if (issueValidityError) {
      setActionError(issueValidityError);
      return;
    }
    setBusyId(id);
    setActionError("");
    try {
      await issueInsurancePolicy(id, {
        effectiveDate: issueForm.effectiveDate,
        expiryDate: issueForm.expiryDate,
        installmentsCount: issueForm.installmentsCount ? Number(issueForm.installmentsCount) : undefined,
      });
      setIssueTarget(null);
      const policy = await getInsurancePolicy(id);
      currentPolicyIdRef.current = policy.id;
      setDetailModal({ policy });
      loadInstallments(policy.id);
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível emitir a apólice.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenClaim() {
    if (!detailModal) return;
    if (!claimForm.description.trim()) {
      setActionError('O campo "Descrição" é obrigatório para abrir um sinistro.');
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      await openInsuranceClaim(detailModal.policy.id, {
        description: claimForm.description || undefined,
        claimAmount: claimForm.claimAmount ? toNumber(claimForm.claimAmount) : undefined,
      });
      const policy = await getInsurancePolicy(detailModal.policy.id);
      currentPolicyIdRef.current = policy.id;
      setDetailModal({ policy });
      setClaimForm({ description: "", claimAmount: "" });
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível abrir o sinistro.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitClaim(claimId) {
    setBusyId(claimId);
    setActionError("");
    try {
      await submitInsuranceClaim(claimId);
      const policy = await getInsurancePolicy(detailModal.policy.id);
      currentPolicyIdRef.current = policy.id;
      setDetailModal({ policy });
    } catch (err) {
      setActionError(err?.message || "Não foi possível submeter o sinistro.");
    } finally {
      setBusyId(null);
    }
  }

  // GAP REAL CORRIGIDO (3ª verificação cética, Marco 7): rota de cancelamento existia na API
  // sem nenhuma função de client nem botão correspondente.
  const [cancelReason, setCancelReason] = useState("");
  async function handleCancelPolicy() {
    if (!detailModal || !cancelReason.trim()) return;
    const ok = await confirm({
      title: "Cancelar apólice?",
      message: "Essa ação não pode ser desfeita. A apólice ficará Cancelada, as parcelas em aberto serão canceladas e os lançamentos a pagar delas estornados no Financeiro, e o alerta de renovação será encerrado. Parcelas já pagas não são estornadas (a restituição depende da seguradora).",
      confirmLabel: "Cancelar apólice",
      tone: "danger",
    });
    if (!ok) return;
    setSaving(true);
    setActionError("");
    try {
      const canceled = await cancelInsurancePolicy(detailModal.policy.id, { reason: cancelReason.trim() });
      setCancelReason("");
      const comp = canceled?.compensation;
      const policy = await getInsurancePolicy(detailModal.policy.id);
      currentPolicyIdRef.current = policy.id;
      setDetailModal({ policy, cancelSummary: comp || null });
      loadInstallments(policy.id);
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível cancelar a apólice.");
    } finally {
      setSaving(false);
    }
  }

  function partyName(party) {
    return party.personName || peopleNames[party.personId] || "";
  }
  function linkedContractLabel(policy) {
    const c = policy.linkedContract;
    if (!c) return "";
    const label = c.contractNumber ? `Nº ${c.contractNumber}` : formatContractLabel(c);
    return [label, c.propertyTitle].filter(Boolean).join(" — ");
  }

  const [listSearch, setListSearch] = useState("");
  const filteredPolicies = listSearch.trim()
    ? policies.filter((p) => {
        const needle = listSearch.trim().toLowerCase();
        const insuredName = (p.parties || []).map(partyName).join(" ");
        return [p.coverageSummary, p.externalPolicyNumber, insuredName].filter(Boolean).some((v) => String(v).toLowerCase().includes(needle));
      })
    : policies;

  const columns = [
    { key: "status", label: "Status", width: "16%", render: (row) => <PolicyStatusBadge policy={row} /> },
    {
      key: "coverage",
      label: "Cobertura / segurado",
      width: "22%",
      render: (row) => {
        const insuredName = (row.parties || []).map(partyName).filter(Boolean)[0];
        return (
          <span>
            {row.coverageSummary || "sem resumo de cobertura"}
            {insuredName ? <><br /><span style={{ color: "var(--color-ink-muted)", fontSize: "var(--text-body-sm)" }}>Segurado: {insuredName}</span></> : null}
          </span>
        );
      },
    },
    { key: "provider", label: "Seguradora", width: "12%", render: (row) => providerLabel(row.provider) },
    { key: "number", label: "Nº da apólice", width: "14%", render: (row) => row.externalPolicyNumber || "Sem número de apólice" },
    { key: "premium", label: "Prêmio", width: "12%", render: (row) => (row.premiumAmount ? formatBRL(row.premiumAmount) : "Sem prêmio registrado") },
    { key: "created", label: "Criada em", width: "12%", render: (row) => formatDateTime(row.created_at) },
    {
      key: "actions",
      label: "",
      width: "12%",
      render: (row) => (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Button size="sm" variant="secondary" onClick={() => openDetail(row)}>Ver</Button>
          {row.status === "DRAFT" ? (
            <Button size="sm" onClick={() => openQuote(row.id)} loading={busyId === row.id}>Cotar</Button>
          ) : null}
          {/* BUG GRAVE REAL CORRIGIDO (auditoria Marco 7 "final/reconfirmação", 2026-10-16):
              "Emitir" aparecia já em DRAFT, antes de cotar — permitindo emitir uma apólice sem
              premiumAmount definido, que gerava ZERO parcelas silenciosamente (sem aviso). Só
              QUOTED tem prêmio definido (requestQuote é quem seta premiumAmount); a API agora
              também recusa (INSURANCE_POLICY_MISSING_PREMIUM) como segunda camada de defesa. */}
          {row.status === "QUOTED" ? (
            <Button size="sm" onClick={() => openIssue(row.id)} loading={busyId === row.id}>Emitir</Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <AppShell title="Seguros" backHref="/painel/compras">
      {actionError ? (
        <div style={{ position: "fixed", top: "var(--space-4)", left: "50%", transform: "translateX(-50%)", zIndex: 200, width: "min(560px, calc(100vw - 2 * var(--space-4)))" }}>
          <Alert tone="danger">{actionError}</Alert>
        </div>
      ) : null}

      <Card title="Apólices de seguro" subtitle="Cotação → emissão → sinistro → liquidação, integrado ao Financeiro.">
        <div style={{ marginBottom: "var(--space-4)", maxWidth: 360 }}>
          <Input placeholder="Buscar por cobertura, nº da apólice ou segurado..." value={listSearch} onChange={(e) => setListSearch(e.target.value)} />
        </div>
        <AsyncState result={policiesQuery} loadingLabel="Carregando apólices...">
          {() => <Table columns={columns} rows={filteredPolicies} emptyMessage="Nenhuma apólice encontrada." />}
        </AsyncState>
      </Card>

      <StickyActionBar>
        <Button onClick={() => setCreateOpen(true)}>
          <Icon name="plus" size={18} /> Nova apólice
        </Button>
      </StickyActionBar>

      <Modal
        size="lg"
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nova apólice de seguro"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} loading={saving}>Criar</Button>
          </>
        }
      >
        <div style={FORM_GAP_STYLE}>
          <FormField label="Resumo da cobertura desejada" required>
            <Input
              value={form.coverageSummary}
              onChange={(e) => setForm((p) => ({ ...p, coverageSummary: e.target.value }))}
              placeholder="Ex.: Seguro-fiança locatícia — apartamento Rua X"
            />
          </FormField>
          <FormField label="Imóvel vinculado (opcional)" helper={formOptionsUnavailable.properties ? "Seu perfil não tem acesso à lista de imóveis — a apólice pode ser criada sem vínculo." : undefined}>
            <Select value={form.propertyId} disabled={formOptionsUnavailable.properties} onChange={(e) => setForm((p) => ({ ...p, propertyId: e.target.value }))}>
              <option value="">Nenhum</option>
              {properties.map((pr) => (
                <option key={pr.id} value={pr.id}>{pr.title || pr.name || pr.internalCode || "imóvel sem título"}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Contrato de locação vinculado (opcional)" helper={formOptionsUnavailable.contracts ? "Seu perfil não tem acesso aos contratos — a apólice pode ser criada sem vínculo." : undefined}>
            <Select value={form.contractId} disabled={formOptionsUnavailable.contracts} onChange={(e) => setForm((p) => ({ ...p, contractId: e.target.value }))}>
              <option value="">Nenhum</option>
              {contracts.map((c) => {
                const prop = properties.find((pr) => pr.id === c.propertyId);
                const label = [c.contractNumber ? `Nº ${c.contractNumber}` : formatContractLabel(c), prop?.title || prop?.name].filter(Boolean).join(" — ");
                return <option key={c.id} value={c.id}>{label}</option>;
              })}
            </Select>
          </FormField>
          <FormField label="Segurado / beneficiário (opcional)">
            <PersonPicker
              value={form.partyName}
              personId={form.partyPersonId}
              placeholder="Buscar contato pelo nome..."
              unlinkedHint="Nenhum contato selecionado — a apólice pode ser criada sem segurado."
              onSelect={({ name, personId }) => setForm((p) => ({ ...p, partyName: name, partyPersonId: personId || "" }))}
            />
          </FormField>
          {form.partyPersonId ? (
            <FormField label="Papel do segurado/beneficiário">
              <Select value={form.partyRole} onChange={(e) => setForm((p) => ({ ...p, partyRole: e.target.value }))}>
                <option value="INSURED">Segurado</option>
                <option value="BENEFICIARY">Beneficiário</option>
              </Select>
            </FormField>
          ) : null}
          <p style={{ color: "var(--color-ink-muted)", fontSize: "var(--text-body-sm)", margin: 0 }}>
            A apólice é criada como rascunho. Depois, use &quot;Cotar&quot; pra consultar a seguradora
            configurada em Configurações → Integrações, e &quot;Emitir&quot; pra confirmar.
          </p>
        </div>
      </Modal>

      <Modal
        size="lg"
        open={Boolean(detailModal)}
        onClose={closeDetail}
        title="Apólice"
        footer={<Button variant="secondary" onClick={closeDetail}>Fechar</Button>}
      >
        {detailModal ? (
          <div style={FORM_GAP_STYLE}>
            <div>
              <p style={{ margin: "0 0 8px" }}>
                <PolicyStatusBadge policy={detailModal.policy} />
                {" — "}
                {providerLabel(detailModal.policy.provider)}
                {detailModal.policy.externalPolicyNumber ? ` — Nº ${detailModal.policy.externalPolicyNumber}` : ""}
              </p>
              {detailModal.policy.premiumAmount ? <p style={{ margin: "0 0 4px" }}>Prêmio: {formatBRL(detailModal.policy.premiumAmount)}</p> : null}
              {detailModal.policy.effectiveDate ? <p style={{ margin: "0 0 4px" }}>Vigência: {formatDate(detailModal.policy.effectiveDate)} a {detailModal.policy.expiryDate ? formatDate(detailModal.policy.expiryDate) : "Sem data de validade"}</p> : null}
              {detailModal.policy.coverageSummary ? <p style={{ margin: "0 0 4px" }}>Cobertura: {detailModal.policy.coverageSummary}</p> : null}
              {detailModal.policy.propertyId ? <p style={{ margin: "0 0 4px" }}>Imóvel vinculado: {detailModal.policy.linkedProperty?.title || "imóvel não encontrado"}</p> : null}
              {detailModal.policy.contractId ? <p style={{ margin: 0 }}>Contrato vinculado: {linkedContractLabel(detailModal.policy) || "contrato não encontrado"}</p> : null}
              {detailModal.cancelSummary ? (
                <p role="status" style={{ margin: "8px 0 0", color: "var(--color-success, inherit)" }}>
                  Apólice cancelada: {detailModal.cancelSummary.canceledInstallmentIds?.length || 0} parcela(s) em aberto cancelada(s), {detailModal.cancelSummary.reversedFinancialEntryIds?.length || 0} lançamento(s) a pagar estornado(s) no Financeiro
                  {Number(detailModal.cancelSummary.paidPremiumAmount) > 0 ? `; prêmio já pago mantido: ${formatBRL(detailModal.cancelSummary.paidPremiumAmount)}` : ""}
                  {detailModal.cancelSummary.dismissedRenewalTasks ? "; alerta de renovação encerrado" : ""}.
                </p>
              ) : null}
              {detailModal.policy.status === "CANCELED" && detailModal.policy.cancelInfo ? (
                <p style={{ margin: "8px 0 0", color: "var(--color-ink-muted)" }}>
                  Cancelada em {formatDateTime(detailModal.policy.cancelInfo.occurredAt)} — motivo: {detailModal.policy.cancelInfo.reason}
                </p>
              ) : null}
            </div>

            {!["CANCELED", "EXPIRED"].includes(detailModal.policy.status) ? (
              <div style={SECTION_STYLE}>
                <strong>Cancelar apólice</strong>
                <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "flex-end" }}>
                  <div style={{ flex: 1 }}>
                    <Input
                      aria-label="Motivo do cancelamento"
                      placeholder="Motivo do cancelamento (obrigatório)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                  </div>
                  <Button variant="danger" onClick={handleCancelPolicy} loading={saving} disabled={!cancelReason.trim()}>Cancelar apólice</Button>
                </div>
              </div>
            ) : null}

            <div style={SECTION_STYLE}>
              <strong>Segurados / beneficiários</strong>
              {(detailModal.policy.parties || []).length === 0 ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Nenhum registrado.</p>
              ) : (
                <ul style={{ margin: "10px 0 0", paddingLeft: 0, listStyle: "none" }}>
                  {detailModal.policy.parties.map((party) => (
                    <li key={party.id} style={{ padding: "6px 0" }}>
                      {party.partyRole === "INSURED" ? "Segurado" : party.partyRole === "BENEFICIARY" ? "Beneficiário" : party.partyRole}
                      {" — "}
                      {partyName(party) || "pessoa não encontrada"}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={SECTION_STYLE}>
              <strong>Sinistros</strong>
              {(detailModal.policy.claims || []).length === 0 ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Nenhum sinistro aberto.</p>
              ) : (
                detailModal.policy.claims.map((claim) => (
                  <div key={claim.id} style={{ padding: "12px 0", borderBottom: "1px solid var(--color-border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <span>
                        <Badge tone={CLAIM_STATUS_TONE[claim.status]}>{CLAIM_STATUS_LABELS[claim.status]}</Badge>
                        {" "}{claim.description}
                      </span>
                      {claim.status === "OPEN" ? (
                        <Button size="sm" onClick={() => handleSubmitClaim(claim.id)} loading={busyId === claim.id}>Submeter</Button>
                      ) : null}
                    </div>
                    {claim.settledAmount ? <p style={{ margin: "8px 0 0" }}>Liquidado: {formatBRL(claim.settledAmount)}</p> : null}
                    {(claim.events || []).length > 0 ? (
                      <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: "var(--color-ink-muted)", fontSize: "var(--text-body-sm)" }}>
                        {claim.events.map((ev) => (
                          <li key={ev.id} style={{ padding: "2px 0" }}>{formatDateTime(ev.occurredAt)} — {CLAIM_EVENT_LABELS[ev.eventType] || ev.eventType}{ev.notes ? `: ${ev.notes}` : ""}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))
              )}

              {isPolicyExpired(detailModal.policy) ? (
                <div style={{ marginTop: "var(--space-5)" }}>
                  <Alert tone="warning" title="Vigência encerrada">
                    A vigência desta apólice terminou em {detailModal.policy.expiryDate || "data sem registro"} — não é possível abrir sinistro novo.
                    Sinistros abertos antes do vencimento continuam podendo ser submetidos e liquidados normalmente.
                  </Alert>
                </div>
              ) : CLAIM_ELIGIBLE_STATUSES.includes(detailModal.policy.status) ? (
                <div style={{ marginTop: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                  <strong>Abrir novo sinistro</strong>
                  <FormField label="Descrição" required>
                    <Input value={claimForm.description} onChange={(e) => setClaimForm((p) => ({ ...p, description: e.target.value }))} />
                  </FormField>
                  <FormField label="Valor do sinistro">
                    <DecimalInput value={claimForm.claimAmount} onChange={(e) => setClaimForm((p) => ({ ...p, claimAmount: e.target.value }))} />
                  </FormField>
                  <Button size="sm" onClick={handleOpenClaim} loading={saving} style={{ alignSelf: "flex-start" }}>Abrir sinistro</Button>
                </div>
              ) : null}
            </div>

            <div style={SECTION_STYLE}>
              <strong>Parcelas do prêmio</strong>
              {detailLoading.installments ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Carregando parcelas...</p>
              ) : installments.length === 0 ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Nenhuma parcela gerada ainda (emita a apólice primeiro).</p>
              ) : (
                installments.map((inst) => (
                  <div key={inst.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--color-border)", gap: 12 }}>
                    <span>
                      {formatDate(inst.dueDate || inst.due_date)} — {formatBRL(inst.amount)}{" "}
                      <Badge tone={inst.status === "PAID" ? "success" : inst.status === "OVERDUE" ? "danger" : inst.status === "CANCELED" ? "warning" : "neutral"}>
                        {inst.status === "PAID" ? "Paga" : inst.status === "OVERDUE" ? "Vencida" : inst.status === "CANCELED" ? "Cancelada" : "Pendente"}
                      </Badge>
                    </span>
                    {inst.status !== "PAID" && inst.status !== "CANCELED" ? (
                      /* BUG GRAVE REAL CORRIGIDO (auditoria Marco 7 Compras E2E, 2026-10-18): o
                         dropdown de "qualquer despesa liquidada de mesmo valor" ainda misturava
                         lançamentos de outros contextos (8 opções idênticas de centro de custo de
                         teste). Agora cada parcela nasce com o PRÓPRIO payable de prêmio vinculado
                         (linkedEntry, gerado na emissão) — a baixa usa exatamente esse lançamento,
                         sem seleção; o backend rejeita qualquer outro id
                         (INSURANCE_INSTALLMENT_ENTRY_NOT_LINKED). Parcelas legadas (sem vínculo)
                         mantêm o seletor antigo filtrado por natureza+valor. */
                      inst.linkedEntry ? (
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span style={{ color: "var(--color-ink-muted)", fontSize: 13, maxWidth: 320 }}>
                            {inst.linkedEntry.description}
                            {inst.linkedEntry.status !== "SETTLED" ? " — liquide este lançamento no Financeiro antes de dar baixa" : ""}
                          </span>
                          <Button
                            size="sm"
                            disabled={inst.linkedEntry.status !== "SETTLED"}
                            onClick={() => handlePayInstallment(inst.id, inst.linkedEntry.id)}
                            loading={busyId === inst.id}
                          >
                            Dar baixa
                          </Button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                          <SettledEntryPicker
                            amount={inst.amount}
                            value={payForm[inst.id] || ""}
                            onChange={(entryId) => setPayForm((p) => ({ ...p, [inst.id]: entryId }))}
                          />
                          <Button size="sm" disabled={!payForm[inst.id]} onClick={() => handlePayInstallment(inst.id)} loading={busyId === inst.id}>Dar baixa</Button>
                        </div>
                      )
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <div style={SECTION_STYLE}>
              <strong>Documentos</strong>
              {detailLoading.documents ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Carregando documentos...</p>
              ) : documents.length === 0 ? (
                <p style={{ color: "var(--color-ink-muted)", margin: "8px 0 0" }}>Nenhum documento anexado.</p>
              ) : (
                <ul style={{ margin: "10px 0 0", paddingLeft: 0, listStyle: "none" }}>
                  {documents.map((doc) => (
                    <li key={doc.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--color-border)" }}>
                      <span>
                        {doc.purpose === "QUOTE_DOCUMENT" ? "Documento da cotação" : "Anexo manual"}
                        {" — "}
                        {formatDateTime(doc.created_at)}
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => setViewerFile({ id: doc.fileId })}>Ver</Button>
                    </li>
                  ))}
                </ul>
              )}
              <label htmlFor="f-insurance-doc" style={{ display: "inline-block", marginTop: "var(--space-4)" }}>
                <Button size="sm" variant="secondary" loading={uploadingDoc} onClick={() => document.getElementById("f-insurance-doc")?.click()}>
                  Anexar documento
                </Button>
              </label>
              <input id="f-insurance-doc" type="file" style={{ display: "none" }} onChange={handleUploadDocument} />
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(quoteTarget)}
        onClose={() => setQuoteTarget(null)}
        title="Cotar apólice"
        footer={
          <>
            <Button variant="secondary" onClick={() => setQuoteTarget(null)}>Cancelar</Button>
            <Button onClick={handleQuote} loading={busyId === quoteTarget} disabled={!toNumber(quoteForm.estimatedValue || "0")}>Cotar</Button>
          </>
        }
      >
        <p style={{ color: "var(--color-ink-muted)", marginTop: 0 }}>
          Vai consultar a seguradora configurada em Configurações → Integrações pra obter um prêmio. Enquanto nenhuma seguradora real estiver configurada, o resultado é uma simulação, sem envio efetivo.
        </p>
        <FormField label="Valor estimado do bem/aluguel segurado (R$)" helper="Usado pela seguradora pra calcular o prêmio (ex.: valor do imóvel no seguro-fiança).">
          <DecimalInput value={quoteForm.estimatedValue} onChange={(e) => setQuoteForm((p) => ({ ...p, estimatedValue: e.target.value }))} />
        </FormField>
      </Modal>

      <Modal
        open={Boolean(issueTarget)}
        onClose={() => setIssueTarget(null)}
        title="Emitir apólice"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIssueTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleIssue} loading={busyId === issueTarget} disabled={Boolean(issueValidityError)}>Emitir</Button>
          </>
        }
      >
        <p style={{ color: "var(--color-ink-muted)", marginTop: 0 }}>
          Esta ação não pode ser desfeita. As parcelas do prêmio serão geradas conforme o número de parcelas informado.
        </p>
        <FormField label="Início da vigência" required>
          <Input type="date" value={issueForm.effectiveDate} onChange={(e) => setIssueForm((p) => ({ ...p, effectiveDate: e.target.value }))} />
        </FormField>
        <FormField label="Fim da vigência" required>
          <Input type="date" value={issueForm.expiryDate} onChange={(e) => setIssueForm((p) => ({ ...p, expiryDate: e.target.value }))} />
        </FormField>
        <FormField label="Número de parcelas">
          <Input
            type="number"
            min="1"
            step="1"
            value={issueForm.installmentsCount}
            onChange={(e) => setIssueForm((p) => ({ ...p, installmentsCount: e.target.value }))}
          />
        </FormField>
        {issueValidityError ? <p role="alert" style={{ color: "var(--color-danger)", margin: "4px 0 0" }}>{issueValidityError}</p> : null}
      </Modal>

      <FileViewerModal open={!!viewerFile} onClose={() => setViewerFile(null)} fileId={viewerFile?.id} />
      <ConfirmDialog />
    </AppShell>
  );
}
