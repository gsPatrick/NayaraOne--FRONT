"use client";

import { useState } from "react";
import Button from "./ui/Button";
import FormField from "./ui/FormField";
import styles from "./AuthFlow.module.css";

// Acesso do cliente/proprietário por link seguro (50/50).
export default function ClientStep({ headingRef }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    setSent(true);
  };

  if (sent) {
    return (
      <div className={styles.form}>        <header className={styles.head}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>Link enviado</h1>
          <p className={styles.subtitle}>
            Se este e-mail estiver vinculado a um cadastro, você vai receber um link de acesso em instantes.
          </p>
        </header>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <header className={styles.head}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>Acessar meu contrato</h1>
        <p className={styles.subtitle}>
          Informe o e-mail do seu cadastro. Enviaremos um link seguro para acessar contrato, faturas e informes.
        </p>
      </header>

      <div className={styles.fields}>
        <FormField
          id="client-email"
          label="E-mail cadastrado"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <Button type="submit" size="lg" className={styles.full}>
        Enviar link de acesso
      </Button>
    </form>
  );
}
