import { describe, expect, it } from 'vitest';
import { D } from '../../src/lib/core/money';
import { defaultSettings } from '../../src/lib/core/settings';
import { initialPortfolio, emptyPortfolio } from '../../src/lib/core/allocation';
import { base, cushionTarget, lifeBudget, mainPayment, monthlyTransfer, savingsPlan } from '../../src/lib/core/budget';
import { calculatePayday } from '../../src/lib/core/payday';
import { dnpsCapital, dnpsPayout } from '../../src/lib/core/dnps';
import { goalIndexFactor, simulate, simulateScenario } from '../../src/lib/core/forecast';
import { validateSettings } from '../../src/lib/core/validation';

function money(value: { toFixed: (n: number) => string }): string {
  return value.toFixed(2);
}

function withDnpsZero() {
  const settings = defaultSettings();
  settings.dnpsEmployee = D(0);
  settings.dnpsTotal = D(0);
  return settings;
}

describe('80/20 и день зарплаты', () => {
  const settings = defaultSettings();
  const portfolio = initialPortfolio(settings);

  it('считает базу, жизнь, сбережения и перевод', () => {
    expect(money(base(settings))).toBe('1720.00');
    expect(money(lifeBudget(settings))).toBe('1376.00');
    expect(money(savingsPlan(settings))).toBe('344.00');
    expect(money(monthlyTransfer(settings))).toBe('291.80');
    expect(money(mainPayment(settings))).toBe('867.80');
    expect(money(cushionTarget(settings))).toBe('4128.00');
  });

  it('без ДНПС считает 80/20 от суммы на карте', () => {
    const s = withDnpsZero();
    expect(money(base(s))).toBe('1667.80');
    expect(money(lifeBudget(s))).toBe('1334.24');
    expect(money(monthlyTransfer(s))).toBe('333.56');
  });

  it('при остатке 0 оставляет 576 на карте', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('867.80')
    });
    expect(money(result.totalTransfer)).toBe('291.80');
    expect(money(result.cardLeft)).toBe('576.00');
    expect(money(result.budget)).toBe('1376.00');
    expect(money(result.split.cushion)).toBe('90.00');
    expect(money(result.split.goal)).toBe('172.62');
    expect(money(result.split.capital)).toBe('29.18');
  });

  it('сметает остаток 100 в накопления', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D('100.00'),
      received: D('867.80')
    });
    expect(money(result.totalTransfer)).toBe('391.80');
    expect(money(result.cardLeft)).toBe('576.00');
    expect(money(result.split.cushion)).toBe('190.00');
    expect(money(result.split.goal)).toBe('172.62');
    expect(money(result.split.capital)).toBe('29.18');
  });

  it('короткая зарплата: остаток на карте покрывает разницу, а не уходит в накопления', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D('100.00'),
      received: D('667.80')
    });
    expect(money(result.excess)).toBe('0.00');
    expect(money(result.salaryTransfer)).toBe('191.80');
    expect(money(result.split.cushion)).toBe('59.16');
    expect(money(result.split.goal)).toBe('113.46');
    expect(money(result.split.capital)).toBe('19.18');
    expect(money(result.cardLeft)).toBe('576.00');
    expect(money(result.budget)).toBe('1376.00');
  });

  it('короткая зарплата без остатка: переводит только излишек над бюджетом', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('667.80')
    });
    expect(money(result.salaryTransfer)).toBe('91.80');
    expect(money(result.cardLeft)).toBe('576.00');
    expect(money(result.budget)).toBe('1376.00');
  });

  it('короткая зарплата: если остатка не хватает, перевод равен нулю', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('567.80')
    });
    expect(money(result.salaryTransfer)).toBe('0.00');
    expect(money(result.cardLeft)).toBe('567.80');
    expect(money(result.budget)).toBe('1367.80');
  });

  it('обрабатывает превышение в режиме save', () => {
    const result = calculatePayday(settings, portfolio, {
      cardBefore: D(0),
      received: D('967.80')
    });
    expect(money(result.excess)).toBe('100.00');
    expect(money(result.totalTransfer)).toBe('391.80');
    expect(money(result.cardLeft)).toBe('576.00');
    expect(money(result.budget)).toBe('1376.00');
  });

  it('обрабатывает превышение в режиме split', () => {
    const s = { ...settings, excessMode: 'split' as const };
    const result = calculatePayday(s, portfolio, {
      cardBefore: D(0),
      received: D('967.80')
    });
    expect(money(result.extraSavings)).toBe('20.00');
    expect(money(result.totalTransfer)).toBe('311.80');
    expect(money(result.cardLeft)).toBe('656.00');
  });

  it('оставляет превышение на карте в режиме card', () => {
    const s = { ...settings, excessMode: 'card' as const };
    const result = calculatePayday(s, portfolio, {
      cardBefore: D(0),
      received: D('967.80')
    });
    expect(money(result.totalTransfer)).toBe('291.80');
    expect(money(result.cardLeft)).toBe('676.00');
  });

  it('без ДНПС при остатке 0 даёт 333,56', () => {
    const s = withDnpsZero();
    const result = calculatePayday(s, portfolio, {
      cardBefore: D(0),
      received: D('867.80')
    });
    expect(money(result.totalTransfer)).toBe('333.56');
    expect(money(result.cardLeft)).toBe('534.24');
    expect(money(result.budget)).toBe('1334.24');
  });

  it('откладывает в капитал даже при пустых подушке и цели', () => {
    const result = calculatePayday(settings, emptyPortfolio(), {
      cardBefore: D(0),
      received: D('867.80')
    });
    expect(money(result.split.capital)).toBe('29.18');
  });

  it('при нулевой доле в капитал отдаёт весь поток подушке и цели', () => {
    const s = { ...settings, capitalShare: D(0) };
    const result = calculatePayday(s, emptyPortfolio(), {
      cardBefore: D(0),
      received: D('867.80')
    });
    expect(money(result.split.cushion)).toBe('100.00');
    expect(money(result.split.goal)).toBe('191.80');
    expect(money(result.split.capital)).toBe('0.00');
  });
});

