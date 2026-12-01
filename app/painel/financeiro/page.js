"use client";

import { useMemo } from "react";
import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import StatTile from "@/components/molecules/StatTile/StatTile";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import SwitchableChart from "@/components/molecules/SwitchableChart/SwitchableChart";
import Button from "@/components/atoms/Button/Button";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import FinanceNavMenu from "@/components/molecules/FinanceNavMenu/FinanceNavMenu";
import {
  ENTRY_NATURE_LABELS,
  ENTRY_STATUS_LABELS,
  RISK_LEVEL_LABELS,
  RISK_LEVEL_TONE,
} from "@/lib/mock/finance";
import { getFinancialEntriesSummary, listFinancialEntriesPage, listBankAccounts, listApprovalRequests, listCommissions, listOwnerRepasses } from "@/lib/api/finance";
import { apiFetch } from "@/lib/api/client";
import { formatBRL, formatBRLCompact, formatDate, humanizeText } from "@/lib/format";
import { buildMonthlyChartData } from "@/lib/monthlyChartData";
import { bankAccountLabel, approvalRequestLabel } from "@/lib/finance/labels";
import styles from "./page.module.css";

export default function FinanceiroPage() {
  // M9-D940: carregando, erro, sem acesso e sem conexão vêm do padrão único de estados.
  const overviewQuery = useAsyncState(async () => {
    // PERF: agregados (cartões e gráficos) vêm do /summary; as contas vencidas vêm limitadas.
    // Nunca se baixa os ~20 mil lançamentos para o painel.
    const [summary, overdue, ba, ar, com, rep, us] = await Promise.all([
      getFinancialEntriesSummary(),
      listFinancialEntriesPage({ overdue: true, pageSize: 8, page: 1 }),
      listBankAccounts(),
      listApprovalRequests(),
      listCommissions(),
      listOwnerRepasses(),
      apiFetch("/users"),
    ]);
    return { summary, overdue: overdue.items || [], bankAccounts: ba || [], approvalRequests: ar || [], commissions: com || [], repasses: rep || [], users: us || [] };
  }, { key: "financeiro", isEmpty: () => false });
  const overview = overviewQuery.data;
  const summary = overview?.summary || { totalPayable: 0, totalReceivable: 0, overdueCount: 0, settledCount: 0, byStatus: [], byCostCenter: [], byNature: [], byBankAccount: [], byMonth: [] };
  const bankAccounts = useMemo(() => overview?.bankAccounts || [], [overview]);
  const approvalRequests = useMemo(() => overview?.approvalRequests || [], [overview]);
  const commissions = useMemo(() => overview?.commissions || [], [overview]);
  const repasses = useMemo(() => overview?.repasses || [], [overview]);
  const users = useMemo(() => overview?.users || [], [overview]);
  const overdueEntries = useMemo(() => overview?.overdue || [], [overview]);

  function userName(id) {
    return users.find((u) => u.id === id)?.name || "Usuário não identificado";
  }

  function bankAccountOf(id) {
    return bankAccounts.find((a) => a.id === id) || null;
  }

  const pendingApprovals = useMemo(() => approvalRequests.filter((r) => r.status === "PENDING"), [approvalRequests]);
  // PERF: agregados do /summary (somados no banco), não da lista carregada.
  const totalPayable = summary.totalPayable;
  const totalReceivable = summary.totalReceivable;
  const overdueCount = summary.overdueCount;
  const settledCount = summary.settledCount;

  const byNature = useMemo(() => (summary.byNature || []).map(({ nature, value }) => ({
    label: ENTRY_NATURE_LABELS[nature] || nature, value, displayValue: formatBRLCompact(value), title: formatBRL(value),
  })), [summary.byNature]);

  const byStatus = useMemo(() => (summary.byStatus || []).map(({ status, value }) => ({
    label: ENTRY_STATUS_LABELS[status] || status, value, displayValue: formatBRLCompact(value), title: formatBRL(value),
  })), [summary.byStatus]);

  const byBankAccount = useMemo(() => (summary.byBankAccount || []).map(({ bankAccountId, value }) => ({
    label: bankAccountLabel(bankAccountOf(bankAccountId)), value, displayValue: formatBRLCompact(value), title: formatBRL(value),
  })), [summary.byBankAccount, bankAccounts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reusa o janelamento de 12 meses: cada balde do servidor (ym = 'YYYY-MM') vira um "registro".
  const byMonth = useMemo(
    () =>
      buildMonthlyChartData((summary.byMonth || []).map((b) => ({ date: `${b.ym}-01T00:00:00`, value: b.value })), {
        getDate: (r) => r.date,
        getValue: (r) => Number(r.value),
        formatValue: formatBRL,
      }),
    [summary.byMonth]
  );
  const totalCommissions = commissions.reduce((s, c) => s + Number(c.totalAmount), 0);
  const totalRepasses = repasses.reduce((s, r) => s + Number(r.netAmount), 0);

  return (
    <AppShell title="Financeiro">
      <AsyncState result={overviewQuery} loadingLabel="Carregando painel financeiro...">
        <>
          <div className={styles.grid}>
            <StatTile label="A pagar (pendente)" value={formatBRL(totalPayable)} tone="warning" icon="document" />
            <StatTile label="A receber (pendente)" value={formatBRL(totalReceivable)} tone="info" icon="money" />
            <StatTile label="Contas vencidas" value={overdueCount} tone={overdueCount > 0 ? "danger" : "success"} icon="calendar" />
            <StatTile label="Aprovações pendentes" value={pendingApprovals.length} tone={pendingApprovals.length > 0 ? "warning" : "success"} icon="shield" />
            <StatTile label="Lançamentos liquidados" value={settledCount} tone="success" icon="check" />
            <StatTile label="Contas bancárias" value={bankAccounts.length} tone="neutral" icon="money" />
            <StatTile label="Comissões (total)" value={formatBRL(totalCommissions)} tone="info" icon="chart" />
            <StatTile label="Repasses (total)" value={formatBRL(totalRepasses)} tone="info" icon="layers" />
          </div>

          <Card title="Evolução mensal" subtitle="Volume total de lançamentos por mês (vencimento/liquidação) — troque o tipo de gráfico" className={styles.heroCard}>
            <SwitchableChart items={byMonth} defaultType="line" />
          </Card>

          <div className={styles.triGrid}>
            <Card title="Por natureza" subtitle="Troque o tipo de gráfico">
              <SwitchableChart items={byNature} defaultType="column" />
            </Card>
            <Card title="Por status" subtitle="Troque o tipo de gráfico">
              <SwitchableChart items={byStatus} defaultType="donut" />
            </Card>
            <Card title="Por conta bancária" subtitle="Troque o tipo de gráfico">
              <SwitchableChart items={byBankAccount} defaultType="pie" />
            </Card>
          </div>

          <div className={styles.mainGrid}>
            <Card title="Contas vencidas" subtitle="Lançamentos pendentes com vencimento no passado">
              {overdueEntries.length === 0 ? (
                <EmptyState compact variant="done" title="Nenhuma conta vencida — tudo em dia." />
              ) : (
                <ul className={styles.list}>
                  {overdueEntries.map((e) => (
                    <li key={e.id}>
                      <Link href={`/painel/financeiro/lancamentos/${e.id}`} className={styles.listRow}>
                        <span className={styles.listRowIcon}><Icon name="document" size={16} /></span>
                        <div className={styles.listRowInfo}>
                          <span className={styles.listRowTitle}>{humanizeText(e.description)}</span>
                          <span className={styles.listRowSubtitle}>Venceu em {formatDate(e.dueAt)}</span>
                        </div>
                        <span className={styles.listRowRight}>{formatBRL(e.amount)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card
              title="Aprovações pendentes"
              subtitle="Aguardando decisão de um segundo usuário"
              actions={<Link href="/painel/financeiro/aprovacoes" className={styles.cardLink}>Ver todas</Link>}
            >
              {pendingApprovals.length === 0 ? (
                <EmptyState compact variant="done" title="Nenhuma aprovação pendente." />
              ) : (
                <ul className={styles.list}>
                  {pendingApprovals.map((r) => (
                    <li key={r.id} className={styles.listRow}>
                      <span className={styles.listRowIcon}><Icon name="shield" size={16} /></span>
                      <div className={styles.listRowInfo}>
                        <span className={styles.listRowTitle}>{approvalRequestLabel(r)}</span>
                        <span className={styles.listRowSubtitle}>Risco {RISK_LEVEL_LABELS[r.riskLevel]} · {userName(r.requestedByUserId)}</span>
                      </div>
                      <Badge tone={RISK_LEVEL_TONE[r.riskLevel]}>{RISK_LEVEL_LABELS[r.riskLevel]}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      </AsyncState>

      <StickyActionBar>
        <FinanceNavMenu />
        <Button requires="finance:create" href="/painel/financeiro/lancamentos/novo">
          <Icon name="chart" size={18} /> Novo lançamento
        </Button>
      </StickyActionBar>
    </AppShell>
  );
}
