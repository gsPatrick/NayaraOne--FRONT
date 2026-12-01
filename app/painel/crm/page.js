"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Input from "@/components/atoms/Input/Input";
import Select from "@/components/atoms/Select/Select";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import FormField from "@/components/molecules/FormField/FormField";
import Modal from "@/components/organisms/Modal/Modal";
import KanbanBoard from "@/components/organisms/KanbanBoard/KanbanBoard";
import OpportunityCard from "@/components/molecules/OpportunityCard/OpportunityCard";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import Spinner from "@/components/atoms/Spinner/Spinner";
import Alert from "@/components/molecules/Alert/Alert";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { SkeletonKanban } from "@/components/molecules/SkeletonPatterns/SkeletonPatterns";
import { STAGES } from "@/lib/mock/opportunities";
import {
  listOpportunities,
  createOpportunity,
  updateOpportunity,
  listVisits,
  listMessages,
  listOpportunityTimeline,
  fromApiStage,
  stageLabelPt,
  OTHER_STAGES_KEY,
  listOpportunityTasks,
  createOpportunityTask,
  TASK_STATUSES,
  TASK_PRIORITIES,
  listOutcomeReasons,
} from "@/lib/api/crm";
import CrmNavMenu from "@/components/molecules/CrmNavMenu/CrmNavMenu";
import OpportunityFinancingStatus from "@/components/molecules/OpportunityFinancingStatus/OpportunityFinancingStatus";
import { financingTimelineLabel } from "@/lib/crm/financingSnapshot";
import { listPropertiesLean } from "@/lib/api/properties";
import { getPeopleNames } from "@/lib/api/people";
import { apiFetch } from "@/lib/api/client";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useHasPermission } from "@/lib/rbac/useHasPermission";
import { REASSIGN_PERMISSION, buildOpportunityEditPatch, ownerChangeError, ownerChanged } from "./opportunityEditPatch";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { createLatestGuard } from "@/lib/asyncState/latest";
import { formatDateTime, isOverdue, isDateInputInvalid, DATE_INPUT_ERROR_MESSAGE, dateTimeLocalInputToIso, isoToDateTimeLocalInput } from "@/lib/format";
import styles from "./page.module.css";
import { OUTCOME_REASON_FIELD, toReasonOptions, ownerError, leadSourceError } from "./opportunityRules";
import { LEAD_SOURCE_OPTIONS } from "@/lib/labels/leadSource";
import OpportunityJourneyLinks from "./OpportunityJourneyLinks";
import Link from "next/link";
import OpportunityLeadSource from "./OpportunityLeadSource";

import { lookupFallback } from "@/lib/asyncState/lookup";
const CLOSED_STAGES = ["ganho", "perdido"];
const VISIT_TONE = { DONE: "success", SCHEDULED: "info", CONFIRMED: "info", CANCELED: "danger", NO_SHOW: "danger" };

const TASK_STATUS_LABELS = { OPEN: "Aberta", IN_PROGRESS: "Em andamento", DONE: "Concluída", CANCELED: "Cancelada" };
const TASK_STATUS_TONE = { OPEN: "info", IN_PROGRESS: "warning", DONE: "success", CANCELED: "neutral" };
const TASK_PRIORITY_LABELS = { LOW: "Baixa", NORMAL: "Normal", HIGH: "Alta", URGENT: "Urgente" };

// Motivos de desfecho e responsável obrigatório: regras em ./opportunityRules.js (motivos vêm da API, configurados pelo admin).

