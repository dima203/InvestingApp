import { flushSync } from 'svelte';
import { D, Decimal, ZERO, formatBYN, formatMoneyInput, parseMoney, parsePercent } from './core/money';import type {
  CushionMonths,
  Deposit,
  ExcessMode,
  GoalPurchase,
  Operation,
  OperationType,
  PayoutType,
  PayoutYears,
  Portfolio,
  Settings,
  Split
} from './core/models';
import { mainPayment } from './core/budget';
import { defaultSettings } from './core/settings';
import { allocateExtra, applySplit, initialSplit } from './core/allocation';
import { MAX_GOALS, goalProgress, syncGoalTotals } from './core/goals';
import { calculatePayday } from './core/payday';
import { bonusSave, splitVacation } from './core/vacation';
import { clearAllData, defaultSnapshot, loadSnapshot, saveSnapshot } from './storage/localStore';
import { MAX_DEPOSITS, MAX_OPERATIONS, type Snapshot, type UiState } from './storage/schema';
import { loadMeta, saveMeta, type AppMeta } from './storage/metaStore';
import {
  MAX_PROFILES,
  loadProfiles,
  makeProfile,
  profileSnapshot,
  saveProfiles,
  type ProfileRecord
} from './storage/profilesStore';
import { createSyncPayload, parseSyncPayload, type SyncPayload } from './sync/payload';
import { BACKUP_SNOOZE_DAYS, LADDER_SNOOZE_DAYS, snoozeUntil } from './core/reminders';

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
  | 'history'
  | 'sync'
  | 'purchase'
  | 'theme'
  | 'onboarding';

type MoneyKey =
  | 'monthlyCard'
  | 'dnpsEmployee'
  | 'dnpsTotal'
  | 'advance'
  | 'startCapital'
  | 'usdRate';

type RateKey =
  | 'savingsRate'
  | 'cushionRate'
  | 'depositRate'
  | 'refinanceRate'
  | 'cushionShare'
  | 'capitalShare'
  | 'devaluationRate'
  | 'vacationSaveRate';

const THEME_KEY = 'byn.investcalc.theme';
const ONBOARDED_KEY = 'byn.investcalc.onboarded';

export type Theme = 'light' | 'dark' | 'system';

function initialTheme(): Theme {
  if (typeof localStorage === 'undefined') return 'system';
  const stored =
    localStorage.getItem(THEME_KEY) ?? localStorage.getItem('m20-theme');
  return stored === 'dark' || stored === 'light' ? stored : 'system';
}

