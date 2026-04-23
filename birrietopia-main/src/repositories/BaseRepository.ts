import type { Table } from 'dexie';

export type UserStatus = 'FREE' | 'PRO';
export type SyncOperation = 'create' | 'update' | 'delete';

export interface SyncableEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface RepositoryContext {
  userStatus: UserStatus;
  syncEnabled: boolean;
}

export interface SyncQueueWriter<T extends SyncableEntity> {
  enqueue: (operation: SyncOperation, entityType: string, payload: T) => Promise<void>;
}

export interface Repository<T extends SyncableEntity> {
  getAll(includeDeleted?: boolean): Promise<T[]>;
  getById(id: string): Promise<T | undefined>;
  put(item: T): Promise<void>;
  bulkPut(items: T[]): Promise<void>;
  update(id: string, updates: Partial<T>): Promise<T | undefined>;
  remove(id: string): Promise<T | undefined>;
  setAll(items: T[]): Promise<void>;
}

interface DexieRepositoryOptions<T extends SyncableEntity> {
  entityType: string;
  table: Table<T, string>;
  getContext: () => RepositoryContext;
  syncQueue: SyncQueueWriter<T>;
}

export class DexieRepository<T extends SyncableEntity> implements Repository<T> {
  constructor(private readonly options: DexieRepositoryOptions<T>) {}

  async getAll(includeDeleted = false): Promise<T[]> {
    const rows = await this.options.table.orderBy('updatedAt').reverse().toArray();
    return includeDeleted ? rows : rows.filter((row) => row.deletedAt === null);
  }

  getById(id: string): Promise<T | undefined> {
    return this.options.table.get(id);
  }

  async put(item: T): Promise<void> {
    await this.options.table.put(item);
    await this.enqueueSync('create', item);
  }

  async bulkPut(items: T[]): Promise<void> {
    await this.options.table.bulkPut(items);
  }

  async update(id: string, updates: Partial<T>): Promise<T | undefined> {
    const current = await this.options.table.get(id);
    if (!current) return undefined;

    const next = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    } as T;

    await this.options.table.put(next);
    await this.enqueueSync('update', next);
    return next;
  }

  async remove(id: string): Promise<T | undefined> {
    const current = await this.options.table.get(id);
    if (!current) return undefined;

    const next = {
      ...current,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as T;

    await this.options.table.put(next);
    await this.enqueueSync('delete', next);
    return next;
  }

  async setAll(items: T[]): Promise<void> {
    await this.options.table.clear();
    if (items.length > 0) {
      await this.options.table.bulkPut(items);
    }
  }

  private async enqueueSync(operation: SyncOperation, payload: T): Promise<void> {
    const { userStatus, syncEnabled } = this.options.getContext();
    if (userStatus !== 'PRO' || !syncEnabled) return;

    await this.options.syncQueue.enqueue(operation, this.options.entityType, payload);
  }
}
