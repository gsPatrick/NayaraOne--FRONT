"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BrandMark from "@/components/atoms/BrandMark/BrandMark";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Input from "@/components/atoms/Input/Input";
import Button from "@/components/atoms/Button/Button";
import FormField from "@/components/molecules/FormField/FormField";
import Icon from "@/components/atoms/Icon/Icon";
import { getCurrentUser, saveSession, getSession } from "@/lib/auth/session";
import { completeOnboarding, uploadAvatar } from "@/lib/api/users";
import styles from "./page.module.css";

const STEPS = [
  { key: "senha", label: "Senha", title: "Bem-vindo à Nayara Imóveis.", text: "Primeiro, crie uma senha só sua." },
  { key: "perfil", label: "Seu perfil", title: "Quem é você?", text: "Sua foto e seu nome aparecem para a equipe." },
  { key: "preferencias", label: "Tema", title: "Do seu jeito.", text: "Escolha o tema do painel — muda quando quiser." },
  { key: "pronto", label: "Pronto", title: "Tudo pronto!", text: "Sua conta está configurada. Bom trabalho." },
];

// Claro = "default" (dourado clássico), igual à aba Aparência e ao script de tema do layout.
const TEMAS = [
  { id: "default", label: "Claro" },
  { id: "escuro", label: "Escuro" },
  { id: "onyx", label: "Onyx" },
];
const THEME_STORAGE_KEY = "nayara-one:theme";
const MAX_AVATAR_BYTES = 400 * 1024;
const MAX_AVATAR_DIM = 512;

// Força da senha: 3 níveis (fraca / média / forte) por tamanho + variedade.
function avaliarForca(p) {
  if (!p) return { score: 0, label: "", tone: "none" };
  let s = 0;
  if (p.length >= 8) s += 1;
  if (p.length >= 12) s += 1;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s += 1;
  if (/\d/.test(p)) s += 1;
  if (/[^A-Za-z0-9]/.test(p)) s += 1;
  if (p.length < 8 || s <= 2) return { score: 1, label: "Fraca", tone: "weak" };
  if (s === 3) return { score: 2, label: "Média", tone: "medium" };
  return { score: 3, label: "Forte", tone: "strong" };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
}

function dataUrlBytes(dataUrl) {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.floor((base64.length * 3) / 4);
}

// Reduz a imagem (igual ao perfil) para caber no limite de 400 KB do avatar.
async function downscaleImage(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    el.src = dataUrl;
  });
  const scale = Math.min(1, MAX_AVATAR_DIM / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(img, 0, 0, w, h);
  let quality = 0.9;
  let out = canvas.toDataURL("image/jpeg", quality);
  while (dataUrlBytes(out) > MAX_AVATAR_BYTES && quality > 0.3) {
    quality -= 0.1;
    out = canvas.toDataURL("image/jpeg", quality);
  }
  return out;
}

function applyTheme(id) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    /* localStorage indisponível (ex.: janela privada) — só não persiste */
  }
  if (id === "default") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id; // "escuro" ou "onyx"
}

