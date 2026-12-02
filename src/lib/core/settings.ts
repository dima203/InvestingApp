import { D } from './money';
import type { Settings } from './models';

export function defaultSettings(): Settings {
  return {
    monthlyCard: D('1667.80'),
    dnpsEmployee: D('52.20'),
    dnpsTotal: D('113.16'),
    advance: D('800.00'),
    salaryDay: 1,
    advanceDay: 15,
    savingsRate: D('0.20'),

    refinanceRate: D('0.0925'),
    yearsToPension: 20,
    payoutYears: 5,

    startCapital: D('2000.00'),
    cushionMonths: 3,
    cushionRate: D('0.05'),
    depositRate: D('0.1215'),
    cushionShare: D('0.3427'),
    capitalShare: D('0.10'),

    goal: D('5000.00'),
    goalName: 'Покупка ПК',
    goals: [{ id: 'goal-1', name: 'Покупка ПК', cost: D('5000.00') }],
    usdEnabled: false,
    usdRate: D('3.20'),
    devaluationRate: D('0'),
    vacationSaveRate: D('0.175'),

    mode: 1,
    excessMode: 'save',
    horizon: 10,
    backupReminderDays: 30
  };
}
