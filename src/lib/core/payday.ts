import { Decimal, ZERO } from './money';
import { addSplit, allocateExtra, allocateMonthly, applySplit } from './allocation';
import { base, lifeBudget, mainPayment, monthlyTransfer, savingsPlan } from './budget';
import { splitVacation } from './vacation';
import type { PaydayInput, PaydayResult, Portfolio, Settings } from './models';

export function calculatePayday(
  settings: Settings,
  portfolio: Portfolio,
  input: PaydayInput
): PaydayResult {
  const vacation =
    input.vacation && input.vacation.amount.gt(0)
      ? splitVacation(input.vacation, settings.vacationSaveRate)
      : null;
  const vacationSave = vacation?.save ?? ZERO;

  const expected = mainPayment(settings);
  const excess = Decimal.max(input.received.minus(expected), ZERO);

  let extraSavings = ZERO;
  if (settings.excessMode === 'save') extraSavings = excess;
  else if (settings.excessMode === 'split') extraSavings = excess.mul(settings.savingsRate);

  const transfer = monthlyTransfer(settings);
  const requiredOnCard = Decimal.max(lifeBudget(settings).minus(settings.advance), ZERO);
  const availableForTransfer = Decimal.max(
    input.cardBefore.plus(input.received).minus(requiredOnCard),
    ZERO
  );
  const salaryTransfer = Decimal.min(
    transfer.plus(input.cardBefore).plus(extraSavings),
    availableForTransfer
  );
  const totalTransfer = salaryTransfer.plus(vacationSave);
  const cardLeft = Decimal.max(
    input.cardBefore.plus(input.received).plus(vacation?.amount ?? ZERO).minus(totalTransfer),
    ZERO
  );
  const budget = cardLeft.plus(settings.advance);
  const cardSweep = Decimal.min(
    input.cardBefore,
    Decimal.max(salaryTransfer.minus(transfer).minus(extraSavings), ZERO)
  );

  const salarySplit = allocateMonthly(settings, portfolio, salaryTransfer, cardSweep);
  const vacationSplit = vacation
    ? allocateExtra(settings, applySplit(portfolio, salarySplit), vacationSave)
    : { cushion: ZERO, goal: ZERO, capital: ZERO };

  return {
    base: base(settings),
    life: lifeBudget(settings),
    plan: savingsPlan(settings),
    transfer,
    mainPayment: expected,
    expected,
    excess,
    extraSavings,
    salaryTransfer,
    totalTransfer,
    cardLeft,
    budget,
    vacation,
    split: addSplit(salarySplit, vacationSplit)
  };
}
