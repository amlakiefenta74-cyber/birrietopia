import type { DataProvider } from '@/providers/DataProvider';
import { LocalDataProvider } from '@/providers/LocalDataProvider';
import { SupabaseDataProvider } from '@/providers/SupabaseDataProvider';
import type { ProviderMode } from '@/providers/modeConfig';

export function createDataProvider(mode: ProviderMode): DataProvider {
  return mode === 'PRO_MODE' ? new SupabaseDataProvider() : new LocalDataProvider();
}
