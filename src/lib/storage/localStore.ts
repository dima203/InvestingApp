import { emptyPortfolio } from '../core/allocation';
import { defaultSettings } from '../core/settings';
import type { Deposit, Operation, Portfolio, Settings } from '../core/models';
import { fromJson, toJson } from './serialization';
import { STORAGE_KEYS, type Snapshot, type UiState } from './schema';

export function defaultSnapshot(): Snapshot {
  const settings = defaultSettings();
  return { settings, portfolio: emptyPortfolio(), operations: [], deposits: [] };
}

export interface LoadResult {
  snapshot: Snapshot;
  corrupt: boolean;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export function loadSnapshot(): LoadResult {
  if (typeof localStorage === 'undefined') {
    return { snapshot: defaultSnapshot(), corrupt: false };
  }
  const raw = localStorage.getItem(STORAGE_KEYS.current);
  if (!raw) return { snapshot: defaultSnapshot(), corrupt: false };
  try {
    return { snapshot: fromJson(JSON.parse(raw)), corrupt: false };
  } catch (error) {
    try {
      localStorage.setItem(`${STORAGE_KEYS.corrupt}.${Date.now()}`, raw);
    } catch {
      // ignore quota errors
    }
    console.error('Не удалось загрузить настройки', error);
    return { snapshot: defaultSnapshot(), corrupt: true };
  }
}

export function saveSnapshot(
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = [],
  ui?: UiState
): SaveResult {
  if (typeof localStorage === 'undefined') return { ok: true };
  try {
    const data = toJson(settings, portfolio, operations, deposits);
    localStorage.setItem(
      STORAGE_KEYS.current,
      JSON.stringify(ui ? { ...data, ui } : data)
    );
    return { ok: true };
  } catch (error) {
    console.error('Не удалось сохранить настройки', error);
    const quota =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: quota ? 'Закончилось место в локальном хранилище' : 'Не удалось записать данные'
    };
  }
}

export function clearSnapshot(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.current);
}

export function clearAllData(): void {
  if (typeof localStorage === 'undefined') return;
  const keys = Object.keys(localStorage).filter(
    (key) => key.startsWith('byn.investcalc.') || key.startsWith('m20-')
  );
  for (const key of keys) localStorage.removeItem(key);
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('byn.investcalc.booted');
    sessionStorage.removeItem('m20-booted');
  }
}
