import { D, Decimal, ZERO } from './money';
import type { Settings } from './models';

export function base(settings: Settings): Decimal {
  return settings.monthlyCard.plus(settings.dnpsEmployee);
}

export function lifeBudget(settings: Settings): Decimal {
  return base(settings).mul(D(1).minus(settings.savingsRate));
}

export function savingsPlan(settings: Settings): Decimal {
  return base(settings).mul(settings.savingsRate);
}

export function monthlyTransfer(settings: Settings): Decimal {
  return Decimal.max(savingsPlan(settings).minus(settings.dnpsEmployee), ZERO);
}

export function mainPayment(settings: Settings): Decimal {
  return Decimal.max(settings.monthlyCard.minus(settings.advance), ZERO);
}

export function cushionTarget(settings: Settings): Decimal {
  return lifeBudget(settings).mul(settings.cushionMonths);
}
