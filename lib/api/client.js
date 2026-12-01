// Wrapper de fetch para a API real do Nayara One.
// Entende o envelope {success:true, data} / {success:false, error:{code,message}} e trata
// renovação de sessão (401 -> tenta /auth/refresh uma vez -> repete a chamada original).

import { getSession, saveSession, clearSession } from "@/lib/auth/session";
import { buildLoginUrl } from "@/lib/auth/returnTo";

export class ApiError extends Error {
  constructor(message, { code, status, details, traceId } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code || "UNKNOWN_ERROR";
    this.status = status;
    // M9-D850: código de rastreio da requisição (error.traceId = X-Correlation-Id), mostrado ao usuário em erros inesperados. Nunca stack.
    this.traceId = traceId || null;
    // GAP REAL CORRIGIDO (Marco 5, 12/10/2026): o backend sempre manda `details` no envelope de
    // erro (AppError#details — ver errorHandler.js), mas essa classe descartava o campo. Qualquer
    // fluxo que precisasse de informação estruturada do erro (ex.: closeout bloqueado por
    // pendência, CLOSEOUT_BLOCKED->details.reasons) não tinha como acessar isso no front.
    this.details = details;
  }
}

// URL da API: por padrão fixa no código (evita esquecer de configurar a env var em cada
// domínio de front que subir), mas respeita NEXT_PUBLIC_API_URL quando definida — necessário
// pra rodar/testar contra uma API local (ex.: NEXT_PUBLIC_API_URL=http://localhost:3011/api/v1
// em .env.local), sem esse fallback é impossível testar mudanças de backend antes do deploy.
export function getBaseUrl() {
  // Branch `producao`: fallback aponta para a API de PRODUÇÃO (o EasyPanel não injeta
  // NEXT_PUBLIC_* no build, só em runtime, e no Next essa var é baked em build-time).
  return process.env.NEXT_PUBLIC_API_URL || "https://producao-prd--nayaraone--api.hpztyd.easypanel.host/api/v1";
}

async function parseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function redirectToLogin() {
  if (typeof window !== "undefined") {
    // M9-D850 (K12): leva ao login preservando a rota de retorno e dizendo por quê.
    window.location.href = buildLoginUrl(`${window.location.pathname}${window.location.search}`);
  }
}

let refreshPromise = null;

