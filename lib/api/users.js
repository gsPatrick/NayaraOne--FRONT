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

// DELETE /users/:id/avatar -> { avatarUrl: null }
export async function deleteAvatar(id) {
  return apiFetch(`/users/${id}/avatar`, { method: "DELETE" });
}

// GET /users -> [{ id, name, email, status, lastLoginAt, avatarUrl, ... }]
export async function listUsers() {
  const data = await apiFetch("/users");
  return Array.isArray(data) ? data : [];
}
