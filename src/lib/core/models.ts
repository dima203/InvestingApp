import type { Decimal } from './money';

export type Mode = 1 | 2 | 3;
export type ExcessMode = 'save' | 'split' | 'card';
export type PayoutYears = 5 | 10;
export type CushionMonths = 3 | 6;
export type PayoutType = 'salary' | 'advance' | 'vacation' | 'bonus';

export interface Goal {
  id: string;
  name: string;
  cost: Decimal;
}

export interface Settings {
  monthlyCard: Decimal;
  dnpsEmployee: Decimal;
  dnpsTotal: Decimal;
  advance: Decimal;
  salaryDay: number;
  advanceDay: number;
  savingsRate: Decimal;

  refinanceRate: Decimal;
  yearsToPension: number;
  payoutYears: PayoutYears;

  startCapital: Decimal;
  cushionMonths: CushionMonths;
  cushionRate: Decimal;
  depositRate: Decimal;
  cushionShare: Decimal;
  capitalShare: Decimal;

  goal: Decimal;
  goalName: string;
  goals: Goal[];
  usdEnabled: boolean;
  usdRate: Decimal;
  devaluationRate: Decimal;
  vacationSaveRate: Decimal;

  mode: Mode;
  excessMode: ExcessMode;
  horizon: number;
  backupReminderDays: number;
}

export interface Portfolio {
  cushion: Decimal;
  goal: Decimal;
  capital: Decimal;
}

export interface VacationInput {
  amount: Decimal;
  days: number;
  nextDays: number;
}

export interface VacationSplit {
  amount: Decimal;
  frozen: Decimal;
  current: Decimal;
  save: Decimal;
  spend: Decimal;
}

export interface PaydayInput {
  cardBefore: Decimal;
  received: Decimal;
  vacation?: VacationInput;
}

export interface Split {
  cushion: Decimal;
  goal: Decimal;
  capital: Decimal;
}

export type OperationType =
  | 'salary'
  | 'advance'
  | 'vacation'
  | 'bonus'
  | 'correction'
  | 'start'
  | 'purchase';

export interface GoalPurchase {
  goal: Goal;
  index: number;
  paid: Decimal;
  leftover: Decimal;
  leftoverTo: 'goal' | 'cushion' | 'capital';
}

export interface Operation {
  id: string;
  at: string;
  type: OperationType;
  note: string;
  amount: Decimal;
  split: Split;
  before: Portfolio;
  after: Portfolio;
  purchase?: GoalPurchase;
}

export interface Deposit {
  id: string;
  openedAt: string;
  amount: Decimal;
  rate: Decimal;
  windowMonths: number;
  termMonths: number;
}

export interface PaydayResult {
  base: Decimal;
  life: Decimal;
  plan: Decimal;
  transfer: Decimal;
  mainPayment: Decimal;
  expected: Decimal;
  excess: Decimal;
  extraSavings: Decimal;
  salaryTransfer: Decimal;
  totalTransfer: Decimal;
  cardLeft: Decimal;
  budget: Decimal;
  vacation: VacationSplit | null;
  split: Split;
}

export interface ForecastPoint {
  month: number;
  cushion: number;
  goal: number;
  capital: number;
  dnps: number;
  total: number;
  transferCushion: number;
  transferGoal: number;
  transferCapital: number;
}

export interface Forecast {
  points: ForecastPoint[];
  goalMonth: number | null;
  cushionMonth: number | null;
  end: {
    cushion: number;
    goal: number;
    capital: number;
    dnps: number;
    total: number;
  };
}
