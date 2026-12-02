import { addMonths, daysBetween } from './date';

export const BACKUP_INTERVAL_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;
export const CAPITAL_WINDOW_MONTHS = 6;
export const LADDER_REMIND_DAYS = 30;
export const LADDER_SNOOZE_DAYS = 30;

function parseDate(iso?: string): Date | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : new Date(time);
}

function snoozed(iso: string | undefined, now: Date): boolean {
  const date = parseDate(iso);
  return !!date && date.getTime() > now.getTime();
}

/** Сколько целых дней прошло с даты; null — даты нет. */
export function daysSince(iso: string | undefined, now = new Date()): number | null {
  const date = parseDate(iso);
  if (!date) return null;
  return Math.max(0, daysBetween(date, now));
}

export function isBackupDue(opts: {
  lastBackupAt?: string;
  snoozedUntil?: string;
  operations: number;
  onboarding: boolean;
  days?: number;
  now?: Date;
}): boolean {
  const now = opts.now ?? new Date();
  if (opts.onboarding || opts.operations <= 0) return false;
  if (snoozed(opts.snoozedUntil, now)) return false;
  const age = daysSince(opts.lastBackupAt, now);
  const interval = Math.max(7, Math.min(365, opts.days ?? BACKUP_INTERVAL_DAYS));
  return age === null || age >= interval;
}

export function capitalWindowEnd(openedAt?: string): Date | null {
  const opened = parseDate(openedAt);
  return opened ? addMonths(opened, CAPITAL_WINDOW_MONTHS) : null;
}

/** Дней до конца окна пополнения; отрицательное — окно уже закрыто. */
export function ladderDaysLeft(openedAt: string | undefined, now = new Date()): number | null {
  const end = capitalWindowEnd(openedAt);
  return end ? daysBetween(now, end) : null;
}

export function isLadderDue(opts: {
  openedAt?: string;
  hasCapital: boolean;
  snoozedUntil?: string;
  now?: Date;
}): boolean {
  const now = opts.now ?? new Date();
  if (!opts.hasCapital) return false;
  if (snoozed(opts.snoozedUntil, now)) return false;
  const left = ladderDaysLeft(opts.openedAt, now);
  return left !== null && left <= LADDER_REMIND_DAYS;
}

export function snoozeUntil(days: number, now = new Date()): string {
  const date = new Date(now.getTime());
  date.setDate(date.getDate() + days);
  return date.toISOString();
}
