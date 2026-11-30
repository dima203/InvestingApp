import type { Portfolio, Settings } from '../core/models';

export const SCHEMA_VERSION = 2;
export const APP_VERSION = '3.1.0';

export interface Snapshot {
  settings: Settings;
  portfolio: Portfolio;
  savedAt?: string;
}

export const STORAGE_KEYS = {
  current: 'byn.investcalc.current.v2',
  profiles: 'byn.investcalc.profiles.v1',
  meta: 'byn.investcalc.meta.v1',
  corrupt: 'byn.investcalc.corrupt'
} as const;
