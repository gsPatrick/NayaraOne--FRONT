"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Select from "@/components/atoms/Select/Select";
import Icon from "@/components/atoms/Icon/Icon";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import Pagination from "@/components/molecules/Pagination/Pagination";
import PropertyCard from "@/components/molecules/PropertyCard/PropertyCard";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import FabLink from "@/components/molecules/FabLink/FabLink";
import { AVAILABILITY_STATUS_LABELS } from "@/lib/mock/properties";
import { listPropertiesPage } from "@/lib/api/properties";
import { listCondominiums } from "@/lib/api/condominios";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { UI_STATE } from "@/lib/asyncState/states";
import styles from "./page.module.css";


export default function ImoveisPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [condoFilter, setCondoFilter] = useState("todos");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // PERF: busca e filtros agora rodam no servidor (paginação real). O termo de busca é "debounced"
  // para não disparar uma requisição a cada tecla.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQuery(query.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [pageSize, typeFilter, statusFilter, condoFilter]);

  // M9-D850: carregando, lista vazia, sem acesso (403), sem conexão e "tentar de novo" vêm do padrão único de estados.
  const propertiesQuery = useAsyncState(
    () => listPropertiesPage({
      page,
      pageSize,
      search: debouncedQuery,
      propertyType: typeFilter,
      availabilityStatus: statusFilter,
      condominiumId: condoFilter,
    }),
    { key: "imoveis", deps: [page, pageSize, debouncedQuery, typeFilter, statusFilter, condoFilter] }
  );
  const pageData = propertiesQuery.data;
  const pageItems = useMemo(() => pageData?.items || [], [pageData]);
  const total = pageData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const condosQuery = useAsyncState(() => listCondominiums(), { key: "imoveis-condos" });
  const condos = useMemo(() => condosQuery.data || [], [condosQuery.data]);

  const hasFilters = debouncedQuery.length > 0 || typeFilter !== "todos" || statusFilter !== "todos" || condoFilter !== "todos";

  return (
    <AppShell title="Imóveis">
      <div className={styles.toolbar}>
        <SearchInput
          placeholder="Buscar por nome ou cidade..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select className={styles.filter} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="todos">Todos os tipos</option>
          <option value="Residencial">Residencial</option>
          <option value="Comercial">Comercial</option>
          <option value="Terreno">Terreno</option>
          <option value="Rural">Rural</option>
        </Select>
        <Select className={styles.filter} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="todos">Todos os status</option>
          {Object.entries(AVAILABILITY_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Select className={styles.filter} value={condoFilter} onChange={(e) => setCondoFilter(e.target.value)}>
          <option value="todos">Todos os condomínios</option>
          {condos.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Button href="/painel/imoveis/novo" className={styles.createBtn}>
          <Icon name="plus" size={16} /> Novo imóvel
        </Button>
      </div>

      <AsyncState
        result={propertiesQuery}
        loadingLabel="Carregando imóveis..."
        emptyTitle="Nenhum imóvel cadastrado"
        emptyDescription="Cadastre o primeiro imóvel para começar."
        emptyAction={{ label: "Novo imóvel", href: "/painel/imoveis/novo" }}
      >
        {() => (pageItems.length === 0 ? (
          <div className={styles.empty}>
            <EmptyState
              icon="building"
              title={hasFilters ? "Nenhum imóvel encontrado" : "Nenhum imóvel cadastrado"}
              description={hasFilters ? "Ajuste os filtros ou o termo de busca para ver outros resultados." : "Cadastre o primeiro imóvel para começar."}
            />
          </div>
        ) : (
          <div className={styles.grid}>
            {pageItems.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onClick={(p) => router.push(`/painel/imoveis/${p.id}`)}
              />
            ))}
          </div>
        ))}
      </AsyncState>

      {/* Só mostra a paginação quando há conteúdo — some durante loading, lista vazia, erro e sem acesso. */}
      {propertiesQuery.status === UI_STATE.CONTENT && pageItems.length > 0 && (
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
      )}

      <FabLink href="/painel/imoveis/novo" label="Novo imóvel" />
    </AppShell>
  );
}
