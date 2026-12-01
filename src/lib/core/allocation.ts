import { Decimal, D, ZERO } from './money';
import { cushionTarget, lifeBudget } from './budget';
import type { Mode, Portfolio, Settings, Split } from './models';

/** Сколько из стартовой суммы остаётся на жизнь: не больше месячного бюджета. */
export function initialLiving(settings: Settings, total: Decimal): Decimal {
  return Decimal.min(Decimal.max(total, ZERO), lifeBudget(settings));
}

/** Стартовое распределение сбережений по той же стратегии, что и ежемесячный поток. */
export function initialSplit(
  settings: Settings,
  amount: Decimal,
  mode: Mode = settings.mode
): Split {
  const total = Decimal.max(amount, ZERO);
  if (total.eq(0)) return { cushion: ZERO, goal: ZERO, capital: ZERO };
  if (mode === 3) return { cushion: ZERO, goal: total, capital: ZERO };
  return allocateMonthly({ ...settings, mode }, emptyPortfolio(), total, ZERO, mode);
}

export function initialPortfolio(settings: Settings, mode: Mode = settings.mode): Portfolio {
  return initialSplit(settings, settings.startCapital, mode);
}

export function emptyPortfolio(): Portfolio {
  return { cushion: ZERO, goal: ZERO, capital: ZERO };
}

/**
 * Распределяет сумму по корзинам с учётом текущих балансов и режима.
 * cardBefore — остаток с карты, который по правилу сметается в накопления.
 */
export function allocateMonthly(
  settings: Settings,
  portfolio: Portfolio,
  amount: Decimal,
  cardBefore: Decimal = ZERO,
  mode: Mode = settings.mode
): Split {
  const total = Decimal.max(amount, ZERO);
  if (total.eq(0)) return { cushion: ZERO, goal: ZERO, capital: ZERO };

  // Долгосрочный капитал берётся из регулярного потока, а не из сметённого остатка.
  const flow = Decimal.max(total.minus(cardBefore), ZERO);
  const toCapital = Decimal.min(flow.mul(settings.capitalShare), total);
  const rest = total.minus(toCapital);

  const targetCushion = cushionTarget(settings);
  const cushionRoom = Decimal.max(targetCushion.minus(portfolio.cushion), ZERO);
  const goalRoom = Decimal.max(settings.goal.minus(portfolio.goal), ZERO);

  if (mode === 2) {
    const toGoal = Decimal.min(rest, goalRoom);
    const afterGoal = rest.minus(toGoal);
    const toCushion = Decimal.min(afterGoal, cushionRoom);
    return {
      cushion: toCushion,
      goal: toGoal,
      capital: toCapital.plus(afterGoal.minus(toCushion))
    };
  }

  const swept = Decimal.min(cardBefore, rest);
  const cushionShare = Decimal.min(
    Decimal.max(rest.minus(cardBefore), ZERO).mul(settings.cushionShare).plus(swept),
    rest
  );
  const cushionAdd = Decimal.min(cushionShare, cushionRoom);
  const cushionOverflow = cushionShare.minus(cushionAdd);

  const goalShare = rest.minus(cushionShare);
  const goalAdd = Decimal.min(goalShare, goalRoom);
  const goalOverflow = goalShare.minus(goalAdd);

  const goalToCushion = Decimal.min(goalOverflow, cushionRoom.minus(cushionAdd));
  const cushion = cushionAdd.plus(goalToCushion);
  const goal = goalAdd;
  const capital = toCapital.plus(cushionOverflow).plus(goalOverflow).minus(goalToCushion);

  return { cushion, goal, capital };
}

export function applySplit(portfolio: Portfolio, split: Split): Portfolio {
  return {
    cushion: portfolio.cushion.plus(split.cushion),
    goal: portfolio.goal.plus(split.goal),
    capital: portfolio.capital.plus(split.capital)
  };
}

/** Сбережения с разовых выплат: цель, после её закрытия — капитал. */
export function allocateExtra(settings: Settings, portfolio: Portfolio, amount: Decimal): Split {
  const total = Decimal.max(amount, ZERO);
  if (total.eq(0)) return { cushion: ZERO, goal: ZERO, capital: ZERO };

  const goalRoom = Decimal.max(settings.goal.minus(portfolio.goal), ZERO);
  const goal = Decimal.min(total, goalRoom);

  return { cushion: ZERO, goal, capital: total.minus(goal) };
}

export function addSplit(a: Split, b: Split): Split {
  return {
    cushion: a.cushion.plus(b.cushion),
    goal: a.goal.plus(b.goal),
    capital: a.capital.plus(b.capital)
  };
}
