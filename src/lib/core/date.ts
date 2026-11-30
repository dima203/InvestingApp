const monthFormatter = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const todayFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  weekday: 'long'
});
const shortDateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });

export function todayLabel(): string {
  const text = todayFormatter.format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function monthLabel(offset: number): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  const text = monthFormatter.format(date).replace(' г.', '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Целых дней от from до to; to − from. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

/** Ближайшая дата с указанным числом (1–28), считая сегодняшний день. */
export function nextDayOfMonth(day: number, from = new Date()): Date {
  const d = Math.max(1, Math.min(28, Math.round(day)));
  const today = startOfDay(from);
  let candidate = new Date(from.getFullYear(), from.getMonth(), d);
  if (candidate < today) candidate = new Date(from.getFullYear(), from.getMonth() + 1, d);
  return candidate;
}

export function daysUntilDay(day: number, from = new Date()): number {
  return daysBetween(from, nextDayOfMonth(day, from));
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export function formatShortDate(date: Date): string {
  return shortDateFormatter.format(date).replace(' г.', '');
}
