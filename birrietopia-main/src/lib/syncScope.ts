export interface SyncScopedPayload extends Record<string, unknown> {
  businessId?: string;
  currentBusinessId?: string;
}

export function resolvePayloadBusinessId(payload: SyncScopedPayload): string | null {
  if (typeof payload.businessId === 'string' && payload.businessId.length > 0) return payload.businessId;
  if (typeof payload.currentBusinessId === 'string' && payload.currentBusinessId.length > 0) return payload.currentBusinessId;
  return null;
}

export function shouldSyncPayloadForBusiness(payload: SyncScopedPayload, currentBusinessId: string | null): boolean {
  const payloadBusinessId = resolvePayloadBusinessId(payload);
  if (!payloadBusinessId || !currentBusinessId) return true;
  return payloadBusinessId === currentBusinessId;
}

export function withRemoteSyncScope(payload: SyncScopedPayload, workspaceId: string | null, currentBusinessId: string | null): SyncScopedPayload {
  const payloadBusinessId = resolvePayloadBusinessId(payload);
  return {
    ...payload,
    workspace_id: workspaceId,
    business_id: payloadBusinessId ?? currentBusinessId,
    updated_at: new Date().toISOString(),
  };
}
