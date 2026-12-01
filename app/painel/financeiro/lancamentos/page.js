"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Table from "@/components/organisms/Table/Table";
import Badge from "@/components/atoms/Badge/Badge";
import Button from "@/components/atoms/Button/Button";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import Select from "@/components/atoms/Select/Select";
import StatTile from "@/components/molecules/StatTile/StatTile";
import ColumnChart from "@/components/molecules/ColumnChart/ColumnChart";
import PieChart from "@/components/molecules/PieChart/PieChart";
import Icon from "@/components/atoms/Icon/Icon";
import Alert from "@/components/molecules/Alert/Alert";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import FinanceNavMenu from "@/components/molecules/FinanceNavMenu/FinanceNavMenu";
import Pagination from "@/components/molecules/Pagination/Pagination";
import RowActions from "@/components/molecules/RowActions/RowActions";
import NatureBadge from "@/components/molecules/NatureBadge/NatureBadge";
import BankLogo from "@/components/atoms/BankLogo/BankLogo";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Modal from "@/components/organisms/Modal/Modal";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import {
  ENTRY_NATURE_LABELS,
  ENTRY_STATUS_LABELS,
  ENTRY_STATUS_TONE,
  isEntryOverdue,
} from "@/lib/mock/finance";
import {
  listFinancialEntriesPage,
  getFinancialEntriesSummary,
  listBankAccounts,
  listCostCenters,
  listResultCenters,
  listClassificationPendings,
} from "@/lib/api/finance";
import ClassifyPendingModal from "./ClassifyPendingModal";
import FormField from "@/components/molecules/FormField/FormField";
import Input from "@/components/atoms/Input/Input";
import ExportRequestModal from "@/components/organisms/ExportRequestModal/ExportRequestModal";
import { exportDoneNotice } from "@/lib/api/dlpExports";
import { getPeopleNames } from "@/lib/api/people";
import { bankAccountLabel } from "@/lib/finance/labels";
import { formatBRL, formatBRLCompact, formatDate, humanizeText } from "@/lib/format";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { lookupFallback } from "@/lib/asyncState/lookup";
import styles from "./page.module.css";

