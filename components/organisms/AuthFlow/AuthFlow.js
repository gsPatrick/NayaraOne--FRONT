"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BrandMark from "@/components/atoms/BrandMark/BrandMark";
import { getCurrentUser } from "@/lib/auth/session";
import GateStep from "./GateStep";
import LoginStep from "./LoginStep";
import ClientStep from "./ClientStep";
import styles from "./AuthFlow.module.css";

// Quanto da largura o painel visual (esquerda) ocupa em cada etapa
const SPLIT = { gate: 60, login: 50, client: 50 };

const VISUAL_COPY = {
  login: {
    title: "Bom te ver de novo.",
    text: "Seu portfólio de imóveis, contratos e clientes, tudo em um só lugar.",
  },
  client: {
    title: "Acesso do cliente.",
    text: "Veja seu contrato, faturas e informes de rendimentos com segurança.",
  },
};

export default function AuthFlow() {
  const router = useRouter();
  const [step, setStep] = useState("gate");
  const [leaving, setLeaving] = useState(false);
  const headingRef = useRef(null);
  const firstRender = useRef(true);
  const introRef = useRef(true);

  // Intro: ao abrir vindo de um logout, toca a logo e então entra a tela (painéis).
  const [intro, setIntro] = useState(false);
  // Primeira carga normal: a imagem cresce do centro e, depois dela, entram logo + texto.
  const [firstLoad, setFirstLoad] = useState(true);
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("saiu=1")) {
      setFirstLoad(false);
      setIntro(true);
      const t = setTimeout(() => setIntro(false), 1100);
      return () => clearTimeout(t);
    }
    introRef.current = false;
    const t = setTimeout(() => setFirstLoad(false), 1600);
    return () => clearTimeout(t);
  }, []);

  // Leva o foco ao título de cada etapa (leitor de tela e teclado)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (leaving) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [step, leaving]);

  // Saída do login: painéis saem, a logo aparece, depois vai ao painel.
  const handleAuthenticated = (returnTo) => {
    setLeaving(true);
    // Primeiro acesso (conta criada por um admin, senha ainda não definida): o login devolve
    // user.onboardingPending=true. Nesse caso vai ao onboarding, não ao painel/returnTo.
    const destino = getCurrentUser()?.onboardingPending ? "/onboarding" : returnTo || "/painel";
    window.setTimeout(() => router.push(destino), 1750);
  };

  const copy = VISUAL_COPY[step];
  const shellClass = [styles.shell, leaving ? styles.leaving : "", intro ? styles.intro : "", firstLoad ? styles.firstLoad : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClass} data-step={step} style={{ "--split": `${SPLIT[step]}%` }}>
      <aside className={styles.visual}>
        <div className={styles.visualFrame}>
          <div className={styles.scrim} aria-hidden="true" />

          <div className={styles.visualTop}>
            <BrandMark size="sm" tone="light" shape="circle" href="/" title="Nayara One — início" />
            <span className={styles.wordmark}>Nayara Imóveis</span>
          </div>

          <div key={step} className={styles.visualCopy}>
            {copy ? (
              <>
                <p className={styles.visualTitle}>{copy.title}</p>
                <p className={styles.visualText}>{copy.text}</p>
              </>
            ) : (
              <p className={styles.visualTitle}>
                Gestão completa da sua carteira <span className={styles.gold}>imobiliária.</span>
              </p>
            )}
          </div>
        </div>
      </aside>

      <main className={styles.panel}>
        <div key={step} className={styles.panelInner}>
          {step === "gate" && (
            <GateStep headingRef={headingRef} onStaff={() => setStep("login")} onClient={() => setStep("client")} />
          )}
          {step === "login" && <LoginStep headingRef={headingRef} onAuthenticated={handleAuthenticated} />}
          {step === "client" && <ClientStep headingRef={headingRef} />}
        </div>

        {/* Voltar ancorado no canto inferior esquerdo do painel (fora do form, que fica centralizado) */}
        {(step === "login" || step === "client") && !leaving ? (
          <button type="button" className={styles.back} onClick={() => setStep("gate")}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M19 12H5M11 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Voltar
          </button>
        ) : null}
      </main>

      {/* Revelação da marca: aparece no centro quando os painéis saem (login) ou na intro (pós-logout) */}
      <div className={styles.brandReveal} aria-hidden={!leaving && !intro}>
        <span className={styles.brandRevealMark}>
          <BrandMark size={72} tone="dark" />
        </span>
      </div>
    </div>
  );
}
