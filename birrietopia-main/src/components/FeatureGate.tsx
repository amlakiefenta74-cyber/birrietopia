/**
 * FeatureGate — Conditionally render content based on subscription plan.
 * Shows upgrade prompt when feature is not available.
 */

import React from 'react';
import { useSubscription, type FeatureKey } from '@/context/SubscriptionContext';
import { useNavigate } from 'react-router-dom';
import { Crown } from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface FeatureGateProps {
  feature: FeatureKey;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showUpgradePrompt?: boolean;
}

export function FeatureGate({ feature, children, fallback, showUpgradePrompt = true }: FeatureGateProps) {
  const { canUseFeature, getUpgradeReason } = useSubscription();

  if (canUseFeature(feature)) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  if (showUpgradePrompt) {
    return <UpgradePrompt reason={getUpgradeReason(feature)} />;
  }

  return null;
}

function UpgradePrompt({ reason }: { reason: string }) {
  const navigate = useNavigate();
  const { t } = useApp();

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-muted/50 rounded-2xl border border-border text-center">
      <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center mb-3">
        <Crown size={24} className="text-accent" />
      </div>
      <p className="text-sm text-foreground font-medium mb-1">{t('proPlan')}</p>
      <p className="text-xs text-muted-foreground mb-4">{reason}</p>
      <button
        onClick={() => navigate('/subscription')}
        className="px-4 py-2 bg-accent text-accent-foreground rounded-xl text-sm font-medium"
      >
        {t('goPro')}
      </button>
    </div>
  );
}

/**
 * Hook to check feature access inline.
 */
export function useFeatureAccess(feature: FeatureKey) {
  const { canUseFeature, getUpgradeReason, isPro } = useSubscription();
  return {
    hasAccess: canUseFeature(feature),
    upgradeReason: getUpgradeReason(feature),
    isPro,
  };
}
