import { toJson, fromJson } from './serialization';
import type { Deposit, Operation, Portfolio, Settings } from '../core/models';
import { STORAGE_KEYS, type Snapshot } from './schema';

export const MAX_PROFILES = 10;

export interface ProfileSummary {
  cushion: string;
  goal: string;
  capital: string;
}

export interface ProfileRecord {
  id: string;
  name: string;
  savedAt: string;
  summary: ProfileSummary;
  capitalOpenedAt?: string;
  ladderSnoozedUntil?: string;
  data: unknown;
}

function summaryOf(portfolio: Portfolio): ProfileSummary {
  return {
    cushion: portfolio.cushion.toFixed(2),
    goal: portfolio.goal.toFixed(2),
    capital: portfolio.capital.toFixed(2)
  };
}

export function makeProfile(
  id: string,
  name: string,
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[],
  deposits: Deposit[] = []
): ProfileRecord {
  return {
    id,
    name,
    savedAt: new Date().toISOString(),
    summary: summaryOf(portfolio),
    data: toJson(settings, portfolio, operations, deposits)
  };
}

export function profileSnapshot(profile: ProfileRecord): Snapshot {
  return fromJson(profile.data);
}

export function parseProfiles(value: unknown): ProfileRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    .slice(0, MAX_PROFILES)
    .map((item) => {
      const record = item as Record<string, unknown>;
      const summary = (record.summary ?? {}) as Record<string, unknown>;
      return {
        id: String(record.id),
        name: typeof record.name === 'string' && record.name ? record.name : 'Профиль',
        savedAt: typeof record.savedAt === 'string' ? record.savedAt : new Date().toISOString(),
        summary: {
          cushion: typeof summary.cushion === 'string' ? summary.cushion : '0.00',
          goal: typeof summary.goal === 'string' ? summary.goal : '0.00',
          capital: typeof summary.capital === 'string' ? summary.capital : '0.00'
        },
        capitalOpenedAt:
          typeof record.capitalOpenedAt === 'string' ? record.capitalOpenedAt : undefined,
        ladderSnoozedUntil:
          typeof record.ladderSnoozedUntil === 'string' ? record.ladderSnoozedUntil : undefined,
        data: record.data
      };
    });
}

export function loadProfiles(): ProfileRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.profiles);
    if (!raw) return [];
    return parseProfiles(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: ProfileRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  } catch {
    // ignore quota errors
  }
}
