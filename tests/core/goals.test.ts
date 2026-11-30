import { describe, expect, it } from 'vitest';
import { D } from '../../src/lib/core/money';
import { defaultSettings } from '../../src/lib/core/settings';
import {
  activeGoal,
  activeGoalProgress,
  goalProgress,
  syncGoalTotals,
  totalGoalCost
} from '../../src/lib/core/goals';
import type { Goal } from '../../src/lib/core/models';

const goals: Goal[] = [
  { id: 'g1', name: 'ПК', cost: D('5000') },
  { id: 'g2', name: 'Отпуск', cost: D('2000') }
];

describe('цели', () => {
  it('считает общую стоимость и синхронизирует совместимые поля', () => {
    const settings = defaultSettings();
    settings.goals = goals;
    syncGoalTotals(settings);
    expect(totalGoalCost(goals).toFixed(2)).toBe('7000.00');
    expect(settings.goal.toFixed(2)).toBe('7000.00');
    expect(settings.goalName).toBe('ПК');
  });

  it('засчитывает накопления по порядку', () => {
    const items = goalProgress(goals, D('5500'));
    expect(items[0].saved.toFixed(2)).toBe('5000.00');
    expect(items[0].reached).toBe(true);
    expect(items[1].saved.toFixed(2)).toBe('500.00');
    expect(items[1].reached).toBe(false);
    expect(items[1].cumulative.toFixed(2)).toBe('7000.00');
  });

  it('находит активную цель', () => {
    expect(activeGoal({ ...defaultSettings(), goals }, D(0))?.name).toBe('ПК');
    expect(activeGoal({ ...defaultSettings(), goals }, D('5000'))?.name).toBe('Отпуск');
    expect(activeGoal({ ...defaultSettings(), goals }, D('7000'))).toBeNull();
  });

  it('возвращает прогресс активной цели', () => {
    const item = activeGoalProgress({ ...defaultSettings(), goals }, D('5500'));
    expect(item?.goal.name).toBe('Отпуск');
    expect(item?.saved.toFixed(2)).toBe('500.00');
    expect(item?.cumulative.toFixed(2)).toBe('7000.00');
  });
});
