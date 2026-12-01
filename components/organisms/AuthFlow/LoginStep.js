"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "./ui/Button";
import FormField from "./ui/FormField";
import { loginRequest } from "@/lib/api/auth";
import { saveSession } from "@/lib/auth/session";
import { readLoginParams, SESSION_EXPIRED_TEXT } from "@/lib/auth/returnTo";
import styles from "./AuthFlow.module.css";

function BackButton({ onClick }) {
  return (
    <button type="button" className={styles.back} onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M19 12H5M11 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Voltar
    </button>
  );
}

function EyeIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      {!open ? <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> : null}
    </svg>
  );
}

// Login (50/50): e-mail + senha na nossa API.
export default function LoginStep({ headingRef, onBack, onAuthenticated }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [params, setParams] = useState({ returnTo: null, expired: false });
  useEffect(() => { setParams(readLoginParams(window.location.search)); }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const data = await loginRequest(email, password);
      saveSession(data);
      onAuthenticated?.(params.returnTo); // AuthFlow toca a saída (painéis + logo) e redireciona
    } catch (err) {
      setError(err?.message || "Não foi possível entrar. Tente novamente.");
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <BackButton onClick={onBack} />

      <header className={styles.head}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Acesse sua conta
        </h1>
        <p className={styles.subtitle}>Entre com seu e-mail e senha.</p>
      </header>

      {params.expired && !error ? <p className={styles.notice} role="status">{SESSION_EXPIRED_TEXT}</p> : null}
      {error ? <p className={styles.notice} role="alert">{error}</p> : null}

      <div className={styles.fields}>
        <FormField
          id="login-email"
          label="E-mail"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@nayaraone.com.br"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <FormField
          id="login-password"
          label="Senha"
          type={showPassword ? "text" : "password"}
          name="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          suffix={
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={showPassword}
            >
              <EyeIcon open={showPassword} />
            </button>
          }
        />
      </div>

      <div className={styles.forgotRow}>
        <Link href="/esqueci-senha" className={styles.textLink}>Esqueci minha senha</Link>
      </div>

      <Button type="submit" size="lg" className={styles.full} disabled={submitting}>
        {submitting ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
