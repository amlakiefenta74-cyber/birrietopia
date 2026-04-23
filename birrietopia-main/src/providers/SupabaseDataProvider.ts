import { db, type AppSettingsRecord, type StoredZReport } from '@/lib/db';
import { buildBusinessScopedSettingsRecord } from '@/lib/businessScope';
import { DexieRepository } from '@/repositories/BaseRepository';
import { syncQueue } from '@/sync/syncQueue';
import type { DataProvider, EntityMap, EntityName, ProviderBootstrapData, ProviderModeState, ProviderSnapshot, SignInInput, UpgradeToProInput } from '@/providers/DataProvider';
import { ensureModeConfig, saveModeConfig } from '@/providers/modeConfig';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { BudgetEntry, Debt, DiftarPerson, Goal, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';

const SETTINGS_RECORD_ID = 'app-settings';

const REMOTE_TABLES: Record<EntityName, string> = {
  wallets: 'wallets',
  transactions: 'orders',
  diftarPeople: 'customers',
  debts: 'debts',
  goals: 'goals',
  invoices: 'invoices',
  inventory: 'items',
  budgets: 'budgets',
  zReports: 'sync_events',
};

export class SupabaseDataProvider implements DataProvider {
  readonly mode = 'PRO_MODE' as const;

  protected settingsRepo = new DexieRepository<AppSettingsRecord>({ entityType: 'settings', table: db.settings, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue });
  protected repositories: { [K in EntityName]: DexieRepository<EntityMap[K]> } = {
    wallets: new DexieRepository<Wallet>({ entityType: 'wallets', table: db.wallets, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    transactions: new DexieRepository<Transaction>({ entityType: 'transactions', table: db.transactions, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    diftarPeople: new DexieRepository<DiftarPerson>({ entityType: 'diftarPeople', table: db.diftarPeople, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    debts: new DexieRepository<Debt>({ entityType: 'debts', table: db.debts, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    goals: new DexieRepository<Goal>({ entityType: 'goals', table: db.goals, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    invoices: new DexieRepository<Invoice>({ entityType: 'invoices', table: db.invoices, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    inventory: new DexieRepository<InventoryItem>({ entityType: 'inventory', table: db.inventory, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    budgets: new DexieRepository<BudgetEntry>({ entityType: 'budgets', table: db.budgets, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
    zReports: new DexieRepository<StoredZReport>({ entityType: 'zReports', table: db.zReports, getContext: () => ({ userStatus: 'PRO', syncEnabled: isSupabaseConfigured() }), syncQueue }),
  };

  async initialize(seed: ProviderBootstrapData): Promise<ProviderSnapshot> {
    const config = ensureModeConfig();
    saveModeConfig({ mode: 'PRO_MODE', licenseTier: 'pro', workspaceId: config.workspaceId ?? `workspace_${config.deviceId}` });
    const snapshot: ProviderSnapshot = {
      settings: (await this.getSettings()) ?? seed.settings,
      wallets: await this.getItems('wallets', { includeDeleted: true }),
      transactions: await this.getItems('transactions', { includeDeleted: true }),
      diftarPeople: await this.getItems('diftarPeople', { includeDeleted: true }),
      debts: await this.getItems('debts', { includeDeleted: true }),
      goals: await this.getItems('goals', { includeDeleted: true }),
      invoices: await this.getItems('invoices', { includeDeleted: true }),
      inventory: await this.getItems('inventory', { includeDeleted: true }),
      budgets: await this.getItems('budgets', { includeDeleted: true }),
      zReports: await this.getItems('zReports', { includeDeleted: true }),
    };

    await this.pullRemoteData();
    return snapshot;
  }

  async getModeState(): Promise<ProviderModeState> {
    const config = ensureModeConfig();
    const session = await supabase?.auth.getSession();
    const user = session?.data.session?.user ?? null;

    return {
      ...config,
      mode: 'PRO_MODE',
      syncEnabled: isSupabaseConfigured() && Boolean(user),
      authEnabled: true,
      cloudConfigured: isSupabaseConfigured(),
      isAuthenticated: Boolean(user),
      userId: user?.id ?? null,
      userEmail: user?.email ?? null,
    };
  }

  getItems<K extends EntityName>(entity: K, options?: { includeDeleted?: boolean }): Promise<EntityMap[K][]> {
    return this.repositories[entity].getAll(options?.includeDeleted);
  }

  saveItem<K extends EntityName>(entity: K, item: EntityMap[K]): Promise<void> {
    return this.repositories[entity].put(item);
  }

  deleteItem<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | undefined> {
    return this.repositories[entity].remove(id);
  }

  saveSettings(settings: AppSettingsRecord): Promise<void> {
    return this.settingsRepo.put({ ...settings, id: SETTINGS_RECORD_ID });
  }

  getSettings(): Promise<AppSettingsRecord | null> {
    return db.settings.get(SETTINGS_RECORD_ID).then((value) => value ?? null);
  }

  async sync(): Promise<void> {
    await syncQueue.processQueue();
    await this.pullRemoteData();
  }

  async upgradeToPro(input: UpgradeToProInput): Promise<ProviderModeState> {
    const next = saveModeConfig({
      mode: 'PRO_MODE',
      licenseTier: 'pro',
      licenseKey: input.licenseKey ?? 'manual-pro',
      workspaceId: input.workspaceName ? `workspace_${input.workspaceName.toLowerCase().replace(/\s+/g, '_')}` : ensureModeConfig().workspaceId ?? `workspace_${ensureModeConfig().deviceId}`,
    });
    return {
      ...next,
      syncEnabled: false,
      authEnabled: true,
      cloudConfigured: isSupabaseConfigured(),
      isAuthenticated: false,
      userId: null,
      userEmail: null,
    };
  }

  async signIn(input: SignInInput): Promise<ProviderModeState> {
    if (!supabase) return this.getModeState();

    if (input.mode === 'signup') {
      await supabase.auth.signUp({
        email: input.email,
        password: input.password ?? generateFallbackPassword(),
        options: {
          data: {
            name: input.name ?? input.email,
          },
        },
      });
    } else if (input.password) {
      await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    }

    await this.ensureWorkspace();
    await this.sync();
    return this.getModeState();
  }

  async sendMagicLink(email: string): Promise<void> {
    if (!supabase) return;
    await supabase.auth.signInWithOtp({ email });
  }

  async signOut(): Promise<void> {
    await supabase?.auth.signOut();
  }

  protected async ensureWorkspace(): Promise<void> {
    if (!supabase) return;
    const session = await supabase.auth.getSession();
    const user = session.data.session?.user;
    if (!user) return;

    const config = ensureModeConfig();
    const workspaceId = config.workspaceId ?? `workspace_${config.deviceId}`;
    saveModeConfig({ workspaceId });

    await supabase.from('profiles').upsert({
      id: user.id,
      email: user.email,
      workspace_id: workspaceId,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });

    await supabase.from('workspaces').upsert({
      id: workspaceId,
      owner_id: user.id,
      name: workspaceId,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });

    await supabase.from('subscriptions').upsert({
      workspace_id: workspaceId,
      plan: 'pro',
      status: 'active',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'workspace_id' });
  }

  protected async pullRemoteData(): Promise<void> {
    if (!supabase) return;
    const modeState = await this.getModeState();
    if (!modeState.isAuthenticated || !modeState.workspaceId) return;

    const localSettings = await this.getSettings();
    const currentBusinessId = localSettings?.currentBusinessId ?? null;

    const { data: remoteSettings } = await supabase.from('settings').select('*').eq('workspace_id', modeState.workspaceId).limit(1);
    if (remoteSettings?.[0]) {
      const scopedSettings = buildBusinessScopedSettingsRecord(remoteSettings[0] as AppSettingsRecord, currentBusinessId ?? undefined);
      await this.settingsRepo.put(scopedSettings);
    }

    for (const [entity, table] of Object.entries(REMOTE_TABLES) as Array<[EntityName, string]>) {
      let query = supabase.from(table).select('*').eq('workspace_id', modeState.workspaceId);
      if (currentBusinessId) {
        query = query.eq('business_id', currentBusinessId);
      }
      const { data } = await query;
      if (!data || data.length === 0) continue;
      await this.repositories[entity].bulkPut(data as EntityMap[typeof entity][]);
    }
  }
}

function generateFallbackPassword(): string {
  return `Birrietopia_${Math.random().toString(36).slice(2)}!`;
}
