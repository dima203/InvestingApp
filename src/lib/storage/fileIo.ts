import { simulate } from '../core/forecast';
import type { Portfolio, Settings } from '../core/models';
import { fromJson, toJson } from './serialization';
import { APP_VERSION } from './schema';

export function buildExport(settings: Settings, portfolio: Portfolio): string {
  const data = {
    ...toJson(settings, portfolio),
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

export function downloadJson(settings: Settings, portfolio: Portfolio): void {
  downloadText(
    buildExport(settings, portfolio),
    `investcalc-backup-${timestamp()}.json`,
    'application/json'
  );
}

export function buildCsv(settings: Settings, portfolio: Portfolio): string {
  const forecast = simulate(settings, portfolio, settings.mode, settings.horizon);
  const header = 'Месяц;Дата;Подушка;Цель;Капитал;Всего;Капитал_ДНПС';
  const rows = forecast.points.map((point) => {
    const date = addMonths(new Date(2026, 11, 1), point.month);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return [
      point.month,
      `${day}.${month}.${date.getFullYear()}`,
      csvMoney(point.cushion),
      csvMoney(point.goal),
      csvMoney(point.capital),
      csvMoney(point.total),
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

export async function importJsonFile(file: File) {
  const text = await file.text();
  return fromJson(JSON.parse(text));
}

function csvMoney(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  result.setMonth(result.getMonth() + months);
  return result;
}
