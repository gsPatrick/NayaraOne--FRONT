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
import Icon from "@/components/atoms/Icon/Icon";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import ContractsNavMenu from "@/components/molecules/ContractsNavMenu/ContractsNavMenu";
import Pagination from "@/components/molecules/Pagination/Pagination";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Modal from "@/components/organisms/Modal/Modal";
import { listPropertiesLean } from "@/lib/api/properties";
import { listContractsPage, getContractsSummary } from "@/lib/api/legal";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_TONE,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUS_TONE,
} from "@/lib/labels/juridico";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { UI_STATE } from "@/lib/asyncState/states";
import { formatBRL, formatContractLabel } from "@/lib/format";
import styles from "./page.module.css";

export default function ContratosListaPage() {
  const router = useRouter();
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // PERF: busca no servidor com debounce — a tabela é paginada no servidor (não baixa todos os contratos).
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQuery(query.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    setPage(1);
  }, [pageSize]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Apoio: imóveis (lean, só p/ nome) + agregados dos contratos (cartões) — sem baixar a lista inteira.
  const supportQuery = useAsyncState(async () => {
    const [propertiesRes, summary] = await Promise.all([listPropertiesLean(), getContractsSummary()]);
    return { properties: propertiesRes || [], summary };
  }, { key: "contratos-lista:apoio", isEmpty: () => false });
  const properties = useMemo(() => supportQuery.data?.properties || [], [supportQuery.data]);
  const summary = supportQuery.data?.summary || { total: 0, totalActiveValue: 0, byStatus: [] };

  // Tabela paginada no servidor (busca por número + filtro de tipo/situação).
  const pageQuery = useAsyncState(
    () => listContractsPage({ page, pageSize, search: debouncedQuery, contractType: typeFilter || undefined, status: statusFilter || undefined }),
    { key: "contratos-lista:pagina", deps: [page, pageSize, debouncedQuery, typeFilter, statusFilter], isEmpty: () => false }
  );
  const pageItems = useMemo(() => pageQuery.data?.items || [], [pageQuery.data]);
  const total = pageQuery.data?.total || 0;
  const showKpis = Boolean(supportQuery.data) && (supportQuery.status === UI_STATE.CONTENT || supportQuery.status === UI_STATE.EMPTY);

  function propertyOf(id) {
    return properties.find((p) => p.id === id) || null;
  }

  function handleDelete() {
    // Não há exclusão de contrato na API, e "Cancelado" deixou de ser etapa do livro (a API recusa): o contrato segue a
    // máquina de estados na página de detalhe.
    setActionError("Contratos não são excluídos. Antes da aprovação, o contrato volta para rascunho; depois de em vigor, é encerrado (rescisão) e arquivado — tudo pela página de detalhe do contrato.");
    setDeleteTarget(null);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function resetPage() {
    setPage(1);
  }

  const statusCountOf = (s) => (summary.byStatus.find((r) => r.status === s)?.count || 0);
  const totalContracts = summary.total;
  const activeCount = statusCountOf("ACTIVE");
  const signingCount = statusCountOf("SIGNING");
  const totalValue = summary.totalActiveValue;

  const columns = [
    {
      key: "contractNumber",
      label: "Contrato",
      width: "26%",
      render: (row) => (
        <div className={styles.nameCell}>
          <span className={styles.nameMain}>{formatContractLabel(row)}</span>
          <span className={styles.nameSub}>{propertyOf(row.propertyId)?.name || "Sem imóvel vinculado"}</span>
        </div>
      ),
    },
    {
      key: "contractType",
      label: "Tipo",
      width: "16%",
      render: (row) => <Badge tone={CONTRACT_TYPE_TONE[row.contractType] || "neutral"}>{CONTRACT_TYPE_LABELS[row.contractType] || "Contrato"}</Badge>,
    },
    { key: "totalValue", label: "Valor", width: "16%", render: (row) => formatBRL(row.totalValue) },
    {
      key: "status",
      label: "Status",
      width: "22%",
      render: (row) => (
        <div className={styles.statusCell}>
          <Badge tone={CONTRACT_STATUS_TONE[row.status] || "neutral"}>{CONTRACT_STATUS_LABELS[row.status] || "Situação desconhecida"}</Badge>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Ações",
      width: "12%",
      render: (row) => (
        <RowActions
          onView={() => router.push(`/painel/contratos/lista/${row.id}`)}
          onEdit={() => router.push(`/painel/contratos/lista/${row.id}`)}
          onDelete={() => setDeleteTarget(row)}
        />
      ),
    },
  ];

  return (
    <AppShell title="Contratos" backHref="/painel/contratos">
      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

      {/* M9-D850 (F07): os indicadores só existem com o dado carregado; em 403, erro, carga ou sem conexão sem dado não aparece 0 nem R$ 0,00 como se fosse resultado. */}
      {showKpis ? (
        <div className={styles.grid}>
          <StatTile label="Total de contratos" value={totalContracts} tone="neutral" icon="signature" />
          <StatTile label="Ativos" value={activeCount} tone="success" icon="check" />
          <StatTile label="Em assinatura" value={signingCount} tone="info" icon="pencil" />
          <StatTile label="Valor total" value={formatBRL(totalValue)} tone="neutral" icon="money" />
        </div>
      ) : null}

      <Card title="Contratos" subtitle="Contratos de venda, locação, serviço, obra e termos vinculados (aditivos e entregas)">
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Buscar por número ou imóvel..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select className={styles.filter} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); resetPage(); }}>
            <option value="">Todos os tipos</option>
            {Object.entries(CONTRACT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Select className={styles.filter} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
            <option value="">Todas as situações</option>
            {Object.entries(CONTRACT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </div>
        <AsyncState result={pageQuery} loadingLabel="Carregando contratos..." emptyTitle="Nenhum contrato cadastrado" emptyDescription="Cadastre o primeiro contrato." emptyAction={{ label: "Novo contrato", href: "/painel/contratos/lista/novo" }}>
          <Table columns={columns} rows={pageItems} emptyMessage="Nenhum contrato encontrado." />
        </AsyncState>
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

      <StickyActionBar>
        <ContractsNavMenu />
        <Button href="/painel/contratos/lista/novo">
          <Icon name="signature" size={18} /> Novo contrato
        </Button>
      </StickyActionBar>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir contrato?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete}>Excluir</Button>
          </>
        }
      >
        <p>Tem certeza que deseja excluir o contrato <strong>{formatContractLabel(deleteTarget)}</strong>? Esta ação não pode ser desfeita.</p>
      </Modal>
    </AppShell>
  );
}