function resolveTheme(theme: Theme): 'light' | 'dark' {
  if (theme !== 'system') return theme;
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function screenFromHash(): Screen {
  if (typeof window === 'undefined') return 'today';
  const value = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return value === 'goals' || value === 'more' ? value : 'today';
}

const loaded = loadSnapshot();
const snapshot = loaded.snapshot;
const savedUi = snapshot.ui;
const storedMeta = loadMeta();
const initialProfiles = loadProfiles();

if (initialProfiles.length === 0) {
  const initial = makeProfile(
    'default',
    'Основной',
    snapshot.settings,
    snapshot.portfolio,
    snapshot.operations,
    snapshot.deposits
  );
  initial.capitalOpenedAt = storedMeta.capitalOpenedAt;
  initial.ladderSnoozedUntil = storedMeta.ladderSnoozedUntil;
  initialProfiles.push(initial);
  saveProfiles(initialProfiles);
}

const initialActiveId = initialProfiles.some((profile) => profile.id === storedMeta.activeProfileId)
  ? (storedMeta.activeProfileId as string)
  : initialProfiles[0].id;

if (storedMeta.activeProfileId !== initialActiveId) {
  storedMeta.activeProfileId = initialActiveId;
  saveMeta(storedMeta);
}

export const app = $state({
  screen: screenFromHash(),
  sheet: null as SheetName | null,
  theme: initialTheme(),
  settings: snapshot.settings,
  portfolio: snapshot.portfolio,
  operations: snapshot.operations,
  deposits: snapshot.deposits,
  profiles: initialProfiles,
  activeProfileId: initialActiveId,
  purchaseGoalId: '',
  meta: storedMeta as AppMeta,
  payout: savedUi?.payout ?? ('salary' as PayoutType),
  mixed: savedUi?.mixed ?? false,
  appliedKey: savedUi?.appliedKey ?? '',
  inputs: {
    cardBefore: savedUi?.inputs.cardBefore ?? '0,00',
    received: savedUi?.inputs.received ?? formatMoneyInput(mainPayment(snapshot.settings)),
    vacationAmount: savedUi?.inputs.vacationAmount ?? '0,00',
    vacationDays: savedUi?.inputs.vacationDays ?? 14,
    vacationNextDays: savedUi?.inputs.vacationNextDays ?? 5,
    bonusAmount: savedUi?.inputs.bonusAmount ?? '0,00',
    bonusShare: savedUi?.inputs.bonusShare ?? 70
  },
  onboarding:
    typeof localStorage !== 'undefined' &&
    (localStorage.getItem(ONBOARDED_KEY) ??
      localStorage.getItem('m20-onboarded')) !== '1',
  storageCorrupt: loaded.corrupt,
  saveState: 'saved' as 'saved' | 'saving' | 'error',
  saveError: '',
  busy: '',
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

export function setBusy(label: string): void {
  app.busy = label;
}

export function clearBusy(): void {
  app.busy = '';
}

function uiState(): UiState {
  return {
    payout: app.payout,
    mixed: app.mixed,
    appliedKey: app.appliedKey,
    inputs: {
      cardBefore: app.inputs.cardBefore,
      received: app.inputs.received,
      vacationAmount: app.inputs.vacationAmount,
      vacationDays: app.inputs.vacationDays,
      vacationNextDays: app.inputs.vacationNextDays,
      bonusAmount: app.inputs.bonusAmount,
      bonusShare: app.inputs.bonusShare
    }
  };
}

function writeSnapshot(): void {
  const result = saveSnapshot(
    app.settings,
    app.portfolio,
    app.operations,
    app.deposits,
    uiState()
  );
  if (result.ok) {
    app.saveState = 'saved';
    app.saveError = '';
    return;
  }
  const wasError = app.saveState === 'error';
  app.saveState = 'error';
  app.saveError = result.error ?? 'Не удалось сохранить данные';
  if (!wasError) notify(app.saveError);
}

export function scheduleSave(): void {
  app.saveState = 'saving';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeSnapshot, 300);
}

/** Немедленная запись: операции не должны теряться при перезагрузке. */
export function flushSave(): void {
  app.saveState = 'saving';
  clearTimeout(saveTimer);
  writeSnapshot();
}

export function dismissCorrupt(): void {
  app.storageCorrupt = false;
}

function clonePortfolio(portfolio: Portfolio): Portfolio {
  return { cushion: portfolio.cushion, goal: portfolio.goal, capital: portfolio.capital };
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function recordOperation(input: {
  type: OperationType;
  note: string;
  amount: Decimal;
  split: Split;
  before: Portfolio;
  after: Portfolio;
  purchase?: GoalPurchase;
}): void {
  const operation: Operation = {
    id: newId(),
    at: new Date().toISOString(),
    ...input
  };
  app.operations = [operation, ...app.operations].slice(0, MAX_OPERATIONS);
  syncCapitalOpened();
  flushSave();
}

/** Фиксирует открытие окна долгосрочного капитала по первому пополнению. */
export function syncCapitalOpened(): void {
  const hasCapital = app.portfolio.capital.gt(0);
  if (hasCapital && !app.meta.capitalOpenedAt) {
    app.meta.capitalOpenedAt = new Date().toISOString();
    app.meta.ladderSnoozedUntil = undefined;
    saveMeta(app.meta);
  } else if (!hasCapital && app.meta.capitalOpenedAt) {
    app.meta.capitalOpenedAt = undefined;
    app.meta.ladderSnoozedUntil = undefined;
    saveMeta(app.meta);
  }
}

export function markBackup(): void {
  app.meta.lastBackupAt = new Date().toISOString();
  app.meta.backupSnoozedUntil = undefined;
  saveMeta(app.meta);
}

export function snoozeBackup(): void {
  app.meta.backupSnoozedUntil = snoozeUntil(BACKUP_SNOOZE_DAYS);
  saveMeta(app.meta);
  notify('Напомним о резервной копии через неделю');
}

export function snoozeLadder(): void {
  app.meta.ladderSnoozedUntil = snoozeUntil(LADDER_SNOOZE_DAYS);
  saveMeta(app.meta);
  notify('Напомним про окно вклада через месяц');
}

export function startNextMonth(): void {
  app.payout = 'salary';
  app.mixed = false;
  app.inputs.cardBefore = '0,00';
  app.inputs.vacationAmount = '0,00';
  app.inputs.bonusAmount = '0,00';
  app.appliedKey = '';
  refreshReceived();
  flushSave();
  notify('Новый месяц: поля готовы');
}

export function resetPayoutInput(): void {
  if (app.payout === 'vacation') app.inputs.vacationAmount = '0,00';
  if (app.payout === 'bonus') app.inputs.bonusAmount = '0,00';
  app.appliedKey = '';
  flushSave();
  notify('Можно ввести следующую сумму');
}

export function undoLastOperation(): void {
  const last = app.operations[0];
  if (!last) return;
  app.portfolio = clonePortfolio(last.before);
  app.operations = app.operations.slice(1);
  if (last.type === 'purchase' && last.purchase) {
    const goals = [...app.settings.goals];
    if (!goals.some((goal) => goal.id === last.purchase?.goal.id)) {
      goals.splice(last.purchase.index, 0, { ...last.purchase.goal });
      app.settings.goals = goals;
      syncGoalTotals(app.settings);
    }
  }
  if (last.type !== 'correction') app.appliedKey = '';
  syncCapitalOpened();
  persistActiveProfile();
  flushSave();
  notify(`Отменено: ${last.note || 'операция'}`);
}

export function clearHistory(): void {
  app.operations = [];
  flushSave();
  notify('История очищена');
}

function resetPayoutUi(): void {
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
}

export function activeProfile(): ProfileRecord | undefined {
  return app.profiles.find((profile) => profile.id === app.activeProfileId);
}

function persistActiveProfile(): void {
  app.profiles = app.profiles.map((profile) => {
    if (profile.id !== app.activeProfileId) return profile;
    const fresh = makeProfile(
      profile.id,
      profile.name,
      app.settings,
      app.portfolio,
      app.operations,
      app.deposits
    );
    fresh.capitalOpenedAt = app.meta.capitalOpenedAt;
    fresh.ladderSnoozedUntil = app.meta.ladderSnoozedUntil;
    return fresh;
  });
  saveProfiles(app.profiles);
}

export function createProfile(rawName: string): void {
  if (app.profiles.length >= MAX_PROFILES) {
    notify(`Максимум ${MAX_PROFILES} профилей`);
    return;
  }
  const name = rawName.trim().slice(0, 40);
  if (!name) {
    notify('Введите название профиля');
    return;
  }
  persistActiveProfile();
  const profile = makeProfile(newId(), name, app.settings, app.portfolio, app.operations, app.deposits);
  profile.capitalOpenedAt = app.meta.capitalOpenedAt;
  profile.ladderSnoozedUntil = app.meta.ladderSnoozedUntil;
  app.profiles = [...app.profiles, profile];
  app.activeProfileId = profile.id;
  app.meta.activeProfileId = profile.id;
  saveProfiles(app.profiles);
  saveMeta(app.meta);
  resetPayoutUi();
  flushSave();
  notify(`Профиль «${name}» создан`);
}

export function switchProfile(id: string): void {
  if (id === app.activeProfileId) return;
  const target = app.profiles.find((profile) => profile.id === id);
  if (!target) return;

  persistActiveProfile();
  try {
    const loaded = profileSnapshot(target);
    app.settings = loaded.settings;
    app.portfolio = loaded.portfolio;
    app.operations = loaded.operations;
    app.deposits = loaded.deposits;
  } catch (error) {
    console.error('Не удалось загрузить профиль', error);
    notify('Не удалось загрузить профиль');
    return;
  }

  app.activeProfileId = id;
  app.meta.activeProfileId = id;
  app.meta.capitalOpenedAt = target.capitalOpenedAt;
  app.meta.ladderSnoozedUntil = target.ladderSnoozedUntil;
  saveMeta(app.meta);
  resetPayoutUi();
  syncCapitalOpened();
  flushSave();
  notify(`Профиль «${target.name}»`);
}

export function renameProfile(id: string, rawName: string): void {
  const name = rawName.trim().slice(0, 40);
  if (!name) {
    notify('Введите название профиля');
    return;
  }
  app.profiles = app.profiles.map((profile) =>
    profile.id === id ? { ...profile, name } : profile
  );
  saveProfiles(app.profiles);
  notify('Профиль переименован');
}

export function deleteProfile(id: string): void {
  if (id === app.activeProfileId) {
    notify('Сначала переключитесь на другой профиль');
    return;
  }
  if (app.profiles.length <= 1) {
    notify('Нельзя удалить единственный профиль');
    return;
  }
  app.profiles = app.profiles.filter((profile) => profile.id !== id);
  saveProfiles(app.profiles);
  notify('Профиль удалён');
}

export function addDeposit(input: {
  amount: Decimal;
  rate: Decimal;
  openedAt: string;
  termMonths: number;
}): void {
  if (input.amount.lte(0)) {
    notify('Введите сумму вклада');
    return;
  }
  if (app.deposits.length >= MAX_DEPOSITS) {
    notify(`Максимум ${MAX_DEPOSITS} вкладов`);
    return;
  }
  const date = new Date(`${input.openedAt}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    notify('Проверьте дату открытия');
    return;
  }
  const termMonths = Math.max(1, Math.min(60, Math.round(input.termMonths)));
  const deposit: Deposit = {
    id: newId(),
    openedAt: date.toISOString(),
    amount: input.amount,
    rate: input.rate,
    windowMonths: 6,
    termMonths
  };
  app.deposits = [deposit, ...app.deposits].slice(0, MAX_DEPOSITS);
  flushSave();
  notify('Вклад добавлен');
}

export function removeDeposit(id: string): void {
  app.deposits = app.deposits.filter((deposit) => deposit.id !== id);
  flushSave();
  notify('Вклад удалён');
}

export function saveGoogleClientId(value: string): void {
  app.meta.googleClientId = value.trim() || undefined;
  saveMeta(app.meta);
}

function ensureDeviceId(): string {
  if (!app.meta.syncDeviceId) {
    app.meta.syncDeviceId = newId();
    saveMeta(app.meta);
  }
  return app.meta.syncDeviceId as string;
}

export function buildSyncPayload(): SyncPayload {
  persistActiveProfile();
  return createSyncPayload({
    settings: app.settings,
    portfolio: app.portfolio,
    operations: app.operations,
    deposits: app.deposits,
    profiles: app.profiles,
    activeProfileId: app.activeProfileId,
    deviceId: ensureDeviceId()
  });
}

export function applySyncPayload(value: unknown): void {
  const parsed = parseSyncPayload(value);

  app.settings = parsed.snapshot.settings;
  app.portfolio = parsed.snapshot.portfolio;
  app.operations = parsed.snapshot.operations;
  app.deposits = parsed.snapshot.deposits;
  app.profiles = parsed.profiles;
  app.activeProfileId = parsed.activeProfileId;

  const active = parsed.profiles.find((profile) => profile.id === parsed.activeProfileId);
  app.meta.activeProfileId = parsed.activeProfileId;
  app.meta.capitalOpenedAt = active?.capitalOpenedAt;
  app.meta.ladderSnoozedUntil = active?.ladderSnoozedUntil;
  saveMeta(app.meta);
  saveProfiles(app.profiles);

  resetPayoutUi();
  syncCapitalOpened();
  app.onboarding = false;
  if (typeof localStorage !== 'undefined') localStorage.setItem(ONBOARDED_KEY, '1');
  flushSave();
  notify('Данные загружены с Google Диска');
}

export function markSynced(remoteModified: string | null): void {
  app.meta.lastSyncAt = new Date().toISOString();
  app.meta.lastRemoteModified = remoteModified ?? undefined;
  saveMeta(app.meta);
}

export function recordCorrection(before: Portfolio): void {
  const after = clonePortfolio(app.portfolio);
  const split: Split = {
    cushion: after.cushion.minus(before.cushion),
    goal: after.goal.minus(before.goal),
    capital: after.capital.minus(before.capital)
  };
  if (split.cushion.eq(0) && split.goal.eq(0) && split.capital.eq(0)) return;
  recordOperation({
    type: 'correction',
    note: 'Корректировка балансов',
    amount: split.cushion.plus(split.goal).plus(split.capital),
    split,
    before,
    after
  });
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
  const value = parseMoney(raw);
  if (value.lt(0)) {
    notify('Сумма не может быть отрицательной');
    return;
  }
  if (key === 'usdRate' && value.lte(0)) {
    notify('Курс USD/BYN должен быть больше 0');
    return;
  }
  if (key === 'advance' && value.gte(app.settings.monthlyCard)) {
    notify('Аванс должен быть меньше суммы на карте');
    return;
  }
  if (key === 'monthlyCard' && value.lte(app.settings.advance)) {
    notify('Сумма на карте должна быть больше аванса');
    return;
  }
  app.settings[key] = value;
  if (key === 'monthlyCard' || key === 'advance') refreshReceived();
  if (key === 'dnpsEmployee' && app.settings.dnpsEmployee.eq(0)) {
    app.settings.dnpsTotal = D(0);
  }
}

export function setRate(key: RateKey, raw: string): void {
  const value = parsePercent(raw);
  const limits: Record<RateKey, [number, number]> = {
    savingsRate: [0, 1],
    cushionRate: [0, 0.3],
    depositRate: [0, 0.3],
    refinanceRate: [0, 0.5],
    cushionShare: [0, 1],
    capitalShare: [0, 0.3],
    devaluationRate: [0, 0.5],
    vacationSaveRate: [0, 0.5]
  };
  const [min, max] = limits[key];
  if (!value.isFinite() || value.lt(min) || value.gt(max)) {
    notify(`Допустимый диапазон: ${min * 100}–${max * 100}%`);
    return;
  }
  app.settings[key] = value;
}

export function addGoal(): void {
  if (app.settings.goals.length >= MAX_GOALS) {
    notify(`Максимум ${MAX_GOALS} целей`);
    return;
  }
  app.settings.goals = [
    ...app.settings.goals,
    {
      id: newId(),
      name: `Цель ${app.settings.goals.length + 1}`,
      cost: D('1000.00')
    }
  ];
  syncGoalTotals(app.settings);
  scheduleSave();
}

export function updateGoal(id: string, patch: { name?: string; cost?: Decimal }): void {
  if (patch.cost !== undefined && patch.cost.lte(0)) {
    notify('Стоимость цели должна быть больше 0');
    return;
  }
  app.settings.goals = app.settings.goals.map((goal) => {
    if (goal.id !== id) return goal;
    return {
      ...goal,
      name: patch.name !== undefined ? patch.name.slice(0, 60) : goal.name,
      cost: patch.cost !== undefined ? patch.cost : goal.cost
    };
  });
  syncGoalTotals(app.settings);
  scheduleSave();
}

export function removeGoal(id: string): void {
  app.settings.goals = app.settings.goals.filter((goal) => goal.id !== id);
  syncGoalTotals(app.settings);
  persistActiveProfile();
  scheduleSave();
}

export function openGoalPurchase(goalId: string): void {
  app.purchaseGoalId = goalId;
  app.sheet = 'purchase';
}

export function buyGoal(input: {
  goalId: string;
  paid: Decimal;
  leftoverTo: 'goal' | 'cushion' | 'capital';
}): boolean {
  const goal = app.settings.goals.find((item) => item.id === input.goalId);
  if (!goal) {
    notify('Цель не найдена');
    return false;
  }
  if (input.paid.lte(0)) {
    notify('Укажите стоимость покупки');
    return false;
  }
  const progress = goalProgress(app.settings.goals, app.portfolio.goal).find(
    (item) => item.goal.id === goal.id
  );
  const savedForGoal = progress?.saved ?? ZERO;
  if (input.paid.gt(savedForGoal)) {
    notify('Цена больше накопленного на эту цель');
    return false;
  }

  const before = clonePortfolio(app.portfolio);
  const beforeGoals = app.settings.goals.map((item) => ({ ...item }));
  const index = beforeGoals.findIndex((item) => item.id === goal.id);
  const remainingGoals = app.settings.goals.filter((item) => item.id !== goal.id);
  const remainingPot = Decimal.max(app.portfolio.goal.minus(input.paid), ZERO);
  const leftoverForGoal = Decimal.max(savedForGoal.minus(input.paid), ZERO);
  const leftoverTo = remainingGoals.length ? 'goal' : input.leftoverTo;
  const moved = leftoverTo === 'goal' ? ZERO : remainingPot;
  const leftover = remainingGoals.length ? leftoverForGoal : remainingPot;

  app.portfolio.goal = Decimal.max(
    app.portfolio.goal.minus(input.paid).minus(moved),
    ZERO
  );
  if (leftoverTo === 'cushion') app.portfolio.cushion = app.portfolio.cushion.plus(moved);
  if (leftoverTo === 'capital') app.portfolio.capital = app.portfolio.capital.plus(moved);

  app.settings.goals = remainingGoals;
  syncGoalTotals(app.settings);

  const after = clonePortfolio(app.portfolio);
  recordOperation({
    type: 'purchase',
    note: `Куплено: ${goal.name}`,
    amount: input.paid.neg(),
    split: {
      cushion: leftoverTo === 'cushion' ? moved : ZERO,
      goal: input.paid.plus(moved).neg(),
      capital: leftoverTo === 'capital' ? moved : ZERO
    },
    before,
    after,
    purchase: {
      goal: { ...goal },
      index: Math.max(0, index),
      paid: input.paid,
      leftover,
      leftoverTo
    }
  });
  persistActiveProfile();
  app.sheet = null;
  app.purchaseGoalId = '';
  const suffix =
    leftoverTo === 'goal'
      ? leftover.gt(0)
        ? ` · остаток ${formatBYN(leftover)}`
        : ''
      : ` · ${formatBYN(moved)} переведено в ${leftoverTo === 'cushion' ? 'подушку' : 'капитал'}`;
  notify(`Куплено: ${goal.name}${suffix}`);
  return true;
}

export function moveGoalLeftover(to: 'cushion' | 'capital'): void {
  const amount = app.portfolio.goal;
  if (amount.lte(0)) return;
  const before = clonePortfolio(app.portfolio);
  app.portfolio.goal = ZERO;
  if (to === 'cushion') app.portfolio.cushion = app.portfolio.cushion.plus(amount);
  else app.portfolio.capital = app.portfolio.capital.plus(amount);
  recordOperation({
    type: 'correction',
    note: `Остаток цели → ${to === 'cushion' ? 'подушка' : 'капитал'}`,
    amount,
    split: {
      cushion: to === 'cushion' ? amount : ZERO,
      goal: amount.neg(),
      capital: to === 'capital' ? amount : ZERO
    },
    before,
    after: clonePortfolio(app.portfolio)
  });
  persistActiveProfile();
  notify(`Остаток цели переведён в ${to === 'cushion' ? 'подушку' : 'капитал'}`);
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

function clampDay(value: number, fallback: number): number {
  const rounded = Math.round(value);
  if (!Number.isFinite(rounded)) return fallback;
  return Math.max(1, Math.min(28, rounded));
}

export function setSalaryDay(value: number): void {
  const day = clampDay(value, 1);
  if (day >= app.settings.advanceDay) {
    notify('День зарплаты должен быть раньше дня аванса');
    return;
  }
  app.settings.salaryDay = day;
  scheduleSave();
}

export function setAdvanceDay(value: number): void {
  const day = clampDay(value, 15);
  if (day <= app.settings.salaryDay) {
    notify('День аванса должен быть позже дня зарплаты');
    return;
  }
  app.settings.advanceDay = day;
  scheduleSave();
}

export function setHorizon(years: number): void {
  app.settings.horizon = Math.max(1, Math.min(20, Math.round(years)));
}

export function setBackupReminderDays(days: number): void {
  app.settings.backupReminderDays = Math.max(7, Math.min(365, Math.round(days)));
  scheduleSave();
}

export function setScreen(screen: Screen): void {
  app.screen = screen;
  app.sheet = null;
  if (typeof window !== 'undefined') {
    const hash = `#/${screen}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
  }
}

export function syncScreenFromHash(): void {
  const screen = screenFromHash();
  if (app.screen !== screen) {
    app.screen = screen;
    app.sheet = null;
  }
}

export function openSheet(sheet: SheetName): void {
  app.sheet = sheet;
}

export function closeSheet(): void {
  app.sheet = null;
}

export function setTheme(theme: Theme): void {
  app.theme = theme;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolveTheme(theme);
  }
  if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, theme);
  flushSync();
}

export function toggleTheme(event?: MouseEvent): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.classList.contains('theme-changing')) return;

  const next: Theme = resolveTheme(app.theme) === 'light' ? 'dark' : 'light';
  const apply = () => {
    app.theme = next;
    root.dataset.theme = next;
    if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, next);
    flushSync();
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished: Promise<void> };
  };

  if (!doc.startViewTransition || reduce) {
    apply();
    return;
  }

  const x = event?.clientX ?? window.innerWidth - 42;
  const y = event?.clientY ?? 42;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  root.style.setProperty('--theme-x', `${x}px`);
  root.style.setProperty('--theme-y', `${y}px`);
  root.style.setProperty('--theme-r', `${radius}px`);
  root.classList.add('theme-changing');

  const transition = doc.startViewTransition(() => {
    apply();
  });
  transition.finished.finally(() => {
    root.classList.remove('theme-changing');
  });
  window.setTimeout(() => {
    root.classList.remove('theme-changing');
  }, 1200);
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
  if (result.totalTransfer.lte(0)) {
    notify('Переводить нечего: нет свободного потока');
    return;
  }
  const before = clonePortfolio(app.portfolio);
  app.portfolio = applySplit(app.portfolio, result.split);
  app.appliedKey = inputKey();
  recordOperation({
    type: 'salary',
    note: result.vacation ? 'Зарплата + отпускные' : 'Зарплата',
    amount: result.totalTransfer,
    split: result.split,
    before,
    after: clonePortfolio(app.portfolio)
  });
  notify('Операция сохранена');
}

