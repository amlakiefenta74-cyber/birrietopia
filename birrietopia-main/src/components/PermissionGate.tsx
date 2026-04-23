/**
 * PermissionGate — Conditionally render content based on user role/permissions.
 */

import React from 'react';
import { useAuth, type Permission } from '@/context/AuthContext';

interface PermissionGateProps {
  permission: Permission | Permission[];
  requireAll?: boolean;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PermissionGate({ permission, requireAll = false, children, fallback }: PermissionGateProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions } = useAuth();

  const permissions = Array.isArray(permission) ? permission : [permission];
  const hasAccess = requireAll
    ? hasAllPermissions(...permissions)
    : hasAnyPermission(...permissions);

  if (hasAccess) return <>{children}</>;
  if (fallback) return <>{fallback}</>;
  return null;
}
