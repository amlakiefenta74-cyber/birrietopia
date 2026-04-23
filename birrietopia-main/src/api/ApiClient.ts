/**
 * API Client — Abstraction layer for future backend communication.
 * Supports offline fallback, retry, and error handling.
 * Currently returns local-only responses; ready for cloud integration.
 */

export type ApiStatus = 'online' | 'offline' | 'syncing' | 'error';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  source: 'local' | 'cloud';
}

export interface ApiConfig {
  baseUrl: string;
  timeout: number;
  retryAttempts: number;
  offlineFallback: boolean;
}

const defaultApiConfig: ApiConfig = {
  baseUrl: '',
  timeout: 10000,
  retryAttempts: 3,
  offlineFallback: true,
};

let apiConfig: ApiConfig = { ...defaultApiConfig };
let apiStatus: ApiStatus = 'offline';
const statusListeners: Set<(status: ApiStatus) => void> = new Set();

export function configureApi(config: Partial<ApiConfig>): void {
  apiConfig = { ...apiConfig, ...config };
}

export function getApiStatus(): ApiStatus {
  return apiStatus;
}

export function onApiStatusChange(listener: (status: ApiStatus) => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

function setApiStatus(status: ApiStatus): void {
  apiStatus = status;
  statusListeners.forEach(l => l(status));
}

/**
 * Generic API request with offline fallback.
 * Currently always returns local fallback; ready for cloud integration.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    localFallback?: () => T;
  } = {}
): Promise<ApiResponse<T>> {
  const { localFallback } = options;

  // If no base URL configured (offline-first mode), use local fallback
  if (!apiConfig.baseUrl) {
    if (localFallback) {
      return { success: true, data: localFallback(), source: 'local' };
    }
    return { success: false, error: 'No API configured and no local fallback', source: 'local' };
  }

  // Future: actual HTTP request with retry logic
  // For now, always use local fallback
  if (localFallback) {
    return { success: true, data: localFallback(), source: 'local' };
  }

  return { success: false, error: 'Not implemented', source: 'local' };
}

/**
 * Sync queue for offline mutations to be pushed when online.
 */
export interface SyncQueueItem {
  id: string;
  endpoint: string;
  method: 'POST' | 'PUT' | 'DELETE';
  body: unknown;
  timestamp: string;
  retries: number;
}

const SYNC_QUEUE_KEY = 'birrietopia_sync_queue';

export function getSyncQueue(): SyncQueueItem[] {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addToSyncQueue(item: Omit<SyncQueueItem, 'id' | 'timestamp' | 'retries'>): void {
  const queue = getSyncQueue();
  queue.push({
    ...item,
    id: `sync_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    timestamp: new Date().toISOString(),
    retries: 0,
  });
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    console.warn('[API] Failed to save sync queue');
  }
}

export function clearSyncQueue(): void {
  localStorage.removeItem(SYNC_QUEUE_KEY);
}

export function getSyncQueueSize(): number {
  return getSyncQueue().length;
}
