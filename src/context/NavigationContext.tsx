import React, { createContext, useContext, useMemo, useState } from 'react';
import type { AppTab } from '../types/app';

export interface NavigationContextValue {
  activeTab: AppTab;
  setActiveTab: React.Dispatch<React.SetStateAction<AppTab>>;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export const NavigationProvider: React.FC<{
  initialTab?: AppTab;
  children: React.ReactNode;
}> = ({ initialTab = 'home', children }) => {
  const [activeTab, setActiveTab] = useState<AppTab>(initialTab);

  const value = useMemo<NavigationContextValue>(
    () => ({ activeTab, setActiveTab }),
    [activeTab],
  );

  return (
    <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>
  );
};

export function useNavigation(): NavigationContextValue {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used inside NavigationProvider');
  return ctx;
}
