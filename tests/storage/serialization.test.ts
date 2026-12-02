import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/lib/core/settings';
import { emptyPortfolio, initialPortfolio } from '../../src/lib/core/allocation';
import { D } from '../../src/lib/core/money';
import type { Operation } from '../../src/lib/core/models';
import { fromJson, toJson } from '../../src/lib/storage/serialization';
import { buildHistoryCsv } from '../../src/lib/storage/fileIo';

function money(value: { toFixed: (n: number) => string }): string {
  return value.toFixed(2);
}

function salaryOperation(): Operation {
  return {
    id: 'op-1',
    at: '2026-11-30T10:00:00.000Z',
    type: 'salary',
    note: 'Зарплата',
    amount: D('291.80'),
    split: { cushion: D('90'), goal: D('172.62'), capital: D('29.18') },
    before: { cushion: D(0), goal: D(0), capital: D(0) },
    after: { cushion: D('90'), goal: D('172.62'), capital: D('29.18') }
  };
}

describe('сериализация', () => {
  it('делает round-trip настроек', () => {
    const settings = defaultSettings();
    settings.salaryDay = 5;
    settings.advanceDay = 20;
    settings.usdEnabled = true;
    settings.devaluationRate = D('0.10');
    settings.horizon = 15;
    settings.backupReminderDays = 45;
    settings.vacationSaveRate = D('0.20');
    const portfolio = initialPortfolio(settings);
    const restored = fromJson(JSON.parse(JSON.stringify(toJson(settings, portfolio))));
    expect(money(restored.settings.monthlyCard)).toBe('1667.80');
    expect(money(restored.settings.dnpsEmployee)).toBe('52.20');
    expect(money(restored.settings.dnpsTotal)).toBe('113.16');
    expect(restored.settings.salaryDay).toBe(5);
    expect(restored.settings.advanceDay).toBe(20);
    expect(restored.settings.goalName).toBe('Покупка ПК');
    expect(restored.settings.horizon).toBe(15);
    expect(restored.settings.backupReminderDays).toBe(45);
    expect(money(restored.settings.vacationSaveRate)).toBe('0.20');
    expect(money(restored.settings.devaluationRate)).toBe('0.10');
    expect(money(restored.portfolio.cushion)).toBe('616.86');
    expect(money(restored.portfolio.goal)).toBe('1183.14');
    expect(money(restored.portfolio.capital)).toBe('200.00');
  });

  it('сохраняет состояние без целей', () => {
    const settings = defaultSettings();
    settings.goals = [];
    settings.goal = D(0);
    settings.goalName = 'Цель';
    const restored = fromJson(
      JSON.parse(JSON.stringify(toJson(settings, emptyPortfolio())))
    );
    expect(restored.settings.goals).toHaveLength(0);
    expect(money(restored.settings.goal)).toBe('0.00');
  });

  it('сохраняет покупку цели', () => {
    const settings = defaultSettings();
    const goal = settings.goals[0];
    const operation: Operation = {
      id: 'op-purchase',
      at: '2026-12-02T10:00:00.000Z',
      type: 'purchase',
      note: 'Куплено: Покупка ПК',
      amount: D('-4800'),
      split: { cushion: D(0), goal: D('-4800'), capital: D(0) },
      before: { cushion: D(0), goal: D('5000'), capital: D(0) },
      after: { cushion: D(0), goal: D('200'), capital: D(0) },
      purchase: {
        goal,
        index: 0,
        paid: D('4800'),
        leftover: D('200'),
        leftoverTo: 'goal'
      }
    };
    const restored = fromJson(
      JSON.parse(JSON.stringify(toJson(settings, emptyPortfolio(), [operation])))
    );
    expect(restored.operations[0].purchase?.goal.name).toBe(goal.name);
    expect(restored.operations[0].purchase?.paid.toFixed(2)).toBe('4800.00');
    expect(restored.operations[0].purchase?.leftoverTo).toBe('goal');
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

  it('сохраняет и восстанавливает историю операций', () => {
    const settings = defaultSettings();
    const restored = fromJson(
      JSON.parse(JSON.stringify(toJson(settings, emptyPortfolio(), [salaryOperation()])))
    );
    expect(restored.operations).toHaveLength(1);
    expect(restored.operations[0].type).toBe('salary');
    expect(restored.operations[0].note).toBe('Зарплата');
    expect(money(restored.operations[0].amount)).toBe('291.80');
    expect(money(restored.operations[0].split.capital)).toBe('29.18');
    expect(money(restored.operations[0].before.cushion)).toBe('0.00');
    expect(money(restored.operations[0].after.goal)).toBe('172.62');
  });

  it('старый файл без истории даёт пустой журнал', () => {
    const data = JSON.parse(JSON.stringify(toJson(defaultSettings(), emptyPortfolio())));
    delete data.state.operations;
    expect(fromJson(data).operations).toEqual([]);
  });

  it('ограничивает историю 500 записями', () => {
    const data = JSON.parse(JSON.stringify(toJson(defaultSettings(), emptyPortfolio())));
    data.state.operations = Array.from({ length: 510 }, (_, index) => ({
      type: 'salary',
      at: '2026-01-01T00:00:00.000Z',
      note: `Операция ${index}`,
      amount: '1.00',
      split: { cushion: '1.00', goal: '0.00', capital: '0.00' },
      before: { cushion: '0.00', goal: '0.00', capital: '0.00' },
      after: { cushion: '1.00', goal: '0.00', capital: '0.00' }
    }));
    expect(fromJson(data).operations).toHaveLength(500);
  });

  it('сохраняет и восстанавливает вклады', () => {
    const settings = defaultSettings();
    const portfolio = emptyPortfolio();
    const deposit = {
      id: 'dep-1',
      openedAt: '2026-11-30T09:00:00.000Z',
      amount: D('1000'),
      rate: D('0.1215'),
      windowMonths: 6,
      termMonths: 24
    };
    const restored = fromJson(
      JSON.parse(JSON.stringify(toJson(settings, portfolio, [], [deposit])))
    );
    expect(restored.deposits).toHaveLength(1);
    expect(restored.deposits[0].id).toBe('dep-1');
    expect(money(restored.deposits[0].amount)).toBe('1000.00');
    expect(restored.deposits[0].rate.toFixed(4)).toBe('0.1215');
    expect(restored.deposits[0].windowMonths).toBe(6);
    expect(restored.deposits[0].termMonths).toBe(24);
  });

  it('сохраняет несколько целей', () => {
    const settings = defaultSettings();
    settings.goals = [
      { id: 'g1', name: 'ПК', cost: D('5000') },
      { id: 'g2', name: 'Отпуск', cost: D('2000') }
    ];
    settings.goal = D('7000');
    settings.goalName = 'ПК';

    const restored = fromJson(JSON.parse(JSON.stringify(toJson(settings, emptyPortfolio()))));
    expect(restored.settings.goals).toHaveLength(2);
    expect(restored.settings.goals[1].name).toBe('Отпуск');
    expect(money(restored.settings.goals[1].cost)).toBe('2000.00');
    expect(money(restored.settings.goal)).toBe('7000.00');
    expect(restored.settings.goalName).toBe('ПК');
  });

  it('старый файл без списка целей даёт одну цель', () => {
    const settings = defaultSettings();
    const data = JSON.parse(JSON.stringify(toJson(settings, emptyPortfolio())));
    delete data.settings.goal.list;
    data.settings.goal.name = 'Ноутбук';
    data.settings.goal.cost = '7000.00';

    const restored = fromJson(data);
    expect(restored.settings.goals).toHaveLength(1);
    expect(restored.settings.goals[0].name).toBe('Ноутбук');
    expect(money(restored.settings.goals[0].cost)).toBe('7000.00');
  });

  it('выгружает историю в CSV', () => {
    const csv = buildHistoryCsv([salaryOperation()]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toContain('Дата;Тип;Комментарий;Сумма');
    expect(lines[1]).toContain('Зарплата;Зарплата;291,80;90,00;172,62;29,18');
  });

  it('восстанавливает состояние экрана «Сегодня»', () => {
    const data = JSON.parse(JSON.stringify(toJson(defaultSettings(), emptyPortfolio())));
    data.ui = {
      payout: 'vacation',
      mixed: true,
      appliedKey: 'salary|1|0,00|867,80|0,00|14|5|0,00|70',
      inputs: {
        cardBefore: '100,00',
        received: '967,80',
        vacationAmount: '1000,00',
        vacationDays: 14,
        vacationNextDays: 5,
        bonusAmount: '0,00',
        bonusShare: 70
      }
    };
    const restored = fromJson(data);
    expect(restored.ui?.payout).toBe('vacation');
    expect(restored.ui?.mixed).toBe(true);
    expect(restored.ui?.inputs.cardBefore).toBe('100,00');
    expect(restored.ui?.inputs.vacationAmount).toBe('1000,00');
    expect(restored.ui?.appliedKey).toContain('salary');
  });
});