export default function LancamentosPage() {
  const router = useRouter();
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [natureFilter, setNatureFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // PERF: busca no servidor com debounce — não refaz a consulta a cada tecla.
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQuery(query.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  // M9-D940: carregando, erro, sem acesso e sem conexão vêm do padrão único de estados.
  // PERF: a carga principal é só apoio (contas, centros) + agregados. Os lançamentos vêm paginados
  // do servidor (pageQuery) e os agregados do /summary — nunca os ~20 mil de uma vez.
  const supportQuery = useAsyncState(async () => {
    const [ba, cc, rc] = await Promise.all([
      listBankAccounts().catch(lookupFallback("as contas bancárias")),
      listCostCenters().catch(lookupFallback("os centros de custo")),
      listResultCenters().catch(lookupFallback("os centros de resultado")),
    ]);
    // Nomes só dos donos das contas bancárias (poucos), não a base de pessoas inteira. É apoio:
    // se as pessoas forem negadas/falharem, a tela não quebra e o motivo aparece em <LookupProblems/>.
    const ownerIds = (ba || []).map((a) => a.ownerPersonId).filter(Boolean);
    const peopleNames = await getPeopleNames(ownerIds).catch(lookupFallback("as pessoas", {}));
    return { bankAccounts: ba || [], costCenters: cc || [], resultCenters: rc || [], peopleNames };
  }, { key: "lancamentos:apoio", isEmpty: () => false });
  const bankAccounts = useMemo(() => supportQuery.data?.bankAccounts || [], [supportQuery.data]);
  const costCenters = useMemo(() => supportQuery.data?.costCenters || [], [supportQuery.data]);
  const resultCenters = useMemo(() => supportQuery.data?.resultCenters || [], [supportQuery.data]);
  const peopleNames = useMemo(() => supportQuery.data?.peopleNames || {}, [supportQuery.data]);

  const summaryQuery = useAsyncState(getFinancialEntriesSummary, { key: "lancamentos:resumo", isEmpty: () => false });
  const summary = summaryQuery.data || { totalPayable: 0, totalReceivable: 0, overdueCount: 0, settledCount: 0, byStatus: [], byCostCenter: [] };

  // Lista paginada no servidor — a carga principal da tela (F13).
  const pageQuery = useAsyncState(
    () => listFinancialEntriesPage({ page, pageSize, search: debouncedQuery, nature: natureFilter, status: statusFilter }),
    { key: "lancamentos:lista", deps: [page, pageSize, debouncedQuery, natureFilter, statusFilter], isEmpty: () => false }
  );
  const pageItems = useMemo(() => pageQuery.data?.items || [], [pageQuery.data]);
  const total = pageQuery.data?.total || 0;

  // Vencidas: lista limitada (o total vem do resumo) — não baixa as milhares de vencidas.
  const overdueQuery = useAsyncState(
    () => listFinancialEntriesPage({ overdue: true, pageSize: 8, page: 1 }),
    { key: "lancamentos:vencidas", isEmpty: () => false }
  );
  const overdueEntries = useMemo(() => overdueQuery.data?.items || [], [overdueQuery.data]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  // Exportação dos lançamentos de uma competência pelo POST /exports (M9-D822): formato, finalidade, justificativa, verificação em duas etapas e prazo de validade.
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMonth, setExportMonth] = useState("");
  const [exportNotice, setExportNotice] = useState(null);
  // GAP REAL CORRIGIDO (ciclo de verificação adicional, Marco 4, 12/10/2026): fila de
  // pendências de classificação (M4-contrato §10) existia inteira no backend, sem tela —
  // nenhum humano via nem resolvia um excedente aguardando classificação final.
  // A fila de pendências é apoio: se falhar, a falha é registrada (lookupFallback) e avisada, nunca vira "sem pendências" em silêncio.
  const pendingsQuery = useAsyncState(() => listClassificationPendings({ status: "PENDING" }).catch(lookupFallback("as pendências de classificação")), { key: "lancamentos:pendencias", isEmpty: () => false });
  const pendings = useMemo(() => pendingsQuery.data || [], [pendingsQuery.data]);
  // Classificação (modal em ClassifyPendingModal.js): despesa com centro de custo e vencimento, receita com centro de resultado (DI-BI2-6).
  const [resolveTarget, setResolveTarget] = useState(null);
  const reloadPendings = pendingsQuery.reload;

  function bankAccountOf(id) {
    return bankAccounts.find((a) => a.id === id) || null;
  }

  function ownerNameOf(account) {
    if (!account?.ownerPersonId) return null;
    return peopleNames[account.ownerPersonId] || null;
  }

  // Não há endpoint de exclusão de lançamento na API (ledger imutável — FIN-003/FIN-010);
  // "excluir" aqui só remove da lista local exibida, sem chamar a API.
  function handleDelete() {
    setActionError("Não é possível excluir um lançamento — o ledger é imutável (use estornar no detalhe).");
    setDeleteTarget(null);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function resetPage() {
    setPage(1);
  }

  // PERF: cartões e gráficos vêm do /summary (agregados no banco), não da lista carregada.
  const totalPayable = summary.totalPayable;
  const totalReceivable = summary.totalReceivable;
  const overdueCount = summary.overdueCount;
  const settledCount = summary.settledCount;

  const byStatus = useMemo(() => {
    return (summary.byStatus || []).map(({ status, value }) => ({
      label: ENTRY_STATUS_LABELS[status] || status, value, displayValue: formatBRLCompact(value), title: formatBRL(value),
    }));
  }, [summary.byStatus]);

  const byCostCenter = useMemo(() => {
    return (summary.byCostCenter || []).map(({ costCenterId, value }) => {
      const cc = costCenters.find((c) => c.id === costCenterId);
      return { label: cc ? cc.name : "Sem centro", value, displayValue: formatBRLCompact(value), title: formatBRL(value) };
    });
  }, [summary.byCostCenter, costCenters]);

  const columns = [
    {
      key: "description",
      label: "Lançamento",
      width: "32%",
      render: (row) => {
        const account = bankAccountOf(row.bankAccountId);
        const ownerName = ownerNameOf(account);
        return (
          <div className={styles.descCell}>
            <span className={styles.iconStack}>
              <BankLogo bankCode={account?.bankCode} size={30} square />
            </span>
            {ownerName ? <Avatar name={ownerName} size="sm" className={styles.ownerAvatar} /> : null}
            <div className={styles.nameCell}>
              <span className={styles.nameMain} title={humanizeText(row.description)}>{humanizeText(row.description)}</span>
              <span className={styles.nameSub}>{bankAccountLabel(account, ownerName)}</span>
            </div>
          </div>
        );
      },
    },
    { key: "nature", label: "Natureza", width: "14%", render: (row) => <NatureBadge nature={row.nature} /> },
    { key: "amount", label: "Valor", width: "11%", render: (row) => formatBRL(row.amount) },
    { key: "dueAt", label: "Vencimento", width: "13%", render: (row) => (row.dueAt ? formatDate(row.dueAt) : "Sem vencimento") },
    {
      key: "status",
      label: "Status",
      width: "18%",
      render: (row) => (
        <div className={styles.statusCell}>
          <Badge tone={ENTRY_STATUS_TONE[row.status]}>{ENTRY_STATUS_LABELS[row.status]}</Badge>
          {isEntryOverdue(row) ? <Badge tone="danger">Vencida</Badge> : null}
        </div>
      ),
    },
    {
      key: "actions",
      label: "Ações",
      width: "12%",
      render: (row) => (
        <RowActions
          onView={() => router.push(`/painel/financeiro/lancamentos/${row.id}`)}
          onEdit={() => router.push(`/painel/financeiro/lancamentos/${row.id}`)}
          onDelete={() => setDeleteTarget(row)}
          editRequires="finance:update"
          deleteRequires="finance:update"
        />
      ),
    },
  ];

  return (
    <AppShell title="Lançamentos" backHref="/painel/financeiro">
      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
      {exportNotice ? <Alert tone={exportNotice.tone}>{exportNotice.text}</Alert> : null}

      {pendings.length > 0 ? (
        <Card
          title="Pendências de classificação"
          subtitle="Excedentes que precisam de um humano decidir a classificação final — nunca automático."
        >
          <ul className={styles.list}>
            {pendings.map((p) => (
              <li key={p.id} className={styles.listRow}>
                <div className={styles.listRowInfo}>
                  <span className={styles.listRowTitle}>
                    Valor recebido a mais: {formatBRL(p.amount)}
                  </span>
                  <span className={styles.listRowSubtitle}>
                    {p.parentEntryId ? (
                      <>
                        Origem:{" "}
                        <a href={`/painel/financeiro/lancamentos/${p.parentEntryId}`} onClick={(ev) => { ev.preventDefault(); router.push(`/painel/financeiro/lancamentos/${p.parentEntryId}`); }}>
                          {humanizeText(p.parentEntry?.description) || "lançamento de origem"}
                          {p.parentEntry?.amount != null ? ` (${formatBRL(p.parentEntry.amount)})` : ""}
                        </a>
                        {" · "}
                      </>
                    ) : null}
                    aberta em {formatDate(p.createdAt || p.created_at)}
                  </span>
                </div>
                <Button requires="finance:update" size="sm" onClick={() => setResolveTarget(p)}>
                  Classificar
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <AsyncState result={pageQuery} loadingLabel="Carregando lançamentos...">
        <>
          <div className={styles.grid}>
            <StatTile label="A pagar (pendente)" value={formatBRL(totalPayable)} tone="warning" icon="document" />
            <StatTile label="A receber (pendente)" value={formatBRL(totalReceivable)} tone="info" icon="money" />
            <StatTile label="Vencidas" value={overdueCount} tone={overdueCount > 0 ? "danger" : "success"} icon="calendar" />
            <StatTile label="Liquidadas" value={settledCount} tone="success" icon="check" />
          </div>

          <div className={styles.layout}>
            <Card
              title="Contas a pagar e receber"
              subtitle="Ledger — cada correção gera um lançamento de estorno, nunca edita o original (imutabilidade)"
              className={styles.tableCard}
            >
              <div className={styles.toolbar}>
                <SearchInput
                  placeholder="Buscar por descrição..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <Select className={styles.filter} value={natureFilter} onChange={(e) => { setNatureFilter(e.target.value); resetPage(); }}>
                  <option value="">Todas as naturezas</option>
                  {Object.entries(ENTRY_NATURE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </Select>
                <Select className={styles.filter} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
                  <option value="">Todos os status</option>
                  {Object.entries(ENTRY_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </Select>
              </div>
              <Table columns={columns} rows={pageItems} emptyMessage="Nenhum lançamento encontrado." />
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
              <Card title="Por status" subtitle="Distribuição em colunas">
                <ColumnChart items={byStatus} />
              </Card>
              <Card title="Por centro de custo" subtitle="Distribuição em pizza">
                <PieChart items={byCostCenter} donut={false} />
              </Card>
              <Card title="Vencidas" subtitle={`${overdueCount} lançamento(s) com vencimento no passado`}>
                {overdueEntries.length === 0 ? (
                  <EmptyState compact variant="done" title="Nenhuma conta vencida." />
                ) : (
                  <ul className={styles.sideList}>
                    {overdueEntries.map((e) => (
                      <li key={e.id} className={styles.sideListRow}>
                        <Icon name="document" size={14} />
                        <span className={styles.sideListLabel}>{humanizeText(e.description)}</span>
                        <strong className={styles.sideListValue}>{formatBRL(e.amount)}</strong>
                      </li>
                    ))}
                    {overdueCount > overdueEntries.length ? (
                      <li className={styles.sideListRow}>
                        <span className={styles.sideListLabel}>e mais {overdueCount - overdueEntries.length} vencida(s)…</span>
                      </li>
                    ) : null}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      </AsyncState>

      <StickyActionBar>
        <FinanceNavMenu />
        <Button variant="secondary" onClick={() => { setExportNotice(null); setExportOpen(true); }}>
          <Icon name="document" size={18} /> Exportar lançamentos
        </Button>
        <Button requires="finance:create" href="/painel/financeiro/lancamentos/novo">
          <Icon name="document" size={18} /> Novo lançamento
        </Button>
      </StickyActionBar>

      <ExportRequestModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Exportar lançamentos"
        resourceType="finance.entries"
        filter={exportMonth ? { competenceMonth: exportMonth } : {}}
        onDone={(result) => {
          setExportNotice(exportDoneNotice(result));
          setExportOpen(false);
        }}
      >
        <FormField label="Competência (mês)" htmlFor="exp-month" helper="Deixe em branco para exportar todas as competências, se couber no limite da classificação.">
          <Input id="exp-month" type="month" value={exportMonth} onChange={(e) => setExportMonth(e.target.value)} />
        </FormField>
      </ExportRequestModal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir lançamento"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete}>Excluir</Button>
          </>
        }
      >
        <p>Tem certeza que deseja excluir <strong>{humanizeText(deleteTarget?.description)}</strong>? Esta ação não pode ser desfeita.</p>
      </Modal>

      <ClassifyPendingModal
        target={resolveTarget}
        costCenters={costCenters}
        resultCenters={resultCenters}
        onClose={() => setResolveTarget(null)}
        onResolved={() => { setResolveTarget(null); reloadPendings(); }}
      />
    </AppShell>
  );
}
