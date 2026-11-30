import { describe, expect, it } from 'vitest';
import { D } from '../../src/lib/core/money';
import { defaultSettings } from '../../src/lib/core/settings';
import { emptyPortfolio } from '../../src/lib/core/allocation';
import { makeProfile } from '../../src/lib/storage/profilesStore';
import { createSyncPayload, parseSyncPayload } from '../../src/lib/sync/payload';

describe('синхронизация', () => {
  it('собирает и разбирает снимок для Google Диска', () => {
    const settings = defaultSettings();
    const portfolio = emptyPortfolio();
    const profile = makeProfile('default', 'Основной', settings, portfolio, [], []);

    const payload = createSyncPayload({
      settings,
      portfolio,
      operations: [],
      deposits: [],
      profiles: [profile],
      activeProfileId: 'default',
      deviceId: 'dev-1',
      now: new Date('2026-11-30T10:00:00.000Z')
    });

    expect(payload.kind).toBe('m20-sync');
    expect(payload.exported_at).toBe('2026-11-30T10:00:00.000Z');

    const restored = parseSyncPayload(JSON.parse(JSON.stringify(payload)));
    expect(restored.snapshot.settings.monthlyCard.toFixed(2)).toBe('1667.80');
    expect(restored.profiles).toHaveLength(1);
    expect(restored.profiles[0].name).toBe('Основной');
    expect(restored.activeProfileId).toBe('default');
  });

  it('отклоняет чужой файл', () => {
    expect(() => parseSyncPayload({ app: 'other' })).toThrow();
  });
});
