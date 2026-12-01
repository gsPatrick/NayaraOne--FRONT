import BrandMark from "@/components/atoms/BrandMark/BrandMark";
import styles from "./BrandSplash.module.css";

// Overlay minimalista com a logo revelando (usado na saída/logout).
export default function BrandSplash({ label }) {
  return (
    <div className={styles.overlay} role="status" aria-live="polite">
      <div className={styles.stack}>
        <span className={styles.mark}>
          <BrandMark size={72} tone="dark" />
        </span>
        {label ? <p className={styles.label}>{label}</p> : null}
      </div>
    </div>
  );
}
