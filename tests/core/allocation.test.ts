import { describe, expect, it } from 'vitest';
import { initialLiving, initialPortfolio, initialSplit } from '../../src/lib/core/allocation';
import { D } from '../../src/lib/core/money';
import { defaultSettings } from '../../src/lib/core/settings';

function money(value: { toFixed: (digits: number) => string }): string {
  return value.toFixed(2);
}

describe('стартовое распределение', () => {
  it('считает сумму на жизнь из месячного бюджета и не больше остатка', () => {
    const settings = defaultSettings();
    expect(money(initialLiving(settings, D('2000')))).toBe('1376.00');
    expect(money(initialLiving(settings, D('1000')))).toBe('1000.00');
  });

  it('делит остаток по стратегии «Равномерно»', () => {
    const settings = defaultSettings();
    const split = initialSplit(settings, D('624'));
    expect(money(split.cushion)).toBe('192.46');
    expect(money(split.goal)).toBe('369.14');
    expect(money(split.capital)).toBe('62.40');
  });

  it('в режиме «Сначала цель» отдаёт остаток цели после капитала', () => {
    const settings = defaultSettings();
    const split = initialSplit(settings, D('624'), 2);
    expect(money(split.cushion)).toBe('0.00');
    expect(money(split.goal)).toBe('561.60');
    expect(money(split.capital)).toBe('62.40');
  });

  it('в режиме «Старт в цель» направляет весь остаток в цель', () => {
    const settings = defaultSettings();
    const split = initialSplit(settings, D('624'), 3);
    expect(money(split.cushion)).toBe('0.00');
    expect(money(split.goal)).toBe('624.00');
    expect(money(split.capital)).toBe('0.00');
  });

  it('строит стартовый портфель по стратегии, а не только в подушку', () => {
    const portfolio = initialPortfolio(defaultSettings());
    expect(money(portfolio.cushion)).toBe('616.86');
    expect(money(portfolio.goal)).toBe('1183.14');
    expect(money(portfolio.capital)).toBe('200.00');
  });
});
