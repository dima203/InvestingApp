import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/lib/core/settings';
import { initialPortfolio } from '../../src/lib/core/allocation';
import { fromJson, toJson } from '../../src/lib/storage/serialization';

function money(value: { toFixed: (n: number) => string }): string {
  return value.toFixed(2);
}

describe('сериализация', () => {
  it('делает round-trip настроек', () => {
    const settings = defaultSettings();
    const portfolio = initialPortfolio(settings);
    const restored = fromJson(JSON.parse(JSON.stringify(toJson(settings, portfolio))));
    expect(money(restored.settings.monthlyCard)).toBe('1667.80');
    expect(money(restored.settings.dnpsEmployee)).toBe('52.20');
    expect(money(restored.settings.dnpsTotal)).toBe('113.16');
    expect(restored.settings.goalName).toBe('Покупка ПК');
    expect(money(restored.portfolio.cushion)).toBe('2000.00');
  });

  it('мигрирует v1 Gross в фактические суммы', () => {
    const v1 = {
      app: 'investcalc',
      schema_version: 1,
      settings: {
        income: { gross: '2500.00', advance: '1000.00', savings_rate: '0.20' },
        dnps: { enabled: true, employee_rate: '0.05', refinance_rate: '0.0925', years_to_pension: 20, payout_years: 5 },
        allocation: { start_capital: '2000.00', cushion_months: 6, cushion_rate: '0.05', deposit_rate: '0.1215', mode: 2, cushion_flow: '100.00' },
        goal: { name: 'Ноутбук', cost: '7000.00', usd_enabled: true, usd_rate: '3.2' }
      },
      state: { balances: { cushion: '0.00', goal: '2000.00', capital: '0.00' } }
    };

    const restored = fromJson(v1);
    expect(money(restored.settings.monthlyCard)).toBe('2041.25');
    expect(money(restored.settings.dnpsEmployee)).toBe('108.75');
    expect(money(restored.settings.dnpsTotal)).toBe('188.60');
    expect(restored.settings.mode).toBe(2);
    expect(restored.settings.cushionMonths).toBe(6);
    expect(money(restored.portfolio.goal)).toBe('2000.00');
  });

  it('отклоняет чужой файл', () => {
    expect(() => fromJson({ app: 'other' })).toThrow();
  });
});
