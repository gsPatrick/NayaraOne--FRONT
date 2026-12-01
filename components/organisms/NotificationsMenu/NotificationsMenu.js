"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/atoms/Icon/Icon";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { fetchActivityFeed } from "@/lib/api/audit";
import { activityColor } from "@/lib/audit/activityColors";
import styles from "./NotificationsMenu.module.css";

// Marcador "já vi" por pessoa/navegador. Nunca guardamos os dados da notificação aqui —
// só o instante da última abertura, para saber o que é novo. Janela anônima lança: try/catch.
const SEEN_KEY = "nayara-one:notifications-seen";
// Marcador "limpei": instante até o qual o usuário dispensou as notificações. Itens com data
// anterior/igual somem; atividade NOVA (posterior) volta a aparecer normalmente.
const CLEARED_KEY = "nayara-one:notifications-cleared";

function readTs(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const ts = raw ? Date.parse(raw) : 0;
    return Number.isFinite(ts) ? ts : 0;
  } catch {
    return 0;
  }
}

function writeTs(key, iso) {
  try {
    window.localStorage.setItem(key, iso);
  } catch {
    // Janela privada / storage bloqueado: seguimos sem persistir — o sino só não "lembra".
  }
}

// Tempo relativo em português, sem dependência externa.
function relativeTime(iso) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const diff = Date.now() - then;
  const sec = Math.round(diff / 1000);
  if (sec < 45) return "agora mesmo";
  const min = Math.round(sec / 60);
  if (min < 60) return `há ${min} min`;
  const hour = Math.round(min / 60);
  if (hour < 24) return `há ${hour} h`;
  const day = Math.round(hour / 24);
  if (day === 1) return "ontem";
  if (day < 7) return `há ${day} dias`;
  const week = Math.round(day / 7);
  if (week < 5) return `há ${week} sem`;
  const month = Math.round(day / 30);
  if (month < 12) return `há ${month} ${month === 1 ? "mês" : "meses"}`;
  const year = Math.round(day / 365);
  return `há ${year} ${year === 1 ? "ano" : "anos"}`;
}

// Monta as notificações a partir de sinais REAIS que o app já tem. Cada fonte é
// isolada: se uma falha, as outras continuam. Hoje a única fonte é a trilha de
// atividades enriquecida (GET /audit-log/feed). Novas fontes entram aqui.
async function collectNotifications() {
  const results = [];

  // Fonte 1: atividade recente do negócio (já vem com título, categoria, ícone e href).
  try {
    const feed = await fetchActivityFeed({ limit: 8 });
    for (const e of feed) {
      if (!e?.occurredAt) continue;
      results.push({
        id: `activity:${e.id}`,
        title: e.title || "Atividade",
        description: e.detail || e.entity?.name || e.entity?.label || "",
        category: e.category || "other",
        icon: e.icon || "document",
        occurredAt: e.occurredAt,
        href: e.entity?.href || null,
      });
    }
  } catch {
    // Trilha indisponível: o sino simplesmente fica sem esses itens.
  }

  // Ordena do mais recente para o mais antigo e limita a ~10.
  results.sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  return results.slice(0, 10);
}

export default function NotificationsMenu({ triggerClassName }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [seenAt, setSeenAt] = useState(0);
  const [clearedAt, setClearedAt] = useState(0);
  const router = useRouter();
  const ref = useRef(null);

  // Carrega na montagem e lê os marcadores "já vi" e "limpei".
  useEffect(() => {
    let alive = true;
    setSeenAt(readTs(SEEN_KEY));
    setClearedAt(readTs(CLEARED_KEY));
    collectNotifications().then((list) => { if (alive) setItems(list); });
    return () => { alive = false; };
  }, []);

  // Recarrega sempre que o menu é aberto, para refletir o estado atual.
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    collectNotifications().then((list) => { if (alive) setItems(list); });
    return () => { alive = false; };
  }, [open]);

  // Fecha ao clicar fora e no Esc — mesmo padrão do UserMenu.
  useEffect(() => {
    function onClick(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Itens visíveis: o que não foi dispensado pelo "Limpar".
  const visibleItems = useMemo(
    () => items.filter((n) => Date.parse(n.occurredAt) > clearedAt),
    [items, clearedAt]
  );

  const unreadCount = useMemo(
    () => visibleItems.filter((n) => Date.parse(n.occurredAt) > seenAt).length,
    [visibleItems, seenAt]
  );

  function handleToggle() {
    setOpen((v) => {
      const next = !v;
      // Abrir marca tudo como visto: grava o instante atual e zera o badge.
      if (next && visibleItems.length > 0) {
        const nowIso = new Date().toISOString();
        writeTs(SEEN_KEY, nowIso);
        setSeenAt(Date.parse(nowIso));
      }
      return next;
    });
  }

  // Limpar: dispensa todas as notificações atuais (marca o instante). As novas voltam a aparecer.
  function handleClear() {
    const nowIso = new Date().toISOString();
    writeTs(CLEARED_KEY, nowIso);
    setClearedAt(Date.parse(nowIso));
  }

  function handleOpenItem(n) {
    setOpen(false);
    if (n.href) router.push(n.href);
  }

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={triggerClassName}
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={unreadCount > 0 ? `Notificações (${unreadCount} não lidas)` : "Notificações"}
      >
        <Icon name="bell" size={18} />
        {unreadCount > 0 ? (
          <span className={styles.badge} aria-hidden="true">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className={styles.menu} role="menu" aria-label="Notificações">
          <div className={styles.head}>
            <span className={styles.headTitle}>Notificações</span>
            {visibleItems.length > 0 ? (
              <button type="button" className={styles.clearBtn} onClick={handleClear}>
                Limpar
              </button>
            ) : null}
          </div>

          <div className={styles.divider} />

          {visibleItems.length === 0 ? (
            <div className={styles.emptyWrap}>
              <EmptyState
                variant="activity"
                compact
                title="Tudo em dia"
                description="Nenhuma atividade recente por aqui."
              />
            </div>
          ) : (
            <ul className={styles.list}>
              {visibleItems.map((n) => {
                const color = activityColor(n.category);
                const unread = Date.parse(n.occurredAt) > seenAt;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={styles.item}
                      role="menuitem"
                      onClick={() => handleOpenItem(n)}
                    >
                      <span className={styles.itemIcon} style={{ background: color.soft, color: color.strong }}>
                        <Icon name={n.icon} size={14} />
                      </span>
                      <span className={styles.itemBody}>
                        <span className={styles.itemTitle}>{n.title}</span>
                        {n.description ? <span className={styles.itemDesc}>{n.description}</span> : null}
                        <span className={styles.itemTime}>{relativeTime(n.occurredAt)}</span>
                      </span>
                      {unread ? <span className={styles.itemDot} aria-hidden="true" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
