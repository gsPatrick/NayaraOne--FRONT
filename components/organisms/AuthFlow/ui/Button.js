import Link from "next/link";
import styles from "./Button.module.css";

// Botão do fluxo de login (base do Florin, escopado na tela de login).
export default function Button({ variant = "primary", size = "md", href, className = "", children, ...props }) {
  const classes = [styles.button, styles[variant], styles[size], className].filter(Boolean).join(" ");

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}
