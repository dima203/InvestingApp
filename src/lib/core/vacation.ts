import { D, Decimal } from './money';
import type { VacationInput, VacationSplit } from './models';

/** Ставка сбережения с отпускных (только с части текущего месяца). */
export const VACATION_SAVE_RATE = D('0.175');

/**
 * Делит отпускные на замороженную часть (дни следующего месяца),
 * сбережение и деньги на расходы.
 */
export function splitVacation(
  input: VacationInput,
  saveRate: Decimal = VACATION_SAVE_RATE
): VacationSplit {
  const amount = Decimal.max(input.amount, 0);
  const days = Math.max(1, Math.round(input.days));
  const nextDays = Math.min(Math.max(0, Math.round(input.nextDays)), days);
  const rate = Decimal.min(Decimal.max(saveRate, 0), D('0.5'));

  const frozen = amount.mul(nextDays).div(days);
  const current = amount.minus(frozen);
  const save = current.mul(rate);

  return {
    amount,
    frozen,
    current,
    save,
    spend: current.minus(save)
  };
}

/** Доля премии в накопления, 50…80%. */
export function bonusSave(amount: Decimal, percent: number): Decimal {
  const share = Math.min(Math.max(percent, 50), 80);
  return Decimal.max(amount, 0).mul(share).div(100);
}
