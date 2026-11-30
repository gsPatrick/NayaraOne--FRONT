"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Button from "@/components/atoms/Button/Button";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import Select from "@/components/atoms/Select/Select";
import Spinner from "@/components/atoms/Spinner/Spinner";
import Alert from "@/components/molecules/Alert/Alert";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import Modal from "@/components/organisms/Modal/Modal";
import Input from "@/components/atoms/Input/Input";
import FormField from "@/components/molecules/FormField/FormField";
import MfaVerifyModal from "@/components/organisms/MfaVerifyModal/MfaVerifyModal";
import MfaSetupRequiredNotice from "@/components/molecules/MfaSetupRequiredNotice/MfaSetupRequiredNotice";
import { isMfaSetupRequired } from "@/lib/errors/mfaSetup";
import { apiFetch } from "@/lib/api/client";
import { listPropertiesLean } from "@/lib/api/properties";
import { listRoles } from "@/lib/api/roles";
import { formatDateTime, formatBRL } from "@/lib/format";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import ReloadAlert from "@/components/molecules/ReloadAlert/ReloadAlert";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { createLatestGuard } from "@/lib/asyncState/latest";
import styles from "./page.module.css";

import { lookupFallback } from "@/lib/asyncState/lookup";
const STATUS_TONE = { ACTIVE: "success", SUSPENDED: "danger" };
const STATUS_LABEL = { ACTIVE: "Ativo", SUSPENDED: "Suspenso" };

