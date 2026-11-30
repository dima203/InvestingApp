import { STORAGE_KEYS } from './schema';

export interface AppMeta {
  lastBackupAt?: string;
  backupSnoozedUntil?: string;
  capitalOpenedAt?: string;
  ladderSnoozedUntil?: string;
  activeProfileId?: string;
  googleClientId?: string;
  syncDeviceId?: string;
  lastSyncAt?: string;
  lastRemoteModified?: string;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

export function loadMeta(): AppMeta {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.meta);
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      lastBackupAt: text(data.lastBackupAt),
      backupSnoozedUntil: text(data.backupSnoozedUntil),
      capitalOpenedAt: text(data.capitalOpenedAt),
      ladderSnoozedUntil: text(data.ladderSnoozedUntil),
      activeProfileId: text(data.activeProfileId),
      googleClientId: text(data.googleClientId),
      syncDeviceId: text(data.syncDeviceId),
      lastSyncAt: text(data.lastSyncAt),
      lastRemoteModified: text(data.lastRemoteModified)
    };
  } catch {
    return {};
  }
}

export function saveMeta(meta: AppMeta): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.meta, JSON.stringify(meta));
  } catch {
    // ignore quota errors
  }
}
