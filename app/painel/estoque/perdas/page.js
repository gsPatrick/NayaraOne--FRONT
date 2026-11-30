"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import useConfirm from "@/components/organisms/ConfirmDialog/useConfirm";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Table from "@/components/organisms/Table/Table";
import Badge from "@/components/atoms/Badge/Badge";
import Button from "@/components/atoms/Button/Button";
import Select from "@/components/atoms/Select/Select";
import Input from "@/components/atoms/Input/Input";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import Icon from "@/components/atoms/Icon/Icon";
import Alert from "@/components/molecules/Alert/Alert";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import Modal from "@/components/organisms/Modal/Modal";
import FormField from "@/components/molecules/FormField/FormField";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import Checkbox from "@/components/atoms/Checkbox/Checkbox";
import FileDropInput from "@/components/molecules/FileDropInput/FileDropInput";
import { listLossCases, openLossCase, decideLossCase, listInventoryItems, listInventoryLocations, listAssets, listLossCaseAnomalies } from "@/lib/api/inventory";
import { getPeopleNames } from "@/lib/api/people";
import { uploadFile } from "@/lib/api/legal";
import { formatBRL, formatDateTime, formatQuantity, toNumber } from "@/lib/format";
import { friendlyFinanceError } from "@/lib/finance/extras";
import { lossChargeDueMissing, lossChargePayload } from "@/lib/finance/openEntryRequired";
import { getCurrentUser } from "@/lib/auth/session";

import { lookupFallback } from "@/lib/asyncState/lookup";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
const STATUS_LABELS = { OPEN: "Em análise", PENDING_APPROVAL: "Acima da alçada — aguarda decisão", APPROVED: "Aprovada (baixa gerada)", REJECTED: "Rejeitada" };
const STATUS_TONE = { OPEN: "warning", PENDING_APPROVAL: "warning", APPROVED: "danger", REJECTED: "neutral" };
const EMPTY_DECISION_FORM = { chargeResponsible: false, responsiblePersonId: "", responsibleName: "", chargeAmount: "", chargeDueAt: "" };

