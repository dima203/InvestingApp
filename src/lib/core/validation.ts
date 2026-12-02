import type { Decimal } from './money';
import type { Settings } from './models';

export function validateSettings(settings: Settings): string[] {
  const errors: string[] = [];
  const nonNegative = [
    ['На карту за месяц', settings.monthlyCard],
    ['ДНПС удержано', settings.dnpsEmployee],
    ['ДНПС всего', settings.dnpsTotal],
    ['Аванс', settings.advance],
    ['Стартовый капитал', settings.startCapital],
    ['Стоимость цели', settings.goal]
  ] as const;

  for (const [label, value] of nonNegative) {
    if (!value.isFinite() || value.lt(0)) errors.push(`${label}: должно быть ≥ 0`);
  }

  if (settings.advance.gte(settings.monthlyCard)) {
    errors.push('Аванс должен быть меньше суммы на карте');
  }
  if (settings.goal.lte(0)) {
    errors.push('Стоимость цели должна быть больше 0');
  }
  if (settings.monthlyCard.lte(0)) {
    errors.push('Сумма на карте должна быть больше 0');
  }
  if (settings.salaryDay < 1 || settings.salaryDay > 28) {
    errors.push('День зарплаты: 1–28');
  }
  if (settings.advanceDay < 1 || settings.advanceDay > 28) {
    errors.push('День аванса: 1–28');
  }
  if (settings.salaryDay >= settings.advanceDay) {
    errors.push('День зарплаты должен быть раньше дня аванса');
  }

  const rates: Array<[string, Decimal, number, number]> = [
    ['Норма сбережений', settings.savingsRate, 0, 1],
    ['Ставка подушки', settings.cushionRate, 0, 0.3],
    ['Ставка капитала', settings.depositRate, 0, 0.3],
    ['Ставка рефинансирования', settings.refinanceRate, 0, 0.5],
    ['Доля в подушку', settings.cushionShare, 0, 1],
    ['Доля в капитал', settings.capitalShare, 0, 1],
    ['Девальвация BYN', settings.devaluationRate, 0, 0.5],
    ['Сбережение с отпускных', settings.vacationSaveRate, 0, 0.5]
  ];
  for (const [label, value, min, max] of rates) {
    if (!value.isFinite() || value.lt(min) || value.gt(max)) {
      errors.push(`${label}: допустимо от ${min} до ${max}`);
    }
  }

  if (![3, 6].includes(settings.cushionMonths)) errors.push('Подушка: 3 или 6 месяцев');
  if (![5, 10].includes(settings.payoutYears)) errors.push('Выплата: 5 или 10 лет');
  if (![1, 2, 3].includes(settings.mode)) errors.push('Режим: 1, 2 или 3');
  if (!Number.isInteger(settings.horizon) || settings.horizon < 1 || settings.horizon > 20) {
    errors.push('Горизонт: 1–20 лет');
  }
  if (
    !Number.isInteger(settings.backupReminderDays) ||
    settings.backupReminderDays < 7 ||
    settings.backupReminderDays > 365
  ) {
    errors.push('Напоминание о копии: 7–365 дней');
  }
  if (settings.usdEnabled && settings.usdRate.lte(0)) errors.push('Курс USD/BYN должен быть больше 0');

  return errors;
}
