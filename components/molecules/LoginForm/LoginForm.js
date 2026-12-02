"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Input from "@/components/atoms/Input/Input";
import Button from "@/components/atoms/Button/Button";
import FormField from "@/components/molecules/FormField/FormField";
import AuthTransition from "@/components/organisms/AuthTransition/AuthTransition";
import Alert from "@/components/molecules/Alert/Alert";
import { loginRequest } from "@/lib/api/auth";
import { saveSession, applyUserTheme } from "@/lib/auth/session";
import { readLoginParams, SESSION_EXPIRED_TEXT } from "@/lib/auth/returnTo";
import styles from "./LoginForm.module.css";

function EyeIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      {!open ? <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> : null}
    </svg>
  );
}

export default function LoginForm() {
  const router = useRouter();
  const [stage, setStage] = useState("form"); // form | entering
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // M9-D850 (K12): vindo de um 401, avisa que a sessão expirou e, depois de entrar, volta à rota de origem.
  const [params, setParams] = useState({ returnTo: null, expired: false });
  useEffect(() => { setParams(readLoginParams(window.location.search)); }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (stage !== "form" || submitting) return;

    const formData = new FormData(event.target);
    const email = formData.get("email");
    const password = formData.get("password");

    setError("");
    setSubmitting(true);
    try {
      const data = await loginRequest(email, password);
      saveSession(data);
      applyUserTheme(data.user); // aplica o tema salvo no servidor
      setStage("entering");
      window.setTimeout(() => router.push(params.returnTo || "/painel"), 1500);
    } catch (err) {
      setError(err?.message || "Não foi possível entrar. Tente novamente.");
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.heading}>
        <h1 className={styles.title}>Acesse sua conta</h1>
        <p className={styles.subtitle}>Entre com seu e-mail e senha.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        {params.expired && !error ? <Alert tone="info">{SESSION_EXPIRED_TEXT}</Alert> : null}
        {error ? <Alert tone="danger" title="Não foi possível entrar">{error}</Alert> : null}

        <div className={styles.fields}>
          <FormField label="E-mail" htmlFor="login-email" required>
            <Input id="login-email" className={styles.input} type="email" name="email" placeholder="voce@nayaraone.com.br" autoComplete="email" required />
          </FormField>

          <FormField label="Senha" htmlFor="login-password" required>
            <div className={styles.inputWrap}>
              <Input
                id="login-password"
                className={`${styles.input} ${styles.inputWithSuffix}`}
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Sua senha"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className={styles.eye}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </FormField>
        </div>

        <div className={styles.forgotRow}>
          <Link href="/esqueci-senha" className={styles.textLink}>Esqueci minha senha</Link>
        </div>

        <Button type="submit" size="lg" className={styles.submit} loading={submitting}>
          Entrar
        </Button>

        <p className={styles.support}>Problemas para entrar? Fale com o suporte.</p>
      </form>

      {stage === "entering" ? <AuthTransition variant="enter" label="Entrando" /> : null}
    </div>
  );
}
