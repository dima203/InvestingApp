import { D, Decimal, ZERO } from '../core/money';
import { defaultSettings } from '../core/settings';
import { emptyPortfolio } from '../core/allocation';
import type { CushionMonths, ExcessMode, Mode, PayoutYears, Portfolio, Settings } from '../core/models';
import { APP_VERSION, SCHEMA_VERSION, type Snapshot } from './schema';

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

export function settingsToJson(settings: Settings) {
  return {
    income: {
      monthly_card: settings.monthlyCard.toFixed(2),
      dnps_employee: settings.dnpsEmployee.toFixed(2),
      advance: settings.advance.toFixed(2)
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
      mode: settings.mode,
      excess_mode: settings.excessMode
    },
    goal: {
      name: settings.goalName,
      cost: settings.goal.toFixed(2),
      usd_enabled: settings.usdEnabled,
      usd_rate: settings.usdRate.toFixed(4)
    }
  };
}

export function portfolioToJson(portfolio: Portfolio) {
  return {
    card_balance: '0.00',
    balances: {
      cushion: portfolio.cushion.toFixed(2),
      goal: portfolio.goal.toFixed(2),
      capital: portfolio.capital.toFixed(2)
    },
    deposits: [],
    operations: []
  };
}

export function toJson(settings: Settings, portfolio: Portfolio) {
  return {
    app: 'investcalc',
    schema_version: SCHEMA_VERSION,
    app_version: APP_VERSION,
    exported_at: new Date().toISOString(),
    profile_name: 'Основной',
    settings: settingsToJson(settings),
    state: portfolioToJson(portfolio)
  };
}

export function fromJson(input: unknown): Snapshot {
  const data = record(input);
  if (data.app !== 'investcalc') throw new Error('Это не файл настроек «Мои 20%»');

  const defaults = defaultSettings();
  const version = number(data.schema_version, 1);
  const rawSettings = record(data.settings);
  const rawPortfolio = record(data.state);
  const balances = record(rawPortfolio.balances);

  if (version >= 2) {
    const income = record(rawSettings.income);
    const dnps = record(rawSettings.dnps);
    const allocation = record(rawSettings.allocation);
    const goal = record(rawSettings.goal);

    const settings: Settings = {
      ...defaults,
      monthlyCard: D(money(income.monthly_card, defaults.monthlyCard.toString())),
      dnpsEmployee: D(money(income.dnps_employee, defaults.dnpsEmployee.toString())),
      advance: D(money(income.advance, defaults.advance.toString())),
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
      mode: mode(allocation.mode),
      excessMode: excessMode(allocation.excess_mode),
      goal: D(money(goal.cost, defaults.goal.toString())),
      goalName: text(goal.name, defaults.goalName),
      usdEnabled: goal.usd_enabled === true,
      usdRate: D(money(goal.usd_rate, defaults.usdRate.toString()))
    };

    const hasBalances = balances.cushion != null || balances.goal != null || balances.capital != null;
    const portfolio: Portfolio = hasBalances
      ? {
          cushion: D(money(balances.cushion, settings.startCapital.toString())),
          goal: D(money(balances.goal, '0')),
          capital: D(money(balances.capital, '0'))
        }
      : emptyPortfolio();

    return { settings, portfolio };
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
    mode: mode(allocation.mode),
    excessMode: excessMode(allocation.excess_mode),
    goal: D(money(goal.cost, defaults.goal.toString())),
    goalName: text(goal.name, defaults.goalName),
    usdEnabled: goal.usd_enabled === true,
    usdRate: D(money(goal.usd_rate, defaults.usdRate.toString()))
  };

  const balances = record(record(data.state).balances);
  const portfolio = balances.cushion != null || balances.goal != null || balances.capital != null
    ? {
        cushion: D(money(balances.cushion, settings.startCapital.toString())),
        goal: D(money(balances.goal, '0')),
        capital: D(money(balances.capital, '0'))
      }
    : emptyPortfolio();

  return { settings, portfolio };
}


