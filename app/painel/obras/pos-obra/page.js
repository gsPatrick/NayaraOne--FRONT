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
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import Pagination from "@/components/molecules/Pagination/Pagination";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Modal from "@/components/organisms/Modal/Modal";
import { MAINTENANCE_STATUS_LABELS, MAINTENANCE_STATUS_TONE } from "@/lib/mock/construction";
import { listMaintenanceCases, removeMaintenanceCase, listProjects } from "@/lib/api/construction";
import { listPropertiesLean } from "@/lib/api/properties";
import { getPeopleNames } from "@/lib/api/people";
import { apiFetch } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import styles from "./page.module.css";

import { lookupFallback } from "@/lib/asyncState/lookup";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
export default function PosObraListaPage() {
  const router = useRouter();
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // M9-D850: carregamento, vazio, erro, 403 e offline vêm do padrão único de estados.
  // Imóveis só dão o nome do imóvel: sem properties:read a falha é registrada (lookupFallback) e o resto carrega.
  const listQuery = useAsyncState(
    async () => {
      const [casesRes, properties, projects, users] = await Promise.all([listMaintenanceCases(), listPropertiesLean().catch(lookupFallback("os imóveis")), listProjects(), apiFetch("/users")]);
      const cases = casesRes || [];
      // PERF: em vez de baixar toda a base de pessoas (~30s), resolvemos só o mapa id→nome de quem abriu os chamados.
      const peopleNames = await getPeopleNames(cases.map((c) => c.openedByPersonId)).catch(() => ({}));
      return { cases, properties: properties || [], projects: projects || [], peopleNames, users: users || [] };
    },
    { key: "obras-pos-obra", isEmpty: (d) => !d || d.cases.length === 0 }
  );
  const { cases = [], properties = [], projects = [], peopleNames = {}, users = [] } = listQuery.data || {};
  const loading = listQuery.status === "LOADING";

  async function handleDelete() {
    setDeleting(true);
    setActionError("");
    try {
      await removeMaintenanceCase(deleteTarget.id);
      setDeleteTarget(null);
      await listQuery.reload();
    } catch (err) {
      setActionError(err?.message || "Não foi possível excluir o chamado.");
    } finally {
      setDeleting(false);
    }
  }

  function propertyOf(id) {
    return properties.find((p) => p.id === id) || null;
  }
  function projectOf(id) {
    return id ? projects.find((p) => p.id === id) || null : null;
  }
  function userOf(id) {
    return id ? users.find((u) => u.id === id) || null : null;
  }

  const filtered = useMemo(() => {
    return cases.filter((c) => {
      if (query) {
        const haystack = `${c.description} ${propertyOf(c.propertyId)?.name || ""}`.toLowerCase();
        if (!haystack.includes(query.toLowerCase())) return false;
      }
      if (statusFilter && c.status !== statusFilter) return false;
      return true;
    });
  }, [cases, properties, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  function resetPage() {
    setPage(1);
  }

  const openCount = cases.filter((c) => c.status === "OPEN").length;
  const inProgressCount = cases.filter((c) => c.status === "IN_PROGRESS").length;
  const resolvedCount = cases.filter((c) => c.status === "RESOLVED" || c.status === "CLOSED").length;

  const columns = [
    {
      key: "description",
      label: "Descrição",
      width: "17%",
      render: (row) => <span className={styles.nameMain}>{row.description}</span>,
    },
    {
      key: "property",
      label: "Imóvel",
      width: "12%",
      render: (row) => propertyOf(row.propertyId)?.name || "Sem imóvel vinculado",
    },
    {
      key: "project",
      label: "Obra vinculada",
      width: "11%",
      render: (row) => projectOf(row.projectId)?.name || "Sem obra vinculada",
    },
    {
      key: "openedBy",
      label: "Aberto por",
      width: "11%",
      render: (row) => (row.openedByPersonId ? peopleNames[row.openedByPersonId] || "Sem pessoa vinculada" : "Equipe interna"),
    },
    {
      key: "responsible",
      label: "Responsável",
      width: "11%",
      render: (row) => userOf(row.responsibleUserId)?.name || "Sem responsável definido",
    },
    {
      key: "status",
      label: "Status",
      width: "13%",
      render: (row) => <Badge tone={MAINTENANCE_STATUS_TONE[row.status]}>{MAINTENANCE_STATUS_LABELS[row.status]}</Badge>,
    },
    {
      key: "warranty",
      label: "Prazo de garantia",
      width: "12%",
      render: (row) => <span style={{ whiteSpace: "nowrap" }}>{formatDate(row.warrantyDeadlineAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      width: "11%",
      render: (row) => (
        <RowActions
          onView={() => router.push(`/painel/obras/pos-obra/${row.id}`)}
          onEdit={() => router.push(`/painel/obras/pos-obra/${row.id}`)}
          onDelete={() => setDeleteTarget(row)}
        />
      ),
    },
  ];

  return (
    <AppShell title="Pós-obra" backHref="/painel/obras">
      {actionError ? (
        /* BUG REAL CORRIGIDO (auditoria E2E ao vivo, Marco 6, Ciclo 7, 2026-10-06): mesma
           classe sistêmica já catalogada (Alert no corpo normal da página fica atrás do
           overlay de qualquer Modal aberto, z-index 100) — esta tela tem Modal e nunca
           recebeu o fix. Posição fixa com z-index acima do Modal. */
        <div style={{ position: "fixed", top: "var(--space-4)", left: "50%", transform: "translateX(-50%)", zIndex: 200, width: "min(560px, calc(100vw - 2 * var(--space-4)))" }}>
          <Alert tone="danger">{actionError}</Alert>
        </div>
      ) : null}

      <AsyncState result={listQuery} emptyTitle="Nenhum chamado de pós-obra" emptyDescription="Abra o primeiro chamado para acompanhá-lo aqui." emptyAction={{ label: "Novo chamado", href: "/painel/obras/pos-obra/novo" }}>
        {() => (
          <>
          <div className={styles.grid}>
            <StatTile label="Total de chamados" value={cases.length} tone="neutral" icon="key" />
            <StatTile label="Abertos" value={openCount} tone={openCount > 0 ? "danger" : "success"} icon="bell" />
            <StatTile label="Em andamento" value={inProgressCount} tone="warning" icon="chart" />
            <StatTile label="Resolvidos/Fechados" value={resolvedCount} tone="success" icon="check" />
          </div>

          <Card title="Chamados de pós-obra" subtitle="Manutenções em garantia">
            <div className={styles.toolbar}>
              <SearchInput
                placeholder="Buscar por descrição ou imóvel..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); resetPage(); }}
              />
              <Select className={styles.filter} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); resetPage(); }}>
                <option value="">Todos os status</option>
                {Object.entries(MAINTENANCE_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </div>
            <Table columns={columns} rows={loading ? [] : pageItems} loading={loading} emptyMessage="Nenhum chamado encontrado." />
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
          </>
        )}
      </AsyncState>

      <StickyActionBar>
        <Button href="/painel/obras/pos-obra/novo">
          <Icon name="plus" size={18} /> Novo chamado
        </Button>
      </StickyActionBar>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir chamado"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Excluir</Button>
          </>
        }
      >
        <p>Tem certeza que deseja excluir o chamado <strong>{deleteTarget?.description}</strong>? Esta ação não pode ser desfeita.</p>
      </Modal>
    </AppShell>
  );
}
