"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Table from "@/components/organisms/Table/Table";
import RowActions from "@/components/molecules/RowActions/RowActions";
import Avatar from "@/components/atoms/Avatar/Avatar";
import UserAvatar from "@/components/molecules/UserAvatar/UserAvatar";
import Icon from "@/components/atoms/Icon/Icon";
import Button from "@/components/atoms/Button/Button";
import Select from "@/components/atoms/Select/Select";
import Modal from "@/components/organisms/Modal/Modal";
import Alert from "@/components/molecules/Alert/Alert";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import Pagination from "@/components/molecules/Pagination/Pagination";
import { SkeletonDetail } from "@/components/molecules/SkeletonPatterns/SkeletonPatterns";
import { fetchActivityFeed, getAuditLogEntry } from "@/lib/api/audit";
import { apiFetch } from "@/lib/api/client";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import ConfirmAction from "@/components/molecules/ConfirmAction/ConfirmAction";
import { entityTypeLabel } from "@/lib/audit/labels";
import { summarizeChanges } from "@/lib/audit/humanize";
import { activityColor } from "@/lib/audit/activityColors";
import { hasPermission } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/format";
import styles from "./page.module.css";

// Entidades cuja reversão já existe como rota própria e segura no domínio dono do registro —
// "cancelar" na tela de Atividades é só um atalho pra essas rotas, nunca uma reescrita genérica.
const REVERSIBLE_ENTITY_TYPES = {
  FinancialEntry: {
    label: "Pedir estorno do lançamento",
    permission: "finance:reverse",
    doneMessage: "Estorno pedido. Ele só é lançado quando outra pessoa aprovar, em Financeiro → Aprovações (Estornos pendentes).",
    impactPath: (entityId) => `/finance/entries/${entityId}/impact`,
    run: (entityId, reason, confirmation) => apiFetch(`/finance/entries/${entityId}/reverse`, { method: "POST", body: { reason, confirmation } }),
  },
};

