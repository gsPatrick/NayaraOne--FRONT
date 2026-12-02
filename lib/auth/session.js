// Sessão real — substitui o mock em lib/mock/session.js para o fluxo de autenticação.
// Guarda os tokens e os dados devolvidos por POST /auth/login (ver docs/INTEGRACAO_API.md).
// Mantém a mesma "forma" de usuário atual ({id, name, email, ...}) esperada pelos componentes
// que hoje consomem lib/mock/session.getCurrentUser().

import { sharedCache } from "@/lib/asyncState/cache";

const KEYS = {
  accessToken: "nayaraone.auth.accessToken",
  refreshToken: "nayaraone.auth.refreshToken",
  sessionId: "nayaraone.auth.sessionId",
  user: "nayaraone.auth.user",
  groupId: "nayaraone.auth.groupId",
  companyId: "nayaraone.auth.companyId",
  roles: "nayaraone.auth.roles",
  permissions: "nayaraone.auth.permissions",
  mfaSetupRequired: "nayaraone.auth.mfaSetupRequired",
};

function isBrowser() {
  return typeof window !== "undefined";
}

export function saveSession({
  accessToken,
  refreshToken,
  sessionId,
  user,
  groupId,
  companyId,
  roles,
  permissions,
  mfaSetupRequired,
}) {
  if (!isBrowser()) return;
  const { localStorage } = window;
  if (accessToken) localStorage.setItem(KEYS.accessToken, accessToken);
  if (refreshToken) localStorage.setItem(KEYS.refreshToken, refreshToken);
  if (sessionId) localStorage.setItem(KEYS.sessionId, sessionId);
  if (user) localStorage.setItem(KEYS.user, JSON.stringify(user));
  if (groupId) localStorage.setItem(KEYS.groupId, groupId);
  if (companyId) localStorage.setItem(KEYS.companyId, companyId);
  if (roles) localStorage.setItem(KEYS.roles, JSON.stringify(roles));
  if (permissions) localStorage.setItem(KEYS.permissions, JSON.stringify(permissions));
  if (mfaSetupRequired) {
    localStorage.setItem(KEYS.mfaSetupRequired, "1");
  } else {
    localStorage.removeItem(KEYS.mfaSetupRequired);
  }
}

// Indica que o login retornou mfaSetupRequired: true (empresa exige MFA para permissões
// sensíveis e o usuário ainda não configurou) — usado pelo AuthGuard para travar a navegação
// em /painel/perfil até a configuração ser concluída.
export function isMfaSetupRequired() {
  if (!isBrowser()) return false;
  return window.localStorage.getItem(KEYS.mfaSetupRequired) === "1";
}

export function clearMfaSetupRequired() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEYS.mfaSetupRequired);
}

export function getSession() {
  if (!isBrowser()) return null;
  const { localStorage } = window;
  const accessToken = localStorage.getItem(KEYS.accessToken);
  if (!accessToken) return null;

  let user = null;
  let roles = [];
  let permissions = [];
  try {
    user = JSON.parse(localStorage.getItem(KEYS.user) || "null");
  } catch {
    user = null;
  }
  try {
    roles = JSON.parse(localStorage.getItem(KEYS.roles) || "[]");
  } catch {
    roles = [];
  }
  try {
    permissions = JSON.parse(localStorage.getItem(KEYS.permissions) || "[]");
  } catch {
    permissions = [];
  }

  return {
    accessToken,
    refreshToken: localStorage.getItem(KEYS.refreshToken) || null,
    sessionId: localStorage.getItem(KEYS.sessionId) || null,
    user,
    groupId: localStorage.getItem(KEYS.groupId) || null,
    companyId: localStorage.getItem(KEYS.companyId) || null,
    roles,
    permissions,
  };
}

export function clearSession() {
  // O cache do último 200 não sobrevive à sessão: outro usuário na mesma aba nunca vê dado do anterior.
  sharedCache.clear();
  if (!isBrowser()) return;
  const { localStorage } = window;
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}



// Compatível com a forma usada por lib/mock/session.getCurrentUser(): retorna
// {id, name, email, ...} do usuário logado, ou null se não houver sessão.
export function getCurrentUser() {
  return getSession()?.user || null;
}

// Tema é preferência pessoal que vive no servidor (user.preferences.theme) e no localStorage
// (mesma chave que o AparenciaTab e o script de boot do layout leem). Ao estabelecer a sessão
// (login), aplicamos o tema do servidor na hora, pra seguir o usuário entre dispositivos.
const THEME_STORAGE_KEY = "nayara-one:theme";
const VALID_THEMES = ["default", "escuro", "onyx"];
export function applyUserTheme(user) {
  if (!isBrowser()) return;
  const theme = user?.preferences?.theme;
  if (!VALID_THEMES.includes(theme)) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* localStorage indisponível — só não persiste */
  }
  if (theme === "default") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
