"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Button from "@/components/atoms/Button/Button";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Badge from "@/components/atoms/Badge/Badge";
import Table from "@/components/organisms/Table/Table";
import Modal from "@/components/organisms/Modal/Modal";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Pagination from "@/components/molecules/Pagination/Pagination";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { useLocalCopy } from "@/lib/asyncState/localCopy";
import { reportLookupProblem } from "@/lib/asyncState/lookup";
import ProtectedValue from "@/components/molecules/ProtectedValue/ProtectedValue";
import { listRadars, deleteRadar, getRadarMatches } from "@/lib/api/radar";
import { getPeopleCards } from "@/lib/api/people";
import { matchRadarToProperties, PROPERTY_TYPE_LABELS, OFFER_TYPE_LABELS } from "@/lib/radarMatching";
import { formatBRL } from "@/lib/format";
import styles from "./page.module.css";

export default function RadarPage() {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);
  const [actionError, setActionError] = useState("");

  // M9-D940: carregando, erro com "tentar de novo", 403 e offline vêm do padrão único de estados.
  // A lista é editada no lugar (excluir), então o vazio fica na tabela e a leitura só alimenta `radars`.
  const listQuery = useAsyncState(async () => {
    // PERF: não baixa a base de contatos inteira (10–31s) — resolve só os cartões (nome + documento)
    // das pessoas citadas nos radares carregados.
    const apiRadars = await listRadars();
    const peopleCards = await getPeopleCards((apiRadars || []).map((r) => r.personId)).catch(() => ({}));
    const counts = {};
    await Promise.all(
      apiRadars.map((r) =>
        getRadarMatches(r.id)
          .then((matches) => {
            counts[r.id] = (matches || []).length;
          })
          .catch((error) => {
            // O cruzamento é auxiliar: a falha é avisada (LookupProblems) em vez de virar "0 imóveis" sem explicação.
            reportLookupProblem("os cruzamentos do radar", error);
            counts[r.id] = 0;
          })
      )
    );
    return { radars: apiRadars, peopleCards, counts };
  }, { key: "radar", isEmpty: () => false });
  const loaded = listQuery.data;
  // Derivados do dado lido: sem flash de lista vazia no 1º render em CONTENT.
  const [radars, setRadars] = useLocalCopy(loaded?.radars, []);
  const [peopleCards] = useLocalCopy(loaded?.peopleCards, {});
  const [matchCounts] = useLocalCopy(loaded?.counts, {});

  const rows = useMemo(
    () =>
      radars.map((radar) => ({
        radar,
        person: peopleCards[radar.personId],
        matches: new Array(matchCounts[radar.id] || 0),
      })),
    [radars, peopleCards, matchCounts]
  );

  const tableRows = rows.map((r) => ({ ...r, id: r.radar.id }));
  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const pageItems = tableRows.slice((page - 1) * pageSize, page * pageSize);

  async function handleDelete() {
    setDeleting(true);
    setActionError("");
    try {
      await deleteRadar(deleteTarget.radar.id);
      setRadars((prev) => prev.filter((r) => r.id !== deleteTarget.radar.id));
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err?.message || "Não foi possível excluir o radar.");
    } finally {
      setDeleting(false);
    }
  }

  const columns = [
    {
      key: "person",
      label: "Contato",
      render: (row) => (
        <div
          role="button"
          tabIndex={0}
          className={styles.personCell}
          onClick={() => router.push(`/painel/radar/${row.radar.id}`)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              router.push(`/painel/radar/${row.radar.id}`);
            }
          }}
        >
          <Avatar name={row.person?.legalName || "Sem pessoa vinculada"} size="sm" />
          <div>
            <p className={styles.personName}>{row.person?.legalName || "Contato removido"}</p>
            <p className={styles.personDoc}>{row.person?.taxIdNormalized ? <ProtectedValue classification="RESTRICTED" resourceType="people.person" resourceId={row.person.id} field="taxIdNormalized" value={row.person.taxIdNormalized} /> : "Sem CPF/CNPJ"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      label: "Tipo · Finalidade",
      render: (row) => (
        <div className={styles.tagRow}>
          <Badge tone="neutral">{PROPERTY_TYPE_LABELS[row.radar.criteriaJson.propertyType] || "Sem tipo de imóvel"}</Badge>
          <Badge tone="neutral">{OFFER_TYPE_LABELS[row.radar.criteriaJson.offerType] || "Sem tipo de oferta"}</Badge>
        </div>
      ),
    },
    {
      key: "price",
      label: "Faixa de preço",
      render: (row) => {
        const c = row.radar.criteriaJson;
        return (
          <span className={styles.priceRange}>
            {c.minPrice != null ? formatBRL(c.minPrice) : "sem mínimo"} – {c.maxPrice != null ? formatBRL(c.maxPrice) : "sem máximo"}
          </span>
        );
      },
    },
    {
      key: "location",
      label: "Localização",
      render: (row) => {
        const c = row.radar.criteriaJson;
        return [c.city, c.state].filter(Boolean).join(" — ") || "Qualquer";
      },
    },
    {
      key: "matches",
      label: "Matches",
      render: (row) => (
        <span className={styles.matchCount}>
          <Icon name="radar" size={12} />
          {row.matches.length}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <Badge tone={row.radar.status === "ACTIVE" ? "success" : "neutral"}>{row.radar.status === "ACTIVE" ? "Ativo" : row.radar.status}</Badge>,
    },
    {
      key: "actions",
      label: "",
      render: (row) => (
        <RowActions
          onView={() => router.push(`/painel/radar/${row.radar.id}`)}
          onEdit={() => router.push(`/painel/radar/${row.radar.id}`)}
          onDelete={() => setDeleteTarget(row)}
        />
      ),
    },
  ];

  return (
    <AppShell title="Radar">
      <div className={styles.toolbar}>
        <span className={styles.toolbarInfo}>{loaded ? `${radars.length} perfis de busca ativos` : ""}</span>
        <Button href="/painel/radar/novo">
          <Icon name="plus" size={16} /> Novo radar
        </Button>
      </div>

      <AsyncState result={listQuery} loadingLabel="Carregando radares...">
        <Table columns={columns} rows={pageItems} emptyMessage="Nenhum radar cadastrado." />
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

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir radar"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Excluir</Button>
          </>
        }
      >
        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
        <p>Tem certeza que deseja excluir este radar de <strong>{deleteTarget?.person?.legalName || "contato removido"}</strong>? Esta ação não pode ser desfeita.</p>
      </Modal>
    </AppShell>
  );
}
