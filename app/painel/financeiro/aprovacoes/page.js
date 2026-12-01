"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import Select from "@/components/atoms/Select/Select";
import StatTile from "@/components/molecules/StatTile/StatTile";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import FinanceNavMenu from "@/components/molecules/FinanceNavMenu/FinanceNavMenu";
import Pagination from "@/components/molecules/Pagination/Pagination";
import MfaVerifyModal from "@/components/organisms/MfaVerifyModal/MfaVerifyModal";
import useConfirm from "@/components/organisms/ConfirmDialog/useConfirm";
import {
  APPROVAL_STATUS_LABELS,
  APPROVAL_STATUS_TONE,
  RISK_LEVEL_LABELS,
  RISK_LEVEL_TONE,
} from "@/lib/mock/finance";
import { listApprovalRequests, decideApprovalStep } from "@/lib/api/finance";
import { apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { entityTypeLabel, approvalRequestLabel } from "@/lib/finance/labels";
import { formatDate } from "@/lib/format";
import { requiredApprovalsOf, riskSourceLabel } from "@/lib/finance/paymentIntents";
import { dedicatedFlowOf } from "@/lib/finance/approvalFlows";
import { financeAuthErrorMessage } from "@/lib/finance/authorizationErrors";
import ReversalCasesCard from "./ReversalCasesCard";
import styles from "./page.module.css";

import { lookupFallback } from "@/lib/asyncState/lookup";
// STALE = a decisão foi tomada sobre uma versão do lançamento que depois foi alterada: a aprovação
// deixa de valer e é preciso pedir outra.
const STATUS_LABELS = { ...APPROVAL_STATUS_LABELS, STALE: "Invalidada" };
const STATUS_TONE = { ...APPROVAL_STATUS_TONE, STALE: "warning" };

const ENTITY_ICON = {
  BankAccount: "money",
  FinancialEntry: "document",
  Commission: "chart",
  CommissionInstallment: "chart",
  OwnerRepass: "layers",
  PaymentIntent: "money",
  LedgerReversal: "refreshCcw",
  PeriodReopen: "calendar",
};

// Risco cujo doc de negócio exige step-up MFA antes da decisão (Caderno §3.3/3.4) — mesmo
// critério aplicado no backend (approvals.service.decideApprovalStep).
const MFA_REQUIRED_RISK_LEVELS = ["HIGH", "CRITICAL"];

function userName(users, id) {
  return users.find((u) => u.id === id)?.name || "Usuário não identificado";
}

export default function AprovacoesPage() {
  const currentUser = getCurrentUser();
  const [approvalRequests, setApprovalRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [notice, setNotice] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);
  const [busyId, setBusyId] = useState(null);
  const { confirm, ConfirmDialog } = useConfirm();
  const [pendingDecision, setPendingDecision] = useState(null); // { request, decision }

  // M9-D940: carregando, erro, sem acesso e sem conexão vêm do padrão único; as decisões atualizam a lista local.
  // Os nomes dos usuários só enriquecem a lista: se falharem, a falha é registrada (lookupFallback) e as aprovações continuam aparecendo.
  const approvalsQuery = useAsyncState(async () => {
    const [ar, us] = await Promise.all([listApprovalRequests(), apiFetch("/users").catch(lookupFallback("os usuários"))]);
    return { requests: ar || [], users: us || [] };
  }, { key: "aprovacoes", isEmpty: () => false });
  useEffect(() => {
    if (!approvalsQuery.data) return;
    setApprovalRequests(approvalsQuery.data.requests);
    setUsers(approvalsQuery.data.users);
  }, [approvalsQuery.data]);

  function showNotice(tone, title, message) {
    setNotice({ tone, title, message });
    window.clearTimeout(showNotice._t);
    showNotice._t = window.setTimeout(() => setNotice(null), 6000);
  }

  async function runDecide(request, decision) {
    setBusyId(request.id);
    try {
      const result = await decideApprovalStep(request.id, { decision });
      const updated = result.approvalRequest || result;
      setApprovalRequests((prev) => prev.map((r) => (r.id === request.id ? updated : r)));
      if (decision === "REJECTED") showNotice("info", "Solicitação rejeitada", approvalRequestLabel(request));
      else showNotice("success", updated.status === "APPROVED" ? "Aprovado" : "Aprovação registrada", approvalRequestLabel(request));
    } catch (err) {
      showNotice("danger", "Não foi possível decidir", financeAuthErrorMessage(err, "Tente novamente."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecide(request, decision) {
    // Trava de maker-checker aplicada no front por UX imediata — a API também recusa
    // (FINANCE_APPROVAL_SELF_APPROVAL_FORBIDDEN) então o erro real sempre vem dela.
    if (request.requestedByUserId === currentUser?.id) {
      showNotice("danger", "Auto-aprovação bloqueada", "Você não pode aprovar/rejeitar uma solicitação que você mesmo criou (segregação de funções).");
      return;
    }
    const isApprove = decision === "APPROVED";
    const ok = await confirm({
      title: isApprove ? "Aprovar esta solicitação?" : "Rejeitar esta solicitação?",
      message: `${approvalRequestLabel(request)} será ${isApprove ? "aprovada" : "rejeitada"}. Esta decisão fica registrada e não pode ser desfeita pelo mesmo fluxo.`,
      confirmLabel: isApprove ? "Aprovar" : "Rejeitar",
      tone: isApprove ? "primary" : "danger",
    });
    if (!ok) return;

    // Step-up MFA obrigatório para decisões de risco HIGH/CRITICAL (Caderno §3.3/3.4) — pede
    // o código antes de chamar a API; a API também recusa sem step-up recente (fail closed),
    // este modal é só UX para não deixar o usuário descobrir isso depois de tentar decidir.
    if (MFA_REQUIRED_RISK_LEVELS.includes(request.riskLevel)) {
      setPendingDecision({ request, decision });
      return;
    }
    await runDecide(request, decision);
  }

  const filtered = useMemo(() => {
    return approvalRequests.filter((r) => {
      if (query && !approvalRequestLabel(r).toLowerCase().includes(query.toLowerCase())) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      return true;
    });
  }, [approvalRequests, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const pendingApprovals = useMemo(() => approvalRequests.filter((r) => r.status === "PENDING"), [approvalRequests]);
  const approvedCount = approvalRequests.filter((r) => r.status === "APPROVED").length;
  const rejectedCount = approvalRequests.filter((r) => r.status === "REJECTED").length;
  const staleCount = approvalRequests.filter((r) => r.status === "STALE").length;
  const highRiskPending = pendingApprovals.filter((r) => r.riskLevel === "HIGH" || r.riskLevel === "CRITICAL").length;

  const byRisk = useMemo(() => {
    const counts = {};
    approvalRequests.forEach((r) => { counts[r.riskLevel] = (counts[r.riskLevel] || 0) + 1; });
    return Object.entries(counts).map(([risk, value]) => ({ label: RISK_LEVEL_LABELS[risk] || risk, value }));
  }, [approvalRequests]);

  const byStatus = useMemo(() => {
    const counts = {};
    approvalRequests.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    return Object.entries(counts).map(([status, value]) => ({
      label: STATUS_LABELS[status] || "Situação não reconhecida",
      value,
      color: status === "APPROVED" ? "var(--color-success)" : status === "REJECTED" ? "var(--color-danger)" : "var(--color-warning)",
    }));
  }, [approvalRequests]);

  return (
    <AppShell title="Aprovações" backHref="/painel/financeiro">
      {notice ? (
        <div style={{ position: "fixed", top: "var(--space-4)", left: "50%", transform: "translateX(-50%)", zIndex: 200, width: "min(560px, calc(100vw - 2 * var(--space-4)))" }}>
          <Alert tone={notice.tone} title={notice.title}>{notice.message}</Alert>
        </div>
      ) : null}

      <AsyncState result={approvalsQuery} lockStale loadingLabel="Carregando aprovações...">
        <>
          <div className={styles.grid}>
            <StatTile label="Pendentes" value={pendingApprovals.length} tone={pendingApprovals.length > 0 ? "warning" : "success"} icon="shield" />
            <StatTile label="Alto risco pendente" value={highRiskPending} tone={highRiskPending > 0 ? "danger" : "success"} icon="shield" />
            <StatTile label="Aprovadas" value={approvedCount} tone="success" icon="check" />
            <StatTile label="Rejeitadas" value={rejectedCount} tone={rejectedCount > 0 ? "danger" : "neutral"} icon="document" />
            <StatTile label="Invalidadas" value={staleCount} tone={staleCount > 0 ? "warning" : "neutral"} icon="shield" />
          </div>

          <ReversalCasesCard currentUserId={currentUser?.id} userName={(id) => userName(users, id)} onNotice={showNotice} onDecided={approvalsQuery.reload} />

          <div className={styles.layout}>
            <Card title="Aprovações" subtitle="Quem solicita não pode aprovar a própria solicitação" className={styles.listCard}>
              <div className={styles.toolbar}>
                <SearchInput placeholder="Buscar solicitação..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
                <Select className={styles.filter} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                  <option value="">Todos os status</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </Select>
              </div>

              {filtered.length === 0 ? (
                <EmptyState compact variant="search" title="Nenhuma solicitação encontrada." />
              ) : (
                <ul className={styles.list}>
                  {pageItems.map((r) => {
                    // O nº de aprovações é o que a API gravou no pedido (regra ou faixas de valor), não uma tabela fixa da tela.
                    const required = requiredApprovalsOf(r);
                    const flow = dedicatedFlowOf(r);
                    const isRequester = r.requestedByUserId === currentUser?.id;
                    return (
                      <li key={r.id} className={styles.approvalRow}>
                        <span className={styles.entityIconSlot}>
                          <Icon name={ENTITY_ICON[r.relatedEntityType] || "document"} size={16} />
                        </span>
                        <div className={styles.listRowInfo}>
                          <span className={styles.listRowTitle}>{approvalRequestLabel(r)}</span>
                          <span className={styles.listRowSubtitle}>
                            {entityTypeLabel(r.relatedEntityType)} · Solicitado em {formatDate(r.createdAt || r.created_at)} · exige {required}{" "}
                            {required === 1 ? "aprovação" : "aprovações"}{r.riskSource ? ` · risco por: ${riskSourceLabel(r.riskSource)}` : ""}
                          </span>
                          {flow && r.status === "PENDING" ? <span className={styles.listRowSubtitle}>{flow.note}</span> : null}
                          {r.status === "STALE" ? (
                            <span className={styles.listRowSubtitle}>
                              Invalidada: o que foi pedido mudou depois do pedido (ou foi cancelado). Peça uma nova aprovação sobre a versão atual.
                            </span>
                          ) : null}
                        </div>
                        <div className={styles.requesterCell}>
                          <Avatar name={userName(users, r.requestedByUserId)} size="sm" />
                          <span className={styles.requesterName}>{userName(users, r.requestedByUserId)}</span>
                        </div>
                        <div className={styles.approvalRight}>
                          <Badge tone={RISK_LEVEL_TONE[r.riskLevel]}>Risco {RISK_LEVEL_LABELS[r.riskLevel]}</Badge>
                          <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABELS[r.status] || "Situação não reconhecida"}</Badge>
                          {r.status === "PENDING" && flow ? (
                            <Link href={flow.href}>{flow.action}</Link>
                          ) : r.status === "PENDING" ? (
                            isRequester ? (
                              <span className={styles.selfBlockNote}>Você solicitou — não pode decidir</span>
                            ) : (
                              <>
                                <Button requires="finance:approve" size="sm" onClick={() => handleDecide(r, "APPROVED")} loading={busyId === r.id}>Aprovar</Button>
                                <Button requires="finance:approve" size="sm" variant="secondary" onClick={() => handleDecide(r, "REJECTED")} loading={busyId === r.id}>Rejeitar</Button>
                              </>
                            )
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className={styles.paginationRow}>
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onChange={setPage}
                  pageSize={pageSize}
                  pageSizeOptions={[5, 10, 15, 20, 25]}
                  onPageSizeChange={setPageSize}
                />
              </div>
            </Card>

            <div className={styles.sidebar}>
              <Card title="Por nível de risco" subtitle="Troque o tipo de gráfico">
                <SwitchableChart items={byRisk} defaultType="column" />
              </Card>
              <Card title="Por status" subtitle="Troque o tipo de gráfico">
                <SwitchableChart items={byStatus} defaultType="donut" />
              </Card>
            </div>
          </div>
        </>
      </AsyncState>

      <MfaVerifyModal
        open={Boolean(pendingDecision)}
        onClose={() => setPendingDecision(null)}
        actionLabel={pendingDecision?.decision === "REJECTED" ? "rejeitar esta solicitação de alto risco" : "aprovar esta solicitação de alto risco"}
        onVerified={async () => {
          const { request, decision } = pendingDecision;
          setPendingDecision(null);
          await runDecide(request, decision);
        }}
      />

      <StickyActionBar>
        <FinanceNavMenu />
      </StickyActionBar>

      <ConfirmDialog />
    </AppShell>
  );
}