export default function CrmPage() {
  const [opportunities, setOpportunities] = useState([]);
  // PERF: em vez de baixar toda a base de pessoas (~30s), guardamos só o mapa id→nome das pessoas
  // citadas nas oportunidades do funil.
  const [peopleNames, setPeopleNames] = useState({});
  const [properties, setProperties] = useState([]);
  const [users, setUsers] = useState([]);
  const [stages, setStages] = useState(STAGES);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createStageKey, setCreateStageKey] = useState(null);
  const [actionError, setActionError] = useState("");
  const [reasonPrompt, setReasonPrompt] = useState(null); // { itemId, stageKey } | null
  const [reasonOptions, setReasonOptions] = useState({ ganho: [], perdido: [] });

  const personName = (id) => peopleNames[id] || "Sem pessoa vinculada";
  const propertyName = (id) => properties.find((p) => p.id === id)?.name || "Sem imóvel vinculado";
  const repName = (id) => users.find((u) => u.id === id)?.name || "Sem responsável definido";

  // M9-D850: o funil carrega pelo padrão de estados (carregando, 403, sem conexão, tentar de novo); falha nunca vira "funil vazio".
  // FIX (reportado pela cliente 18/09/2026): usuário suspenso podia ser pré-selecionado
  // como vendedor padrão — agora só busca usuários ACTIVE.
  const latestLoad = useRef(createLatestGuard()).current;
  const funnelQuery = useAsyncState(
    async () => {
      const isLatest = latestLoad.begin();
      const [opps, apiProperties, apiUsers, catalog] = await Promise.all([listOpportunities(), listPropertiesLean(), apiFetch("/users?status=ACTIVE"), listOutcomeReasons()]);
      if (!isLatest()) return { opportunities: opps }; // recarga mais nova já em andamento: não aplica dado velho
      // PERF: resolve só os nomes das pessoas citadas no funil (não a base inteira).
      const names = await getPeopleNames((opps || []).map((o) => o.personId)).catch(() => ({}));
      if (!isLatest()) return { opportunities: opps };
      setOpportunities(opps);
      setPeopleNames(names || {});
      setProperties(apiProperties);
      setUsers(apiUsers || []);
      setReasonOptions(toReasonOptions(catalog));
      return { opportunities: opps };
    },
    { isEmpty: () => false }
  );
  const loading = funnelQuery.status === "LOADING";
  const funnelFailed = !["LOADING", "CONTENT", "EMPTY"].includes(funnelQuery.status);

  function openCreateForStage(stageKey) {
    setCreateStageKey(stageKey === OTHER_STAGES_KEY ? null : stageKey);
    setCreateOpen(true);
  }

  // Funil do livro (Marco 3 §10): as colunas são as etapas fixas do livro. Oportunidade gravada com etapa fora do funil
  // (quadro antigo, desistência) aparece em "Outras etapas" e não some da tela; essa coluna não recebe cards.
  const knownStageKeys = useMemo(() => new Set(stages.map((s) => s.key)), [stages]);
  const boardColumns = useMemo(
    () => (opportunities.some((o) => !knownStageKeys.has(o.stage))
      ? [...stages, { key: OTHER_STAGES_KEY, label: "Outras etapas (fora do funil)" }]
      : stages),
    [opportunities, stages, knownStageKeys]
  );
  const getItems = (stageKey) => (stageKey === OTHER_STAGES_KEY
    ? opportunities.filter((o) => !knownStageKeys.has(o.stage))
    : opportunities.filter((o) => o.stage === stageKey));

  const overdueCount = useMemo(
    () => opportunities.filter((o) => !CLOSED_STAGES.includes(o.stage) && isOverdue(o.nextActionDueAt)).length,
    [opportunities]
  );

  async function handleCreate(payload) {
    setActionError("");
    try {
      const created = await createOpportunity(payload);
      setOpportunities((prev) => [created, ...prev]);
      setCreateOpen(false);
      return true;
    } catch (err) {
      setActionError(err?.message || "Não foi possível criar a oportunidade.");
      return false;
    }
  }

  function handleMoveItem(itemId, newStageKey) {
    if (newStageKey === OTHER_STAGES_KEY) return;
    // FIX: a API exige um motivo estruturado (wonReason/lostReason) para fechar uma
    // oportunidade como "ganho"/"perdido" (OPPORTUNITY_OUTCOME_REASON_REQUIRED). Antes disso,
    // o drag-and-drop mandava só {stage}, a API recusava com 422 e o card voltava sozinho pro
    // lugar sem o usuário ter como saber o que fazer — não existia nenhum campo na tela para
    // informar esse motivo. Agora, ao soltar numa coluna de desfecho, perguntamos o motivo
    // antes de mover de verdade.
    if (OUTCOME_REASON_FIELD[newStageKey]) {
      setReasonPrompt({ itemId, stageKey: newStageKey });
      return;
    }
    moveItem(itemId, { stage: newStageKey });
  }

  async function moveItem(itemId, patch) {
    const previous = opportunities;
    setOpportunities((prev) => prev.map((o) => (o.id === itemId ? { ...o, ...patch } : o)));
    try {
      await updateOpportunity(itemId, patch);
      return true;
    } catch (err) {
      setOpportunities(previous);
      setActionError(err?.message || "Não foi possível mover a oportunidade de etapa.");
      return false;
    }
  }

  // FIX (homologação 23/09/2026): a oportunidade só podia ser alterada arrastando o card
  // entre colunas do Kanban (que só muda `stage`). O modal de detalhe era 100% somente
  // leitura — não havia NENHUMA forma de corrigir a próxima ação, o prazo, o responsável, a
  // temperatura ou o valor esperado de uma oportunidade já criada, embora PATCH
  // /opportunities/:id aceite todos esses campos.
  async function handleEditOpportunity(id, patch) {
    setActionError("");
    try {
      const updated = await updateOpportunity(id, patch);
      setOpportunities((prev) => prev.map((o) => (o.id === id ? updated : o)));
      setSelected((prev) => (prev && prev.id === id ? updated : prev));
      return true;
    } catch (err) {
      setActionError(err?.message || "Não foi possível salvar as alterações da oportunidade.");
      return false;
    }
  }

  function handleRenameColumn(key, label) {
    setStages((prev) => prev.map((s) => (s.key === key ? { ...s, label } : s)));
  }

  function handleReorderColumns(draggedKey, targetKey) {
    setStages((prev) => {
      const dragged = prev.find((s) => s.key === draggedKey);
      if (!dragged) return prev;
      const withoutDragged = prev.filter((s) => s.key !== draggedKey);
      const targetIndex = withoutDragged.findIndex((s) => s.key === targetKey);
      const next = [...withoutDragged];
      next.splice(targetIndex, 0, dragged);
      return next;
    });
  }

  return (
    <AppShell title="CRM">
      <div className={styles.toolbar}>
        <span className={styles.toolbarInfo}>
          {opportunities.length} oportunidades no funil
          {overdueCount > 0 ? ` · ${overdueCount} com próxima ação vencida` : ""}
        </span>
        <div className={styles.toolbarActions}>
          <CrmNavMenu />
          <Button onClick={() => openCreateForStage(null)}>
            <Icon name="plus" size={16} /> Nova oportunidade
          </Button>
        </div>
      </div>

      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

      {loading ? (
        <SkeletonKanban />
      ) : funnelFailed ? (
        <AsyncState result={funnelQuery} />
      ) : (
        <KanbanBoard
          columns={boardColumns}
          getItems={getItems}
          emptyLabel="Nenhuma oportunidade nesta etapa"
          renderItem={(item) => (
            <OpportunityCard
              key={item.id}
              opportunity={{
                ...item,
                personName: personName(item.personId),
                propertyName: propertyName(item.propertyId),
                repName: repName(item.ownerUserId),
              }}
              onClick={setSelected}
            />
          )}
          onMoveItem={handleMoveItem}
          onRenameColumn={handleRenameColumn}
          onReorderColumns={handleReorderColumns}
          onAddItem={openCreateForStage}
          addItemLabel="Nova oportunidade"
        />
      )}

      <OpportunityDetailModal
        opportunity={
          selected
            ? {
                ...selected,
                personName: personName(selected.personId),
                propertyName: propertyName(selected.propertyId),
                repName: repName(selected.ownerUserId),
              }
            : null
        }
        stages={stages}
        users={users}
        onSave={handleEditOpportunity}
        onClose={() => setSelected(null)}
      />
      <CreateOpportunityModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
        stages={stages}
        initialStageKey={createStageKey}
        properties={properties}
        users={users}
        reasonOptions={reasonOptions}
      />
      <ReasonPromptModal
        prompt={reasonPrompt}
        stages={stages}
        reasonOptions={reasonOptions}
        onClose={() => setReasonPrompt(null)}
        onConfirm={async (reason) => {
          const { itemId, stageKey } = reasonPrompt;
          const field = OUTCOME_REASON_FIELD[stageKey];
          const ok = await moveItem(itemId, { stage: stageKey, [field]: reason });
          if (ok) setReasonPrompt(null);
        }}
      />
    </AppShell>
  );
}

