import styles from "./Input.module.css";

// Campo do fluxo de login (base do Florin): suporta prefix/suffix (ex.: olho da senha).
export default function Input({ prefix, suffix, invalid = false, className = "", ...props }) {
  return (
    <div className={`${styles.wrap} ${className}`} data-invalid={invalid || undefined}>
      {prefix ? <span className={styles.prefix}>{prefix}</span> : null}
      <input className={styles.input} aria-invalid={invalid || undefined} {...props} />
      {suffix ? <span className={styles.suffix}>{suffix}</span> : null}
    </div>
  );
}
