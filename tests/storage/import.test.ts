import { describe, expect, it } from 'vitest';
import { initialPortfolio } from '../../src/lib/core/allocation';
import { defaultSettings } from '../../src/lib/core/settings';
import { buildExport, parseImportText } from '../../src/lib/storage/fileIo';

function exported(): Record<string, unknown> {
  return JSON.parse(
    buildExport(defaultSettings(), initialPortfolio(defaultSettings()))
  ) as Record<string, unknown>;
}

describe('проверка импорта', () => {
  it('строит предпросмотр резервной копии', () => {
    const preview = parseImportText(JSON.stringify(exported()));
    expect(preview.profileName).toBe('Основной');
    expect(preview.schemaVersion).toBe(2);
    expect(preview.snapshot.settings.monthlyCard.toFixed(2)).toBe('1667.80');
    expect(preview.snapshot.operations).toHaveLength(0);
  });

  it('отклоняет файл более новой схемы', () => {
    const data = exported();
    data.schema_version = 3;
    expect(() => parseImportText(JSON.stringify(data))).toThrow(/более новой/);
  });

  it('отклоняет некорректные настройки', () => {
    const data = exported();
    const settings = data.settings as Record<string, Record<string, unknown>>;
    settings.income.advance = '99999.00';
    expect(() => parseImportText(JSON.stringify(data))).toThrow(/Аванс/);
  });

  it('отклоняет отрицательные балансы', () => {
    const data = exported();
    const state = data.state as Record<string, Record<string, unknown>>;
    state.balances.cushion = '-1.00';
    expect(() => parseImportText(JSON.stringify(data))).toThrow(/Балансы/);
  });

  it('отклоняет повреждённый JSON', () => {
    expect(() => parseImportText('{')).toThrow(/повреждён/);
  });
});
