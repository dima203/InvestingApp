import { describe, expect, it } from 'vitest';
import { D } from '../../src/lib/core/money';
import { defaultSettings } from '../../src/lib/core/settings';
import { allocateExtra, emptyPortfolio } from '../../src/lib/core/allocation';
import { calculatePayday } from '../../src/lib/core/payday';
import { bonusSave, splitVacation } from '../../src/lib/core/vacation';

function money(value: { toFixed: (n: number) => string }): string {
  return value.toFixed(2);
}

describe('отпускные', () => {
  it('делит выплату на заморозку, сбережение и расходы', () => {
    const split = splitVacation({ amount: D('1000'), days: 14, nextDays: 5 });
    expect(money(split.frozen)).toBe('357.14');
    expect(money(split.current)).toBe('642.86');
    expect(money(split.save)).toBe('112.50');
    expect(money(split.spend)).toBe('530.36');
  });

  it('использует настраиваемую ставку сбережения', () => {
    const split = splitVacation(
      { amount: D('1000'), days: 14, nextDays: 5 },
      D('0.20')
    );
    expect(money(split.save)).toBe('128.57');
    expect(money(split.spend)).toBe('514.29');
  });

  it('без дней следующего месяца сберегает 17,5% со всей суммы', () => {
    const split = splitVacation({ amount: D('1000'), days: 14, nextDays: 0 });
    expect(money(split.frozen)).toBe('0.00');
    expect(money(split.save)).toBe('175.00');
    expect(money(split.spend)).toBe('825.00');
  });

  it('не замораживает больше, чем всего дней', () => {
    const split = splitVacation({ amount: D('1000'), days: 10, nextDays: 20 });
    expect(money(split.frozen)).toBe('1000.00');
    expect(money(split.save)).toBe('0.00');
  });
});

describe('зарплата вместе с отпускными', () => {
  const settings = defaultSettings();
  const portfolio = emptyPortfolio();
  const vacation = { amount: D('1000'), days: 14, nextDays: 5 };

  it('не считает отпускные превышением', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('867.80'),
      vacation
    });
    expect(money(result.excess)).toBe('0.00');
    expect(money(result.salaryTransfer)).toBe('291.80');
  });

  it('переводит зарплатную часть и 17,5% с отпускных', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('867.80'),
      vacation
    });
    expect(money(result.totalTransfer)).toBe('404.30');
    expect(money(result.cardLeft)).toBe('1463.50');
    expect(money(result.split.cushion)).toBe('90.00');
    expect(money(result.split.goal)).toBe('285.12');
    expect(money(result.split.capital)).toBe('29.18');
  });

  it('после закрытия цели отправляет сбережение с отпускных в капитал', () => {
    const result = calculatePayday(
      settings,
      { cushion: D(0), goal: D('4950'), capital: D(0) },
      { cardBefore: D(0), received: D('867.80'), vacation }
    );
    expect(money(result.split.goal)).toBe('50.00');
    expect(money(result.split.capital)).toBe('141.68');
  });
});

describe('премия', () => {
  const settings = defaultSettings();

  it('берёт долю в накопления и ограничивает 50…80%', () => {
    expect(money(bonusSave(D('1000'), 70))).toBe('700.00');
    expect(money(bonusSave(D('1000'), 95))).toBe('800.00');
  });

  it('сначала закрывает цель, остаток уходит в капитал', () => {
    const split = allocateExtra(settings, { cushion: D(0), goal: D('4950'), capital: D(0) }, D('700'));
    expect(money(split.cushion)).toBe('0.00');
    expect(money(split.goal)).toBe('50.00');
    expect(money(split.capital)).toBe('650.00');
  });

  it('при закрытой цели всё уходит в капитал', () => {
    const split = allocateExtra(settings, { cushion: D(0), goal: D('5000'), capital: D(0) }, D('700'));
    expect(money(split.goal)).toBe('0.00');
    expect(money(split.capital)).toBe('700.00');
  });
});
