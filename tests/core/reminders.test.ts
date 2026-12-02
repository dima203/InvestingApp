import { describe, expect, it } from 'vitest';
import { daysUntilDay, nextDayOfMonth } from '../../src/lib/core/date';
import {
  capitalWindowEnd,
  daysSince,
  isBackupDue,
  isLadderDue,
  ladderDaysLeft
} from '../../src/lib/core/reminders';

const now = new Date(2026, 10, 30); // 30 ноября 2026

describe('день зарплаты', () => {
  it('считает дни до ближайшего числа', () => {
    expect(daysUntilDay(1, now)).toBe(1);
    expect(daysUntilDay(15, now)).toBe(15);
    expect(daysUntilDay(28, now)).toBe(28);
    expect(daysUntilDay(28, new Date(2026, 10, 28))).toBe(0);
  });

  it('переносит прошедшую дату на следующий месяц', () => {
    const next = nextDayOfMonth(1, now);
    expect(next.getMonth()).toBe(11);
    expect(next.getDate()).toBe(1);
  });
});

describe('напоминание о резервной копии', () => {
  const base = { operations: 1, onboarding: false, now };

  it('нужно, если копии ещё не было', () => {
    expect(isBackupDue(base)).toBe(true);
  });

  it('не нужно без операций и во время онбординга', () => {
    expect(isBackupDue({ ...base, operations: 0 })).toBe(false);
    expect(isBackupDue({ ...base, onboarding: true })).toBe(false);
  });

  it('не нужно, если копия свежая', () => {
    expect(isBackupDue({ ...base, lastBackupAt: new Date(2026, 10, 25).toISOString() })).toBe(false);
  });

  it('нужно через 30 дней', () => {
    expect(isBackupDue({ ...base, lastBackupAt: new Date(2026, 9, 31).toISOString() })).toBe(true);
  });

  it('уважает отсрочку', () => {
    expect(isBackupDue({ ...base, snoozedUntil: new Date(2026, 11, 5).toISOString() })).toBe(false);
  });

  it('учитывает настраиваемый интервал напоминания', () => {
    const lastBackupAt = new Date(2026, 10, 20).toISOString();
    expect(isBackupDue({ ...base, lastBackupAt, days: 7 })).toBe(true);
    expect(isBackupDue({ ...base, lastBackupAt, days: 14 })).toBe(false);
  });

  it('считает возраст копии', () => {
    expect(daysSince(new Date(2026, 10, 20).toISOString(), now)).toBe(10);
    expect(daysSince(undefined, now)).toBeNull();
  });
});

describe('окно пополнения капитала', () => {
  const opened = new Date(2026, 0, 15).toISOString(); // 15 января

  it('закрывается через 6 месяцев', () => {
    const end = capitalWindowEnd(opened);
    expect(end?.getFullYear()).toBe(2026);
    expect(end?.getMonth()).toBe(6);
    expect(end?.getDate()).toBe(15);
  });

  it('напоминает за 30 дней до закрытия', () => {
    expect(isLadderDue({ openedAt: opened, hasCapital: true, now: new Date(2026, 6, 1) })).toBe(true);
    expect(isLadderDue({ openedAt: opened, hasCapital: true, now: new Date(2026, 5, 1) })).toBe(false);
    expect(isLadderDue({ openedAt: opened, hasCapital: false, now: new Date(2026, 6, 1) })).toBe(false);
  });

  it('показывает остаток дней', () => {
    expect(ladderDaysLeft(opened, new Date(2026, 6, 1))).toBe(14);
  });
});
