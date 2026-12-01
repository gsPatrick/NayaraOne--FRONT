"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/atoms/BrandMark/BrandMark";
import Icon from "@/components/atoms/Icon/Icon";
import Tooltip from "@/components/atoms/Tooltip/Tooltip";
import { NAV_SECTIONS } from "@/app/painel/_nav";
import { hasPermission } from "@/lib/rbac/permissions";
import styles from "./AppSidebar.module.css";

// Esconde do menu qualquer item (ou seção inteira, se ficar vazia) cuja permissão de leitura
// o usuário logado não tem — a API já recusaria a chamada de qualquer forma, isso só evita
// mostrar um link morto. Item sem `permission` (Painel, "Em breve") sempre aparece.
function visibleSections() {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => hasPermission(item.permission)),
  })).filter((section) => section.items.length > 0);
}

export default function AppSidebar({ collapsed, onToggle }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [hoveredItem, setHoveredItem] = useState(null);
  const [sections, setSections] = useState(NAV_SECTIONS);
  const [openMenus, setOpenMenus] = useState(() =>
    new Set(
      NAV_SECTIONS.flatMap((section) => section.items)
        .filter((item) => item.children?.some((child) => pathname === child.href.split("?")[0]) || pathname === item.href)
        .map((item) => item.label)
    )
  );

  useEffect(() => setSections(visibleSections()), []);

  useEffect(() => setMounted(true), []);
  useEffect(() => setHoveredItem(null), [collapsed]);

  function toggleMenu(label) {
    setOpenMenus((prev) => (prev.has(label) ? new Set() : new Set([label])));
  }

  function showItemTooltip(event, label) {
    const rect = event.currentTarget.getBoundingClientRect();
    setHoveredItem({ label, top: rect.top + rect.height / 2, left: rect.right + 8 });
  }

  function hideItemTooltip() {
    setHoveredItem(null);
  }

  return (
    <aside className={[styles.sidebar, collapsed ? styles.collapsed : ""].filter(Boolean).join(" ")}>
      <div className={styles.brandRow}>
        <Link href="/painel" className={styles.brandLink} aria-label="Nayara One">
          <BrandMark size="md" tone="dark" />
          {!collapsed ? <span className={styles.brandWord}>Nayara Imóveis</span> : null}
        </Link>
        <div className={styles.toggleWrap}>
          <Tooltip label={collapsed ? "Expandir menu" : "Recolher menu"} side="right">
            <button
              type="button"
              className={styles.toggle}
              onClick={onToggle}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            >
              <Icon name="chevronRight" size={14} className={collapsed ? undefined : styles.toggleIconFlipped} />
            </button>
          </Tooltip>
        </div>
      </div>

      {mounted && collapsed && hoveredItem
        ? createPortal(
            <span
              className={styles.floatingTooltip}
              style={{ top: hoveredItem.top, left: hoveredItem.left }}
              role="tooltip"
            >
              {hoveredItem.label}
            </span>,
            document.body
          )
        : null}

      <nav className={styles.nav} aria-label="Menu lateral">
        {sections.map((section) => (
          <div
            key={section.label}
            className={[
              styles.section,
              section.admin ? styles.sectionAdmin : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {!collapsed ? (
              <span className={[styles.sectionLabel, section.admin ? styles.sectionLabelAdmin : ""].filter(Boolean).join(" ")}>
                {section.admin ? <Icon name="shield" size={12} className={styles.sectionLabelIcon} /> : null}
                {section.label}
              </span>
            ) : null}
            <ul className={styles.list}>
              {section.items.map((item) => {
                const hasChildren = Boolean(item.children?.length);
                // Item com filhos nunca é "a própria página atual" de verdade — ele renderiza
                // como botão de toggle, nunca como link navegável, e em vários itens do menu o
                // `href` do pai é literalmente igual ao do primeiro filho (ex.: "Compras" e
                // "Requisições de compra" compartilham "/painel/compras"), então um match de
                // `pathname === item.href` aqui não distingue "estou na página do pai" de "estou
                // num filho". Por isso o pai NUNCA usa a pílula cheia (`.active`) — só a barra de
                // acento discreta (`.itemSectionOpen`) quando algum filho (ou o próprio href,
                // tanto faz) bate com a rota atual. A pílula cheia fica exclusiva do filho real.
                const parentSelfActive = !hasChildren && pathname === item.href;
                const hasActiveChild = hasChildren && (pathname === item.href || item.children.some((c) => pathname === c.href.split("?")[0]));
                const active = parentSelfActive || hasActiveChild;
                const menuOpen = openMenus.has(item.label);

                if (hasChildren && !collapsed) {
                  return (
                    <li key={item.label}>
                      <button
                        type="button"
                        className={[
                          styles.item,
                          styles.itemButton,
                          hasActiveChild ? styles.itemSectionOpen : "",
                        ].filter(Boolean).join(" ")}
                        onClick={() => toggleMenu(item.label)}
                        aria-expanded={menuOpen}
                      >
                        <Icon name={item.icon} size={18} className={styles.itemIcon} />
                        <span className={styles.itemLabel}>{item.label}</span>
                        <Icon name="chevronRight" size={14} className={[styles.chevron, menuOpen ? styles.chevronOpen : ""].filter(Boolean).join(" ")} />
                      </button>
                      {menuOpen ? (
                        <ul className={styles.subList}>
                          {item.children.map((child) => (
                            <li key={child.label}>
                              <Link href={child.href} className={[styles.subItem, pathname === child.href.split("?")[0] ? styles.active : ""].filter(Boolean).join(" ")} title={child.label} aria-current={pathname === child.href.split("?")[0] ? "page" : undefined}>
                                <span className={styles.itemLabel}>{child.label}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                }

                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={parentSelfActive ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={[styles.item, active ? styles.active : "", item.soon ? styles.soon : ""]
                        .filter(Boolean)
                        .join(" ")}
                      onMouseEnter={collapsed ? (e) => showItemTooltip(e, item.label) : undefined}
                      onMouseLeave={collapsed ? hideItemTooltip : undefined}
                      onFocus={collapsed ? (e) => showItemTooltip(e, item.label) : undefined}
                      onBlur={collapsed ? hideItemTooltip : undefined}
                    >
                      <Icon name={item.icon} size={18} className={styles.itemIcon} />
                      {!collapsed ? <span className={styles.itemLabel}>{item.label}</span> : null}
                      {!collapsed && item.soon ? <span className={styles.badge}>em breve</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