// Traduz o evento cru da API (STAGE_CHANGE, OPPORTUNITY_CREATED, ...) para uma frase em
// pt-BR usando os rótulos das colunas do funil, em vez de despejar o enum do backend na tela.
function timelineEventLabel(event, stages) {
  const stageLabel = (apiStage) => {
    const key = fromApiStage(apiStage);
    return stages.find((s) => s.key === key)?.label || apiStage || "Sem etapa";
  };
  if (event.type === "OPPORTUNITY_CREATED") return "Oportunidade criada";
  if (event.type === "STAGE_CHANGE") {
    return `Etapa alterada de "${stageLabel(event.data.fromStage)}" para "${stageLabel(event.data.toStage)}"`;
  }
  if (event.type === "FINANCING_STATUS") return financingTimelineLabel(event);
  if (event.type === "VISIT_SCHEDULED") return "Visita agendada";
  if (event.type === "MESSAGE_SENT") return "Mensagem registrada";
  return event.type;
}

function OpportunityDetailModal({ opportunity, stages, users = [], onSave, onClose }) {
  const [visits, setVisits] = useState([]);
  const [messages, setMessages] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dueInvalid, setDueInvalid] = useState(false);
  const [ownerInvalid, setOwnerInvalid] = useState("");
  const [taskForm, setTaskForm] = useState({ title: "", dueAt: "", priority: "NORMAL", assignedToUserId: "" });
  const [taskDueInvalid, setTaskDueInvalid] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [taskSaving, setTaskSaving] = useState(false);
  const [ownerReasonError, setOwnerReasonError] = useState("");
  // Livro do Marco 3 §18 (CAD-18): trocar o responsável exige a permissão específica e um motivo; sem ela o campo fica travado.
  const canReassign = useHasPermission(REASSIGN_PERMISSION);

  useEffect(() => {
    if (!opportunity) return;
    let cancelled = false;
    setLoadingHistory(true);
    Promise.all([
      listVisits({ opportunityId: opportunity.id }).catch(lookupFallback("as visitas")),
      listMessages({ opportunityId: opportunity.id }).catch(lookupFallback("as mensagens")),
      listOpportunityTimeline(opportunity.id).catch(lookupFallback("a linha do tempo")),
      listOpportunityTasks(opportunity.id).catch(lookupFallback("as tarefas")),
    ]).then(([v, m, tl, tk]) => {
      if (cancelled) return;
      setVisits(v);
      setMessages(m);
      setTimeline(tl);
      setTasks(tk);
      setLoadingHistory(false);
    });
    return () => {
      cancelled = true;
    };
  }, [opportunity]);

  useEffect(() => {
    setTaskForm({ title: "", dueAt: "", priority: "NORMAL", assignedToUserId: "" });
    setTaskDueInvalid(false);
    setTaskError("");
  }, [opportunity?.id]);

  async function handleCreateTask() {
    setTaskError("");
    if (!taskForm.title.trim()) {
      setTaskError("Informe o título da tarefa.");
      return;
    }
    if (taskDueInvalid) {
      setTaskError(DATE_INPUT_ERROR_MESSAGE);
      return;
    }
    setTaskSaving(true);
    try {
      const created = await createOpportunityTask(opportunity.id, {
        title: taskForm.title.trim(),
        dueAt: dateTimeLocalInputToIso(taskForm.dueAt) || undefined,
        priority: taskForm.priority,
        assignedToUserId: taskForm.assignedToUserId || undefined,
      });
      setTasks((prev) => [...prev, created]);
      setTaskForm({ title: "", dueAt: "", priority: "NORMAL", assignedToUserId: "" });
    } catch (err) {
      setTaskError(err?.message || "Não foi possível criar a tarefa.");
    } finally {
      setTaskSaving(false);
    }
  }

  // Ao trocar de oportunidade (ou fechar), sai do modo de edição pra não vazar o formulário
  // de um card pro outro.
  useEffect(() => {
    setEditing(false);
    setForm(null);
  }, [opportunity?.id]);

  function startEditing() {
    setForm({
      nextAction: opportunity.nextAction || "",
      // datetime-local espera "YYYY-MM-DDTHH:mm" no horário local.
      nextActionDueAt: isoToDateTimeLocalInput(opportunity.nextActionDueAt),
      ownerUserId: opportunity.ownerUserId || "",
      ownerChangeReason: "",
      temperature: opportunity.temperature || "",
      expectedValue: opportunity.expectedValue != null ? String(opportunity.expectedValue) : "",
    });
    setDueInvalid(false);
    setOwnerReasonError("");
    setEditing(true);
  }

  async function saveEditing() {
    if (dueInvalid) return;
    const missingOwner = ownerError(form.ownerUserId);
    setOwnerInvalid(missingOwner);
    if (missingOwner) return;
    const invalidOwner = ownerChangeError(form, opportunity);
    setOwnerReasonError(invalidOwner);
    if (invalidOwner) return;
    setSaving(true);
    const patch = buildOpportunityEditPatch(form, opportunity);
    const ok = await onSave?.(opportunity.id, patch);
    setSaving(false);
    if (ok) setEditing(false);
  }

  const isClosed = opportunity ? CLOSED_STAGES.includes(opportunity.stage) : false;
  const overdue = opportunity && !isClosed && isOverdue(opportunity.nextActionDueAt);
  const stageLabel = opportunity ? stages.find((s) => s.key === opportunity.stage)?.label || stageLabelPt(opportunity.stage) : "";

  return (
    <Modal open={Boolean(opportunity)} onClose={onClose} title={opportunity?.personName}>
      {opportunity ? (
        <>
          <div className={styles.detailHeader}>
            <Badge tone={isClosed ? (opportunity.stage === "ganho" ? "success" : "danger") : "info"}>{stageLabel}</Badge>
            <Badge tone="neutral">{opportunity.propertyName}</Badge>
            <Link href={`/painel/crm/${opportunity.id}`} className={styles.detailFullPageLink}>
              <Icon name="eye" size={14} /> Abrir página completa
            </Link>
          </div>
          <p className={styles.detailMeta}>
            Responsável: {opportunity.repName} · Criada em {formatDateTime(opportunity.createdAt)}
          </p>
          <OpportunityLeadSource opportunity={opportunity} />
          <OpportunityJourneyLinks opportunity={opportunity} />

          {editing ? (
            <div className={styles.detailSection}>
              <p className={styles.detailSectionTitle}>Editar oportunidade</p>
              <FormField label="Próxima ação" htmlFor="oe-next-action">
                <Input
                  id="oe-next-action"
                  value={form.nextAction}
                  onChange={(e) => setForm((p) => ({ ...p, nextAction: e.target.value }))}
                />
              </FormField>
              <FormField
                label="Prazo da próxima ação"
                htmlFor="oe-next-due"
                error={dueInvalid ? DATE_INPUT_ERROR_MESSAGE : undefined}
              >
                <Input
                  id="oe-next-due"
                  type="datetime-local"
                  min="1900-01-01T00:00"
                  max="2100-12-31T23:59"
                  error={dueInvalid}
                  value={form.nextActionDueAt}
                  onChange={(e) => {
                    setDueInvalid(isDateInputInvalid(e.target.validity));
                    setForm((p) => ({ ...p, nextActionDueAt: e.target.value }));
                  }}
                  onBlur={(e) => setDueInvalid(isDateInputInvalid(e.target.validity))}
                />
              </FormField>
              <FormField
                label="Responsável"
                htmlFor="oe-owner"
                required
                error={ownerInvalid || undefined}
                helper={canReassign ? "Trocar o responsável pede o motivo e fica registrado na auditoria." : "Só quem tem a permissão de troca de responsável pode mudar este campo."}
              >
                <Select
                  id="oe-owner"
                  value={form.ownerUserId}
                  disabled={!canReassign}
                  onChange={(e) => { setOwnerInvalid(""); setForm((p) => ({ ...p, ownerUserId: e.target.value })); }}
                >
                  <option value="">Selecionar…</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </Select>
              </FormField>
              {ownerChanged(form, opportunity) ? (
                <FormField label="Motivo da troca de responsável" htmlFor="oe-owner-reason" error={ownerReasonError || undefined}>
                  <Input
                    id="oe-owner-reason"
                    value={form.ownerChangeReason}
                    error={Boolean(ownerReasonError)}
                    onChange={(e) => setForm((p) => ({ ...p, ownerChangeReason: e.target.value }))}
                  />
                </FormField>
              ) : null}
              <FormField label="Temperatura" htmlFor="oe-temp">
                <Select
                  id="oe-temp"
                  value={form.temperature}
                  onChange={(e) => setForm((p) => ({ ...p, temperature: e.target.value }))}
                >
                  <option value="">Sem temperatura definida</option>
                  <option value="COLD">Fria</option>
                  <option value="WARM">Morna</option>
                  <option value="HOT">Quente</option>
                </Select>
              </FormField>
              <FormField label="Valor esperado (R$)" htmlFor="oe-value">
                <Input
                  id="oe-value"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.expectedValue}
                  onChange={(e) => setForm((p) => ({ ...p, expectedValue: e.target.value }))}
                />
              </FormField>
              <div className={styles.detailEditActions}>
                <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>Cancelar</Button>
                <Button size="sm" onClick={saveEditing} loading={saving} disabled={dueInvalid}>Salvar alterações</Button>
              </div>
            </div>
          ) : (
            <>
              {!isClosed ? (
                <div className={[styles.nextActionBox, overdue ? styles.overdue : ""].join(" ")}>
                  <p className={styles.nextActionLabel}>Próxima ação</p>
                  <p className={styles.nextActionText}>{opportunity.nextAction || "Sem próxima ação definida"}</p>
                  <p className={styles.nextActionDue}>
                    Prazo: {formatDateTime(opportunity.nextActionDueAt)}{overdue ? " · vencida" : ""}
                  </p>
                </div>
              ) : null}
              <div className={styles.detailEditActions}>
                <Button variant="secondary" size="sm" onClick={startEditing}>
                  <Icon name="pencil" size={14} /> Editar oportunidade
                </Button>
              </div>
            </>
          )}

          <OpportunityFinancingStatus opportunity={opportunity} />

          <div className={styles.detailSection}>
            <p className={styles.detailSectionTitle}>Linha do tempo</p>
            {loadingHistory ? (
              <Spinner size="sm" />
            ) : timeline.length === 0 ? (
              <EmptyState icon="clock" title="Sem eventos" description="Nenhum evento registrado nesta oportunidade." />
            ) : (
              <div className={styles.timeline}>
                {timeline.map((event) => (
                  <div className={styles.timelineRow} key={event.id}>
                    <span className={styles.timelineDot} />
                    <div className={styles.timelineBody}>
                      <span className={styles.timelineText}>{timelineEventLabel(event, stages)}</span>
                      <span className={styles.timelineTime}>{formatDateTime(event.occurredAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.detailSection}>
            <p className={styles.detailSectionTitle}>Tarefas</p>
            {loadingHistory ? (
              <Spinner size="sm" />
            ) : tasks.length === 0 ? (
              <EmptyState icon="clock" title="Sem tarefas" description="Nenhuma tarefa registrada nesta oportunidade." />
            ) : (
              <div className={styles.timeline}>
                {tasks.map((task) => (
                  <div className={styles.visitRow} key={task.id}>
                    <div>
                      <strong>{task.title}</strong>
                      <div className={styles.nextActionDue}>
                        {task.dueAt ? `Prazo: ${formatDateTime(task.dueAt)}` : "Sem prazo"}
                        {task.assignedToUserId ? ` · ${users.find((u) => u.id === task.assignedToUserId)?.name || "Sem responsável definido"}` : ""}
                      </div>
                    </div>
                    <div className={styles.detailHeader}>
                      <Badge tone="neutral">{TASK_PRIORITY_LABELS[task.priority] || task.priority}</Badge>
                      <Badge tone={TASK_STATUS_TONE[task.status] || "neutral"}>{TASK_STATUS_LABELS[task.status] || task.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className={styles.detailSection}>
              <p className={styles.detailSectionTitle}>Nova tarefa</p>
              {taskError ? <Alert tone="danger">{taskError}</Alert> : null}
              <FormField label="Título" htmlFor="task-title" required>
                <Input
                  id="task-title"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ex.: Enviar contrato para assinatura"
                />
              </FormField>
              <FormField
                label="Prazo"
                htmlFor="task-due"
                error={taskDueInvalid ? DATE_INPUT_ERROR_MESSAGE : undefined}
              >
                <Input
                  id="task-due"
                  type="datetime-local"
                  min="1900-01-01T00:00"
                  max="2100-12-31T23:59"
                  error={taskDueInvalid}
                  value={taskForm.dueAt}
                  onChange={(e) => {
                    setTaskDueInvalid(isDateInputInvalid(e.target.validity));
                    setTaskForm((p) => ({ ...p, dueAt: e.target.value }));
                  }}
                  onBlur={(e) => setTaskDueInvalid(isDateInputInvalid(e.target.validity))}
                />
              </FormField>
              <FormField label="Prioridade" htmlFor="task-priority">
                <Select
                  id="task-priority"
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>{TASK_PRIORITY_LABELS[p]}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Responsável" htmlFor="task-assignee">
                <Select
                  id="task-assignee"
                  value={taskForm.assignedToUserId}
                  onChange={(e) => setTaskForm((p) => ({ ...p, assignedToUserId: e.target.value }))}
                >
                  <option value="">Sem responsável</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </Select>
              </FormField>
              <div className={styles.detailEditActions}>
                <Button size="sm" onClick={handleCreateTask} loading={taskSaving}>
                  <Icon name="plus" size={14} /> Criar tarefa
                </Button>
              </div>
            </div>
          </div>

          <div className={styles.detailSection}>
            <p className={styles.detailSectionTitle}>Histórico de visitas</p>
            {loadingHistory ? (
              <Spinner size="sm" />
            ) : visits.length === 0 ? (
              <EmptyState icon="calendar" title="Sem visitas" description="Nenhuma visita registrada." />
            ) : (
              visits.map((visit) => (
                <div className={styles.visitRow} key={visit.id}>
                  <span>{formatDateTime(visit.scheduledAt)}</span>
                  <Badge tone={VISIT_TONE[visit.status] || "neutral"}>{visit.status}</Badge>
                </div>
              ))
            )}
          </div>

          <div className={styles.detailSection}>
            <p className={styles.detailSectionTitle}>Histórico de mensagens</p>
            <div className={styles.thread}>
              {loadingHistory ? (
                <Spinner size="sm" />
              ) : messages.length === 0 ? (
                <EmptyState icon="mail" title="Sem mensagens" description="Nenhuma mensagem registrada." />
              ) : (
                messages.map((msg) => (
                  <div className={styles.messageBubble} key={msg.id}>
                    <span className={styles.messageFrom}>
                      {msg.direction === "INBOUND" ? "Cliente" : "Equipe"}
                      <span className={styles.messageTime}>{formatDateTime(msg.createdAt)}</span>
                    </span>
                    <p className={styles.messageText}>{msg.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      ) : null}
    </Modal>
  );
}

function ReasonPromptModal({ prompt, stages, reasonOptions, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setReason("");
    setError("");
    setSubmitting(false);
  }, [prompt]);

  if (!prompt) return null;
  const options = reasonOptions[prompt.stageKey] || [];
  const stageLabel = stages.find((s) => s.key === prompt.stageKey)?.label || prompt.stageKey;

  async function handleConfirm() {
    if (!reason) {
      setError("Selecione o motivo antes de confirmar.");
      return;
    }
    setSubmitting(true);
    await onConfirm(reason);
    setSubmitting(false);
  }

  return (
    <Modal
      open={Boolean(prompt)}
      onClose={onClose}
      title={`Motivo — ${stageLabel}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleConfirm} loading={submitting}>Confirmar</Button>
        </>
      }
    >
      <FormField label="Motivo" htmlFor="reason-select" required error={error}>
        <Select id="reason-select" value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }}>
          <option value="">Selecionar…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </FormField>
      <p className={styles.nextActionDue}>
        Mover para “{stageLabel}” exige um motivo estruturado (usado nos relatórios de motivos mais comuns).
      </p>
    </Modal>
  );
}

function CreateOpportunityModal({ open, onClose, onCreate, stages, initialStageKey, properties, users, reasonOptions: optionsByStage }) {
  const [personName, setPersonName] = useState("");
  const [personId, setPersonId] = useState(null);
  const [stageKey, setStageKey] = useState(initialStageKey || stages[0]?.key || "");
  const [propertyId, setPropertyId] = useState(properties[0]?.id || "");
  // FIX (padrão do seletor de responsável): nenhum usuário vem pré-selecionado por padrão.
  const [ownerUserId, setOwnerUserId] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionDueAt, setNextActionDueAt] = useState("");
  const [nextActionDueAtInvalid, setNextActionDueAtInvalid] = useState(false);
  const [outcomeReason, setOutcomeReason] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setStageKey(initialStageKey || stages[0]?.key || "");
      setPropertyId(properties[0]?.id || "");
      setOwnerUserId("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStageKey]);

  // FIX: o motivo escolhido não vale mais quando o usuário troca de etapa (as opções são
  // diferentes por desfecho — WON_REASONS != LOST_REASONS).
  useEffect(() => {
    setOutcomeReason("");
  }, [stageKey]);

  function reset() {
    setPersonName("");
    setPersonId(null);
    setStageKey(initialStageKey || stages[0]?.key || "");
    setPropertyId(properties[0]?.id || "");
    setOwnerUserId("");
    setLeadSource("");
    setNextAction("");
    setNextActionDueAt("");
    setNextActionDueAtInvalid(false);
    setOutcomeReason("");
    setErrors({});
    setSubmitting(false);
  }

  function handleClose() {
    reset();
    onClose();
  }

  const reasonField = OUTCOME_REASON_FIELD[stageKey];
  const reasonOptions = optionsByStage[stageKey] || [];

  async function handleSubmit() {
    const nextErrors = {};
    if (!personId) nextErrors.personName = "Selecione o contato (cliente/lead).";
    if (ownerError(ownerUserId)) nextErrors.ownerUserId = ownerError(ownerUserId);
    if (leadSourceError(leadSource)) nextErrors.leadSource = leadSourceError(leadSource);
    if (!CLOSED_STAGES.includes(stageKey)) {
      if (!nextAction.trim()) nextErrors.nextAction = "Toda oportunidade ativa precisa de uma próxima ação.";
      if (!nextActionDueAt) nextErrors.nextActionDueAt = "Informe o prazo da próxima ação.";
      else if (nextActionDueAtInvalid) nextErrors.nextActionDueAt = DATE_INPUT_ERROR_MESSAGE;
    } else if (reasonField && !outcomeReason) {
      // FIX: criar já direto como "ganho"/"perdido" exige motivo estruturado
      // (OPPORTUNITY_OUTCOME_REASON_REQUIRED na API) — sem esse campo a criação sempre voltava
      // 422 e o modal resetava o formulário inteiro, perdendo tudo que o usuário tinha digitado.
      nextErrors.outcomeReason = "Selecione o motivo.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const ok = await onCreate({
      stage: stageKey,
      personId,
      propertyId: propertyId || undefined,
      ownerUserId,
      leadSource,
      nextAction: nextAction.trim(),
      nextActionDueAt: dateTimeLocalInputToIso(nextActionDueAt),
      ...(reasonField && outcomeReason ? { [reasonField]: outcomeReason } : {}),
    });
    // FIX: só limpa o formulário quando a criação realmente deu certo — antes o reset()
    // rodava sempre, mesmo com erro 422/400, e o usuário perdia contato/etapa/dados digitados.
    if (ok) reset();
    else setSubmitting(false);
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nova oportunidade"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>Cancelar</Button>
          <Button onClick={handleSubmit} loading={submitting}>Criar oportunidade</Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <div className={styles.span2}>
          <FormField label="Contato (cliente/lead)" htmlFor="o-person" required error={errors.personName}>
            <PersonPicker
              id="o-person"
              value={personName}
              personId={personId}
              placeholder="Buscar contato pelo nome..."
              onSelect={({ name, personId: pid }) => {
                setPersonName(name);
                setPersonId(pid);
              }}
            />
          </FormField>
        </div>
        <FormField label="Etapa" htmlFor="o-stage">
          <Select id="o-stage" value={stageKey} onChange={(e) => setStageKey(e.target.value)}>
            {stages.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Imóvel de interesse" htmlFor="o-property">
          <Select id="o-property" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Vendedor responsável" htmlFor="o-rep" required error={errors.ownerUserId}>
          <Select id="o-rep" value={ownerUserId} onChange={(e) => setOwnerUserId(e.target.value)}>
            <option value="">Selecionar…</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Origem do lead" htmlFor="o-lead-source" required error={errors.leadSource} helper="Por onde o cliente chegou. Não muda depois.">
          <Select id="o-lead-source" value={leadSource} onChange={(e) => setLeadSource(e.target.value)}>
            <option value="">Selecionar…</option>
            {LEAD_SOURCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </FormField>
        <FormField
          label="Próxima ação"
          htmlFor="o-next-action"
          required={!CLOSED_STAGES.includes(stageKey)}
          error={errors.nextAction}
          helper={CLOSED_STAGES.includes(stageKey) ? "Opcional para etapas fechadas (Ganho/Perdido)." : "Obrigatória: toda oportunidade ativa precisa de uma próxima ação definida."}
        >
          <Input id="o-next-action" value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Ex.: Ligar para qualificar interesse" />
        </FormField>
        <FormField label="Prazo da próxima ação" htmlFor="o-next-due" required={!CLOSED_STAGES.includes(stageKey)} error={errors.nextActionDueAt}>
          <Input
            id="o-next-due"
            type="datetime-local"
            min="1900-01-01T00:00"
            max="2100-12-31T23:59"
            error={nextActionDueAtInvalid}
            value={nextActionDueAt}
            onChange={(e) => {
              setNextActionDueAtInvalid(isDateInputInvalid(e.target.validity));
              setNextActionDueAt(e.target.value);
            }}
            onBlur={(e) => setNextActionDueAtInvalid(isDateInputInvalid(e.target.validity))}
          />
        </FormField>
        {reasonField ? (
          <div className={styles.span2}>
            <FormField
              label={stageKey === "ganho" ? "Motivo do ganho" : "Motivo da perda"}
              htmlFor="o-outcome-reason"
              required
              error={errors.outcomeReason}
              helper="Obrigatório: toda oportunidade fechada precisa de um motivo estruturado."
            >
              <Select id="o-outcome-reason" value={outcomeReason} onChange={(e) => setOutcomeReason(e.target.value)}>
                <option value="">Selecionar…</option>
                {reasonOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
