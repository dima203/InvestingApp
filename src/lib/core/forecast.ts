import { Decimal, D, ZERO } from './money';
import { allocateMonthly, initialPortfolio } from './allocation';
import { cushionTarget, monthlyTransfer } from './budget';
import type { Forecast, ForecastPoint, Mode, Portfolio, Settings, Split } from './models';

export function goalIndexFactor(settings: Settings): Decimal {
  if (!settings.usdEnabled || settings.devaluationRate.lte(0)) return D(1);
  return D(1).plus(settings.devaluationRate).pow(D(1).div(12));
}

export function simulate(
  settings: Settings,
  portfolio: Portfolio,
  mode: Mode,
  years: number
): Forecast {
  const months = Math.max(1, Math.round(years * 12));
  let targetGoal = settings.goal;
  const goalIndex = goalIndexFactor(settings);
  const targetCushion = cushionTarget(settings);

  let cushion = portfolio.cushion;
  let goal = portfolio.goal;
  let capital = portfolio.capital;
  let dnps = ZERO;

  let goalMonth: number | null = goal.gte(targetGoal) ? 0 : null;
  let cushionMonth: number | null = cushion.gte(targetCushion) ? 0 : null;

  const points: ForecastPoint[] = [
    makePoint(0, cushion, goal, capital, dnps, { cushion: ZERO, goal: ZERO, capital: ZERO })
  ];
  const rC = settings.cushionRate.div(12);
  const rG = settings.depositRate.div(12);
  const rD = settings.refinanceRate.div(12);
  const flow = monthlyTransfer(settings);
  const modeSettings: Settings = { ...settings, mode };

  for (let month = 1; month <= months; month += 1) {
    targetGoal = targetGoal.mul(goalIndex);
    cushion = cushion.mul(D(1).plus(rC));
    goal = goal.mul(D(1).plus(rG));
    capital = capital.mul(D(1).plus(rG));
    dnps = dnps.mul(D(1).plus(rD)).plus(settings.dnpsTotal);

    const split = allocateMonthly(modeSettings, { cushion, goal, capital }, flow, ZERO, mode);
    cushion = cushion.plus(split.cushion);
    goal = goal.plus(split.goal);
    capital = capital.plus(split.capital);

    if (goalMonth === null && goal.gte(targetGoal)) goalMonth = month;
    if (cushionMonth === null && cushion.gte(targetCushion)) cushionMonth = month;

    points.push(makePoint(month, cushion, goal, capital, dnps, split));
  }

  const last = points[points.length - 1];
  return {
    points,
    goalMonth,
    cushionMonth,
    end: {
      cushion: last.cushion,
      goal: last.goal,
      capital: last.capital,
      dnps: last.dnps,
      total: last.total
    }
  };
}

export function simulateScenario(settings: Settings, mode: Mode, years: number): Forecast {
  return simulate(settings, initialPortfolio(settings, mode), mode, years);
}

function makePoint(
  month: number,
  cushion: Decimal,
  goal: Decimal,
  capital: Decimal,
  dnps: Decimal,
  split: Split
): ForecastPoint {
  const total = cushion.plus(goal).plus(capital);
  return {
    month,
    cushion: cushion.toNumber(),
    goal: goal.toNumber(),
    capital: capital.toNumber(),
    dnps: dnps.toNumber(),
    total: total.toNumber(),
    transferCushion: split.cushion.toNumber(),
    transferGoal: split.goal.toNumber(),
    transferCapital: split.capital.toNumber()
  };
}