export default function PerdasPage() {
  const currentUser = getCurrentUser();
  const router = useRouter();
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);
  // EST-013/EST-TS-14: indícios da NAY (recorrência/valor fora do padrão) — contexto de LEITURA
  // para quem decide; não altera o fluxo de decisão nem gera cobrança. Falha aqui nunca impede a
  // tela de funcionar.
  const { confirm, ConfirmDialog } = useConfirm();

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // BUG REAL CORRIGIDO (auditoria "loop até secar", rodada 49, 2026-10-05): o back-end já
  // suporta declarar perda de um Asset/patrimônio (assetId), com lógica própria pra marcar
  // LOST/limpar custodiante/fechar empréstimos (R28/R30) — mas esta tela só permitia perda de
  // item de estoque (inventoryItemId). "targetType" alterna o formulário entre os dois modos.
  const [targetType, setTargetType] = useState("ITEM"); // ITEM | ASSET
  const [form, setForm] = useState({ inventoryItemId: "", assetId: "", locationId: "", quantity: "", context: "", evidenceFileIds: [], evidenceFileNames: [], responsiblePersonId: "", responsibleName: "" });
  const [evidenceUploading, setEvidenceUploading] = useState(false);
  const [evidenceUploadError, setEvidenceUploadError] = useState("");

  // GAP CORRIGIDO (auditoria de conformidade Marco 7, contrato §11): "Investigação e decisão
  // humana determinam responsabilidade. Qualquer desconto financeiro segue regra/aprovação e
  // Financeiro." Aprovar agora abre um modal de decisão onde o aprovador decide SE cobra o
  // responsável (nem toda perda gera cobrança), QUEM é o responsável e QUANTO (padrão = a
  // estimativa do caso). Cobrar cria um lançamento a receber real no Financeiro.
  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionForm, setDecisionForm] = useState(EMPTY_DECISION_FORM);

  // M9-D850: carregando, vazio, erro, 403 e offline vêm do padrão único de estados.
  const casesQuery = useAsyncState(
    async () => {
      const [cases, items, locations, assets, nayFlags] = await Promise.all([
        listLossCases(),
        listInventoryItems(),
        listInventoryLocations(),
        listAssets(),
        // Indícios da NAY são só contexto de leitura: a falha é registrada e a tela segue sem os indícios.
        listLossCaseAnomalies()
          .then((analysis) => {
            const map = {};
            for (const c of analysis?.cases || []) if (c.flags?.length) map[c.lossCaseId] = c.flags;
            return map;
          })
          .catch(lookupFallback("os indícios da NAY", {})),
      ]);
      // PERF: nome do responsável é só exibição — resolvemos só os citados nos casos (getPeopleNames),
      // nunca a base inteira de Contatos (~6 mil, 10–31s). Sem permissão de leitura, a tela segue
      // funcionando e a falha fica no aviso do topo.
      const peopleNames = await getPeopleNames((cases || []).map((c) => c.responsiblePersonId)).catch(lookupFallback("as pessoas", {}));
      return { cases: cases || [], items: items || [], locations: locations || [], assets: assets || [], peopleNames, nayFlags: nayFlags || {} };
    },
    { key: "estoque-perdas", isEmpty: (d) => !d || d.cases.length === 0 }
  );
  const { cases = [], items = [], locations = [], assets = [], peopleNames = {}, nayFlags = {} } = casesQuery.data || {};
  const load = casesQuery.reload;

  const evidenceIds = form.evidenceFileIds;
  // Prévia só informativa do custo que o servidor vai calcular (A2) — o valor gravado é sempre o do servidor.
  const selectedItem = items.find((i) => i.id === form.inventoryItemId);
  const selectedAsset = assets.find((a) => a.id === form.assetId);
  const estimatedCostPreview = targetType === "ITEM"
    ? (selectedItem?.averageCost != null && form.quantity && toNumber(form.quantity) > 0 ? Math.round(toNumber(form.quantity) * Number(selectedItem.averageCost) * 100) / 100 : null)
    : (selectedAsset?.acquisitionValue != null ? Number(selectedAsset.acquisitionValue) : null);
  const isValid = targetType === "ITEM"
    ? form.inventoryItemId && form.locationId && !Number.isNaN(toNumber(form.quantity)) && toNumber(form.quantity) > 0 && form.context.trim() && evidenceIds.length > 0
    : form.assetId && form.context.trim() && evidenceIds.length > 0;

  const targetMissingPrerequisite = targetType === "ITEM"
    ? (items.length === 0 ? "item" : locations.length === 0 ? "local" : null)
    : (assets.filter((a) => a.status !== "LOST").length === 0 ? "patrimônio" : null);

  async function handleUploadEvidence(file) {
    if (!file) return;
    setEvidenceUploading(true);
    setEvidenceUploadError("");
    try {
      const uploaded = await uploadFile(file);
      setForm((p) => ({ ...p, evidenceFileIds: [...p.evidenceFileIds, uploaded.id], evidenceFileNames: [...p.evidenceFileNames, file.name] }));
    } catch (err) {
      setEvidenceUploadError(err?.message || "Erro ao enviar evidência.");
    } finally {
      setEvidenceUploading(false);
    }
  }

  async function handleCreate() {
    if (!isValid) return;
    setSaving(true);
    setActionError("");
    try {
      await openLossCase({
        inventoryItemId: targetType === "ITEM" ? form.inventoryItemId : undefined,
        assetId: targetType === "ASSET" ? form.assetId : undefined,
        locationId: targetType === "ITEM" ? (form.locationId || undefined) : undefined,
        quantity: targetType === "ITEM" ? toNumber(form.quantity) : undefined,
        context: form.context,
        evidenceFileIds: evidenceIds,
        // Revisão Marco 7 (19/10/2026), A2: a estimativa de custo NÃO é mais enviada — o servidor
        // calcula (quantidade × custo médio do item, ou valor contábil do patrimônio).
        responsiblePersonId: form.responsiblePersonId || undefined,
      });
      setModalOpen(false);
      setForm({ inventoryItemId: "", assetId: "", locationId: "", quantity: "", context: "", evidenceFileIds: [], evidenceFileNames: [], responsiblePersonId: "", responsibleName: "" });
      setTargetType("ITEM");
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível registrar o caso de perda.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReject(id) {
    const ok = await confirm({
      title: "Rejeitar este caso de perda?",
      message: "O caso será rejeitado, o estoque não será baixado e ninguém será cobrado.",
      confirmLabel: "Rejeitar",
      tone: "primary",
    });
    if (!ok) return;
    setBusyId(id);
    setActionError("");
    try {
      await decideLossCase(id, "REJECTED");
      load();
    } catch (err) {
      setActionError(err?.message || "Não foi possível decidir o caso de perda.");
    } finally {
      setBusyId(null);
    }
  }

  function openApproveModal(row) {
    setActionError("");
    setDecisionTarget(row);
    setDecisionForm({
      chargeResponsible: false,
      responsiblePersonId: row.responsiblePersonId || "",
      responsibleName: personName(row.responsiblePersonId) || "",
      chargeAmount: row.estimatedCost != null ? String(row.estimatedCost).replace(".", ",") : "",
      chargeDueAt: "",
    });
  }

  const decisionAmount = toNumber(decisionForm.chargeAmount);
  // DI-BI2-6 (16/11/2026): a cobrança vira conta a receber própria e exige o vencimento (M4 §19, recebíveis 7/30/60 e inadimplência).
  const chargeDueMissing = lossChargeDueMissing(decisionForm);
  const decisionValid = !decisionForm.chargeResponsible
    || (Boolean(decisionForm.responsiblePersonId) && !Number.isNaN(decisionAmount) && decisionAmount > 0 && !chargeDueMissing);

  async function handleApprove() {
    if (!decisionTarget || !decisionValid) return;
    setBusyId(decisionTarget.id);
    setActionError("");
    try {
      await decideLossCase(decisionTarget.id, "APPROVED", decisionForm.chargeResponsible
        ? lossChargePayload({ responsiblePersonId: decisionForm.responsiblePersonId, chargeAmount: decisionAmount, chargeDueAt: decisionForm.chargeDueAt })
        : {
          chargeResponsible: false,
          // Só envia quando o aprovador trocou/atribuiu o responsável nesta decisão.
          responsiblePersonId: decisionForm.responsiblePersonId && decisionForm.responsiblePersonId !== decisionTarget.responsiblePersonId
            ? decisionForm.responsiblePersonId
            : undefined,
        });
      setDecisionTarget(null);
      setDecisionForm(EMPTY_DECISION_FORM);
      load();
    } catch (err) {
      setActionError(friendlyFinanceError(err, "Não foi possível aprovar o caso de perda."));
    } finally {
      setBusyId(null);
    }
  }

  function personName(id) {
    if (!id) return "";
    return peopleNames[id] || "";
  }

  function itemName(id) {
    return items.find((i) => i.id === id)?.name || "Sem item identificado";
  }

  function assetName(id) {
    const asset = assets.find((a) => a.id === id);
    return asset ? `${asset.name}${asset.assetTag ? ` (${asset.assetTag})` : ""}` : "Sem ativo identificado";
  }

  const columns = [
    { key: "item", label: "Item", width: "14%", render: (row) => (row.inventoryItemId ? itemName(row.inventoryItemId) : assetName(row.assetId)) },
    { key: "qty", label: "Quantidade", width: "7%", render: (row) => (row.quantity != null ? formatQuantity(row.quantity) : "Sem quantidade registrada") },
    { key: "context", label: "Contexto", width: "15%" },
    { key: "estimate", label: "Estimativa", width: "9%", render: (row) => (row.estimatedCost != null ? formatBRL(row.estimatedCost) : "Sem valor registrado") },
    { key: "responsible", label: "Responsável", width: "10%", render: (row) => (row.responsiblePersonId ? personName(row.responsiblePersonId) || "Responsável sem cadastro" : "Sem responsável definido") },
    {
      key: "charge",
      label: "Cobrança",
      width: "10%",
      render: (row) => (row.chargeFinancialEntry ? (
        <span title="Lançamento a receber criado no Financeiro">
          {formatBRL(row.chargeFinancialEntry.amount)} <Badge tone="info">A receber</Badge>
        </span>
      ) : row.status === "APPROVED" ? "Sem cobrança" : "Sem cobrança prevista"),
    },
    {
      key: "status",
      label: "Status",
      width: "21%",
      render: (row) => (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
          <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABELS[row.status]}</Badge>
          {nayFlags[row.id] ? (
            <span title={`${nayFlags[row.id].map((f) => f.message).join(" ")} (Sugestão da NAY — não atribui culpa nem gera cobrança.)`} style={{ fontSize: 12 }}>
              <Badge tone="warning">NAY: {nayFlags[row.id].length} indício(s)</Badge>{" "}
              <Link href="/painel/estoque/sugestoes">ver</Link>
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      label: "",
      width: "14%",
      render: (row) => {
        if (row.status !== "OPEN" && row.status !== "PENDING_APPROVAL") return null;
        const isOwnCase = currentUser?.id && row.createdBy && currentUser.id === row.createdBy;
        if (isOwnCase) {
          return <span style={{ fontSize: "var(--text-body-sm)", color: "var(--color-ink-muted)" }}>Você registrou — não pode decidir</span>;
        }
        return (
          <div style={{ display: "flex", gap: 6 }}>
            <Button size="sm" variant="danger" onClick={() => openApproveModal(row)} loading={busyId === row.id}>Aprovar baixa</Button>
            <Button size="sm" variant="secondary" onClick={() => handleReject(row.id)} loading={busyId === row.id}>Rejeitar</Button>
          </div>
        );
      },
    },
  ];

  return (
    <AppShell title="Perdas, quebras e extravios" backHref="/painel/estoque">
      {actionError ? (
        /* BUG REAL CORRIGIDO (auditoria E2E Marco 7, ciclo 4) — mesma classe sistêmica já
           catalogada no Marco 6: Alert de erro renderizado só no topo da página ficava atrás do
           overlay de qualquer modal aberto (z-index 100), deixando o usuário sem nenhum feedback
           visível ao submeter algo rejeitado pela API. Posição fixa com z-index acima do Modal. */
        <div style={{ position: "fixed", top: "var(--space-4)", left: "50%", transform: "translateX(-50%)", zIndex: 200, width: "min(560px, calc(100vw - 2 * var(--space-4)))" }}>
          <Alert tone="danger">{actionError}</Alert>
        </div>
      ) : null}

      <Card title="Casos de perda" subtitle="Perda não é baixa comum — exige evidência e decisão separada">
        <AsyncState result={casesQuery} emptyTitle="Nenhum caso de perda registrado" emptyDescription="Perdas, quebras e extravios declarados aparecem aqui.">
          {() => <Table columns={columns} rows={cases} />}
        </AsyncState>
      </Card>

      <StickyActionBar>
        <Button onClick={() => setModalOpen(true)} disabled={!casesQuery.data}>
          <Icon name="plus" size={18} /> Registrar perda
        </Button>
      </StickyActionBar>

      <Modal
        size="lg"
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar perda, quebra ou extravio"
        footer={
          targetMissingPrerequisite ? (
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Fechar</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate} loading={saving} disabled={!isValid}>Registrar</Button>
            </>
          )
        }
      >
        <FormField label="Tipo" required>
          <Select value={targetType} onChange={(e) => setTargetType(e.target.value)}>
            <option value="ITEM">Item de estoque (consumível)</option>
            <option value="ASSET">Patrimônio (ferramenta/equipamento)</option>
          </Select>
        </FormField>

        {targetMissingPrerequisite ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-4)", padding: "var(--space-4) 0" }}>
            <EmptyState
              icon={targetMissingPrerequisite === "patrimônio" ? "layers" : targetMissingPrerequisite === "local" ? "mapPin" : "layers"}
              title={`Nenhum ${targetMissingPrerequisite} cadastrado`}
              description={`Você precisa cadastrar pelo menos um ${targetMissingPrerequisite} antes de registrar essa perda.`}
            />
            <Button onClick={() => router.push(targetType === "ASSET" ? "/painel/estoque/patrimonio" : "/painel/estoque")}>
              Cadastrar {targetMissingPrerequisite} agora
            </Button>
          </div>
        ) : targetType === "ITEM" ? (
          <>
            <FormField label="Item" required>
              <Select value={form.inventoryItemId} onChange={(e) => setForm((p) => ({ ...p, inventoryItemId: e.target.value }))}>
                <option value="">Selecione...</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Local" required helper="Obrigatório — necessário para aprovar a baixa depois (gera a saída por perda nesse local).">
              <Select value={form.locationId} onChange={(e) => setForm((p) => ({ ...p, locationId: e.target.value }))}>
                <option value="">Selecione...</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantidade perdida" required>
              <DecimalInput value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} />
            </FormField>
          </>
        ) : (
          <FormField label="Patrimônio" required helper="Ao aprovar, o ativo é marcado como perdido/extraviado (LOST), o custodiante é limpo e qualquer empréstimo em aberto é fechado.">
            <Select value={form.assetId} onChange={(e) => setForm((p) => ({ ...p, assetId: e.target.value }))}>
              <option value="">Selecione...</option>
              {assets.filter((a) => a.status !== "LOST").map((a) => (
                <option key={a.id} value={a.id}>{a.name}{a.assetTag ? ` (${a.assetTag})` : ""}</option>
              ))}
            </Select>
          </FormField>
        )}
        {!targetMissingPrerequisite ? (
          <>
            <FormField label="Contexto" required helper="O que aconteceu — obrigatório para auditoria.">
              <Input value={form.context} onChange={(e) => setForm((p) => ({ ...p, context: e.target.value }))} />
            </FormField>
            <FormField label="Evidência (arquivo)" required helper="Pelo menos um arquivo de evidência é obrigatório.">
              {evidenceUploadError ? <Alert tone="danger">{evidenceUploadError}</Alert> : null}
              <FileDropInput
                id="loss-evidence"
                accept="image/*,application/pdf"
                multiple
                uploading={evidenceUploading}
                fileNames={form.evidenceFileNames}
                onFiles={(files) => files.forEach(handleUploadEvidence)}
                onRemove={(idx) => setForm((p) => ({
                  ...p,
                  evidenceFileIds: p.evidenceFileIds.filter((_, i) => i !== idx),
                  evidenceFileNames: p.evidenceFileNames.filter((_, i) => i !== idx),
                }))}
              />
            </FormField>
            <FormField label="Estimativa de custo" helper="Calculada pelo sistema na abertura — quantidade × custo médio do item, ou valor contábil do patrimônio. Toda perda é decidida por outra pessoa com permissão.">
              <div data-testid="loss-estimated-cost-preview" style={{ padding: "var(--space-2) 0", color: "var(--color-ink-muted)" }}>
                {estimatedCostPreview != null ? formatBRL(estimatedCostPreview) : "Será calculada pelo sistema ao registrar."}
              </div>
            </FormField>
            <FormField label="Responsável (se identificado)" helper="Opcional — a responsabilidade final é definida na decisão do caso.">
              <PersonPicker
                id="loss-open-responsible"
                value={form.responsibleName}
                personId={form.responsiblePersonId}
                placeholder="Buscar pessoa pelo nome..."
                onSelect={({ name, personId }) => setForm((p) => ({ ...p, responsibleName: name, responsiblePersonId: personId || "" }))}
              />
            </FormField>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title="Aprovar baixa de perda"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecisionTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleApprove} loading={Boolean(decisionTarget) && busyId === decisionTarget.id} disabled={!decisionValid}>
              {decisionForm.chargeResponsible ? "Aprovar e cobrar" : "Aprovar baixa"}
            </Button>
          </>
        }
      >
        {decisionTarget ? (
          <>
            <p style={{ marginBottom: "var(--space-4)" }}>
              {decisionTarget.inventoryItemId
                ? "O estoque será baixado definitivamente para este item."
                : "O patrimônio será marcado como perdido/extraviado e retirado de circulação."}
              {decisionTarget.estimatedCost != null ? ` Estimativa registrada: ${formatBRL(decisionTarget.estimatedCost)}.` : ""}
            </p>
            <FormField label="Responsável" helper={decisionForm.chargeResponsible ? "Obrigatório para cobrar." : "Opcional — registra quem foi responsabilizado pela perda."}>
              <PersonPicker
                id="loss-decision-responsible"
                value={decisionForm.responsibleName}
                personId={decisionForm.responsiblePersonId}
                placeholder="Buscar pessoa pelo nome..."
                onSelect={({ name, personId }) => setDecisionForm((p) => ({ ...p, responsibleName: name, responsiblePersonId: personId || "" }))}
              />
            </FormField>
            <FormField>
              <Checkbox
                id="loss-decision-charge"
                label="Cobrar o responsável (gera lançamento a receber no Financeiro)"
                checked={decisionForm.chargeResponsible}
                onChange={(e) => setDecisionForm((p) => ({ ...p, chargeResponsible: e.target.checked }))}
              />
            </FormField>
            {decisionForm.chargeResponsible ? (
              <FormField label="Valor a cobrar (R$)" required helper="Padrão: a estimativa de custo do caso — ajuste se a investigação apurou outro valor.">
                <DecimalInput value={decisionForm.chargeAmount} onChange={(e) => setDecisionForm((p) => ({ ...p, chargeAmount: e.target.value }))} />
              </FormField>
            ) : null}
            {decisionForm.chargeResponsible ? (
              <FormField label="Vencimento da cobrança" htmlFor="loss-decision-due" required helper="Obrigatório: a conta a receber do responsável entra em recebíveis e inadimplência pelo vencimento." error={chargeDueMissing ? "Informe o vencimento da cobrança." : undefined}>
                <Input id="loss-decision-due" type="date" min="1900-01-01" max="2100-12-31" value={decisionForm.chargeDueAt} onChange={(e) => setDecisionForm((p) => ({ ...p, chargeDueAt: e.target.value }))} />
              </FormField>
            ) : (
              <p style={{ color: "var(--color-ink-muted)", fontSize: "var(--text-body-sm)" }}>Sem cobrança: a perda é baixada sem desconto financeiro a ninguém.</p>
            )}
          </>
        ) : null}
      </Modal>

      <ConfirmDialog />
    </AppShell>
  );
}