async function doRefresh() {
  const session = getSession();
  if (!session?.refreshToken) return false;

  if (!refreshPromise) {
    refreshPromise = fetch(`${getBaseUrl()}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    })
      .then(async (response) => {
        const body = await parseBody(response);
        if (!response.ok || !body?.success) return false;
        saveSession(body.data);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

// Step-up MFA centralizado (bug "Aprovar fechamento" sem campo de código, 19/10/2026): toda rota
// da API protegida por requireRecentMfa/assertRecentMfa responde 403 MFA_STEP_UP_REQUIRED quando
// a verificação recente expirou. Em vez de cada tela tratar isso, o <MfaStepUpHost/> (montado no
// layout do painel) registra aqui um handler que abre o MfaVerifyModal e resolve true (código
// verificado) ou false (cancelado). Verificado -> a chamada original é repetida UMA vez.
// Chamadas concorrentes compartilham o mesmo prompt. Sem host montado, o erro segue como antes.
let mfaStepUpHandler = null;
let mfaStepUpPromise = null;

export function setMfaStepUpHandler(handler) {
  mfaStepUpHandler = handler;
  return () => {
    if (mfaStepUpHandler === handler) mfaStepUpHandler = null;
  };
}

function requestMfaStepUp(path) {
  if (!mfaStepUpPromise) {
    mfaStepUpPromise = Promise.resolve(mfaStepUpHandler({ path }))
      .catch(() => false)
      .finally(() => {
        mfaStepUpPromise = null;
      });
  }
  return mfaStepUpPromise;
}

// options: { method, body, headers, skipAuth, skipRefresh, skipMfaStepUp, idempotencyKey, envelope }
// idempotencyKey (M9-D850): o reenvio de uma ação usa a MESMA chave, então a API não repete o efeito.
// envelope (M3CB): devolve { data, pagination, httpStatus } em vez de só `data` — para listas paginadas e para distinguir 200 de 202.
export async function apiFetch(path, options = {}) {
  const { method = "GET", body, headers = {}, skipAuth = false, skipRefresh = false, skipMfaStepUp = false, idempotencyKey, envelope = false } = options;

  const session = skipAuth ? null : getSession();
  // M9-D841: identifica o front web no catálogo de consumidores da API (valor semeado; o administrador pode trocar em Configurações > Governança).
  const finalHeaders = { "Content-Type": "application/json", "X-Client-App": process.env.NEXT_PUBLIC_CLIENT_APP || "nayara-web", ...headers };
  if (session?.accessToken) {
    finalHeaders.Authorization = `Bearer ${session.accessToken}`;
  }
  if (idempotencyKey) finalHeaders["Idempotency-Key"] = idempotencyKey;

  // BUG REAL CORRIGIDO (reportado pelo cliente, 30/09/2026 — "os erros exibidos pro usuário
  // alguns são em código ou inglês"): quando a REDE falha (sem internet, instabilidade, CORS,
  // timeout), o `fetch()` nativo lança um `TypeError` com mensagem em inglês cru — "Failed to
  // fetch" — ANTES de chegar em qualquer tratamento desta função. Toda tela que fazia
  // `.catch((err) => setError(err.message))` mostrava essa string em inglês direto pro
  // usuário. Captura aqui e converte pra uma mensagem em português, clara e acionável.
  // O5 (auditoria M45, 19/10): "Não foi possível conectar ao servidor" intermitente — a API foi
  // reiniciada durante a sessão (deploy/restart leva ~1-3 s) e a leitura em voo caiu. Leituras
  // (GET) são idempotentes: tenta de novo até 2 vezes (1 s, 2 s) antes de mostrar o erro.
  // Escritas NÃO são repetidas (o servidor pode ter recebido o pedido).
  let response;
  const maxAttempts = method === "GET" ? 3 : 1;
  for (let attempt = 1; ; attempt += 1) {
    try {
      response = await fetch(`${getBaseUrl()}${path}`, {
        method,
        headers: finalHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      break;
    } catch {
      if (attempt >= maxAttempts) {
        // status 0 = a requisição não teve resposta (rede caiu): o padrão de estados trata como OFFLINE (M9-D850).
        throw new ApiError("Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.", {
          code: "NETWORK_ERROR",
          status: 0,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }

  const parsed = await parseBody(response);

  // ACHADO REAL (auditoria E2E ciclo 15, fluxo MFA/liquidar): a API usa 401 tanto pra "sessão
  // expirada/token inválido" (deve renovar/deslogar) QUANTO pra erros de NEGÓCIO do step-up MFA
  // (ex.: POST /users/me/mfa/verify com código errado -> 401 MFA_INVALID_CODE). Antes desta
  // correção, QUALQUER 401 disparava o fluxo de refresh+logout — um usuário que digitasse um
  // código MFA errado era deslogado do sistema inteiro em vez de ver o erro inline no modal
  // (MfaVerifyModal). Só os códigos abaixo representam de verdade um token/sessão inválidos.
  // BUG REAL CORRIGIDO (auditoria Marco 6, ciclo 16): TENANT_CONTEXT_MISSING (disparado por
  // tenant.middleware.js quando group_id/company_id/user_id não estão populados no req.auth —
  // mesma família semântica de AUTH_CONTEXT_MISSING) faltava nesta allowlist. Sem ele, esse 401
  // de sessão/contexto inválido caía no branch de "erro de negócio" lá embaixo e era mostrado
  // inline pro usuário em vez de disparar refresh/logout.
  const SESSION_ERROR_CODES = new Set([
    "MISSING_ACCESS_TOKEN",
    "INVALID_ACCESS_TOKEN_CLAIMS",
    "SESSION_INVALID",
    "INVALID_ACCESS_TOKEN",
    "AUTH_CONTEXT_MISSING",
    "TENANT_CONTEXT_MISSING",
  ]);
  const isSessionError = parsed?.error?.code ? SESSION_ERROR_CODES.has(parsed.error.code) : true;

  if (response.status === 401 && !skipAuth && !skipRefresh && isSessionError) {
    const refreshed = await doRefresh();
    if (refreshed) {
      return apiFetch(path, { ...options, skipRefresh: true });
    }
    clearSession();
    redirectToLogin();
    throw new ApiError("Sua sessão expirou. Entre novamente.", { code: "SESSION_EXPIRED", status: 401 });
  }

  if (
    response.status === 403 &&
    parsed?.error?.code === "MFA_STEP_UP_REQUIRED" &&
    !skipMfaStepUp &&
    mfaStepUpHandler
  ) {
    const verified = await requestMfaStepUp(path);
    if (verified) {
      return apiFetch(path, { ...options, skipMfaStepUp: true });
    }
    throw new ApiError("Ação cancelada: a verificação em duas etapas não foi concluída.", {
      code: "MFA_STEP_UP_CANCELLED",
      status: 403,
    });
  }

  if (!response.ok || parsed?.success === false) {
    const error = parsed?.error || {};
    throw new ApiError(error.message || "Erro inesperado ao comunicar com a API.", {
      code: error.code || "UNKNOWN_ERROR",
      status: response.status,
      details: error.details,
      traceId: error.traceId || response.headers.get("x-correlation-id") || null,
    });
  }

  if (envelope) return { data: parsed?.data ?? null, pagination: parsed?.pagination || null, httpStatus: response.status };
  return parsed?.data;
}

// Exposto para a renovação silenciosa proativa de sessão (ver AuthGuard) — reaproveita a mesma
// lógica/trava de concorrência de `doRefresh()`, não duplica.
//
// ACHADO REAL (auditoria Claude Browser, 4 rodadas distintas, 13/10/2026): a sessão expirava em
// ~15 min (JWT_ACCESS_TTL) sem nenhum aviso — o refresh token já existia (TTL de 7 dias), mas só
// era usado de forma REATIVA (depois de um 401 numa chamada de API). Um usuário parado numa tela
// preenchendo um formulário longo, sem disparar nenhuma chamada à API por 15 min, não tinha
// nenhuma renovação acontecendo — ao finalmente submeter, se o refresh falhasse por qualquer
// motivo nesse meio-tempo (ex.: token já teria sido invalidado por outra renovação concorrente
// em outra aba), o usuário era expulso sem aviso e perdia o formulário. Ver useSessionKeeper.
export function refreshSessionSilently() {
  return doRefresh();
}
