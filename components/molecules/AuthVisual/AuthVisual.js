import BrandMark from "@/components/atoms/BrandMark/BrandMark";
import styles from "./AuthVisual.module.css";

// Imagem de fundo: casa de alto padrão ao entardecer (janelas em dourado quente), alinhada à identidade da Nayara Imóveis. Unsplash (licença livre).
export default function AuthVisual() {
  return (
    <div className={styles.visual}>
      <div className={styles.scrim} aria-hidden="true" />

      <div className={styles.content}>
        <div className={styles.brandRow}>
          <BrandMark tone="light" shape="circle" size="md" />
          <span className={styles.wordmark}>Nayara One</span>
        </div>
        <p className={styles.tagline}>
          Gestão completa da sua carteira{" "}
          <span className={styles.accent}>imobiliária.</span>
        </p>
      </div>
    </div>
  );
}
