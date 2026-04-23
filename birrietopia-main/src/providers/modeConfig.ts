import { generateId } from '@/lib/storage';

export type ProviderMode = 'FREE_MODE' | 'PRO_MODE';
export type LicenseTier = 'free' | 'pro';

export interface ModeConfig {
  mode: ProviderMode;
  licenseTier: LicenseTier;
  deviceId: string;
  workspaceId: string | null;
  licenseKey: string | null;
}

const MODE_CONFIG_KEY = 'birrietopia_mode_config';

function createDefaultConfig(): ModeConfig {
  return {
    mode: 'FREE_MODE',
    licenseTier: 'free',
    deviceId: `device_${generateId()}`,
    workspaceId: null,
    licenseKey: null,
  };
}

export function loadModeConfig(): ModeConfig {
  try {
    const raw = localStorage.getItem(MODE_CONFIG_KEY);
    if (!raw) {
      const next = createDefaultConfig();
      localStorage.setItem(MODE_CONFIG_KEY, JSON.stringify(next));
      return next;
    }
    const parsed = JSON.parse(raw) as Partial<ModeConfig>;
    const next: ModeConfig = {
      ...createDefaultConfig(),
      ...parsed,
      deviceId: parsed.deviceId || `device_${generateId()}`,
      workspaceId: parsed.workspaceId ?? null,
      licenseKey: parsed.licenseKey ?? null,
    };
    localStorage.setItem(MODE_CONFIG_KEY, JSON.stringify(next));
    return next;
  } catch {
    const next = createDefaultConfig();
    localStorage.setItem(MODE_CONFIG_KEY, JSON.stringify(next));
    return next;
  }
}

export function saveModeConfig(updates: Partial<ModeConfig>): ModeConfig {
  const current = loadModeConfig();
  const next = { ...current, ...updates };
  localStorage.setItem(MODE_CONFIG_KEY, JSON.stringify(next));
  return next;
}

export function ensureModeConfig(): ModeConfig {
  return loadModeConfig();
}