export function applyVacation(): void {
  const split = splitVacation(
    {
      amount: parseMoney(app.inputs.vacationAmount),
      days: app.inputs.vacationDays,
      nextDays: app.inputs.vacationNextDays
    },
    app.settings.vacationSaveRate
  );
  if (split.amount.lte(0)) {
    notify('Введите сумму отпускных');
    return;
  }
  if (split.save.lte(0)) {
    notify('Вся сумма заморожена — сберегать нечего');
    return;
  }
  const before = clonePortfolio(app.portfolio);
  const applied = allocateExtra(app.settings, app.portfolio, split.save);
  app.portfolio = applySplit(app.portfolio, applied);
  app.appliedKey = inputKey();
  recordOperation({
    type: 'vacation',
    note: 'Отпускные (17,5%)',
    amount: split.save,
    split: applied,
    before,
    after: clonePortfolio(app.portfolio)
  });
  notify(`Отпускные: ${formatBYN(split.save)} в накопления`);
}

export function applyBonus(): void {
  const amount = parseMoney(app.inputs.bonusAmount);
  const save = bonusSave(amount, app.inputs.bonusShare);
  if (amount.lte(0)) {
    notify('Введите сумму премии');
    return;
  }
  const before = clonePortfolio(app.portfolio);
  const applied = allocateExtra(app.settings, app.portfolio, save);
  app.portfolio = applySplit(app.portfolio, applied);
  app.appliedKey = inputKey();
  recordOperation({
    type: 'bonus',
    note: `Премия (${app.inputs.bonusShare}%)`,
    amount: save,
    split: applied,
    before,
    after: clonePortfolio(app.portfolio)
  });
  notify(`Премия: ${formatBYN(save)} в накопления`);
}

