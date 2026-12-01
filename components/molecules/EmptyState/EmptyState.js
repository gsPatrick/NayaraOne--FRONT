import styles from "./EmptyState.module.css";

// Ilustrações de linha (herdam currentColor). Centralizadas, para telas sem dados.
const ILLUSTRATIONS = {
  empty: (
    <>
      <path d="M14 24h36l-5 14H19l-5-14Z" className={styles.line} />
      <path d="M14 24l6-9h24l6 9" className={styles.line} />
      <path d="M26 24v3M38 24v3" className={styles.lineSoft} />
      <path d="M22 44h20" className={styles.lineSoft} />
    </>
  ),
  done: (
    <>
      <circle cx="32" cy="31" r="17" className={styles.line} />
      <path d="M24 31l6 6 11-12" className={styles.lineStrong} />
    </>
  ),
  search: (
    <>
      <circle cx="28" cy="27" r="13" className={styles.line} />
      <path d="M38 37l9 9" className={styles.lineStrong} />
      <path d="M22 27h12M28 21v12" className={styles.lineSoft} />
    </>
  ),
  activity: (
    <>
      <path d="M12 34h8l5-12 7 20 5-12h11" className={styles.lineStrong} />
    </>
  ),
};

export default function EmptyState({ variant = "empty", title, description, compact = false }) {
  const art = ILLUSTRATIONS[variant] || ILLUSTRATIONS.empty;
  return (
    <div className={[styles.wrap, compact ? styles.compact : ""].filter(Boolean).join(" ")}>
      <svg className={styles.art} viewBox="0 0 64 56" fill="none" aria-hidden="true">
        {art}
      </svg>
      {title ? <p className={styles.title}>{title}</p> : null}
      {description ? <p className={styles.description}>{description}</p> : null}
    </div>
  );
}
