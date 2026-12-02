"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Button from "@/components/atoms/Button/Button";
import Input from "@/components/atoms/Input/Input";
import Alert from "@/components/molecules/Alert/Alert";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import Modal from "@/components/organisms/Modal/Modal";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { getCurrentUser, getSession, saveSession, isMfaSetupRequired, clearMfaSetupRequired } from "@/lib/auth/session";
import { setupMfa, confirmMfa, disableMfa } from "@/lib/api/mfa";
import { uploadAvatar, deleteAvatar, getUserProfile } from "@/lib/api/users";
import { fetchActivityFeed } from "@/lib/api/audit";
import { activityColor } from "@/lib/audit/activityColors";
import { useCompany } from "@/lib/context/CompanyContext";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncAction, useAsyncState } from "@/lib/asyncState/useAsyncState";
import { formatDate, formatDateTime } from "@/lib/format";
import styles from "./page.module.css";

const MAX_AVATAR_BYTES = 400 * 1024;
const MAX_AVATAR_DIM = 512;

const STATUS_TONE = { ACTIVE: "success", SUSPENDED: "danger", INVITED: "info", INACTIVE: "neutral" };
const STATUS_LABEL = { ACTIVE: "Ativo", SUSPENDED: "Suspenso", INVITED: "Convidado", INACTIVE: "Inativo" };

function dataUrlBytes(dataUrl) {
  const base64 = (dataUrl.split(",")[1] || "");
  return Math.floor((base64.length * 3) / 4);
}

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
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  let quality = 0.9;
  let out = canvas.toDataURL("image/jpeg", quality);
  while (dataUrlBytes(out) > MAX_AVATAR_BYTES && quality > 0.3) {
    quality -= 0.1;
    out = canvas.toDataURL("image/jpeg", quality);
  }
  return out;
}

function Fact({ label, children }) {
  return (
    <div className={styles.fact}>
      <span className={styles.factLabel}>{label}</span>
      <span className={styles.factValue}>{children}</span>
    </div>
  );
}

function InfoRow({ label, children }) {
  return (
    <div className={styles.infoRow}>
      <dt className={styles.infoLabel}>{label}</dt>
      <dd className={styles.infoValue}>{children}</dd>
    </div>
  );
}

