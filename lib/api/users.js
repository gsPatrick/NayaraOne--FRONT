// Chamadas ao módulo de Usuários da API real.
// Perfil público do usuário, foto (avatar) e listagem — usados pelo UserAvatar/ProfileModal
// e pela página de perfil. apiFetch já devolve o `.data` do envelope.

import { apiFetch } from "@/lib/api/client";

// GET /users/:id/profile -> { id, name, email, status, createdAt, lastLoginAt, avatarUrl,
// roles:[{name}], permissions:[string], company:{id,name} }
export async function getUserProfile(id) {
  return apiFetch(`/users/${id}/profile`);
}

// POST /users/:id/avatar { imageDataUrl } -> { avatarUrl }
// imageDataUrl: data URL (png/jpeg/webp), <= 400KB.
export async function uploadAvatar(id, imageDataUrl) {
  return apiFetch(`/users/${id}/avatar`, { method: "POST", body: { imageDataUrl } });
}

// POST /users/:id/onboarding { password, name? } -> usuário público { ..., onboardingPending:false }
// Primeiro acesso: define a senha nova e (opcional) o nome, e marca o onboarding como concluído.
// Só funciona para a própria conta e enquanto o onboarding está pendente (a API recusa senão).
export async function completeOnboarding(id, { password, name, theme } = {}) {
  const body = { password };
  if (typeof name === "string" && name.trim()) body.name = name.trim();
  if (theme) body.preferences = { theme };
  return apiFetch(`/users/${id}/onboarding`, { method: "POST", body });
}

// PATCH /users/:id/preferences { preferences: { theme } } -> usuário público com preferences.
// Persiste a preferência pessoal de interface (tema) no servidor, pra seguir o usuário entre dispositivos.
export async function updatePreferences(id, preferences) {
  return apiFetch(`/users/${id}/preferences`, { method: "PATCH", body: { preferences } });
}

// DELETE /users/:id/avatar -> { avatarUrl: null }
export async function deleteAvatar(id) {
  return apiFetch(`/users/${id}/avatar`, { method: "DELETE" });
}

// GET /users -> [{ id, name, email, status, lastLoginAt, avatarUrl, ... }]
export async function listUsers() {
  const data = await apiFetch("/users");
  return Array.isArray(data) ? data : [];
}
