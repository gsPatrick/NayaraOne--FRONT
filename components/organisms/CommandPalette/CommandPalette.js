"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import Icon from "@/components/atoms/Icon/Icon";
import Avatar from "@/components/atoms/Avatar/Avatar";
import { activateModalFocus } from "@/lib/a11y/modalFocus";
import { SEARCH_INDEX } from "@/app/painel/_search";
import { normalize, scoreMatch, searchEntities } from "@/lib/search/entitySearch";
import styles from "./CommandPalette.module.css";

const DEFAULT_RESULTS = SEARCH_INDEX.filter((item) => item.group === "Módulos");

export default function CommandPalette({ open, onClose }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [entityResults, setEntityResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => setMounted(true), []);

  // Páginas/módulos/abas (índice estático) pontuadas para ranquear.
  const staticScored = useMemo(() => {
    const nq = normalize(query.trim());
    if (!nq) return [];
    return SEARCH_INDEX
      .map((item) => ({ item, s: scoreMatch(nq, item.label, item.group) }))
      .filter((r) => r.s > 0);
  }, [query]);

  // Entidades reais (imóveis, contatos, condomínios, obras) buscadas ao vivo na API (debounce).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setEntityResults([]); setSearching(false); return undefined; }
    setSearching(true);
    let active = true;
    const timer = window.setTimeout(() => {
      searchEntities(q)
        .then((rows) => { if (active) { setEntityResults(rows); setSearching(false); } })
        .catch(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);

  const results = useMemo(() => {
    const nq = normalize(query.trim());
    if (!nq) return DEFAULT_RESULTS;
    // Entidades vieram da API (já relevantes); pontua pelo rótulo com um piso para não ficarem no fim.
    const entityScored = entityResults.map((item) => ({ item, s: Math.max(scoreMatch(nq, item.label, item.group), 120) }));
    return [...staticScored, ...entityScored]
      .sort((a, b) => b.s - a.s)
      .slice(0, 24)
      .map((r) => r.item);
  }, [query, staticScored, entityResults]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  // M9-D851: a paleta é um diálogo modal: Tab fica preso nela, Esc fecha e o foco volta a quem estava focado antes de Ctrl/Cmd+K.
  useEffect(() => {
    if (!open || !mounted || !panelRef.current) return undefined;
    return activateModalFocus({ container: panelRef.current, onClose: () => onCloseRef.current?.() });
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return undefined;

    function onKeyDown(event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const item = results[activeIndex];
        if (item) {
          onClose();
          router.push(item.href);
        }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, results, activeIndex, onClose, router]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className={styles.backdrop} onMouseDown={onClose}>
      <div className={styles.panel} ref={panelRef} role="dialog" aria-modal="true" aria-label="Busca global" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
        <div className={styles.searchRow}>
          <Icon name="search" size={18} className={styles.searchIcon} />
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar em todo o sistema — imóveis, pessoas, contratos..."
            aria-label="Busca"
          />
          <kbd className={styles.esc}>esc</kbd>
        </div>

        <div className={styles.results}>
          {results.length === 0 ? (
            <p className={styles.empty}>{searching ? "Buscando no sistema…" : <>Nenhum resultado para &ldquo;{query}&rdquo;.</>}</p>
          ) : (
            <ul className={styles.list} role="listbox">
              {results.map((item, index) => (
                <li key={item.href + item.label}>
                  <button
                    type="button"
                    className={[styles.item, index === activeIndex ? styles.active : ""]
                      .filter(Boolean)
                      .join(" ")}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onClose();
                      router.push(item.href);
                    }}
                    role="option"
                    aria-selected={index === activeIndex}
                  >
                    {item.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumb} alt="" className={styles.itemThumb} />
                    ) : item.group === "Contatos" || item.group === "Usuários" ? (
                      <Avatar name={item.label} size="sm" />
                    ) : (
                      <span className={styles.itemIcon}>
                        <Icon name={item.icon} size={16} />
                      </span>
                    )}
                    <span className={styles.itemLabel}>{item.label}</span>
                    <span className={styles.itemSection}>{item.group}</span>
                    <Icon name="chevronRight" size={14} className={styles.itemArrow} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
