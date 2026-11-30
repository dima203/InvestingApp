import Decimal from 'decimal.js';

Decimal.set({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

export { Decimal };
export type Money = Decimal;

export const D = (value: Decimal.Value = 0): Decimal => new Decimal(value);
export const ZERO = D(0);
export const ONE = D(1);

export function parseMoney(input: string | number): Decimal {
  const raw = String(input).replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!raw) return ZERO;
  try {
    const value = new Decimal(raw);
    return value.isFinite() ? value : ZERO;
  } catch {
    return ZERO;
  }
}

export function parsePercent(input: string | number): Decimal {
  return parseMoney(input).div(100);
}

export function clamp(value: Decimal, min: Decimal.Value, max: Decimal.Value): Decimal {
  return Decimal.min(Decimal.max(value, min), max);
}

export function formatBYN(value: Decimal.Value, withSuffix = true): string {
  const number = new Decimal(value).toNumber();
  const text = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(number);
  return withSuffix ? `${text} Br` : text;
}

export function formatMoneyInput(value: Decimal.Value): string {
  return formatBYN(value, false);
}

export function formatPercent(value: Decimal.Value, withSuffix = true): string {
  const number = new Decimal(value).mul(100).toNumber();
  const text = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(number);
  return withSuffix ? `${text}%` : text;
}

export function formatCompact(value: Decimal.Value): string {
  const number = new Decimal(value).toNumber();
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(1).replace('.', ',')} млн`;
  if (number >= 1_000) return `${Math.round(number / 1_000)} тыс.`;
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(number);
}

export function sum(...values: Decimal[]): Decimal {
  return values.reduce((acc, value) => acc.plus(value), ZERO);
}
