"use client";

// Host único do ProfileModal: qualquer UserAvatar clicável chama openProfile(userId)
// e o mesmo modal (montado uma vez no layout do painel) abre com o perfil daquele usuário.
// Evita montar um modal por avatar e centraliza o estado de abertura.

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import ProfileModal from "@/components/organisms/ProfileModal/ProfileModal";

const ProfileModalContext = createContext(null);

export function ProfileModalProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [open, setOpen] = useState(false);

  const openProfile = useCallback((id) => {
    if (!id) return;
    setUserId(id);
    setOpen(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const value = useMemo(() => ({ openProfile }), [openProfile]);

  return (
    <ProfileModalContext.Provider value={value}>
      {children}
      <ProfileModal userId={userId} open={open} onClose={close} />
    </ProfileModalContext.Provider>
  );
}

// Retorna { openProfile } — ou um no-op quando não há provider (ex.: fora do painel),
// para que UserAvatar nunca quebre a árvore por falta de contexto.
export function useProfileModal() {
  return useContext(ProfileModalContext) || { openProfile: () => {} };
}
