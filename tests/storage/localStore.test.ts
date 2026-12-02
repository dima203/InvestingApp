import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPortfolio } from '../../src/lib/core/allocation';
import { defaultSettings } from '../../src/lib/core/settings';
import { clearAllData, loadSnapshot, saveSnapshot } from '../../src/lib/storage/localStore';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('локальное хранилище', () => {
  it('сообщает об ошибке сохранения при переполнении', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      }
    });
    const result = saveSnapshot(defaultSettings(), emptyPortfolio());
    expect(result.ok).toBe(false);
    expect(result.error).toContain('место');
  });

  it('возвращает признак повреждённых данных', () => {
    const saved: Array<[string, string]> = [];
    vi.stubGlobal('localStorage', {
      getItem: () => '{',
      setItem: (key: string, value: string) => saved.push([key, value])
    });
    const result = loadSnapshot();
    expect(result.corrupt).toBe(true);
    expect(result.snapshot.settings.monthlyCard.toFixed(2)).toBe('1667.80');
    expect(saved.some(([key]) => key.startsWith('byn.investcalc.corrupt'))).toBe(true);
  });

  it('удаляет все ключи приложения и старые m20-ключи', () => {
    const data: Record<string, string> = {
      'byn.investcalc.current.v2': '1',
      'byn.investcalc.profiles.v1': '1',
      'm20-theme': 'dark',
      other: 'keep'
    };
    const removed: string[] = [];
    vi.stubGlobal('localStorage', {
      ...data,
      removeItem: (key: string) => {
        removed.push(key);
        delete data[key];
      }
    });
    vi.stubGlobal('sessionStorage', {
      removeItem: () => {}
    });

    clearAllData();
    expect(removed.sort()).toEqual([
      'byn.investcalc.current.v2',
      'byn.investcalc.profiles.v1',
      'm20-theme'
    ]);
    expect(data.other).toBe('keep');
  });
});
