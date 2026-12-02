import { lifeBudget } from '../core/budget';
import { simulate } from '../core/forecast';
import type { Deposit, Operation, Portfolio, Settings } from '../core/models';
import { validateSettings } from '../core/validation';
import { fromJson, toJson } from './serialization';
import { APP_VERSION, type Snapshot } from './schema';

const PRE_IMPORT_PREFIX = 'byn.investcalc.pre-import.';

export function buildExport(
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = []
): string {
  const data = {
    ...toJson(settings, portfolio, operations, deposits),
    app_version: APP_VERSION
  };
  return JSON.stringify(data, null, 2);
}

export function downloadText(content: string, filename: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function timestamp(): string {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export function downloadJson(
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = []
): void {
  downloadText(
    buildExport(settings, portfolio, operations, deposits),
    `investcalc-backup-${timestamp()}.json`,
    'application/json'
  );
}

export function buildCsv(settings: Settings, portfolio: Portfolio): string {
  const forecast = simulate(settings, portfolio, settings.mode, settings.horizon);
  const header =
    'Месяц;Дата;Доход_нетто;ДНПС_работник;ДНПС_работодатель;Перевод_подушка;Перевод_цель;Перевод_капитал;Остаток_карта;Подушка;Цель;Капитал;Капитал_ДНПС';
  const cardLeft = Math.max(
    0,
    lifeBudget(settings).minus(settings.advance).toNumber()
  );
  const dnpsEmployer = Math.max(
    0,
    settings.dnpsTotal.minus(settings.dnpsEmployee).toNumber()
  );
  const rows = forecast.points.map((point) => {
    const date = planDate(point.month, settings.salaryDay);
    return [
      point.month,
      csvDateOnly(date),
      csvMoney(settings.monthlyCard.toNumber()),
      csvMoney(settings.dnpsEmployee.toNumber()),
      csvMoney(dnpsEmployer),
      csvMoney(point.transferCushion),
      csvMoney(point.transferGoal),
      csvMoney(point.transferCapital),
      csvMoney(cardLeft),
      csvMoney(point.cushion),
      csvMoney(point.goal),
      csvMoney(point.capital),
      csvMoney(point.dnps)
    ].join(';');
  });
  return `\uFEFF${header}\r\n${rows.join('\r\n')}`;
}

export function downloadCsv(settings: Settings, portfolio: Portfolio): void {
  downloadText(
    buildCsv(settings, portfolio),
    `investcalc-plan-${timestamp().slice(0, 6)}.csv`,
    'text/csv;charset=utf-8'
  );
}

const operationLabels: Record<Operation['type'], string> = {
  salary: 'Зарплата',
  advance: 'Аванс',
  vacation: 'Отпускные',
  bonus: 'Премия',
  correction: 'Корректировка',
  start: 'Стартовый капитал',
  purchase: 'Покупка цели'
};

export function buildHistoryCsv(operations: Operation[]): string {
  const header =
    'Дата;Тип;Комментарий;Сумма;Подушка;Цель;Капитал;Подушка после;Цель после;Капитал после';
  const rows = operations.map((op) => {
    return [
      csvDate(op.at),
      operationLabels[op.type],
      op.note,
      csvMoney(op.amount.toNumber()),
      csvMoney(op.split.cushion.toNumber()),
      csvMoney(op.split.goal.toNumber()),
      csvMoney(op.split.capital.toNumber()),
      csvMoney(op.after.cushion.toNumber()),
      csvMoney(op.after.goal.toNumber()),
      csvMoney(op.after.capital.toNumber())
    ].join(';');
  });
  return `\uFEFF${header}\r\n${rows.join('\r\n')}`;
}

export function downloadHistoryCsv(operations: Operation[]): void {
  downloadText(
    buildHistoryCsv(operations),
    `investcalc-history-${timestamp()}.csv`,
    'text/csv;charset=utf-8'
  );
}

function planDate(month: number, salaryDay: number): Date {
  const base = new Date();
  base.setDate(1);
  const shifted = addMonths(base, month);
  const lastDay = new Date(shifted.getFullYear(), shifted.getMonth() + 1, 0).getDate();
  return new Date(shifted.getFullYear(), shifted.getMonth(), Math.min(salaryDay, lastDay));
}

function csvDateOnly(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

function csvDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface ImportPreview {
  snapshot: Snapshot;
  profileName: string;
  exportedAt: string;
  appVersion: string;
  schemaVersion: number;
}

export async function parseImportFile(file: File): Promise<ImportPreview> {
  if (file.size > 1_000_000) throw new Error('Файл больше 1 МБ');
  return parseImportText(await file.text());
}

export function parseImportText(text: string): ImportPreview {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Файл повреждён или не является JSON');
  }

  const snapshot = fromJson(data);
  const errors = validateSettings(snapshot.settings);
  const balances = [
    snapshot.portfolio.cushion,
    snapshot.portfolio.goal,
    snapshot.portfolio.capital
  ];
  if (balances.some((value) => !value.isFinite() || value.lt(0))) {
    errors.push('Балансы корзин не могут быть отрицательными');
  }
  if (errors.length) throw new Error(errors.join('; '));

  const raw = data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {};
  const exportedAt = typeof raw.exported_at === 'string' ? raw.exported_at : '';
  const appVersion = typeof raw.app_version === 'string' ? raw.app_version : '';
  const schemaVersion = Number(raw.schema_version) || 1;
  const profileName =
    typeof raw.profile_name === 'string' && raw.profile_name.trim()
      ? raw.profile_name.trim()
      : 'Основной';

  return { snapshot, profileName, exportedAt, appVersion, schemaVersion };
}

export function savePreImportBackup(
  settings: Settings,
  portfolio: Portfolio,
  operations: Operation[] = [],
  deposits: Deposit[] = []
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const key = `${PRE_IMPORT_PREFIX}${Date.now()}`;
    localStorage.setItem(
      key,
      JSON.stringify(toJson(settings, portfolio, operations, deposits))
    );
    const keys = Object.keys(localStorage)
      .filter((item) => item.startsWith(PRE_IMPORT_PREFIX))
      .sort();
    while (keys.length > 5) {
      const oldest = keys.shift();
      if (oldest) localStorage.removeItem(oldest);
    }
  } catch {
    // Import still proceeds; the user gets the normal error if storage is full.
  }
}

function csvMoney(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  result.setMonth(result.getMonth() + months);
  return result;
}
