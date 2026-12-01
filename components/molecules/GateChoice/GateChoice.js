import Button from "@/components/atoms/Button/Button";
import styles from "./GateChoice.module.css";

export default function GateChoice({ onSelectStaff, onSelectClient }) {
  return (
    <div className={styles.wrap}>
      <div className={styles.heading}>
        <h1 className={styles.title}>Bem-vindo</h1>
        <p className={styles.subtitle}>Como você quer entrar?</p>
      </div>

      <div className={styles.actions}>
        <Button variant="primary" size="lg" className={`${styles.cta} ${styles.ctaGold}`} onClick={onSelectStaff}>
          Sou da equipe
        </Button>
        <Button variant="secondary" size="lg" className={styles.cta} onClick={onSelectClient}>
          Sou cliente ou proprietário
        </Button>
      </div>
    </div>
  );
}
