import type { AccessPolicy } from '@/lib/accessControl';
import { combineAccess, requireFeature, requireLimit, requirePermission } from '@/lib/accessControl';

/**
 * Enforce team-member creation permissions and Pro plan access.
 */
export function canUserCreateStaffMember(policy: AccessPolicy, currentTeamMemberCount: number) {
  return combineAccess(
    requireFeature(policy, 'team_roles', 'staffFeatureLocked'),
    requirePermission(policy, 'roles.manage', 'staffCreateDenied'),
    requireLimit(policy, 'teamMembers', currentTeamMemberCount, 'staffLimitReached'),
  );
}
