import { describe, expect, it } from 'vitest';
import { initialPortfolio } from '../../src/lib/core/allocation';
import { defaultSettings } from '../../src/lib/core/settings';
import { buildCsv } from '../../src/lib/storage/fileIo';

describe('CSV плана', () => {
  it('содержит график платежей и балансы по месяцам', () => {
    const settings = defaultSettings();
    const lines = buildCsv(settings, initialPortfolio(settings))
      .replace(/^\uFEFF/, '')
      .split('\r\n');

    expect(lines[0].split(';')).toHaveLength(13);
    expect(lines).toHaveLength(122);
    expect(lines[0]).toContain('Перевод_подушка');
    expect(lines[0]).toContain('Капитал_ДНПС');

    const firstMonth = lines[2].split(';');
    expect(firstMonth).toHaveLength(13);
    expect(firstMonth[0]).toBe('1');
    expect(firstMonth[1]).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(firstMonth[2]).toBe('1667,80');
    expect(firstMonth[3]).toBe('52,20');
    expect(firstMonth[4]).toBe('60,96');
    expect(firstMonth[5]).toBe('90,00');
    expect(firstMonth[6]).toBe('172,62');
    expect(firstMonth[7]).toBe('29,18');
    expect(firstMonth[8]).toBe('576,00');
  });
});
