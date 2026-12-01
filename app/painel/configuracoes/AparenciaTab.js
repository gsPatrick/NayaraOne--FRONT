"use client";

import { useEffect, useState } from "react";
import Card from "@/components/molecules/Card/Card";
import Icon from "@/components/atoms/Icon/Icon";
import styles from "./AparenciaTab.module.css";

const THEME_STORAGE_KEY = "nayara-one:theme";

// Aparência é preferência pessoal do navegador (localStorage), aplicada na hora ao documento.
// Mesma chave/comportamento lidos pelo AppShell no carregamento: "onyx" seta
// documentElement.dataset.theme = "onyx"; "default" remove o dataset.theme.
const THEMES = [
  {
    id: "onyx",
    name: "Onyx",
    tag: "Padrão",
    description: "Botões, sidebar e destaques em preto, título em fonte serifada — visual padrão do sistema.",
    preview: { bg: "#F7F5F1", accent: "#0D0D0D", panel: "#0D0D0D" },
  },
  {
    id: "default",
    name: "Dourado (clássico)",
    tag: "Anterior",
    description: "Dourado como cor de destaque principal (CTAs, marca) — visual anterior ao padrão atual.",
    preview: { bg: "#F7F5F1", accent: "#BE9130", panel: "#17130F" },
  },
];

export default function AparenciaTab() {
  const [theme, setTheme] = useState("onyx");

  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    setTheme(stored === "default" ? "default" : "onyx");
  }, []);

  function applyTheme(id) {
    setTheme(id);
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
    if (id === "onyx") {
      document.documentElement.dataset.theme = "onyx";
    } else {
      delete document.documentElement.dataset.theme;
    }
  }

  return (
    <Card
      title="Aparência"
      subtitle="Escolha o estilo visual do seu painel. É só uma preferência deste navegador — não afeta outros usuários nem as regras da empresa."
    >
      <div className={styles.themeGrid}>
        {THEMES.map((t) => {
          const active = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              className={[styles.themeCard, active ? styles.themeCardActive : ""].filter(Boolean).join(" ")}
              onClick={() => applyTheme(t.id)}
            >
              <span className={styles.themePreview} style={{ background: t.preview.bg }}>
                <span className={styles.themePreviewPanel} style={{ background: t.preview.panel }} />
                <span className={styles.themePreviewAccent} style={{ background: t.preview.accent }} />
              </span>
              <span className={styles.themeInfo}>
                <span className={styles.themeName}>
                  {t.name}
                  <span className={styles.themeTag}>{t.tag}</span>
                  {active ? <Icon name="check" size={16} className={styles.themeCheck} /> : null}
                </span>
                <span className={styles.themeDescription}>{t.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
