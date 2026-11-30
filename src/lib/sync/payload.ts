import { APP_VERSION, SCHEMA_VERSION, type Snapshot } from '../storage/schema';
import { parseProfiles, type ProfileRecord } from '../storage/profilesStore';
import { fromJson, toJson } from '../storage/serialization';
import type { Deposit, Operation, Portfolio, Settings } from '../core/models';

export const SYNC_FILE = 'm20-sync.json';

export interface SyncPayload {
  app: 'investcalc';
  kind: 'm20-sync';
  schema_version: number;
  app_version: string;
  exported_at: string;
  device_id: string;
  snapshot: unknown;
  profiles: ProfileRecord[];
  active_profile_id: string;
}

export function createSyncPayload(input: {
  settings: Settings;
  portfolio: Portfolio;
  operations: Operation[];
  deposits: Deposit[];
  profiles: ProfileRecord[];
  activeProfileId: string;
  deviceId: string;
  now?: Date;
}): SyncPayload {
  return {
    app: 'investcalc',
    kind: 'm20-sync',
    schema_version: SCHEMA_VERSION,
    app_version: APP_VERSION,
    exported_at: (input.now ?? new Date()).toISOString(),
    device_id: input.deviceId,
    snapshot: toJson(input.settings, input.portfolio, input.operations, input.deposits),
    profiles: input.profiles,
    active_profile_id: input.activeProfileId
  };
}

export function parseSyncPayload(value: unknown): {
  snapshot: Snapshot;
  profiles: ProfileRecord[];
  activeProfileId: string;
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Пустой файл синхронизации');
  }
  const raw = value as Record<string, unknown>;
  if (raw.app !== 'investcalc' || raw.kind !== 'm20-sync') {
    throw new Error('Это не файл синхронизации «Мои 20%»');
  }

  const snapshot = fromJson(raw.snapshot);
  const profiles = parseProfiles(raw.profiles);
  if (!profiles.length) throw new Error('В файле синхронизации нет профилей');

  const activeProfileId = profiles.some((profile) => profile.id === raw.active_profile_id)
    ? String(raw.active_profile_id)
    : profiles[0].id;

  return { snapshot, profiles, activeProfileId };
}
