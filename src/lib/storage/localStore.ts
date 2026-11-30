import { emptyPortfolio } from '../core/allocation';
import { defaultSettings } from '../core/settings';
import type { Portfolio, Settings } from '../core/models';
import { fromJson, toJson } from './serialization';
import { STORAGE_KEYS, type Snapshot } from './schema';

export function defaultSnapshot(): Snapshot {
  const settings = defaultSettings();
  return { settings, portfolio: emptyPortfolio() };
}

export function loadSnapshot(): Snapshot {
  if (typeof localStorage === 'undefined') return defaultSnapshot();
  const raw = localStorage.getItem(STORAGE_KEYS.current);
  if (!raw) return defaultSnapshot();
  try {
    return fromJson(JSON.parse(raw));
  } catch (error) {
    try {
      localStorage.setItem(`${STORAGE_KEYS.corrupt}.${Date.now()}`, raw);
    } catch {
      // ignore quota errors
    }
    console.error('Не удалось загрузить настройки', error);
    return defaultSnapshot();
  }
}

export function saveSnapshot(settings: Settings, portfolio: Portfolio): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.current, JSON.stringify(toJson(settings, portfolio)));
  } catch (error) {
    console.error('Не удалось сохранить настройки', error);
  }
}

export function clearSnapshot(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.current);
}
