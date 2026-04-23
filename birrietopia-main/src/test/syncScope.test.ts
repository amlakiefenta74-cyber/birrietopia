import { describe, expect, it } from 'vitest';
import { resolvePayloadBusinessId, shouldSyncPayloadForBusiness, withRemoteSyncScope } from '@/lib/syncScope';

describe('syncScope', () => {
  it('resolves business ids from sync payloads', () => {
    expect(resolvePayloadBusinessId({ businessId: 'business-a' })).toBe('business-a');
    expect(resolvePayloadBusinessId({ currentBusinessId: 'business-b' })).toBe('business-b');
    expect(resolvePayloadBusinessId({ id: 'txn-1' })).toBeNull();
  });

  it('blocks sync for records from other businesses', () => {
    expect(shouldSyncPayloadForBusiness({ businessId: 'business-a' }, 'business-a')).toBe(true);
    expect(shouldSyncPayloadForBusiness({ businessId: 'business-a' }, 'business-b')).toBe(false);
    expect(shouldSyncPayloadForBusiness({ id: 'txn-1' }, 'business-b')).toBe(true);
  });

  it('adds workspace and business ownership to remote payloads', () => {
    const scoped = withRemoteSyncScope({ id: 'txn-1', businessId: 'business-a' }, 'workspace-1', 'business-b');

    expect(scoped.workspace_id).toBe('workspace-1');
    expect(scoped.business_id).toBe('business-a');
    expect(typeof scoped.updated_at).toBe('string');
  });
});
