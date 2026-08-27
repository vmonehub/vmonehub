'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type Product = { code: string; label: string; isDefault: boolean };

export type AdminAppTarget = string;

interface AdminAppContextType {
  activeApp: AdminAppTarget;
  setActiveApp: (app: AdminAppTarget) => void;
  availableProducts: Product[];
  isLoadingProducts: boolean;
}

const AdminAppContext = createContext<AdminAppContextType | undefined>(undefined);

export function AdminAppProvider({ children }: { children: ReactNode }) {
  const [activeApp, setActiveApp] = useState<AdminAppTarget>('GLOBAL');
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  // Sync to local storage for persistence across reloads
  useEffect(() => {
    const saved = localStorage.getItem('vm-admin-app-context');
    if (saved) {
      setActiveApp(saved);
    }
  }, []);

  const handleSetActiveApp = (app: AdminAppTarget) => {
    setActiveApp(app);
    localStorage.setItem('vm-admin-app-context', app);
  };

  useEffect(() => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    fetch(`${API_URL}/plans/products`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAvailableProducts(data);
        }
      })
      .catch(err => console.error('Failed to fetch products:', err))
      .finally(() => setIsLoadingProducts(false));
  }, []);

  return (
    <AdminAppContext.Provider value={{ activeApp, setActiveApp: handleSetActiveApp, availableProducts, isLoadingProducts }}>
      {children}
    </AdminAppContext.Provider>
  );
}

export function useAdminApp() {
  const context = useContext(AdminAppContext);
  if (!context) {
    throw new Error('useAdminApp must be used within an AdminAppProvider');
  }
  return context;
}

