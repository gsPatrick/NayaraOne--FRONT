"use client";

// Avatar de usuário clicável: mostra a foto (ou iniciais) e, quando clicável e com id,
// abre o ProfileModal compartilhado (via contexto) ou chama onOpenProfile(userId).
// Acessível: vira <button> com aria-label "Ver perfil de <nome>".

import Avatar from "@/components/atoms/Avatar/Avatar";
import { useProfileModal } from "@/lib/context/ProfileModalContext";
import styles from "./UserAvatar.module.css";

export default function UserAvatar({
  user = null,
  name,
  avatarUrl,
  userId,
  size = "sm",
  tone = "default",
  clickable = true,
  onOpenProfile,
}) {
  const { openProfile } = useProfileModal();

  const resolvedName = name ?? user?.name ?? "";
  const resolvedUrl = avatarUrl ?? user?.avatarUrl ?? null;
  const resolvedId = userId ?? user?.id ?? null;

  const avatar = <Avatar name={resolvedName} src={resolvedUrl} size={size} tone={tone} />;

  if (!clickable || !resolvedId) return avatar;

  function handleOpen() {
    if (onOpenProfile) onOpenProfile(resolvedId);
    else openProfile(resolvedId);
  }

  return (
    <button
      type="button"
      className={styles.trigger}
      onClick={(e) => {
        e.stopPropagation();
        handleOpen();
      }}
      aria-label={`Ver perfil de ${resolvedName || "usuário"}`}
    >
      {avatar}
    </button>
  );
}