export default function PerfilPage() {
  const router = useRouter();
  const { user } = useCompany();
  const userId = user?.id;
  const currentUser = getCurrentUser();

  const profileQuery = useAsyncState(() => getUserProfile(userId), { key: `me:${userId}`, deps: [userId], isEmpty: () => false });
  const profile = profileQuery.data;

  const [activity, setActivity] = useState([]);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    // meaningful:true — o widget mostra só ações de negócio (criou/alterou/logou), nunca o ruído de
    // compliance do DLP (governance.dlp.view), que antes floodava com "visualizou dado sensível" repetido.
    fetchActivityFeed({ userId, meaningful: true, limit: 8 }).then((r) => { if (alive) setActivity(r); }).catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const inputRef = useRef(null);
  useEffect(() => { setAvatarUrl(user?.avatarUrl || null); }, [user?.avatarUrl]);

  function syncSessionAvatar(url) {
    const session = getSession();
    if (!session?.user) return;
    saveSession({ ...session, user: { ...session.user, avatarUrl: url } });
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !userId) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
        reader.readAsDataURL(file);
      });
      let dataUrl = rawDataUrl;
      if (dataUrlBytes(dataUrl) > MAX_AVATAR_BYTES) dataUrl = await downscaleImage(rawDataUrl);
      const result = await uploadAvatar(userId, dataUrl);
      const url = result?.avatarUrl || null;
      setAvatarUrl(url);
      syncSessionAvatar(url);
    } catch (err) {
      setPhotoError(err?.message || "Não foi possível atualizar a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleRemovePhoto() {
    if (!userId) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      await deleteAvatar(userId);
      setAvatarUrl(null);
      syncSessionAvatar(null);
    } catch (err) {
      setPhotoError(err?.message || "Não foi possível remover a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  const [mfaEnabled, setMfaEnabled] = useState(Boolean(currentUser?.mfaEnabled));
  const [mfaRequired, setMfaRequired] = useState(false);
  const [completedRequiredSetup, setCompletedRequiredSetup] = useState(false);
  useEffect(() => { setMfaRequired(isMfaSetupRequired()); }, []);

  function syncMfaEnabledInSession(enabled) {
    const session = getSession();
    if (!session?.user) return;
    saveSession({ ...session, user: { ...session.user, mfaEnabled: enabled } });
  }

  const [step, setStep] = useState("idle");
  const [otpauthUri, setOtpauthUri] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [disableError, setDisableError] = useState("");
  const [disableBusy, setDisableBusy] = useState(false);
  const [disableLocked, setDisableLocked] = useState(false);

  const setupAction = useAsyncAction(() => setupMfa());
  const confirmAction = useAsyncAction((ctx, code) => confirmMfa(code));
  const disableAction = useAsyncAction((ctx, code) => disableMfa(code));
  const BLOCKING = ["PERMISSION_DENIED", "OFFLINE", "RETRY"];
  const blockedAction = [setupAction, confirmAction].find((action) => BLOCKING.includes(action.status));

  useEffect(() => {
    if (!otpauthUri) { setQrDataUrl(""); return; }
    let cancelled = false;
    QRCode.toDataURL(otpauthUri, { margin: 1, width: 220 })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => { if (!cancelled) setQrDataUrl(""); });
    return () => { cancelled = true; };
  }, [otpauthUri]);

  async function handleStartSetup() {
    setError("");
    setBusy(true);
    const outcome = await setupAction.run();
    if (outcome.status === "SUCCESS") {
      setOtpauthUri(outcome.result.otpauthUri);
      setStep("confirm");
    } else if (!BLOCKING.includes(outcome.status)) {
      setError(outcome.error?.message || "Não foi possível iniciar a configuração do MFA.");
    }
    setBusy(false);
  }

  async function handleConfirm() {
    if (!confirmCode.trim()) { setError("Informe o código gerado pelo aplicativo autenticador."); return; }
    setError("");
    setBusy(true);
    const outcome = await confirmAction.run(confirmCode.trim());
    if (outcome.status === "SUCCESS") {
      const { recoveryCodes: codes } = outcome.result;
      setRecoveryCodes(codes);
      setStep("recovery");
      setMfaEnabled(true);
      syncMfaEnabledInSession(true);
      setConfirmCode("");
      if (mfaRequired) { clearMfaSetupRequired(); setMfaRequired(false); setCompletedRequiredSetup(true); }
    } else if (!BLOCKING.includes(outcome.status)) {
      setError(outcome.error?.message || "Código inválido. Tente novamente.");
    }
    setBusy(false);
  }

  function handleFinish() {
    setStep("idle");
    setOtpauthUri("");
    setQrDataUrl("");
    setRecoveryCodes([]);
    if (completedRequiredSetup) router.push("/painel");
  }

  async function handleDisable() {
    if (disableLocked) return;
    if (!disableCode.trim()) { setDisableError("Informe o código atual do seu aplicativo autenticador."); return; }
    setDisableBusy(true);
    setDisableError("");
    const outcome = await disableAction.run(disableCode.trim());
    if (outcome.status === "SUCCESS") {
      setMfaEnabled(false);
      syncMfaEnabledInSession(false);
      setDisableOpen(false);
      setDisableCode("");
      handleFinish();
    } else {
      if (outcome.error?.code === "MFA_LOCKED") setDisableLocked(true);
      setDisableError(outcome.error?.message || "Código inválido — não foi possível desabilitar o MFA.");
    }
    setDisableBusy(false);
  }

  const roles = useMemo(() => (profile?.roles || []).map((r) => r.name).filter(Boolean), [profile]);
  const status = profile?.status || "ACTIVE";

  return (
    <AppShell title="Meu perfil">
      <div className={styles.layout}>
        {/* ---- CARD DE PERFIL (esquerda) ---- */}
        <aside className={styles.profileCard}>
          <div className={styles.cardCover} aria-hidden="true" />
          <div className={styles.cardAvatarWrap}>
            <div className={styles.cardAvatar}>
              <Avatar name={user?.name || ""} src={avatarUrl} size="xl" />
              <button type="button" className={styles.cameraBtn} onClick={() => inputRef.current?.click()} disabled={photoBusy || !userId} aria-label="Alterar foto" title="Alterar foto">
                <Icon name="image" size={15} />
              </button>
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className={styles.fileInput} onChange={handleFile} />
            </div>
          </div>
          <h2 className={styles.cardName}>{user?.name || "—"}</h2>
          <p className={styles.cardEmail}>{profile?.email || currentUser?.email || ""}</p>
          <div className={styles.cardBadges}>
            <Badge tone={STATUS_TONE[status] || "neutral"}>{STATUS_LABEL[status] || status}</Badge>
            {roles.map((r) => <Badge key={r} tone="brand">{r}</Badge>)}
          </div>
          <div className={styles.cardActions}>
            <Button variant="secondary" size="sm" className={styles.fullBtn} onClick={() => inputRef.current?.click()} loading={photoBusy} disabled={!userId}>
              <Icon name="image" size={15} /> Alterar foto
            </Button>
            {avatarUrl ? (
              <button type="button" className={styles.linkBtn} onClick={handleRemovePhoto} disabled={photoBusy}>Remover foto</button>
            ) : null}
          </div>
          {photoError ? <Alert tone="danger" title="Erro">{photoError}</Alert> : null}

          <div className={styles.cardFacts}>
            <Fact label="Empresa">{profile?.company?.name || "—"}</Fact>
            <Fact label="Permissões">{profile?.permissions?.length ?? 0}</Fact>
            <Fact label="Membro desde">{profile?.createdAt ? formatDate(profile.createdAt) : "—"}</Fact>
            <Fact label="Último acesso">{profile?.lastLoginAt ? formatDateTime(profile.lastLoginAt) : "—"}</Fact>
          </div>
        </aside>

        {/* ---- CONTEÚDO (direita) ---- */}
        <div className={styles.content}>
          {mfaRequired ? (
            <Alert tone="warning" title="Configuração de MFA obrigatória">
              Sua empresa exige verificação em duas etapas para o seu perfil de acesso. Configure o MFA abaixo para continuar usando o painel.
            </Alert>
          ) : null}

          <Card title="Informações da conta" subtitle="Seus dados e nível de acesso no sistema">
            <AsyncState result={profileQuery} loadingLabel="Carregando...">
              <dl className={styles.infoList}>
                <InfoRow label="Nome">{user?.name || "—"}</InfoRow>
                <InfoRow label="E-mail">{profile?.email || "—"}</InfoRow>
                <InfoRow label="Empresa">{profile?.company?.name || "—"}</InfoRow>
                <InfoRow label="Papéis">
                  <span className={styles.roleBadges}>{roles.length ? roles.map((r) => <Badge key={r} tone="brand">{r}</Badge>) : "—"}</span>
                </InfoRow>
                <InfoRow label="Status"><Badge tone={STATUS_TONE[status] || "neutral"}>{STATUS_LABEL[status] || status}</Badge></InfoRow>
                <InfoRow label="Último acesso">{profile?.lastLoginAt ? formatDateTime(profile.lastLoginAt) : "—"}</InfoRow>
              </dl>
            </AsyncState>
          </Card>

          <Card title="Segurança — verificação em duas etapas (MFA)" subtitle="Aplicativo autenticador (TOTP) — Google Authenticator, Authy, 1Password, etc.">
            {blockedAction ? <AsyncState result={blockedAction} onRetry={blockedAction === setupAction ? handleStartSetup : handleConfirm} /> : null}
            {error ? <Alert tone="danger" title="Erro">{error}</Alert> : null}

            {step === "idle" && (
              <div className={styles.statusRow}>
                <Badge tone={mfaEnabled ? "success" : "warning"}>{mfaEnabled ? "MFA habilitado" : "MFA não configurado"}</Badge>
                {mfaEnabled ? (
                  <Button variant="danger" size="sm" onClick={() => setDisableOpen(true)}>Desabilitar MFA</Button>
                ) : (
                  <Button size="sm" onClick={handleStartSetup} loading={busy}>Configurar MFA</Button>
                )}
              </div>
            )}

            {step === "confirm" && (
              <div className={styles.setupBlock}>
                <p className={styles.instructions}>1. Escaneie o QR code abaixo com seu aplicativo autenticador (ou copie o código manualmente).</p>
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qrDataUrl} alt="QR code do segredo TOTP" className={styles.qr} />
                ) : null}
                <p className={styles.manualLabel}>Ou copie manualmente:</p>
                <code className={styles.manualCode}>{otpauthUri}</code>
                <p className={styles.instructions}>2. Informe o código gerado pelo aplicativo para confirmar:</p>
                <Input className={styles.codeInput} inputMode="numeric" placeholder="000000" value={confirmCode} onChange={(e) => setConfirmCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleConfirm(); }} />
                <div className={styles.actionsRow}>
                  <Button variant="secondary" onClick={handleFinish}>Cancelar</Button>
                  <Button onClick={handleConfirm} loading={busy}>Confirmar e habilitar</Button>
                </div>
              </div>
            )}

            {step === "recovery" && (
              <div className={styles.setupBlock}>
                <Alert tone="warning" title="Guarde estes códigos agora">
                  Cada código de recuperação só pode ser usado uma vez, e esta é a única vez que eles são exibidos. Guarde em um local seguro (gerenciador de senhas, cofre) — eles permitem entrar mesmo sem acesso ao aplicativo autenticador.
                </Alert>
                <ul className={styles.recoveryList}>
                  {recoveryCodes.map((code) => <li key={code} className={styles.recoveryCode}>{code}</li>)}
                </ul>
                <div className={styles.actionsRow}>
                  <Button onClick={handleFinish}>Já guardei os códigos</Button>
                </div>
              </div>
            )}
          </Card>

          <Card title="Atividade recente" subtitle="Suas últimas ações no sistema">
            {activity.length === 0 ? (
              <EmptyState variant="activity" title="Sem atividade recente" description="Suas ações no sistema aparecem aqui." compact />
            ) : (
              <ul className={styles.activityList}>
                {activity.map((a) => {
                  const c = activityColor(a.category);
                  return (
                    <li key={a.id} className={styles.activityRow}>
                      <span className={styles.activityIcon} style={{ background: c.soft, color: c.strong }}>
                        <Icon name={a.icon || "document"} size={14} />
                      </span>
                      <div className={styles.activityInfo}>
                        <span className={styles.activityTitle}>{a.title}</span>
                        <span className={styles.activityWhen}>{a.detail ? `${formatDateTime(a.occurredAt)} · ${a.detail}` : formatDateTime(a.occurredAt)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={disableOpen}
        onClose={() => { setDisableOpen(false); setDisableCode(""); setDisableError(""); setDisableLocked(false); }}
        title="Desabilitar MFA"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDisableOpen(false)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDisable} loading={disableBusy} disabled={disableLocked}>Desabilitar</Button>
          </>
        }
      >
        {disableError ? (
          <Alert tone={disableLocked ? "warning" : "danger"} title={disableLocked ? "Bloqueado temporariamente" : "Não foi possível desabilitar"}>{disableError}</Alert>
        ) : null}
        <p>Para desabilitar o MFA, confirme o código atual do seu aplicativo autenticador.</p>
        <Input className={styles.codeInput} inputMode="numeric" placeholder="000000" value={disableCode} disabled={disableLocked} onChange={(e) => setDisableCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleDisable(); }} />
      </Modal>
    </AppShell>
  );
}