export default function AtividadesPage() {
  const [entityFilter, setEntityFilter] = useState("");
  const knownTypes = useRef(new Set());
  // Atividade JÁ ENRIQUECIDA pela API (nome de quem fez, ação clara, nome/categoria da entidade).
  // meaningful=false: a página de Atividades mostra tudo (inclusive eventos de sistema), diferente do card do painel.
  const activitiesQuery = useAsyncState(async () => {
    const [feedEntries, apiUsers] = await Promise.all([
      fetchActivityFeed({ meaningful: false, limit: 300, entityType: entityFilter || undefined }),
      apiFetch("/users"),
    ]);
    (feedEntries || []).forEach((e) => { if (e.entity?.type) knownTypes.current.add(e.entity.type); });
    return { entries: feedEntries || [], users: apiUsers || [] };
  }, { key: `atividades:${entityFilter}`, deps: [entityFilter], isEmpty: () => false });
  const entries = useMemo(() => activitiesQuery.data?.entries || [], [activitiesQuery.data]);
  const users = useMemo(() => activitiesQuery.data?.users || [], [activitiesQuery.data]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => { setPage(1); }, [pageSize]);

  const load = activitiesQuery.reload;

  function userOf(id) {
    return users.find((u) => u.id === id);
  }

  const entityTypes = useMemo(() => {
    const all = new Set([...knownTypes.current, ...entries.map((e) => e.entity?.type).filter(Boolean)]);
    return [...all].sort((a, b) => entityTypeLabel(a).localeCompare(entityTypeLabel(b), "pt-BR"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (entityFilter && e.entity?.type !== entityFilter) return false;
      if (!q) return true;
      const haystack = [e.title, e.actorName, e.entity?.name, e.entity?.label, e.detail, e.entity?.id].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, query, entityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns = [
    {
      key: "actor",
      label: "Quem executou",
      render: (row) => (
        <div className={styles.actorCell}>
          {row.actor?.id ? (
            <UserAvatar name={row.actorName || "Sistema"} avatarUrl={row.actor?.avatarUrl} userId={row.actor.id} size="sm" />
          ) : (
            <Avatar name={row.actorName || "Sistema"} size="sm" />
          )}
          <span>{row.actorName || "Sistema (automático)"}</span>
        </div>
      ),
    },
    {
      key: "reason",
      label: "O que executou",
      render: (row) => {
        const c = activityColor(row.category);
        return (
          <div className={styles.whatCell}>
            <span className={styles.whatIcon} style={{ background: c.soft, color: c.strong }}>
              <Icon name={row.icon || "document"} size={14} />
            </span>
            <div className={styles.whatInfo}>
              <span className={styles.whatReason}>{row.title}</span>
              <span className={styles.whatEntity}>{row.detail || (row.entity ? entityTypeLabel(row.entity.type) : "")}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: "occurredAt",
      label: "Quando",
      width: "14%",
      render: (row) => formatDateTime(row.occurredAt),
    },
    {
      key: "actions",
      label: "",
      width: "6%",
      render: (row) => <RowActions onView={() => setSelected(row)} />,
    },
  ];

  return (
    <AppShell title="Atividades">
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      <Card title="Trilha de atividades" subtitle="Quem fez o quê e quando, em todo o sistema">
        <div className={styles.toolbar}>
          <SearchInput placeholder="Buscar por pessoa, ação ou entidade..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          <Select className={styles.filter} value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}>
            <option value="">Todas as entidades</option>
            {entityTypes.map((type) => (
              <option key={type} value={type}>{entityTypeLabel(type)}</option>
            ))}
          </Select>
        </div>

        <AsyncState result={activitiesQuery} loadingLabel="Carregando atividades...">
          {filtered.length === 0 ? (
            <EmptyState variant="activity" title="Nenhuma atividade encontrada" description="Ajuste os filtros ou tente outra busca." />
          ) : (
            <>
              <Table columns={columns} rows={pageItems} emptyMessage="Nenhuma atividade encontrada." />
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
            </>
          )}
        </AsyncState>
      </Card>

      {selected ? (
        <ActivityDetailModal
          entry={selected}
          actor={userOf(selected.actor?.id)}
          onClose={() => setSelected(null)}
          onBlocked={() => { setSelected(null); load(); }}
          onReverted={(message) => { setSelected(null); setNotice(message || ""); load(); }}
        />
      ) : null}
    </AppShell>
  );
}

function ActivityDetailModal({ entry, actor, onClose, onBlocked, onReverted }) {
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmRevert, setConfirmRevert] = useState(false);

  // O registro CRU (before/after, entityType/entityId/userId) vem por id — a lista exibe o enriquecido,
  // mas o detalhe/estorno/bloqueio precisam dos campos originais.
  const rawQuery = useAsyncState(() => getAuditLogEntry(entry.id), { key: `audit:${entry.id}`, deps: [entry.id], isEmpty: () => false });
  const raw = rawQuery.data;

  const changes = raw ? summarizeChanges(raw.beforeJson, raw.afterJson, raw.entityType) : [];
  const reversible = raw ? REVERSIBLE_ENTITY_TYPES[raw.entityType] : null;
  const canRevert = reversible && hasPermission(reversible.permission) && raw?.entityId;
  const canBlockUser = hasPermission("users:update") && raw?.userId && actor?.status !== "SUSPENDED";

  async function handleBlock(confirmation) {
    await apiFetch(`/users/${raw.userId}/deactivate`, { method: "PATCH", body: { status: "SUSPENDED", confirmation } });
    onBlocked();
  }

  async function handleRevert(confirmation) {
    await reversible.run(raw.entityId, confirmation.justification || `Revertido via tela de Atividades — registro ${entry.id}.`, confirmation);
    onReverted(reversible.doneMessage);
  }

  return (
    <Modal open onClose={onClose} title="Detalhes da atividade">
      <div className={styles.detailWrap}>
        <div className={styles.detailRow}><dt>Quem</dt><dd>{entry.actorName || "Sistema (automático)"} {actor?.email ? `— ${actor.email}` : ""}</dd></div>
        <div className={styles.detailRow}><dt>O que</dt><dd>{entry.title}</dd></div>
        <div className={styles.detailRow}><dt>Onde</dt><dd>{entry.entity ? entityTypeLabel(entry.entity.type) : "—"}{entry.entity?.name ? ` · ${entry.entity.name}` : ""}</dd></div>
        <div className={styles.detailRow}><dt>Quando</dt><dd>{formatDateTime(entry.occurredAt)}</dd></div>

        {rawQuery.loading ? (
          <SkeletonDetail />
        ) : changes.length > 0 ? (
          <div className={styles.changesSection}>
            <p className={styles.jsonLabel}>{changes[0]?.isNew ? "Dados cadastrados" : "O que mudou"}</p>
            <ul className={styles.changesList}>
              {changes.map((c) => (
                <li key={c.label} className={styles.changeRow}>
                  <span className={styles.changeLabel}>{c.label}</span>
                  {c.isNew ? (
                    <span className={styles.changeValue}>{c.after}</span>
                  ) : (
                    <span className={styles.changeValue}>
                      <span className={styles.changeBefore}>{c.before}</span>
                      <Icon name="chevronRight" size={12} />
                      <span className={styles.changeAfter}>{c.after}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className={styles.actionsSection}>
          <p className={styles.actionsTitle}>Ações</p>

          {canBlockUser ? (
            <Button variant="danger" size="sm" onClick={() => setConfirmBlock(true)}>
              <Icon name="ban" size={14} /> Bloquear acesso de {entry.actorName}
            </Button>
          ) : null}

          {reversible ? (
            canRevert ? (
              <Button variant="secondary" size="sm" onClick={() => setConfirmRevert(true)}>
                <Icon name="refreshCcw" size={14} /> {reversible.label}
              </Button>
            ) : (
              <p className={styles.emptyText}>Você não tem permissão para reverter este tipo de registro.</p>
            )
          ) : !rawQuery.loading ? (
            <p className={styles.emptyText}>
              Não existe reversão automática para “{entry.entity ? entityTypeLabel(entry.entity.type) : "este registro"}” — correções para este
              tipo de registro precisam ser feitas diretamente na tela do módulo correspondente.
            </p>
          ) : null}
        </div>
      </div>

      <ConfirmAction
        open={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        title={`Bloquear o acesso de ${entry.actorName || "este usuário"}`}
        confirmLabel="Confirmar bloqueio"
        target={{ method: "GET", path: raw ? `/users/${raw.userId}/impact` : "" }}
        onConfirm={handleBlock}
      />
      {reversible && raw?.entityId ? (
        <ConfirmAction
          open={confirmRevert}
          onClose={() => setConfirmRevert(false)}
          title={reversible.label}
          confirmLabel="Confirmar"
          target={{ method: "GET", path: reversible.impactPath(raw.entityId) }}
          onConfirm={handleRevert}
        />
      ) : null}
    </Modal>
  );
}
