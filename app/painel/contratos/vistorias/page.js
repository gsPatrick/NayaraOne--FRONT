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
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import StickyActionBar from "@/components/organisms/StickyActionBar/StickyActionBar";
import ContractsNavMenu from "@/components/molecules/ContractsNavMenu/ContractsNavMenu";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Pagination from "@/components/molecules/Pagination/Pagination";
import { listPropertiesLean } from "@/lib/api/properties";
import { listInspections } from "@/lib/api/legal";
import {
  INSPECTION_TYPES,
  INSPECTION_TYPE_LABELS,
  INSPECTION_TYPE_TONE,
  INSPECTION_STATUS_LABELS,
  INSPECTION_STATUS_TONE,
  normalizeInspectionType,
} from "@/lib/labels/juridico";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { formatDate } from "@/lib/format";
import styles from "./page.module.css";

export default function VistoriasPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  // M9-D940: carregando, vazio, erro com "tentar de novo", 403 e offline vêm do padrão único de estados.
  const listQuery = useAsyncState(async () => {
    const [inspectionsRes, propertiesRes] = await Promise.all([listInspections(), listPropertiesLean()]);
    return { inspections: inspectionsRes || [], properties: propertiesRes || [] };
  }, { key: "contratos-vistorias", isEmpty: (d) => !d || d.inspections.length === 0 });
  const loaded = listQuery.data;
  const inspections = useMemo(() => loaded?.inspections || [], [loaded]);
  const properties = useMemo(() => loaded?.properties || [], [loaded]);

  function propertyOf(id) {
    return properties.find((p) => p.id === id) || null;
  }

  const filtered = useMemo(() => {
    return inspections.filter((i) => {
      const property = propertyOf(i.propertyId);
      if (query && !(property?.name || "").toLowerCase().includes(query.toLowerCase())) return false;
      if (typeFilter && normalizeInspectionType(i.inspectionType) !== typeFilter) return false;
      if (statusFilter && i.status !== statusFilter) return false;
      return true;
    });
  }, [inspections, properties, query, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const scheduledCount = inspections.filter((i) => i.status === "SCHEDULED").length;
  const completedCount = inspections.filter((i) => i.status === "COMPLETED").length;

  const columns = [
    {
      key: "property",
      label: "Imóvel",
      width: "34%",
      render: (row) => (
        <div className={styles.nameCell}>
          <span className={styles.nameMain}>{propertyOf(row.propertyId)?.name || "Imóvel não encontrado"}</span>
          <span className={styles.nameSub}>{propertyOf(row.propertyId)?.city || ""}</span>
        </div>
      ),
    },
    {
      key: "inspectionType",
      label: "Tipo",
      width: "16%",
      render: (row) => <Badge tone={INSPECTION_TYPE_TONE[row.inspectionType]}>{INSPECTION_TYPE_LABELS[row.inspectionType] || "Tipo não identificado"}</Badge>,
    },
    { key: "scheduledAt", label: "Data agendada", width: "18%", render: (row) => (row.scheduledAt ? formatDate(row.scheduledAt) : "Sem agendamento (feita na hora)") },
    {
      key: "status",
      label: "Status",
      width: "20%",
      render: (row) => (
        <div className={styles.statusCell}>
          <Badge tone={INSPECTION_STATUS_TONE[row.status]}>{INSPECTION_STATUS_LABELS[row.status] || "Situação não identificada"}</Badge>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Ações",
      width: "12%",
      render: (row) => <RowActions onView={() => router.push(`/painel/contratos/vistorias/${row.id}`)} />,
    },
  ];

  return (
    <AppShell title="Vistorias" backHref="/painel/contratos">

      <div className={styles.grid}>
        <StatTile label="Total de vistorias" value={inspections.length} tone="neutral" icon="eye" />
        <StatTile label="Agendadas" value={scheduledCount} tone={scheduledCount > 0 ? "warning" : "success"} icon="calendar" />
        <StatTile label="Concluídas" value={completedCount} tone="success" icon="check" />
        <StatTile label="Itens com danos" value="Veja em cada vistoria" tone="neutral" icon="filter" />
      </div>

      <Card title="Vistorias de entrada, saída, intermediárias e finais">
        <div className={styles.toolbar}>
          <SearchInput placeholder="Buscar por imóvel..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          <Select className={styles.filter} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="">Todos os tipos</option>
            {INSPECTION_TYPES.map((k) => (
              <option key={k} value={k}>{INSPECTION_TYPE_LABELS[k]}</option>
            ))}
          </Select>
          <Select className={styles.filter} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Todas as situações</option>
            {Object.entries(INSPECTION_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </div>
        <AsyncState result={listQuery} loadingLabel="Carregando vistorias..." emptyTitle="Nenhuma vistoria agendada" emptyDescription="Agende a primeira vistoria." emptyAction={{ label: "Nova vistoria", href: "/painel/contratos/vistorias/novo" }}>
          <Table columns={columns} rows={pageItems} emptyMessage="Nenhuma vistoria encontrada." />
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
        <Button href="/painel/contratos/vistorias/novo">
          <Icon name="plus" size={18} /> Nova vistoria
        </Button>
      </StickyActionBar>
    </AppShell>
  );
}
