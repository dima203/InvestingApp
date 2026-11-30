export const MAX_GOALS = 5;

import { Decimal, ZERO } from './money';
import type { Goal, Settings } from './models';

export function totalGoalCost(goals: Goal[]): Decimal {
  return goals.reduce((sum, goal) => sum.plus(goal.cost), ZERO);
}

/** Синхронизирует совместимые поля goal/goalName с общим списком целей. */
export function syncGoalTotals(settings: Settings): void {
  settings.goal = totalGoalCost(settings.goals);
  settings.goalName = settings.goals[0]?.name ?? 'Цель';
}

export interface GoalProgress {
  goal: Goal;
  saved: Decimal;
  cumulative: Decimal;
  reached: boolean;
}

/** Общий котёл целей: деньги засчитываются в цели по порядку. */
export function goalProgress(goals: Goal[], saved: Decimal): GoalProgress[] {
  let before = ZERO;
  return goals.map((goal) => {
    const cumulative = before.plus(goal.cost);
    const part = Decimal.min(Decimal.max(saved.minus(before), ZERO), goal.cost);
    const item = {
      goal,
      saved: part,
      cumulative,
      reached: saved.gte(cumulative)
    };
    before = cumulative;
    return item;
  });
}

export function activeGoal(settings: Settings, saved: Decimal): Goal | null {
  let before = ZERO;
  for (const goal of settings.goals) {
    if (saved.lt(before.plus(goal.cost))) return goal;
    before = before.plus(goal.cost);
  }
  return null;
}

export function activeGoalProgress(
  settings: Settings,
  saved: Decimal
): GoalProgress | null {
  let before = ZERO;
  for (const goal of settings.goals) {
    const cumulative = before.plus(goal.cost);
    if (saved.lt(cumulative)) {
      return {
        goal,
        saved: Decimal.max(saved.minus(before), ZERO),
        cumulative,
        reached: false
      };
    }
    before = cumulative;
  }
  return null;
}
