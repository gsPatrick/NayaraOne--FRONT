import { forwardRef } from "react";
import styles from "./Switch.module.css";

// Toggle estilo iOS: liga/desliga sem digitar. Acessível (role switch via input checkbox nativo).
// Troca direta do Checkbox nas configurações booleanas. onChange recebe o evento (e.target.checked), igual ao Checkbox.
const Switch = forwardRef(function Switch({ label, id, checked = false, onChange, disabled = false, hint, className = "", ...rest }, ref) {
  return (
    <label className={[styles.wrap, disabled ? styles.disabled : "", className].filter(Boolean).join(" ")} htmlFor={id}>
      <span className={styles.text}>
        {label ? <span className={styles.label}>{label}</span> : null}
        {hint ? <span className={styles.hint}>{hint}</span> : null}
      </span>
      <input
        ref={ref}
        type="checkbox"
        role="switch"
        id={id}
        className={styles.input}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        {...rest}
      />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
    </label>
  );
});

export default Switch;
