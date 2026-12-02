import { D, Decimal, ZERO } from '../core/money';
import { defaultSettings } from '../core/settings';
import { emptyPortfolio } from '../core/allocation';
import { MAX_GOALS, totalGoalCost } from '../core/goals';
import type {
  CushionMonths,
  Deposit,
  ExcessMode,
  Goal,
  GoalPurchase,
  Mode,
  Operation,
  OperationType,
  PayoutYears,
  Portfolio,
  Settings,
  Split
} from '../core/models';
import { APP_VERSION, MAX_DEPOSITS, MAX_OPERATIONS, SCHEMA_VERSION, type Snapshot, type UiState } from './schema';

type Json = Record<string, unknown>;

function record(value: unknown): Json {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function number(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function money(value: unknown, fallback: string): string {
  const raw = typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
  return raw;
}

function mode(value: unknown): Mode {
  return value === 2 ? 2 : value === 3 ? 3 : 1;
}

function excessMode(value: unknown): ExcessMode {
  return value === 'split' || value === 'card' ? value : 'save';
}

function payoutYears(value: unknown): PayoutYears {
  return Number(value) === 10 ? 10 : 5;
}

function cushionMonths(value: unknown): CushionMonths {
  return Number(value) === 6 ? 6 : 3;
}

function goalsFromJson(
  value: unknown,
  fallbackName: unknown,
  fallbackCost: unknown,
  defaults: Goal[]
): Goal[] {
  if (Array.isArray(value)) {
    const parsed: Goal[] = [];
    for (const [index, item] of value.entries()) {
      const raw = record(item);
      const cost = D(money(raw.cost, '0'));
      if (cost.lte(0)) continue;
      parsed.push({
        id: text(raw.id, `goal-${index + 1}`),
        name: text(raw.name, `Цель ${index + 1}`).slice(0, 60),
        cost
      });
    }
    if (parsed.length) return parsed.slice(0, MAX_GOALS);
    if (value.length === 0) return [];
  }

  const cost = D(money(fallbackCost, defaults[0]?.cost.toString() ?? '5000'));
  if (cost.lte(0)) return defaults.map((goal) => ({ ...goal }));
  return [
    {
      id: 'goal-1',
      name: text(fallbackName, defaults[0]?.name ?? 'Цель').slice(0, 60),
      cost
    }
  ];
}

export function settingsToJson(settings: Settings) {
  return {
    income: {
      monthly_card: settings.monthlyCard.toFixed(2),
      dnps_employee: settings.dnpsEmployee.toFixed(2),
      advance: settings.advance.toFixed(2),
      salary_day: settings.salaryDay,
      advance_day: settings.advanceDay
    },
    dnps: {
      total_monthly: settings.dnpsTotal.toFixed(2),
      refinance_rate: settings.refinanceRate.toFixed(4),
      years_to_pension: settings.yearsToPension,
      payout_years: settings.payoutYears
    },
    allocation: {
      savings_rate: settings.savingsRate.toFixed(2),
      start_capital: settings.startCapital.toFixed(2),
      cushion_months: settings.cushionMonths,
      cushion_rate: settings.cushionRate.toFixed(4),
      deposit_rate: settings.depositRate.toFixed(4),
      cushion_share: settings.cushionShare.toFixed(4),
      capital_share: settings.capitalShare.toFixed(4),
      vacation_save_rate: settings.vacationSaveRate.toFixed(4),
      mode: settings.mode,
      excess_mode: settings.excessMode,
      horizon: settings.horizon
    },
    goal: {
      name: settings.goalName,
      cost: settings.goal.toFixed(2),
      list: settings.goals.map((goal) => ({
        id: goal.id,
        name: goal.name,
        cost: goal.cost.toFixed(2)
      })),
      usd_enabled: settings.usdEnabled,
      usd_rate: settings.usdRate.toFixed(4),
      devaluation_rate: settings.devaluationRate.toFixed(4)
    },
    ui: {
      backup_reminder_days: settings.backupReminderDays
    }
  };
}

function splitToJson(split: Split) {
  return {
    cushion: split.cushion.toFixed(2),
    goal: split.goal.toFixed(2),
    capital: split.capital.toFixed(2)
  };
}

function operationToJson(operation: Operation) {
  return {
    id: operation.id,
    at: operation.at,
    type: operation.type,
    note: operation.note,
    amount: operation.amount.toFixed(2),
    split: splitToJson(operation.split),
    before: splitToJson(operation.before),
    after: splitToJson(operation.after),
    purchase: operation.purchase
      ? {
          goal: {
            id: operation.purchase.goal.id,
            name: operation.purchase.goal.name,
            cost: operation.purchase.goal.cost.toFixed(2)
          },
          index: operation.purchase.index,
          paid: operation.purchase.paid.toFixed(2),
          leftover: operation.purchase.leftover.toFixed(2),
          leftover_to: operation.purchase.leftoverTo
        }
      : undefined
  };
}

function operationType(value: unknown): OperationType {
  if (
    value === 'salary' ||
    value === 'advance' ||
    value === 'vacation' ||
    value === 'bonus' ||
    value === 'correction' ||
    value === 'start' ||
    value === 'purchase'
  ) {
    return value;
  }
  return 'correction';
}

function operationsFromJson(value: unknown): Operation[] {
  if (!Array.isArray(value)) return [];
  const result: Operation[] = [];
  for (const [index, item] of value.entries()) {
    const raw = record(item);
    if (typeof raw.type !== 'string') continue;
    const split = record(raw.split);
    const before = record(raw.before);
    const after = record(raw.after);
    const purchaseRaw = record(raw.purchase);
    const purchaseGoal = record(purchaseRaw.goal);
    const purchase: GoalPurchase | undefined =
      raw.type === 'purchase' &&
      typeof purchaseGoal.id === 'string' &&
      typeof purchaseGoal.name === 'string' &&
      D(money(purchaseGoal.cost, '0')).gt(0)
        ? {
            goal: {
              id: purchaseGoal.id,
              name: purchaseGoal.name.slice(0, 60),
              cost: D(money(purchaseGoal.cost, '0'))
            },
            index: Math.max(0, Math.round(number(purchaseRaw.index, 0))),
            paid: D(money(purchaseRaw.paid, '0')),
            leftover: D(money(purchaseRaw.leftover, '0')),
            leftoverTo:
              purchaseRaw.leftover_to === 'cushion' ||
              purchaseRaw.leftover_to === 'capital'
                ? purchaseRaw.leftover_to
                : 'goal'
          }
        : undefined;
    result.push({
      id: text(raw.id, `op-${index}`),
      at: text(raw.at, new Date().toISOString()),
      type: operationType(raw.type),
      note: text(raw.note, ''),
      amount: D(money(raw.amount, '0')),
      split: {
        cushion: D(money(split.cushion, '0')),
        goal: D(money(split.goal, '0')),
        capital: D(money(split.capital, '0'))
      },
      before: {
        cushion: D(money(before.cushion, '0')),
        goal: D(money(before.goal, '0')),
        capital: D(money(before.capital, '0'))
      },
      after: {
        cushion: D(money(after.cushion, '0')),
        goal: D(money(after.goal, '0')),
        capital: D(money(after.capital, '0'))
      },
      purchase
    });
  }
  return result.slice(0, MAX_OPERATIONS);
}

function depositToJson(deposit: Deposit) {
  return {
    id: deposit.id,
    opened_at: deposit.openedAt,
    amount: deposit.amount.toFixed(2),
    rate: deposit.rate.toFixed(4),
    window_months: deposit.windowMonths,
    term_months: deposit.termMonths
  };
}

function depositsFromJson(value: unknown): Deposit[] {
  if (!Array.isArray(value)) return [];
  const result: Deposit[] = [];
  for (const [index, item] of value.entries()) {
    const raw = record(item);
    if (typeof raw.opened_at !== 'string' && typeof raw.openedAt !== 'string') continue;
    result.push({
      id: text(raw.id, `deposit-${index}`),
      openedAt: text(raw.opened_at, text(raw.openedAt, new Date().toISOString())),
      amount: D(money(raw.amount, '0')),
      rate: D(money(raw.rate, '0')),
      windowMonths: Math.max(1, Math.min(24, number(raw.window_months, 6))),
      termMonths: Math.max(1, Math.min(60, number(raw.term_months, 12)))
    });
  }
  return result.slice(0, MAX_DEPOSITS);
}

function uiFromJson(value: unknown): UiState | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = record(value);
  if (!Object.keys(raw).length) return undefined;
  const inputs = record(raw.inputs);
  const payout =
    raw.payout === 'advance' || raw.payout === 'vacation' || raw.payout === 'bonus'
      ? raw.payout
      : 'salary';

  return {
    payout,
    mixed: raw.mixed === true,
    appliedKey: text(raw.appliedKey, ''),
    inputs: {
      cardBefore: text(inputs.cardBefore, '0,00'),
      received: text(inputs.received, ''),
      vacationAmount: text(inputs.vacationAmount, '0,00'),
      vacationDays: number(inputs.vacationDays, 14),
      vacationNextDays: number(inputs.vacationNextDays, 5),
      bonusAmount: text(inputs.bonusAmount, '0,00'),
      bonusShare: number(inputs.bonusShare, 70)
    }
  };
}

export function portfolioToJson(
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = []
) {
  return {
    card_balance: '0.00',
    balances: {
      cushion: portfolio.cushion.toFixed(2),
      goal: portfolio.goal.toFixed(2),
      capital: portfolio.capital.toFixed(2)
    },
    deposits: (Array.isArray(deposits) ? deposits : []).map(depositToJson),
    operations: operations.map(operationToJson)
  };
}

export function toJson(
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = []
) {
  return {
    app: 'investcalc',
    schema_version: SCHEMA_VERSION,
    app_version: APP_VERSION,
    exported_at: new Date().toISOString(),
    profile_name: 'Основной',
    settings: settingsToJson(settings),
    state: portfolioToJson(portfolio, operations, deposits)
  };
}

export function fromJson(input: unknown): Snapshot {
  const data = record(input);
  if (data.app !== 'investcalc') throw new Error('Это не файл настроек «Мои 20%»');

  const defaults = defaultSettings();
  const version = number(data.schema_version, 1);
  if (version > SCHEMA_VERSION) {
    throw new Error('Файл создан более новой версией приложения. Обновите приложение.');
  }
  const rawSettings = record(data.settings);
  const rawPortfolio = record(data.state);
  const balances = record(rawPortfolio.balances);

  if (version >= 2) {
    const income = record(rawSettings.income);
    const dnps = record(rawSettings.dnps);
    const allocation = record(rawSettings.allocation);
    const goal = record(rawSettings.goal);
    const ui = record(rawSettings.ui);
    const goals = goalsFromJson(goal.list, goal.name, goal.cost, defaults.goals);

    const settings: Settings = {
      ...defaults,
      monthlyCard: D(money(income.monthly_card, defaults.monthlyCard.toString())),
      dnpsEmployee: D(money(income.dnps_employee, defaults.dnpsEmployee.toString())),
      advance: D(money(income.advance, defaults.advance.toString())),
      salaryDay: number(income.salary_day, defaults.salaryDay),
      advanceDay: number(income.advance_day, defaults.advanceDay),
      dnpsTotal: D(money(dnps.total_monthly, defaults.dnpsTotal.toString())),
      refinanceRate: D(money(dnps.refinance_rate, defaults.refinanceRate.toString())),
      yearsToPension: number(dnps.years_to_pension, defaults.yearsToPension),
      payoutYears: payoutYears(dnps.payout_years),
      savingsRate: D(money(allocation.savings_rate, defaults.savingsRate.toString())),
      startCapital: D(money(allocation.start_capital, defaults.startCapital.toString())),
      cushionMonths: cushionMonths(allocation.cushion_months),
      cushionRate: D(money(allocation.cushion_rate, defaults.cushionRate.toString())),
      depositRate: D(money(allocation.deposit_rate, defaults.depositRate.toString())),
      cushionShare: D(money(allocation.cushion_share, defaults.cushionShare.toString())),
      capitalShare: D(money(allocation.capital_share, defaults.capitalShare.toString())),
      vacationSaveRate: D(
        money(allocation.vacation_save_rate, defaults.vacationSaveRate.toString())
      ),
      mode: mode(allocation.mode),
      excessMode: excessMode(allocation.excess_mode),
      horizon: Math.max(
        1,
        Math.min(20, Math.round(number(allocation.horizon, defaults.horizon)))
      ),
      goals,
      goal: totalGoalCost(goals),
      goalName: goals[0]?.name ?? 'Цель',
      usdEnabled: goal.usd_enabled === true,
      usdRate: D(money(goal.usd_rate, defaults.usdRate.toString())),
      devaluationRate: D(
        money(goal.devaluation_rate, defaults.devaluationRate.toString())
      ),
      backupReminderDays: Math.max(
        7,
        Math.min(365, Math.round(number(ui.backup_reminder_days, defaults.backupReminderDays)))
      )
    };

    const hasBalances = balances.cushion != null || balances.goal != null || balances.capital != null;
    const portfolio: Portfolio = hasBalances
      ? {
          cushion: D(money(balances.cushion, settings.startCapital.toString())),
          goal: D(money(balances.goal, '0')),
          capital: D(money(balances.capital, '0'))
        }
      : emptyPortfolio();

    return {
      settings,
      portfolio,
      operations: operationsFromJson(rawPortfolio.operations),
      deposits: depositsFromJson(rawPortfolio.deposits),
      ui: uiFromJson(data.ui)
    };
  }

  return migrateV1(data);
}

/** Одноразовая миграция v1: Gross + тариф → фактические суммы. */
function migrateV1(data: Json): Snapshot {
  const defaults = defaultSettings();
  const income = record(record(data.settings).income);
  const dnps = record(record(data.settings).dnps);
  const allocation = record(record(data.settings).allocation);
  const goal = record(record(data.settings).goal);
  const ui = record(record(data.settings).ui);
  const goals = goalsFromJson(goal.list, goal.name, goal.cost, defaults.goals);

  const gross = D(money(income.gross, '2000'));
  const rate = D(money(dnps.employee_rate, '0.03'));
  const enabled = dnps.enabled !== false;
  const net = gross.mul('0.86');
  const nominal = gross.mul(rate);
  const dnpsNet = nominal.mul('0.87');
  const monthlyCard = enabled ? net.minus(dnpsNet) : net;
  const dnpsTotal = enabled ? nominal.plus(gross.mul(Decimal.min(rate, D('0.03')))).mul('0.943') : ZERO;

  const settings: Settings = {
    ...defaults,
    monthlyCard,
    dnpsEmployee: enabled ? dnpsNet : ZERO,
    dnpsTotal,
    advance: D(money(income.advance, defaults.advance.toString())),
    salaryDay: number(income.salary_day, defaults.salaryDay),
    advanceDay: number(income.advance_day, defaults.advanceDay),
    savingsRate: D(money(income.savings_rate, defaults.savingsRate.toString())),
    refinanceRate: D(money(dnps.refinance_rate, defaults.refinanceRate.toString())),
    yearsToPension: number(dnps.years_to_pension, defaults.yearsToPension),
    payoutYears: payoutYears(dnps.payout_years),
    startCapital: D(money(allocation.start_capital, defaults.startCapital.toString())),
    cushionMonths: cushionMonths(allocation.cushion_months),
    cushionRate: D(money(allocation.cushion_rate, defaults.cushionRate.toString())),
    depositRate: D(money(allocation.deposit_rate, defaults.depositRate.toString())),
    cushionShare: D(money(allocation.cushion_share, defaults.cushionShare.toString())),
    capitalShare: D(money(allocation.capital_share, defaults.capitalShare.toString())),
    vacationSaveRate: D(
      money(allocation.vacation_save_rate, defaults.vacationSaveRate.toString())
    ),
    mode: mode(allocation.mode),
    excessMode: excessMode(allocation.excess_mode),
    horizon: Math.max(
      1,
      Math.min(20, Math.round(number(allocation.horizon, defaults.horizon)))
    ),
    goals,
    goal: totalGoalCost(goals),
    goalName: goals[0]?.name ?? 'Цель',
    usdEnabled: goal.usd_enabled === true,
    usdRate: D(money(goal.usd_rate, defaults.usdRate.toString())),
    devaluationRate: D(
      money(goal.devaluation_rate, defaults.devaluationRate.toString())
    ),
    backupReminderDays: Math.max(
      7,
      Math.min(365, Math.round(number(ui.backup_reminder_days, defaults.backupReminderDays)))
    )
  };

  const balances = record(record(data.state).balances);
  const portfolio = balances.cushion != null || balances.goal != null || balances.capital != null
    ? {
        cushion: D(money(balances.cushion, settings.startCapital.toString())),
        goal: D(money(balances.goal, '0')),
        capital: D(money(balances.capital, '0'))
      }
    : emptyPortfolio();

  return {
    settings,
    portfolio,
    operations: operationsFromJson(record(data.state).operations),
    deposits: depositsFromJson(record(data.state).deposits),
    ui: uiFromJson(data.ui)
  };
}


