"use client";

import { useEffect, useRef, useState } from "react";
import Input from "@/components/atoms/Input/Input";
import Icon from "@/components/atoms/Icon/Icon";
import ProtectedValue from "@/components/molecules/ProtectedValue/ProtectedValue";
import { listPeoplePage } from "@/lib/api/people";
import styles from "./PersonPicker.module.css";

// Campo de busca de contatos já cadastrados — substitui o texto livre de nome do
// proprietário/locatário por um vínculo real (personId) com o cadastro de Contatos.
//
// PERF (30/11/2026): antes este campo baixava TODA a base de pessoas (milhares, ~30s) e filtrava
// no cliente, travando qualquer formulário que o usasse. Agora busca no servidor (type-ahead com
// debounce), trazendo só os ~6 melhores resultados do termo digitado — /people?search=&limit=6.
export default function PersonPicker({ id, value, personId, onSelect, placeholder = "Buscar contato pelo nome...", unlinkedHint }) {
  const [query, setQuery] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState([]);
  const [loadError, setLoadError] = useState("");
  const wrapRef = useRef(null);

  useEffect(() => setQuery(value || ""), [value]);

  // Busca no servidor com debounce: só dispara a partir de 2 caracteres.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) { setMatches([]); return undefined; }
    let cancelled = false;
    const t = setTimeout(() => {
      listPeoplePage({ search: term, pageSize: 6 })
        .then((res) => { if (!cancelled) { setMatches((res.items || []).filter((p) => p.status !== "MERGED")); setLoadError(""); } })
        .catch((err) => { if (!cancelled) setLoadError(err.message || "Erro ao buscar contatos."); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  useEffect(() => {
    function onClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function pick(person) {
    setQuery(person.legalName);
    setOpen(false);
    onSelect({ name: person.legalName, personId: person.id });
  }

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.inputRow}>
        <Icon name="search" size={14} className={styles.searchIcon} />
        <Input
          id={id}
          placeholder={placeholder}
          value={query}
          className={styles.input}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            onSelect({ name: e.target.value, personId: null });
          }}
          onFocus={() => setOpen(true)}
        />
        {personId ? <Icon name="check" size={14} className={styles.linkedIcon} /> : null}
      </div>
      {open && matches.length > 0 ? (
        <ul className={styles.dropdown}>
          {matches.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.option} onClick={() => pick(p)}>
                <span className={styles.optionName}>{p.legalName}</span>
                <span className={styles.optionDoc}><ProtectedValue classification="RESTRICTED" resourceType="people.person" resourceId={p.id} field="taxIdNormalized" value={p.taxIdNormalized} /></span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {loadError ? (
        <span className={styles.unlinkedHint}>Não foi possível carregar os contatos cadastrados: {loadError}</span>
      ) : personId ? (
        <span className={styles.linkedHint}>Vinculado ao cadastro de Contatos</span>
      ) : query.trim() ? (
        // BUG REAL CORRIGIDO (auditoria Claude Browser, rodada final, 13/10/2026): esta dica
        // genérica ("será salvo apenas como texto") contradiz usos onde texto livre NÃO é
        // aceito (ex: proprietário de imóvel, que exige personId real) — a tela mostrava as
        // duas mensagens opostas ao mesmo tempo. `unlinkedHint` deixa o chamador sobrescrever
        // o texto quando o comportamento real é diferente do padrão.
        <span className={styles.unlinkedHint}>
          {unlinkedHint || "Nenhum contato selecionado — será salvo apenas como texto."}
        </span>
      ) : null}
    </div>
  );
}