export default function UserDetailPage({ params }) {
  // A ficha só vale para o id da rota: se params.id mudar sem remontar, o registro antigo não aparece.
  const [loadedUser, setUser] = useState(null);
  const user = loadedUser && String(loadedUser.id) === String(params.id) ? loadedUser : null;
  const [memberships, setMemberships] = useState([]);
  const [roles, setRoles] = useState([]);
  const [properties, setProperties] = useState([]);
  const [actionError, setActionError] = useState("");
  const [togglingStatus, setTogglingStatus] = useState(false);

  // FIX (homologação 23/09/2026): a ação "Editar" da listagem de usuários levava pra esta
  // tela, que não tinha NENHUM formulário de edição — só suspender acesso e vincular papel.
  // Não havia como corrigir o nome de um usuário cadastrado errado, embora
  // PATCH /users/:id aceite o campo `name`. (O e-mail é imutável no backend: o PATCH
  // responde 200 mas ignora a alteração, então não é oferecido como editável aqui.)
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  // Vincular/revogar papel exige MFA recente — guarda a ação pendente pra reabrir depois que
  // o usuário confirmar o código, em vez de só mostrar o erro cru da API.
  const [pendingMfaAction, setPendingMfaAction] = useState(null); // "assign" | { revoke: membershipId } | "setPassword"
  const [mfaSetupNeeded, setMfaSetupNeeded] = useState(false);

  // ACHADO REAL (auditoria Nayara, rodada 4, 14/10/2026, M4-R01): não existia NENHUM jeito de um
  // usuário recém-criado receber uma senha — nem o admin definia uma, nem havia convite por
  // e-mail — então nenhum segundo usuário conseguia logar de verdade. "Definir senha" fecha essa
  // lacuna via PATCH /users/:id/set-password, que exige MFA recente (ação sensível, mesmo nível
  // de risco de conceder um papel).
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [settingPassword, setSettingPassword] = useState(false);
  const [passwordSetMessage, setPasswordSetMessage] = useState("");

  // M9-D850: o usuário carrega pelo padrão de estados (carregando, 403, sem conexão, tentar de novo); 404 mostra "Usuário não encontrado".
  const latest = useRef(createLatestGuard()).current;
  const userQuery = useAsyncState(
    async () => {
      const isLatest = latest.begin(); // troca rápida de id: só a resposta mais recente grava o estado
      const [apiUser, apiMemberships, apiRoles, apiProperties] = await Promise.all([
        apiFetch(`/users/${params.id}`),
        apiFetch(`/memberships?userId=${params.id}`),
        listRoles(),
        listPropertiesLean().catch(lookupFallback("os imóveis")),
      ]);
      if (isLatest()) {
        setUser(apiUser);
        setMemberships(apiMemberships);
        setRoles(apiRoles);
        setProperties(apiProperties.filter((p) => p.createdBy === params.id));
        setSelectedRoleId(apiRoles[0]?.id || "");
      }
      return apiUser;
    },
    { deps: [params.id], isEmpty: () => false }
  );
  const loadAll = () => userQuery.reload();

  const activeMemberships = useMemo(
    () => memberships.filter((m) => m.status !== "REVOKED"),
    [memberships]
  );

  function openEditModal() {
    setEditName(user.name || "");
    setActionError("");
    setEditOpen(true);
  }

  async function handleSaveEdit() {
    const name = editName.trim();
    if (!name) return;
    setSavingEdit(true);
    setActionError("");
    try {
      const updated = await apiFetch(`/users/${params.id}`, { method: "PATCH", body: { name } });
      setUser(updated);
      setEditOpen(false);
    } catch (err) {
      setActionError(err?.message || "Não foi possível salvar as alterações do usuário.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleStatus() {
    setTogglingStatus(true);
    setActionError("");
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      const updated = await apiFetch(`/users/${params.id}`, { method: "PATCH", body: { status: nextStatus } });
      setUser(updated);
    } catch (err) {
      setActionError(err?.message || "Não foi possível alterar o status do usuário.");
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleAssignRole() {
    if (!selectedRoleId) return;
    setAssigning(true);
    setActionError("");
    setMfaSetupNeeded(false);
    try {
      await apiFetch("/memberships", { method: "POST", body: { userId: params.id, roleId: selectedRoleId } });
      await loadAll();
    } catch (err) {
      if (err?.code === "MFA_STEP_UP_REQUIRED") {
        setPendingMfaAction("assign");
        return;
      }
      if (isMfaSetupRequired(err)) {
        setMfaSetupNeeded(true);
        return;
      }
      setActionError(err?.message || "Não foi possível vincular o papel.");
    } finally {
      setAssigning(false);
    }
  }

  function openPasswordModal() {
    setNewPassword("");
    setPasswordSetMessage("");
    setActionError("");
    setPasswordModalOpen(true);
  }

  async function handleSetPassword() {
    if (newPassword.length < 8) return;
    setSettingPassword(true);
    setActionError("");
    setMfaSetupNeeded(false);
    try {
      await apiFetch(`/users/${params.id}/set-password`, { method: "PATCH", body: { password: newPassword } });
      setPasswordSetMessage("Senha definida. O usuário já pode entrar com a nova senha.");
      setNewPassword("");
    } catch (err) {
      if (err?.code === "MFA_STEP_UP_REQUIRED") {
        setPasswordModalOpen(false);
        setPendingMfaAction("setPassword");
        return;
      }
      if (isMfaSetupRequired(err)) {
        setPasswordModalOpen(false);
        setMfaSetupNeeded(true);
        return;
      }
      setActionError(err?.message || "Não foi possível definir a senha deste usuário.");
    } finally {
      setSettingPassword(false);
    }
  }

  async function handleRevoke(membershipId) {
    setRevokingId(membershipId);
    setActionError("");
    setMfaSetupNeeded(false);
    try {
      await apiFetch(`/memberships/${membershipId}`, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      if (err?.code === "MFA_STEP_UP_REQUIRED") {
        setPendingMfaAction({ revoke: membershipId });
        return;
      }
      if (isMfaSetupRequired(err)) {
        setMfaSetupNeeded(true);
        return;
      }
      setActionError(err?.message || "Não foi possível revogar o vínculo.");
    } finally {
      setRevokingId(null);
    }
  }

  if (userQuery.status === "LOADING" && !user) {
    return (
      <AppShell title="Carregando usuário..." backHref="/painel/usuarios">
        <div className={styles.wrap}>
          <Spinner size="lg" />
        </div>
      </AppShell>
    );
  }

  // 403 na recarga: o cadastro antigo some (nunca fica visível dado que o usuário não pode mais ver).
  if (!user || userQuery.status === "PERMISSION_DENIED") {
    return (
      <AppShell title="Usuário" backHref="/painel/usuarios">
        <div className={styles.wrap}>
          {userQuery.error && userQuery.error.status !== 404 ? (
            <AsyncState result={userQuery} />
          ) : (
            <Alert tone="danger" title="Não foi possível carregar o usuário">Usuário não encontrado.</Alert>
          )}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={user.name} backHref="/painel/usuarios">
      <div className={styles.wrap}>
        <ReloadAlert result={userQuery} />
        <div className={styles.topRow}>
          <div className={styles.headerBlock}>
            <Avatar name={user.name} size="lg" />
            <div>
              <p className={styles.userName}>{user.name}</p>
              <p className={styles.userEmail}>{user.email}</p>
            </div>
          </div>
          <div className={styles.actions}>
            <Badge tone={STATUS_TONE[user.status] || "neutral"}>{STATUS_LABEL[user.status] || user.status}</Badge>
            <Button variant="secondary" onClick={openEditModal}>
              <Icon name="pencil" size={16} /> Editar
            </Button>
            <Button variant="secondary" onClick={openPasswordModal}>
              <Icon name="key" size={16} /> Definir senha
            </Button>
            <Button variant="secondary" onClick={toggleStatus} loading={togglingStatus}>
              <Icon name={user.status === "ACTIVE" ? "ban" : "check"} size={16} />
              {user.status === "ACTIVE" ? "Suspender acesso" : "Reativar acesso"}
            </Button>
          </div>
        </div>

        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
        {mfaSetupNeeded ? <MfaSetupRequiredNotice onDismiss={() => setMfaSetupNeeded(false)} /> : null}

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <Card
              title="Imóveis cadastrados"
              subtitle={`${properties.length} imóve${properties.length === 1 ? "l" : "is"} criado${properties.length === 1 ? "" : "s"} por este usuário`}
              className={styles.section}
            >
              {properties.length === 0 ? (
                <EmptyState icon="building" title="Sem imóveis" description="Nenhum imóvel cadastrado por este usuário ainda." />
              ) : (
                <div className={styles.propertyList}>
                  {properties.map((p) => (
                    <Link href={`/painel/imoveis/${p.id}`} className={styles.propertyRow} key={p.id}>
                      <div className={styles.propertyIcon}>
                        <Icon name="building" size={18} />
                      </div>
                      <div className={styles.propertyInfo}>
                        <span className={styles.propertyName}>{p.name}</span>
                        <span className={styles.propertyMeta}>
                          {p.internalCode} · {p.city} · {p.areaM2} m²
                        </span>
                      </div>
                      <div className={styles.propertyPrice}>
                        {p.activeOffer ? formatBRL(p.activeOffer.askingPrice) : "Sem oferta ativa"}
                        {p.activeOffer?.offerType === "RENT" ? <span className={styles.propertyPriceSuffix}>/mês</span> : null}
                      </div>
                      <Icon name="chevronRight" size={16} className={styles.propertyArrow} />
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card
              title="Atividade & log"
              subtitle="Histórico de ações deste usuário no sistema"
              className={styles.section}
            >
              <EmptyState
                icon="document"
                title="Log de auditoria ainda não exposto pela API"
                description="A API já registra auditoria internamente, mas ainda não existe um endpoint de consulta por usuário — assim que existir, este card passa a listar o histórico real."
              />
            </Card>
          </div>

          <div className={styles.sideCol}>
            <Card title="Resumo">
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Status</span>
                <Badge tone={STATUS_TONE[user.status] || "neutral"}>{STATUS_LABEL[user.status] || user.status}</Badge>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Último acesso</span>
                <span className={styles.summaryValue}>{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Nunca"}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Imóveis cadastrados</span>
                <span className={styles.summaryValue}>{properties.length}</span>
              </div>
            </Card>

            <Card title="Empresas & papéis">
              {activeMemberships.length === 0 ? (
                <EmptyState icon="layers" title="Sem vínculos" description="Este usuário não está vinculado a nenhuma empresa/papel ainda." />
              ) : (
                <div className={styles.list}>
                  {activeMemberships.map((m) => (
                    <div className={styles.listRow} key={m.id}>
                      <span className={styles.listRowLeft}>
                        <Icon name="layers" size={14} />
                        <span className={styles.listRowText}>
                          <span className={styles.listRowCompany}>{m.company?.name || "Sem empresa vinculada"}</span>
                          <span className={styles.listRowUnit}>{m.unit?.name || "Sem unidade — acesso a toda a empresa"}</span>
                        </span>
                      </span>
                      <Badge tone="info">{m.role?.name || "Sem papel"}</Badge>
                      <button
                        type="button"
                        className={styles.revokeBtn}
                        title="Revogar vínculo"
                        aria-label="Revogar vínculo"
                        onClick={() => handleRevoke(m.id)}
                        disabled={revokingId === m.id}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {roles.length > 0 ? (
                <div className={styles.assignRow}>
                  <Select value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)}>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                  </Select>
                  <Button size="sm" onClick={handleAssignRole} loading={assigning}>
                    <Icon name="plus" size={14} /> Vincular papel
                  </Button>
                </div>
              ) : (
                <p className={styles.noRolesNote}>
                  Nenhum papel cadastrado ainda — crie um em{" "}
                  <Link href="/painel/papeis/novo">Papéis & Permissões</Link>.
                </p>
              )}
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar usuário"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancelar</Button>
            <Button onClick={handleSaveEdit} loading={savingEdit} disabled={!editName.trim()}>Salvar alterações</Button>
          </>
        }
      >
        <FormField label="Nome" htmlFor="u-edit-name" required>
          <Input id="u-edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
        </FormField>
        <FormField label="E-mail" htmlFor="u-edit-email" helper="O e-mail de acesso não pode ser alterado depois do cadastro.">
          <Input id="u-edit-email" value={user.email || ""} disabled readOnly />
        </FormField>
      </Modal>

      <Modal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Definir senha"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPasswordModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSetPassword} loading={settingPassword} disabled={newPassword.length < 8}>
              Definir senha
            </Button>
          </>
        }
      >
        <FormField
          label="Nova senha"
          htmlFor="u-new-password"
          required
          helper="Pelo menos 8 caracteres. O usuário poderá entrar com esta senha a partir de agora; todas as sessões ativas dele serão encerradas."
        >
          <Input
            id="u-new-password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </FormField>
        {passwordSetMessage ? <Alert tone="success">{passwordSetMessage}</Alert> : null}
      </Modal>

      <MfaVerifyModal
        open={Boolean(pendingMfaAction)}
        onClose={() => setPendingMfaAction(null)}
        actionLabel={
          pendingMfaAction && pendingMfaAction.revoke
            ? "revogar este vínculo"
            : pendingMfaAction === "setPassword"
            ? "definir a senha deste usuário"
            : "vincular este papel"
        }
        onVerified={async () => {
          const action = pendingMfaAction;
          setPendingMfaAction(null);
          if (action && action.revoke) {
            await handleRevoke(action.revoke);
          } else if (action === "setPassword") {
            await handleSetPassword();
          } else {
            await handleAssignRole();
          }
        }}
      />
    </AppShell>
  );
}
