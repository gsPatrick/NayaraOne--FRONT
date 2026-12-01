import Input from "./Input";
import styles from "./FormField.module.css";

// Rótulo + campo + mensagem (base do Florin).
export default function FormField({ id, label, hint, error, ...inputProps }) {
  const message = error || hint;
  const messageId = message ? `${id}-message` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <Input id={id} invalid={Boolean(error)} aria-describedby={messageId} {...inputProps} />
      {message ? (
        <span id={messageId} className={`${styles.message} ${error ? styles.error : ""}`}>
          {message}
        </span>
      ) : null}
    </div>
  );
}
