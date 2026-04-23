/**
 * Auth Context — Authentication state and role-based access control.
 * Supports Owner and Staff roles with granular permissions.
 * Currently uses localStorage; ready for cloud auth integration.
 */

import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { useSubscription } from '@/context/SubscriptionContext';
import { supabase } from '@/lib/supabase';

export type UserRole = 'owner' | 'staff';

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  businessId?: string;
}

export type Permission =
  | 'transactions.add'
  | 'transactions.edit'
  | 'transactions.delete'
  | 'transactions.view'
  | 'wallets.manage'
  | 'wallets.view'
  | 'debts.manage'
  | 'debts.view'
  | 'inventory.manage'
  | 'inventory.view'
  | 'invoices.manage'
  | 'invoices.view'
  | 'budgets.manage'
  | 'budgets.view'
  | 'settings.manage'
  | 'roles.manage'
  | 'reports.view'
  | 'reports.export';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  owner: [
    'transactions.add', 'transactions.edit', 'transactions.delete', 'transactions.view',
    'wallets.manage', 'wallets.view',
    'debts.manage', 'debts.view',
    'inventory.manage', 'inventory.view',
    'invoices.manage', 'invoices.view',
    'budgets.manage', 'budgets.view',
    'settings.manage', 'roles.manage',
    'reports.view', 'reports.export',
  ],
  staff: [
    'transactions.add', 'transactions.view',
    'wallets.view',
    'debts.view',
    'inventory.view',
    'invoices.view',
    'budgets.view',
    'reports.view',
  ],
};

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isOwner: boolean;
  isStaff: boolean;
  login: (user: AuthUser) => void;
  loginWithCredentials: (input: { email: string; password?: string; name?: string; mode: 'login' | 'signup' }) => Promise<void>;
  sendMagicLink: (email: string) => Promise<void>;
  logout: () => void;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (...permissions: Permission[]) => boolean;
  hasAllPermissions: (...permissions: Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'birrietopia_auth';

function loadAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.loggedIn) {
      return {
        id: parsed.id || 'local_user',
        name: parsed.name || 'User',
        email: parsed.email,
        phone: parsed.phone,
        role: (parsed.role as UserRole) || 'owner',
        businessId: parsed.businessId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { providerMode } = useSubscription();
  const [user, setUser] = useState<AuthUser | null>(() => loadAuthUser());

  useEffect(() => {
    if (providerMode !== 'PRO_MODE' || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const authUser = data.session?.user;
      if (!authUser) return;
      setUser({
        id: authUser.id,
        name: (authUser.user_metadata?.name as string) || authUser.email || 'Pro User',
        email: authUser.email,
        role: 'owner',
        businessId: authUser.user_metadata?.workspace_id as string | undefined,
      });
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const authUser = session?.user;
      if (!authUser) {
        setUser(null);
        return;
      }
      setUser({
        id: authUser.id,
        name: (authUser.user_metadata?.name as string) || authUser.email || 'Pro User',
        email: authUser.email,
        role: 'owner',
        businessId: authUser.user_metadata?.workspace_id as string | undefined,
      });
    });

    return () => listener.subscription.unsubscribe();
  }, [providerMode]);

  const login = useCallback((authUser: AuthUser) => {
    setUser(authUser);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      loggedIn: true,
      ...authUser,
    }));
  }, []);

  const loginWithCredentials = useCallback(async (input: { email: string; password?: string; name?: string; mode: 'login' | 'signup' }) => {
    if (providerMode !== 'PRO_MODE' || !supabase) {
      login({
        id: 'local_user',
        name: input.name || input.email || 'User',
        email: input.email,
        role: 'owner',
      });
      return;
    }

    if (input.mode === 'signup') {
      await supabase.auth.signUp({
        email: input.email,
        password: input.password || `Birrietopia_${Math.random().toString(36).slice(2)}!`,
        options: { data: { name: input.name || input.email } },
      });
    } else if (input.password) {
      await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    }
  }, [login, providerMode]);

  const sendMagicLink = useCallback(async (email: string) => {
    if (providerMode !== 'PRO_MODE' || !supabase) return;
    await supabase.auth.signInWithOtp({ email });
  }, [providerMode]);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    void supabase?.auth.signOut();
  }, []);

  const hasPermission = useCallback((permission: Permission): boolean => {
    if (!user) return true; // Offline mode = full access
    return ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;
  }, [user]);

  const hasAnyPermission = useCallback((...permissions: Permission[]): boolean => {
    return permissions.some(p => hasPermission(p));
  }, [hasPermission]);

  const hasAllPermissions = useCallback((...permissions: Permission[]): boolean => {
    return permissions.every(p => hasPermission(p));
  }, [hasPermission]);

  const value = useMemo<AuthContextType>(() => ({
    user,
    isAuthenticated: !!user,
    isOwner: !user || user.role === 'owner',
    isStaff: user?.role === 'staff',
    login,
    loginWithCredentials,
    sendMagicLink,
    logout,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  }), [user, login, loginWithCredentials, sendMagicLink, logout, hasPermission, hasAnyPermission, hasAllPermissions]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
