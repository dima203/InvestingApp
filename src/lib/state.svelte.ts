import { D, ZERO, formatBYN, formatMoneyInput, parseMoney, parsePercent } from './core/money';
import type {
  CushionMonths,
  ExcessMode,
  PayoutType,
  PayoutYears,
  Portfolio,
  Settings
} from './core/models';
import { mainPayment } from './core/budget';
import { defaultSettings } from './core/settings';
import { allocateExtra, applySplit } from './core/allocation';
import { calculatePayday } from './core/payday';
import { bonusSave, splitVacation } from './core/vacation';
import { clearSnapshot, defaultSnapshot, loadSnapshot, saveSnapshot } from './storage/localStore';

export type Screen = 'today' | 'goals' | 'more';
export type SheetName =
  | 'income'
  | 'goal'
  | 'mode'
  | 'cushion'
  | 'dnps'
  | 'rates'
  | 'simulator'
  | 'profiles'
  | 'data'
  | 'help'
  | 'zen'
  | 'about'
  | 'capital'
  | 'balances'
  | 'onboarding';

type MoneyKey =
  | 'monthlyCard'
  | 'dnpsEmployee'
  | 'dnpsTotal'
  | 'advance'
  | 'goal'
  | 'startCapital'
  | 'usdRate';

type RateKey = 'savingsRate' | 'cushionRate' | 'depositRate' | 'refinanceRate' | 'cushionShare' | 'capitalShare';

function initialTheme(): 'light' | 'dark' {
  if (typeof localStorage === 'undefined') return 'light';
  return localStorage.getItem('m20-theme') === 'dark' ? 'dark' : 'light';
}

const snapshot = loadSnapshot();

export const app = $state({
  screen: 'today' as Screen,
  sheet: null as SheetName | null,
  theme: initialTheme(),
  settings: snapshot.settings,
  portfolio: snapshot.portfolio,
  payout: 'salary' as PayoutType,
  mixed: false,
  appliedKey: '',
  inputs: {
    cardBefore: '0,00',
    received: formatMoneyInput(mainPayment(snapshot.settings)),
    vacationAmount: '0,00',
    vacationDays: 14,
    vacationNextDays: 5,
    bonusAmount: '0,00',
    bonusShare: 70
  },
  onboarding: typeof localStorage !== 'undefined' && localStorage.getItem('m20-onboarded') !== '1',
  toast: ''
});

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export function notify(message: string): void {
  app.toast = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    app.toast = '';
  }, 2400);
}

export function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveSnapshot(app.settings, app.portfolio), 300);
}

export function refreshReceived(): void {
  app.inputs.received = formatMoneyInput(mainPayment(app.settings));
}

/** Отпечаток введённых данных: защищает от повторного применения той же операции. */
export function inputKey(): string {
  return [
    app.payout,
    app.mixed ? '1' : '0',
    app.inputs.cardBefore,
    app.inputs.received,
    app.inputs.vacationAmount,
    app.inputs.vacationDays,
    app.inputs.vacationNextDays,
    app.inputs.bonusAmount,
    app.inputs.bonusShare
  ].join('|');
}

export function setMoney(key: MoneyKey, raw: string): void {
  app.settings[key] = parseMoney(raw);
  if (key === 'monthlyCard' || key === 'advance') refreshReceived();
  if (key === 'dnpsEmployee' && app.settings.dnpsEmployee.eq(0)) {
    app.settings.dnpsTotal = D(0);
  }
}

export function setRate(key: RateKey, raw: string): void {
  app.settings[key] = parsePercent(raw);
}

export function setGoalName(value: string): void {
  app.settings.goalName = value.slice(0, 60);
}

export function setExcessMode(mode: ExcessMode): void {
  app.settings.excessMode = mode;
}

export function setMode(mode: 1 | 2 | 3): void {
  app.settings.mode = mode;
}

export function setPayoutType(type: PayoutType): void {
  app.payout = type;
  if (type !== 'salary') app.mixed = false;
}

export function toggleMixed(): void {
  app.mixed = !app.mixed;
}

export function setPayout(years: PayoutYears): void {
  app.settings.payoutYears = years;
}

export function setCushionMonths(months: CushionMonths): void {
  app.settings.cushionMonths = months;
}

export function setHorizon(years: number): void {
  app.settings.horizon = Math.max(1, Math.min(20, Math.round(years)));
}

