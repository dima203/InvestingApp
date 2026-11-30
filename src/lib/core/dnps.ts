import { D, ZERO, type Decimal } from './money';
import type { PayoutYears, Settings } from './models';

export function dnpsCapital(settings: Settings): Decimal {
  const total = settings.dnpsTotal;
  if (total.lte(0)) return ZERO;
  const r = settings.refinanceRate.div(12);
  const n = settings.yearsToPension * 12;
  if (r.eq(0)) return total.mul(n);
  return total.mul(D(1).plus(r).pow(n).minus(1)).div(r);
}

export function dnpsPayout(settings: Settings, years: PayoutYears = settings.payoutYears): Decimal {
  return dnpsCapital(settings).div(years * 12);
}
