import Button from "./ui/Button";
import styles from "./AuthFlow.module.css";

// Abertura (60/40): equipe ou cliente.
export default function GateStep({ headingRef, onStaff, onClient }) {
  return (
    <div className={styles.gate}>
      <div className={styles.gateCopy}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Bem-vindo
        </h1>
        <p className={styles.subtitle}>Como você quer entrar?</p>
      </div>

      <div className={styles.gateActions}>
        <Button size="lg" className={styles.full} onClick={onStaff}>
          Sou da equipe
        </Button>
        <Button variant="outline" size="lg" className={styles.full} onClick={onClient}>
          Sou cliente ou proprietário
        </Button>
      </div>
    </div>
  );
}