describe('ДНПС', () => {
  const settings = defaultSettings();

  it('считает капитал и выплаты', () => {
    expect(money(dnpsCapital(settings))).toBe('78023.35');
    expect(money(dnpsPayout(settings, 5))).toBe('1300.39');
    expect(money(dnpsPayout(settings, 10))).toBe('650.19');
  });

  it('возвращает 0, если суммы нет', () => {
    const s = withDnpsZero();
    expect(money(dnpsCapital(s))).toBe('0.00');
  });
});

describe('сценарии', () => {
  const settings = defaultSettings();

  it('сбалансированный: цель 19, подушка 26', () => {
    const result = simulateScenario(settings, 1, 20);
    expect(result.goalMonth).toBe(19);
    expect(result.cushionMonth).toBe(26);
  });

  it('цель в приоритете: цель 11, подушка 27', () => {
    const result = simulateScenario(settings, 2, 20);
    expect(result.goalMonth).toBe(11);
    expect(result.cushionMonth).toBe(27);
  });

  it('стартовый буст: цель 15', () => {
    const result = simulateScenario(settings, 3, 20);
    expect(result.goalMonth).toBe(15);
  });

  it('строит ряд на 10 лет', () => {
    const result = simulate(settings, initialPortfolio(settings), 1, 10);
    expect(result.points.length).toBe(121);
    expect(result.end.total).toBeGreaterThan(0);
  });

  it('индексирует цель при включённой девальвации', () => {
    const s = defaultSettings();
    s.usdEnabled = true;
    s.devaluationRate = D('0.10');
    expect(goalIndexFactor(s).gt(1)).toBe(true);
    const stressed = simulateScenario(s, 1, 20);
    expect(stressed.goalMonth).not.toBeNull();
    expect(stressed.goalMonth as number).toBeGreaterThan(19);
  });
});

describe('валидация', () => {
  it('принимает настройки по умолчанию', () => {
    expect(validateSettings(defaultSettings())).toEqual([]);
  });

  it('ловит аванс больше карты', () => {
    const s = defaultSettings();
    s.advance = D(5000);
    expect(validateSettings(s)).toContain('Аванс не может быть больше суммы на карте');
  });

  it('ловит девальвацию выше 50%', () => {
    const s = defaultSettings();
    s.devaluationRate = D('0.60');
    expect(validateSettings(s).some((error) => error.includes('Девальвация'))).toBe(true);
  });

  it('ловит день зарплаты позже аванса', () => {
    const s = defaultSettings();
    s.salaryDay = 20;
    s.advanceDay = 15;
    expect(validateSettings(s)).toContain('День зарплаты должен быть раньше дня аванса');
  });
});