export default function OnboardingPage() {
  const router = useRouter();
  const me = typeof window !== "undefined" ? getCurrentUser() : null;

  const [leaving, setLeaving] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const total = STEPS.length;

  const [senha, setSenha] = useState({ pass: "", confirm: "" });
  const [nome, setNome] = useState(me?.name || "");
  const [foto, setFoto] = useState(null); // data URL (preview + upload)
  const [tema, setTema] = useState(() => {
    if (typeof window === "undefined") return "onyx";
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "default" ? "default" : stored === "escuro" ? "escuro" : "onyx";
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fotoInput = useRef(null);

  // Guarda da rota: sem sessão vai ao login; quem já concluiu o onboarding não fica aqui
  // (durante a animação de saída, `leaving` evita o redirecionamento indevido).
  useEffect(() => {
    const session = getSession();
    if (!session?.accessToken) {
      router.replace("/entrar");
    } else if (!session.user?.onboardingPending && !leaving) {
      router.replace("/painel");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  async function pickImage(file) {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setFoto(dataUrl);
    } catch {
      setError("Não foi possível ler a imagem escolhida.");
    }
  }

  function chooseTheme(id) {
    setTema(id);
    applyTheme(id); // salva e aplica de verdade (mesma chave da aba Aparência)
  }

  const forca = avaliarForca(senha.pass);
  const confirmMismatch = senha.confirm.length > 0 && senha.pass !== senha.confirm;
  const senhaOk = senha.pass.length >= 8 && senha.pass === senha.confirm;
  const canContinue = step.key !== "senha" || senhaOk;

  const next = () => setStepIndex((i) => Math.min(i + 1, total - 1));
  const back = () => setStepIndex((i) => Math.max(i - 1, 0));

  async function finish() {
    if (saving) return;
    setError("");
    const id = me?.id || getSession()?.user?.id;
    if (!id) {
      setError("Sessão expirada. Entre novamente.");
      return;
    }
    setSaving(true);
    try {
      const updated = await completeOnboarding(id, { password: senha.pass, name: nome, theme: tema });
      if (foto) {
        let dataUrl = foto;
        if (dataUrlBytes(dataUrl) > MAX_AVATAR_BYTES) dataUrl = await downscaleImage(foto);
        try {
          await uploadAvatar(id, dataUrl);
        } catch {
          /* a foto é opcional — não bloqueia a conclusão do onboarding */
        }
      }
      applyTheme(tema); // garante tema persistido mesmo se o usuário não trocou na etapa
      // Atualiza a sessão em memória: nome novo e onboarding concluído (não volta ao onboarding).
      const session = getSession();
      if (session?.user) {
        saveSession({
          ...session,
          user: {
            ...session.user,
            name: updated?.name || nome,
            onboardingPending: false,
            preferences: updated?.preferences || { ...(session.user.preferences || {}), theme: tema },
          },
        });
      }
      setLeaving(true);
      window.setTimeout(() => router.push("/painel"), 1050);
    } catch (err) {
      setSaving(false);
      setError(err?.message || "Não foi possível concluir o onboarding. Tente novamente.");
    }
  }

  const primeiroNome = nome.trim().split(" ")[0];

  return (
    <div className={[styles.shell, leaving ? styles.leaving : ""].filter(Boolean).join(" ")}>
      {/* ── Painel visual (esquerda) — igual ao login ── */}
      <aside className={styles.visual}>
        <div className={styles.visualFrame}>
          <div className={styles.scrim} aria-hidden="true" />
          <div className={styles.visualTop}>
            <BrandMark size="sm" tone="light" shape="circle" />
            <span className={styles.wordmark}>Nayara Imóveis</span>
          </div>
          <div key={step.key} className={styles.visualCopy}>
            <p className={styles.visualTitle}>{step.title}</p>
            <p className={styles.visualText}>{step.text}</p>
          </div>
        </div>
      </aside>

      {/* ── Passos (direita) ── */}
      <main className={styles.panel}>
        <div className={styles.panelInner}>
          <div className={styles.progressHead}>
            <span className={styles.stepCount}>Passo {stepIndex + 1} de {total}</span>
            <ol className={styles.dots}>
              {STEPS.map((s, i) => (
                <li key={s.key} className={styles.dot} data-state={i < stepIndex ? "done" : i === stepIndex ? "current" : "todo"} />
              ))}
            </ol>
          </div>

          <div key={step.key} className={[styles.pane, step.key === "pronto" ? styles.paneCenter : ""].filter(Boolean).join(" ")}>
            {step.key === "senha" && (
              <>
                <span className={styles.badge}>Conta criada por Nayara Imóveis</span>
                <h1 className={styles.title}>Crie sua senha</h1>
                <p className={styles.subtitle}>No primeiro acesso, defina uma senha nova e só sua.</p>

                <div className={styles.passGroup}>
                  <FormField label="Nova senha" htmlFor="ob-pass">
                    <Input id="ob-pass" type="password" value={senha.pass}
                      onChange={(e) => setSenha((s) => ({ ...s, pass: e.target.value }))}
                      placeholder="Mínimo 8 caracteres" autoFocus />
                  </FormField>
                  <FormField label="Confirme a senha" htmlFor="ob-pass2" error={confirmMismatch ? "As senhas não coincidem." : undefined}>
                    <Input id="ob-pass2" type="password" value={senha.confirm}
                      onChange={(e) => setSenha((s) => ({ ...s, confirm: e.target.value }))}
                      placeholder="Repita a senha" error={confirmMismatch} />
                  </FormField>

                  {senha.pass ? (
                    <div className={styles.strength} data-tone={forca.tone}>
                      <div className={styles.strengthBar}>
                        <span data-on={forca.score >= 1} />
                        <span data-on={forca.score >= 2} />
                        <span data-on={forca.score >= 3} />
                      </div>
                      <span className={styles.strengthLabel}>Senha {forca.label}</span>
                    </div>
                  ) : null}
                </div>
              </>
            )}

            {step.key === "perfil" && (
              <>
                <h1 className={styles.title}>Seu perfil</h1>
                <p className={styles.subtitle}>Uma foto ajuda a equipe a te reconhecer.</p>
                <div className={styles.avatarRow}>
                  <span className={styles.avatarWrap}>
                    <Avatar name={primeiroNome || "Você"} src={foto} size="xl" />
                    <button type="button" className={styles.avatarBtn} onClick={() => fotoInput.current?.click()} aria-label="Enviar foto">
                      <Icon name="image" size={14} />
                    </button>
                    <input ref={fotoInput} type="file" accept="image/*" className={styles.fileInput}
                      onChange={(e) => pickImage(e.target.files?.[0])} />
                  </span>
                  <div className={styles.avatarText}>
                    <strong>{nome || "Adicione uma foto"}</strong>
                    <span>Foto quadrada, 200×200px+.</span>
                  </div>
                </div>
                <FormField label="Seu nome" htmlFor="ob-perf-nome">
                  <Input id="ob-perf-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo" />
                </FormField>
              </>
            )}

            {step.key === "preferencias" && (
              <>
                <h1 className={styles.title}>Tema</h1>
                <p className={styles.subtitle}>Escolha o estilo visual do seu painel — é só deste navegador.</p>
                <FormField label="Tema">
                  <div className={styles.segmented}>
                    {TEMAS.map((t) => (
                      <button key={t.id} type="button" className={styles.segment} data-active={tema === t.id} onClick={() => chooseTheme(t.id)}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </FormField>
              </>
            )}

            {step.key === "pronto" && (
              <div className={styles.done}>
                <span className={styles.doneMark}><Icon name="check" size={32} /></span>
                <h1 className={styles.title}>Tudo pronto{primeiroNome ? `, ${primeiroNome}` : ""}!</h1>
                <p className={styles.subtitle}>Sua conta está configurada. Você já pode usar o sistema.</p>
                {error ? <p className={styles.errorText} role="alert">{error}</p> : null}
              </div>
            )}
          </div>

          <footer className={[styles.footer, step.key === "pronto" ? styles.footerCenter : ""].filter(Boolean).join(" ")}>
            {stepIndex > 0 && step.key !== "pronto" ? (
              <button type="button" className={styles.back} onClick={back}>Voltar</button>
            ) : <span />}
            {step.key === "pronto" ? (
              <button type="button" className={styles.cta} onClick={finish} disabled={saving}>
                {saving ? "Salvando…" : "Ir para o painel"} <Icon name="chevronRight" size={16} />
              </button>
            ) : (
              <Button onClick={next} disabled={!canContinue}>Continuar</Button>
            )}
          </footer>
        </div>
      </main>

      {/* Transição de saída: a logo revela e então entra no painel */}
      <div className={styles.brandReveal} aria-hidden={!leaving}>
        <span className={styles.revealMark}><BrandMark size={72} tone="dark" /></span>
      </div>
    </div>
  );
}
