export type AccountType = 'cash' | 'bank' | 'mobile_money' | 'savings';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  balance: number;
  icon: string;
  color: string;
  institution?: string | null;
  lastReconciledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'investment'
  | 'gift_received'
  | 'gift_given'
  | 'gift_owed';

export type CategoryType = 'income' | 'expense' | 'gift' | 'savings' | 'investment';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  isCustom: boolean;
  lastUsedAt?: string | null;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  accountId: string;
  toAccountId?: string | null;
  investmentId?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  date: string; // ISO date string YYYY-MM-DD or full ISO
  note?: string | null;
  tags: string[];
  personName?: string | null;
  occasion?: string | null;
  isRecurring?: boolean;
  recurringId?: string | null;
  isTaxDeductible?: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuickTemplate {
  id: string;
  title: string;
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string | null;
  investmentId?: string | null;
  categoryId?: string | null;
  note?: string | null;
  tags: string[];
  personName?: string | null;
  occasion?: string | null;
  icon: string;
  useCount: number;
  createdAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  month: string; // YYYY-MM
  limitAmount: number;
  alertThreshold: number; // e.g. 0.8
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  accountId?: string | null;
  icon: string;
  color: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalContribution {
  id: string;
  goalId: string;
  amount: number;
  accountId?: string | null;
  date: string;
  note?: string | null;
  createdAt: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  accountId: string;
  categoryId?: string | null;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  isBill: boolean;
  autoLog: boolean;
  remindDaysBefore: number;
  active: boolean;
  note?: string | null;
  lastLoggedAt?: string | null;
  createdAt: string;
}

export type DebtDirection = 'owe' | 'owed_to_me';

export interface DebtLoan {
  id: string;
  personName: string;
  direction: DebtDirection;
  principalAmount: number;
  remainingAmount: number;
  dueDate: string; // YYYY-MM-DD
  accountId?: string | null;
  interestRate?: number | null;
  note?: string | null;
  status: 'active' | 'settled';
  createdAt: string;
  updatedAt: string;
}

export interface DebtRepayment {
  id: string;
  debtId: string;
  amount: number;
  accountId?: string | null;
  date: string;
  note?: string | null;
  createdAt: string;
}

export type InvestmentType =
  | 'stocks'
  | 'treasury_bills'
  | 'mutual_funds'
  | 'crypto'
  | 'business'
  | 'land';

export interface InvestmentHolding {
  id: string;
  name: string;
  type: InvestmentType;
  symbol?: string | null;
  amountInvested: number;
  currentValue: number;
  currency: string;
  interestRate?: number | null; // Annual % for fixed-income
  maturityDate?: string | null; // YYYY-MM-DD
  purchaseDate: string; // YYYY-MM-DD
  notes?: string | null;
  updatedAt: string;
  createdAt: string;
}

export type OccasionType = 'birthday' | 'wedding' | 'funeral' | 'naming' | 'graduation' | 'other';

export interface GiftOccasion {
  id: string;
  personName: string;
  occasionType: OccasionType;
  title: string;
  date: string; // YYYY-MM-DD
  estimatedAmount?: number | null;
  remindDaysBefore: number;
  notes?: string | null;
  createdAt: string;
}

export interface GiftPledge {
  id: string;
  personName: string;
  occasion: string;
  amount: number;
  direction: 'i_owe' | 'owed_to_me';
  dueDate?: string | null;
  status: 'pending' | 'settled';
  notes?: string | null;
  settledAt?: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'restore' | 'reconcile' | 'import';
  summary: string;
  beforeJson?: string | null;
  afterJson?: string | null;
  createdAt: string;
}

export interface ReconciliationEntry {
  id: string;
  accountId: string;
  appBalance: number;
  realBalance: number;
  difference: number;
  note?: string | null;
  createdAt: string;
}

export interface CurrencyRate {
  code: string;
  name: string;
  symbol: string;
  rateToBase: number; // How many units of BASE currency equal 1 unit of this currency
}

export type DashboardWidgetKey =
  | 'net_worth'
  | 'cashflow'
  | 'quick_templates'
  | 'accounts'
  | 'health_score'
  | 'budget_alerts'
  | 'upcoming'
  | 'insights'
  | 'money_checkin'
  | 'recent_tx';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  baseCurrency: string;
  themeMode: ThemeMode;
  darkMode: boolean; // Kept in sync for backwards compatibility
  hideBalances: boolean;
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  billRemindersEnabled: boolean;
  goalAlertsEnabled: boolean;
  unusualSpendAlertsEnabled: boolean;
  giftRemindersEnabled: boolean;
  monthlyIncomeTarget: number;
  dashboardWidgets: DashboardWidgetKey[];
  currencyRates: Record<string, number>; // value of 1 unit in USD anchor
}

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetKey[] = [
  'net_worth',
  'cashflow',
  'quick_templates',
  'accounts',
  'health_score',
  'budget_alerts',
  'upcoming',
  'insights',
  'money_checkin',
  'recent_tx',
];

export const DEFAULT_CURRENCIES: { code: string; name: string; symbol: string; usdRate: number }[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', usdRate: 1 },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', usdRate: 15.2 },
  { code: 'EUR', name: 'Euro', symbol: '€', usdRate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', usdRate: 0.79 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', usdRate: 1600 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', usdRate: 129 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', usdRate: 18.1 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', usdRate: 1.38 },
];