export function setScreen(screen: Screen): void {
  app.screen = screen;
  app.sheet = null;
}

export function openSheet(sheet: SheetName): void {
  app.sheet = sheet;
}

export function closeSheet(): void {
  app.sheet = null;
}

export function toggleTheme(): void {
  app.theme = app.theme === 'light' ? 'dark' : 'light';
  if (typeof localStorage !== 'undefined') localStorage.setItem('m20-theme', app.theme);
}

export function applyPayday(): void {
  const result = calculatePayday(app.settings, app.portfolio, {
    cardBefore: parseMoney(app.inputs.cardBefore),
    received: parseMoney(app.inputs.received),
    vacation: app.mixed
      ? {
          amount: parseMoney(app.inputs.vacationAmount),
          days: app.inputs.vacationDays,
          nextDays: app.inputs.vacationNextDays
        }
      : undefined
  });
  app.portfolio = applySplit(app.portfolio, result.split);
  app.appliedKey = inputKey();
  notify('Операция сохранена');
}

export function applyVacation(): void {
  const split = splitVacation({
    amount: parseMoney(app.inputs.vacationAmount),
    days: app.inputs.vacationDays,
    nextDays: app.inputs.vacationNextDays
  });
  if (split.amount.lte(0)) {
    notify('Введите сумму отпускных');
    return;
  }
  if (split.save.lte(0)) {
    notify('Вся сумма заморожена — сберегать нечего');
    return;
  }
  app.portfolio = applySplit(
    app.portfolio,
    allocateExtra(app.settings, app.portfolio, split.save)
  );
  app.appliedKey = inputKey();
  notify(`Отпускные: ${formatBYN(split.save)} в накопления`);
}

export function applyBonus(): void {
  const amount = parseMoney(app.inputs.bonusAmount);
  const save = bonusSave(amount, app.inputs.bonusShare);
  if (amount.lte(0)) {
    notify('Введите сумму премии');
    return;
  }
  app.portfolio = applySplit(app.portfolio, allocateExtra(app.settings, app.portfolio, save));
  app.appliedKey = inputKey();
  notify(`Премия: ${formatBYN(save)} в накопления`);
}

export function applyInitialCapital(amount: ReturnType<typeof parseMoney>): void {
  if (amount.lte(0)) return;
  const split = app.settings.mode === 3
    ? { cushion: ZERO, goal: amount, capital: ZERO }
    : { cushion: amount, goal: ZERO, capital: ZERO };
  app.portfolio = applySplit(app.portfolio, split);
  notify('Стартовый капитал распределён');
}

export function finishOnboarding(): void {
  app.onboarding = false;
  if (typeof localStorage !== 'undefined') localStorage.setItem('m20-onboarded', '1');
}

export function loadPreset(name: 'basic' | 'conservative' | 'goal2027'): void {
  const base = defaultSettings();
  if (name === 'conservative') {    base.savingsRate = D('0.25');
    base.cushionMonths = 6;
    base.cushionRate = D('0.04');
    base.depositRate = D('0.10');
    base.cushionShare = D('0.40');
    base.capitalShare = D('0.15');
  }
  if (name === 'goal2027') {
    base.mode = 2;
    base.depositRate = D('0.13');
  }
  app.settings = base;
  refreshReceived();
  notify('Профиль загружен');
}

export function importData(next: { settings: Settings; portfolio: Portfolio }): void {
  app.settings = next.settings;
  app.portfolio = next.portfolio;
  refreshReceived();
  closeSheet();
  notify('Импортировано: настройки применены');
}

export function resetAll(): void {
  const next = defaultSnapshot();
  app.settings = next.settings;
  app.portfolio = next.portfolio;
  app.payout = 'salary';
  app.mixed = false;
  app.appliedKey = '';
  app.inputs.cardBefore = '0,00';
  app.inputs.vacationAmount = '0,00';
  app.inputs.vacationDays = 14;
  app.inputs.vacationNextDays = 5;
  app.inputs.bonusAmount = '0,00';
  app.inputs.bonusShare = 70;
  refreshReceived();
  app.onboarding = false;
  if (typeof localStorage !== 'undefined') localStorage.setItem('m20-onboarded', '1');
  clearSnapshot();
  notify('Данные сброшены');
}
