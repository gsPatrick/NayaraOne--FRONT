import Link from "next/link";
import styles from "./BrandMark.module.css";

// Marca da Nayara Imóveis (símbolo casa + N, dourado sobre preto). Mantém a API antiga
// (size string|number, shape, href, title) para trocar em todos os lugares de uma vez.
export default function BrandMark({ size = "md", tone = "dark", shape = "none", href, title = "Nayara Imóveis", className = "" }) {
  const sizeClass = typeof size === "string" ? styles[`size-${size}`] : undefined;
  const style = typeof size === "number" ? { width: size, height: size } : undefined;

  const content = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/nayara-mark.png"
      alt={title}
      className={[styles.root, styles.mark, sizeClass, styles[`shape-${shape}`], className]
        .filter(Boolean)
        .join(" ")}
      style={style}
    />
  );

  if (href) {
    return (
      <Link href={href} aria-label={title} className={styles.link}>
        {content}
      </Link>
    );
  }

  return content;
}
