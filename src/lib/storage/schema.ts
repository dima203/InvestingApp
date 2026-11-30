import type { Deposit, Operation, PayoutType, Portfolio, Settings } from '../core/models';

export const SCHEMA_VERSION = 2;
export const APP_VERSION = '3.1.0';
export const MAX_OPERATIONS = 500;
export const MAX_DEPOSITS = 20;

export interface UiInputs {
  cardBefore: string;
  received: string;
  vacationAmount: string;
  vacationDays: number;
  vacationNextDays: number;
  bonusAmount: string;
  bonusShare: number;
}

export interface UiState {
  payout: PayoutType;
  mixed: boolean;
  appliedKey: string;
  inputs: UiInputs;
}

export interface Snapshot {
  settings: Settings;
  portfolio: Portfolio;
  operations: Operation[];
  deposits: Deposit[];
  ui?: UiState;
  savedAt?: string;
}

export const STORAGE_KEYS = {
  current: 'byn.investcalc.current.v2',
  profiles: 'byn.investcalc.profiles.v1',
  meta: 'byn.investcalc.meta.v1',
  corrupt: 'byn.investcalc.corrupt'
} as const;
