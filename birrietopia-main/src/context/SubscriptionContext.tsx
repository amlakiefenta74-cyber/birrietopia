/**
 * Subscription Context — Feature flags and plan-based access control.
 * Supports Free and Pro tiers with flexible feature gating.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { ensureModeConfig, saveModeConfig, type ProviderMode } from '@/providers/modeConfig';

export type SubscriptionPlan = 'free' | 'pro_monthly' | 'pro_yearly';
export type FeatureKey =
  | 'cloud_sync'
  | 'multi_device'
  | 'digital_debter'
  | 'multi_wallet'
  | 'export_data'
  | 'advanced_reports'
  | 'team_roles'
  | 'invoices'
  | 'inventory'
  | 'budgets'
  | 'custom_categories';

interface PlanConfig {
  name: string;
  nameAm: string;
  price: number;
  period: 'monthly' | 'yearly' | 'free';
  features: FeatureKey[];
  maxWallets: number;
  maxTransactions: number;
  maxTeamMembers: number;
}

const PLAN_CONFIGS: Record<SubscriptionPlan, PlanConfig> = {
  free: {
    name: 'Free',
    nameAm: 'ነፃ',
    price: 0,
    period: 'free',
    features: ['inventory', 'custom_categories'],
    maxWallets: 2,
    maxTransactions: 100,
    maxTeamMembers: 1,
  },
  pro_monthly: {
    name: 'Pro Monthly',
    nameAm: 'ፕሮ ወርሃዊ',
    price: 150,
    period: 'monthly',
    features: [
      'cloud_sync', 'multi_device', 'digital_debter', 'multi_wallet',
      'export_data', 'advanced_reports', 'team_roles', 'invoices',
      'inventory', 'budgets', 'custom_categories',
    ],
    maxWallets: 20,
    maxTransactions: -1, // unlimited
    maxTeamMembers: 5,
  },
  pro_yearly: {
    name: 'Pro Yearly',
    nameAm: 'ፕሮ ዓመታዊ',
    price: 1500,
    period: 'yearly',
    features: [
      'cloud_sync', 'multi_device', 'digital_debter', 'multi_wallet',
      'export_data', 'advanced_reports', 'team_roles', 'invoices',
      'inventory', 'budgets', 'custom_categories',
    ],
    maxWallets: 20,
    maxTransactions: -1,
    maxTeamMembers: 5,
  },
};

// Feature flags that can be toggled independently of plans (for A/B testing, beta features, etc.)
interface FeatureFlags {
  [key: string]: boolean;
}

interface SubscriptionState {
  plan: SubscriptionPlan;
  trialEndsAt?: string;
  subscribedAt?: string;
  expiresAt?: string;
  licenseKey?: string | null;
}

interface SubscriptionContextType {
  plan: SubscriptionPlan;
  providerMode: ProviderMode;
  deviceId: string;
  workspaceId: string | null;
  licenseKey: string | null;
  planConfig: PlanConfig;
  isPro: boolean;
  isTrial: boolean;
  trialDaysLeft: number;
  hasFeature: (feature: FeatureKey) => boolean;
  canUseFeature: (feature: FeatureKey) => boolean;
  isWithinLimit: (resource: 'wallets' | 'transactions' | 'teamMembers', currentCount: number) => boolean;
  setPlan: (plan: SubscriptionPlan, options?: { licenseKey?: string | null }) => void;
  activateFreeMode: () => void;
  activateProMode: (licenseKey?: string | null) => void;
  startTrial: (durationDays?: number) => void;
  setFeatureFlag: (key: string, enabled: boolean) => void;
  getFeatureFlag: (key: string) => boolean;
  getUpgradeReason: (feature: FeatureKey) => string;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

const SUBSCRIPTION_KEY = 'birrietopia_subscription';
const FEATURE_FLAGS_KEY = 'birrietopia_feature_flags';

function loadSubscription(): SubscriptionState {
  const modeConfig = ensureModeConfig();
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_KEY);
    const parsed = raw ? JSON.parse(raw) : { plan: modeConfig.mode === 'PRO_MODE' ? 'pro_monthly' : 'free' };
    return { ...parsed, plan: parsed.plan ?? (modeConfig.mode === 'PRO_MODE' ? 'pro_monthly' : 'free'), licenseKey: parsed.licenseKey ?? modeConfig.licenseKey ?? null };
  } catch {
    return { plan: modeConfig.mode === 'PRO_MODE' ? 'pro_monthly' : 'free', licenseKey: modeConfig.licenseKey ?? null };
  }
}

function loadFeatureFlags(): FeatureFlags {
  try {
    const raw = localStorage.getItem(FEATURE_FLAGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [subscription, setSubscription] = useState<SubscriptionState>(loadSubscription);
  const [featureFlags, setFeatureFlagsState] = useState<FeatureFlags>(loadFeatureFlags);
  const modeConfig = ensureModeConfig();

  const planConfig = PLAN_CONFIGS[subscription.plan];
  const isPro = subscription.plan !== 'free' || modeConfig.mode === 'PRO_MODE';

  const isTrial = useMemo(() => {
    if (!subscription.trialEndsAt) return false;
    return new Date(subscription.trialEndsAt) > new Date();
  }, [subscription.trialEndsAt]);

  const trialDaysLeft = useMemo(() => {
    if (!subscription.trialEndsAt) return 0;
    const diff = new Date(subscription.trialEndsAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [subscription.trialEndsAt]);

  const hasFeature = useCallback((feature: FeatureKey): boolean => {
    // Feature flags override plan features
    if (featureFlags[feature] !== undefined) return featureFlags[feature];
    if (isTrial) return true; // Trial gets all features
    return planConfig.features.includes(feature);
  }, [planConfig, featureFlags, isTrial]);

  const canUseFeature = useCallback((feature: FeatureKey): boolean => {
    return hasFeature(feature);
  }, [hasFeature]);

  const isWithinLimit = useCallback((resource: 'wallets' | 'transactions' | 'teamMembers', currentCount: number): boolean => {
    if (isTrial) return true;
    const limitMap = { wallets: planConfig.maxWallets, transactions: planConfig.maxTransactions, teamMembers: planConfig.maxTeamMembers };
    const limit = limitMap[resource];
    return limit === -1 || currentCount < limit;
  }, [planConfig, isTrial]);

  const setPlan = useCallback((plan: SubscriptionPlan, options?: { licenseKey?: string | null }) => {
    const nextMode = plan === 'free' ? 'FREE_MODE' : 'PRO_MODE';
    const nextModeConfig = saveModeConfig({
      mode: nextMode,
      licenseTier: nextMode === 'PRO_MODE' ? 'pro' : 'free',
      licenseKey: options?.licenseKey ?? (nextMode === 'PRO_MODE' ? modeConfig.licenseKey ?? 'manual-pro' : null),
      workspaceId: nextMode === 'PRO_MODE' ? modeConfig.workspaceId ?? `workspace_${modeConfig.deviceId}` : modeConfig.workspaceId,
    });
    const newState: SubscriptionState = {
      plan,
      licenseKey: nextModeConfig.licenseKey,
      subscribedAt: new Date().toISOString(),
      expiresAt: plan === 'free' ? undefined :
        new Date(Date.now() + (plan === 'pro_yearly' ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString(),
    };
    setSubscription(newState);
    localStorage.setItem(SUBSCRIPTION_KEY, JSON.stringify(newState));
  }, [modeConfig.deviceId, modeConfig.licenseKey, modeConfig.workspaceId]);

  const activateFreeMode = useCallback(() => {
    setPlan('free', { licenseKey: null });
  }, [setPlan]);

  const activateProMode = useCallback((licenseKey?: string | null) => {
    setPlan(subscription.plan === 'pro_yearly' ? 'pro_yearly' : 'pro_monthly', { licenseKey: licenseKey ?? modeConfig.licenseKey ?? 'manual-pro' });
  }, [modeConfig.licenseKey, setPlan, subscription.plan]);

  const startTrial = useCallback((durationDays = 14) => {
    const newState: SubscriptionState = {
      plan: 'free',
      trialEndsAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString(),
    };
    setSubscription(newState);
    localStorage.setItem(SUBSCRIPTION_KEY, JSON.stringify(newState));
  }, []);

  const setFeatureFlag = useCallback((key: string, enabled: boolean) => {
    setFeatureFlagsState(prev => {
      const next = { ...prev, [key]: enabled };
      localStorage.setItem(FEATURE_FLAGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const getFeatureFlag = useCallback((key: string): boolean => {
    return featureFlags[key] ?? false;
  }, [featureFlags]);

  const getUpgradeReason = useCallback((feature: FeatureKey): string => {
    const reasons: Record<FeatureKey, string> = {
      cloud_sync: 'Upgrade to Pro to sync data across devices',
      multi_device: 'Upgrade to Pro for multi-device access',
      digital_debter: 'Upgrade to Pro for the Digital Debter feature',
      multi_wallet: 'Upgrade to Pro for unlimited wallets',
      export_data: 'Upgrade to Pro to export your data',
      advanced_reports: 'Upgrade to Pro for advanced reports',
      team_roles: 'Upgrade to Pro for team collaboration',
      invoices: 'Upgrade to Pro for invoice management',
      inventory: 'Upgrade to Pro for inventory tracking',
      budgets: 'Upgrade to Pro for budget management',
      custom_categories: 'Upgrade to Pro for custom categories',
    };
    return reasons[feature] || 'Upgrade to Pro to unlock this feature';
  }, []);

  const value = useMemo<SubscriptionContextType>(() => ({
    plan: subscription.plan,
    providerMode: ensureModeConfig().mode,
    deviceId: ensureModeConfig().deviceId,
    workspaceId: ensureModeConfig().workspaceId,
    licenseKey: ensureModeConfig().licenseKey,
    planConfig,
    isPro,
    isTrial,
    trialDaysLeft,
    hasFeature,
    canUseFeature,
    isWithinLimit,
    setPlan,
    activateFreeMode,
    activateProMode,
    startTrial,
    setFeatureFlag,
    getFeatureFlag,
    getUpgradeReason,
  }), [subscription.plan, planConfig, isPro, isTrial, trialDaysLeft, hasFeature, canUseFeature, isWithinLimit, setPlan, activateFreeMode, activateProMode, startTrial, setFeatureFlag, getFeatureFlag, getUpgradeReason]);

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextType {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used within SubscriptionProvider');
  return ctx;
}
