"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/atoms/Icon/Icon";
import { activateModalFocus } from "@/lib/a11y/modalFocus";
import styles from "./Modal.module.css";

export default function Modal({ open, onClose, title, children, footer, size = "md" }) {
  const ref = useRef(null);
  // Portal para o body: o overlay é position:fixed e, dentro de um ancestral com transform/filter/
  // animação (cards, painéis com stepIn etc.), o fixed passa a se ancorar nesse ancestral — o modal
  // deixava de centralizar na tela, cortava e pedia scroll. No body, o fixed volta a ser a viewport.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  // BUG REAL CRÍTICO CORRIGIDO (achado pelo cliente, 30/09/2026): este efeito tinha `onClose`
  // nas dependências, mas todo chamador passa `onClose={() => setXOpen(false)}` — uma função
  // NOVA a cada render do componente pai. Qualquer `onChange` de um campo controlado dentro do
  // modal (ex.: digitar num <Input>) causa um re-render do pai, recria `onClose`, o efeito
  // via dependência muda e reroda, chamando `ref.current.focus()` de novo — isso tira o foco
  // do campo que o usuário acabou de digitar, UM CARACTERE DE CADA VEZ. Guarda `onClose` numa
  // ref (sempre atualizada, nunca entra como dependência) para o listener de Escape usar a
  // versão mais recente sem forçar o efeito a reexecutar a cada render do pai.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || !ref.current) return undefined;
    // Trava o scroll do fundo enquanto o diálogo está aberto (o conteúdo rola dentro do próprio modal).
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // M9-D851: Tab fica preso no diálogo, Esc fecha e o foco volta ao botão que abriu (lib/a11y/modalFocus.js).
    const releaseFocus = activateModalFocus({ container: ref.current, onClose: () => onCloseRef.current?.() });
    return () => {
      document.body.style.overflow = prevOverflow;
      releaseFocus?.();
    };
  }, [open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className={styles.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div
        className={[styles.modal, size === "lg" ? styles.modalLg : ""].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className={styles.header}>
          <h3 className={styles.title}>{title}</h3>
          <button className={styles.close} onClick={onClose} aria-label="Fechar">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}