export function applyInitialCapital(amount: ReturnType<typeof parseMoney>): void {
  if (amount.lte(0)) return;
  const split: Split = initialSplit(app.settings, amount);
  const before = clonePortfolio(app.portfolio);
  app.portfolio = applySplit(app.portfolio, split);
  recordOperation({
    type: 'start',
    note: 'Стартовый капитал',
    amount,
    split,
    before,
    after: clonePortfolio(app.portfolio)
  });
  notify('Стартовый капитал распределён');
}

export function finishOnboarding(): void {
  app.onboarding = false;
  if (typeof localStorage !== 'undefined') localStorage.setItem(ONBOARDED_KEY, '1');
}

export function loadPreset(name: 'basic' | 'conservative' | 'goal2027'): void {
  const base = defaultSettings();
  base.goals = app.settings.goals.map((goal) => ({ ...goal }));
  syncGoalTotals(base);
  if (name === 'conservative') {
    base.savingsRate = D('0.25');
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

export function importData(next: Snapshot): void {
  const operationCount = next.operations?.length ?? 0;
  app.settings = next.settings;
  app.portfolio = next.portfolio;
  app.operations = next.operations ?? [];
  app.deposits = next.deposits ?? [];
  app.appliedKey = '';
  app.storageCorrupt = false;
  syncCapitalOpened();
  refreshReceived();
  closeSheet();
  notify(`Импортировано: настройки, ${operationCount} операций`);
}

export function resetAll(): void {
  clearAllData();
  const next = defaultSnapshot();
  app.theme = 'system';
  app.settings = next.settings;
  app.portfolio = next.portfolio;
  app.operations = next.operations;
  app.deposits = next.deposits;
  app.profiles = [
    makeProfile('default', 'Основной', next.settings, next.portfolio, [], [])
  ];
  app.activeProfileId = 'default';
  app.busy = '';
  app.storageCorrupt = false;
  app.meta = { activeProfileId: 'default' };
  saveProfiles(app.profiles);
  saveMeta(app.meta);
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
  if (typeof localStorage !== 'undefined') localStorage.setItem(ONBOARDED_KEY, '1');
  flushSave();
  notify('Данные сброшены');
}
