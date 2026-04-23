import type { Permission, UserRole } from '@/context/AuthContext';
import type { FeatureKey } from '@/context/SubscriptionContext';

export interface AccessPolicy {
  role: UserRole;
  hasPermission: (permission: Permission) => boolean;
  canUseFeature: (feature: FeatureKey) => boolean;
  isWithinLimit: (resource: 'wallets' | 'transactions' | 'teamMembers', currentCount: number) => boolean;
}

export interface AccessResult {
  allowed: boolean;
  reasonKey?: string;
}

export function allow(): AccessResult {
  return { allowed: true };
}

export function deny(reasonKey: string): AccessResult {
  return { allowed: false, reasonKey };
}

export function requirePermission(policy: AccessPolicy, permission: Permission, reasonKey: string): AccessResult {
  return policy.hasPermission(permission) ? allow() : deny(reasonKey);
}

export function requireFeature(policy: AccessPolicy, feature: FeatureKey, reasonKey: string): AccessResult {
  return policy.canUseFeature(feature) ? allow() : deny(reasonKey);
}

export function requireLimit(
  policy: AccessPolicy,
  resource: 'wallets' | 'transactions' | 'teamMembers',
  currentCount: number,
  reasonKey: string,
): AccessResult {
  return policy.isWithinLimit(resource, currentCount) ? allow() : deny(reasonKey);
}

export function combineAccess(...results: AccessResult[]): AccessResult {
  return results.find((result) => !result.allowed) ?? allow();
}
