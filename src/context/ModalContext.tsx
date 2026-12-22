import React, { createContext, useContext, useMemo, useState } from 'react';

export interface ModalContextValue {
  membershipModalOpen: boolean;
  setMembershipModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  membershipModalFocusFeatureId: string | null;
  setMembershipModalFocusFeatureId: React.Dispatch<React.SetStateAction<string | null>>;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  locationModalOpen: boolean;
  setLocationModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipModalFocusFeatureId, setMembershipModalFocusFeatureId] = useState<string | null>(
    null,
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const value = useMemo<ModalContextValue>(
    () => ({
      membershipModalOpen,
      setMembershipModalOpen,
      membershipModalFocusFeatureId,
      setMembershipModalFocusFeatureId,
      commandPaletteOpen,
      setCommandPaletteOpen,
      shortcutsModalOpen,
      setShortcutsModalOpen,
      locationModalOpen,
      setLocationModalOpen,
    }),
    [
      membershipModalOpen,
      membershipModalFocusFeatureId,
      commandPaletteOpen,
      shortcutsModalOpen,
      locationModalOpen,
    ],
  );

  return <ModalContext.Provider value={value}>{children}</ModalContext.Provider>;
};

export function useModals(): ModalContextValue {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModals must be used inside ModalProvider');
  return ctx;
}
