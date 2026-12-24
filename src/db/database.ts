import * as SQLite from 'expo-sqlite';
import {
  Account,
  AppSettings,
  AuditLogEntry,
  Budget,
  Category,
  DebtLoan,
  DebtRepayment,
  DEFAULT_CURRENCIES,
  DEFAULT_DASHBOARD_WIDGETS,
  GiftOccasion,
  GiftPledge,
  GoalContribution,
  InvestmentHolding,
  QuickTemplate,
  ReconciliationEntry,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { DEFAULT_CATEGORIES } from '../data/defaults';

const DB_NAME = 'the_accountant_app.db';
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDefaultSettings(): AppSettings {
  const rates: Record<string, number> = {};
  for (const c of DEFAULT_CURRENCIES) rates[c.code] = c.usdRate;
  return {
    baseCurrency: 'USD',
    themeMode: 'system',
    darkMode: false,
    hideBalances: false,
    appLockEnabled: false,
    biometricEnabled: false,
    billRemindersEnabled: true,
    goalAlertsEnabled: true,
    unusualSpendAlertsEnabled: true,
    giftRemindersEnabled: true,
    monthlyIncomeTarget: 4500,
    dashboardWidgets: [...DEFAULT_DASHBOARD_WIDGETS],
    currencyRates: rates,
  };
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS kv_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      currency TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      institution TEXT,
      lastReconciledAt TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      isCustom INTEGER NOT NULL DEFAULT 0,
      lastUsedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      accountId TEXT NOT NULL,
      toAccountId TEXT,
      investmentId TEXT,
      categoryId TEXT,
      date TEXT NOT NULL,
      note TEXT,
      tagsJson TEXT NOT NULL DEFAULT '[]',
      receiptUri TEXT,
      personName TEXT,
      occasion TEXT,
      isRecurring INTEGER NOT NULL DEFAULT 0,
      recurringId TEXT,
      isTaxDeductible INTEGER NOT NULL DEFAULT 0,
      isDeleted INTEGER NOT NULL DEFAULT 0,
      deletedAt TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      accountId TEXT NOT NULL,
      toAccountId TEXT,
      investmentId TEXT,
      categoryId TEXT,
      note TEXT,
      tagsJson TEXT NOT NULL DEFAULT '[]',
      personName TEXT,
      occasion TEXT,
      icon TEXT NOT NULL,
      useCount INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY NOT NULL,
      categoryId TEXT NOT NULL,
      month TEXT NOT NULL,
      limitAmount REAL NOT NULL,
      alertThreshold REAL NOT NULL DEFAULT 0.8,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      targetAmount REAL NOT NULL,
      currentAmount REAL NOT NULL DEFAULT 0,
      deadline TEXT NOT NULL,
      accountId TEXT,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goal_contributions (
      id TEXT PRIMARY KEY NOT NULL,
      goalId TEXT NOT NULL,
      amount REAL NOT NULL,
      accountId TEXT,
      date TEXT NOT NULL,
      note TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_rules (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      accountId TEXT NOT NULL,
      categoryId TEXT,
      frequency TEXT NOT NULL,
      nextDueDate TEXT NOT NULL,
      isBill INTEGER NOT NULL DEFAULT 0,
      autoLog INTEGER NOT NULL DEFAULT 0,
      remindDaysBefore INTEGER NOT NULL DEFAULT 2,
      active INTEGER NOT NULL DEFAULT 1,
      note TEXT,
      lastLoggedAt TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debts (
      id TEXT PRIMARY KEY NOT NULL,
      personName TEXT NOT NULL,
      direction TEXT NOT NULL,
      principalAmount REAL NOT NULL,
      remainingAmount REAL NOT NULL,
      dueDate TEXT NOT NULL,
      accountId TEXT,
      interestRate REAL,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debt_repayments (
      id TEXT PRIMARY KEY NOT NULL,
      debtId TEXT NOT NULL,
      amount REAL NOT NULL,
      accountId TEXT,
      date TEXT NOT NULL,
      note TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS investments (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      symbol TEXT,
      amountInvested REAL NOT NULL,
      currentValue REAL NOT NULL,
      currency TEXT NOT NULL,
      interestRate REAL,
      maturityDate TEXT,
      purchaseDate TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS occasions (
      id TEXT PRIMARY KEY NOT NULL,
      personName TEXT NOT NULL,
      occasionType TEXT NOT NULL,
      title TEXT NOT NULL,
      date TEXT NOT NULL,
      estimatedAmount REAL,
      remindDaysBefore INTEGER NOT NULL DEFAULT 3,
      notes TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pledges (
      id TEXT PRIMARY KEY NOT NULL,
      personName TEXT NOT NULL,
      occasion TEXT NOT NULL,
      amount REAL NOT NULL,
      direction TEXT NOT NULL,
      dueDate TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT,
      settledAt TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY NOT NULL,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL,
      action TEXT NOT NULL,
      summary TEXT NOT NULL,
      beforeJson TEXT,
      afterJson TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reconciliations (
      id TEXT PRIMARY KEY NOT NULL,
      accountId TEXT NOT NULL,
      appBalance REAL NOT NULL,
      realBalance REAL NOT NULL,
      difference REAL NOT NULL,
      note TEXT,
      createdAt TEXT NOT NULL
    );
  `);

  // Safe incremental migrations for existing installs
  try {
    await db.execAsync('ALTER TABLE transactions ADD COLUMN investmentId TEXT;');
  } catch {
    // Column already exists
  }
  try {
    await db.execAsync('ALTER TABLE templates ADD COLUMN investmentId TEXT;');
  } catch {
    // Column already exists
  }
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM kv_settings WHERE key = ?',
    'settings'
  );
  const defaults = getDefaultSettings();
  if (!row) return defaults;
  try {
    const parsed = JSON.parse(row.value) as Partial<AppSettings>;
    return {
      ...defaults,
      ...parsed,
      currencyRates: { ...defaults.currencyRates, ...(parsed.currencyRates ?? {}) },
      dashboardWidgets:
        Array.isArray(parsed.dashboardWidgets) && parsed.dashboardWidgets.length > 0
          ? parsed.dashboardWidgets
          : defaults.dashboardWidgets,
    };
  } catch {
    return defaults;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO kv_settings (key, value) VALUES (?, ?)',
    'settings',
    JSON.stringify(settings)
  );
}

export async function ensureInitialSeed(settings: AppSettings): Promise<AppSettings> {
  const db = await getDb();
  // Always ensure newly added built-in categories (e.g., Savings, Investments) exist
  for (const c of DEFAULT_CATEGORIES) {
    await db.runAsync(
      'INSERT OR IGNORE INTO categories (id, name, type, icon, color, isCustom, lastUsedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
      c.id,
      c.name,
      c.type,
      c.icon,
      c.color,
      c.isCustom ? 1 : 0,
      c.lastUsedAt ?? null
    );
  }

  return settings;
}

export async function clearAllFinancialData(): Promise<void> {
  const db = await getDb();
  const tables = [
    'accounts',
    'transactions',
    'templates',
    'budgets',
    'goals',
    'goal_contributions',
    'recurring_rules',
    'debts',
    'debt_repayments',
    'investments',
    'occasions',
    'pledges',
    'audit_logs',
    'reconciliations',
  ];
  for (const t of tables) {
    await db.execAsync(`DELETE FROM ${t};`);
  }
}

// --- Load all snapshot ---
export interface DatabaseSnapshot {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  templates: QuickTemplate[];
  budgets: Budget[];
  goals: SavingsGoal[];
  goalContributions: GoalContribution[];
  recurringRules: RecurringRule[];
  debts: DebtLoan[];
  debtRepayments: DebtRepayment[];
  investments: InvestmentHolding[];
  occasions: GiftOccasion[];
  pledges: GiftPledge[];
  auditLogs: AuditLogEntry[];
  reconciliations: ReconciliationEntry[];
}

export async function loadSnapshot(): Promise<DatabaseSnapshot> {
  const db = await getDb();
  const [
    accounts,
    categoriesRaw,
    txRaw,
    tplRaw,
    budgets,
    goals,
    goalContributions,
    recRaw,
    debts,
    debtRepayments,
    investments,
    occasions,
    pledges,
    auditLogs,
    reconciliations,
  ] = await Promise.all([
    db.getAllAsync<Account>('SELECT * FROM accounts ORDER BY createdAt ASC'),
    db.getAllAsync<any>('SELECT * FROM categories ORDER BY type ASC, name ASC'),
    db.getAllAsync<any>('SELECT * FROM transactions ORDER BY date DESC, createdAt DESC'),
    db.getAllAsync<any>('SELECT * FROM templates ORDER BY useCount DESC, createdAt DESC'),
    db.getAllAsync<Budget>('SELECT * FROM budgets ORDER BY month DESC'),
    db.getAllAsync<SavingsGoal>('SELECT * FROM goals ORDER BY deadline ASC'),
    db.getAllAsync<GoalContribution>('SELECT * FROM goal_contributions ORDER BY date DESC'),
    db.getAllAsync<any>('SELECT * FROM recurring_rules ORDER BY nextDueDate ASC'),
    db.getAllAsync<DebtLoan>('SELECT * FROM debts ORDER BY status ASC, dueDate ASC'),
    db.getAllAsync<DebtRepayment>('SELECT * FROM debt_repayments ORDER BY date DESC'),
    db.getAllAsync<InvestmentHolding>('SELECT * FROM investments ORDER BY currentValue DESC'),
    db.getAllAsync<GiftOccasion>('SELECT * FROM occasions ORDER BY date ASC'),
    db.getAllAsync<GiftPledge>('SELECT * FROM pledges ORDER BY status ASC, dueDate ASC'),
    db.getAllAsync<AuditLogEntry>('SELECT * FROM audit_logs ORDER BY createdAt DESC LIMIT 200'),
    db.getAllAsync<ReconciliationEntry>('SELECT * FROM reconciliations ORDER BY createdAt DESC LIMIT 50'),
  ]);

  return {
    accounts,
    categories: categoriesRaw.map((c) => ({ ...c, isCustom: Boolean(c.isCustom) })),
    transactions: txRaw.map((t) => ({
      ...t,
      tags: safeParseJsonArray(t.tagsJson),
      isRecurring: Boolean(t.isRecurring),
      isTaxDeductible: Boolean(t.isTaxDeductible),
      isDeleted: Boolean(t.isDeleted),
    })),
    templates: tplRaw.map((t) => ({ ...t, tags: safeParseJsonArray(t.tagsJson) })),
    budgets,
    goals,
    goalContributions,
    recurringRules: recRaw.map((r) => ({
      ...r,
      isBill: Boolean(r.isBill),
      autoLog: Boolean(r.autoLog),
      active: Boolean(r.active),
    })),
    debts,
    debtRepayments,
    investments,
    occasions,
    pledges,
    auditLogs,
    reconciliations,
  };
}

function safeParseJsonArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

// --- CRUD helpers ---
export async function upsertAccount(a: Account) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO accounts (id, name, type, currency, balance, icon, color, institution, lastReconciledAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    a.id, a.name, a.type, a.currency, a.balance, a.icon, a.color,
    a.institution ?? null, a.lastReconciledAt ?? null, a.createdAt, a.updatedAt
  );
}

export async function adjustAccountBalance(accountId: string, delta: number) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE accounts SET balance = balance + ?, updatedAt = ? WHERE id = ?',
    delta, new Date().toISOString(), accountId
  );
}

export async function deleteAccountRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
}

export async function upsertCategory(c: Category) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO categories (id, name, type, icon, color, isCustom, lastUsedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    c.id, c.name, c.type, c.icon, c.color, c.isCustom ? 1 : 0, c.lastUsedAt ?? null
  );
}

export async function markCategoryUsed(id: string) {
  const db = await getDb();
  await db.runAsync('UPDATE categories SET lastUsedAt = ? WHERE id = ?', new Date().toISOString(), id);
}

export async function deleteCategoryRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM categories WHERE id = ?', id);
}

export async function insertTransactionRow(tx: Transaction) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO transactions
      (id, type, amount, currency, accountId, toAccountId, investmentId, categoryId, date, note, tagsJson, receiptUri, personName, occasion, isRecurring, recurringId, isTaxDeductible, isDeleted, deletedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    tx.id, tx.type, tx.amount, tx.currency, tx.accountId, tx.toAccountId ?? null,
    tx.investmentId ?? null, tx.categoryId ?? null, tx.date, tx.note ?? null, JSON.stringify(tx.tags ?? []),
    null, tx.personName ?? null, tx.occasion ?? null,
    tx.isRecurring ? 1 : 0, tx.recurringId ?? null, tx.isTaxDeductible ? 1 : 0,
    tx.isDeleted ? 1 : 0, tx.deletedAt ?? null, tx.createdAt, tx.updatedAt
  );
}

export async function upsertTemplate(tpl: QuickTemplate) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO templates
      (id, title, type, amount, accountId, toAccountId, investmentId, categoryId, note, tagsJson, personName, occasion, icon, useCount, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    tpl.id, tpl.title, tpl.type, tpl.amount, tpl.accountId, tpl.toAccountId ?? null,
    tpl.investmentId ?? null, tpl.categoryId ?? null, tpl.note ?? null, JSON.stringify(tpl.tags ?? []),
    tpl.personName ?? null, tpl.occasion ?? null, tpl.icon, tpl.useCount, tpl.createdAt
  );
}

export async function deleteTemplateRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM templates WHERE id = ?', id);
}

export async function upsertBudget(b: Budget) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO budgets (id, categoryId, month, limitAmount, alertThreshold, createdAt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    b.id, b.categoryId, b.month, b.limitAmount, b.alertThreshold, b.createdAt
  );
}

export async function deleteBudgetRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM budgets WHERE id = ?', id);
}

export async function upsertGoal(g: SavingsGoal) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO goals (id, name, targetAmount, currentAmount, deadline, accountId, icon, color, notes, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    g.id, g.name, g.targetAmount, g.currentAmount, g.deadline, g.accountId ?? null,
    g.icon, g.color, g.notes ?? null, g.createdAt, g.updatedAt
  );
}

export async function deleteGoalRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM goals WHERE id = ?', id);
  await db.runAsync('DELETE FROM goal_contributions WHERE goalId = ?', id);
}

export async function insertGoalContribution(c: GoalContribution) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO goal_contributions (id, goalId, amount, accountId, date, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    c.id, c.goalId, c.amount, c.accountId ?? null, c.date, c.note ?? null, c.createdAt
  );
}

export async function upsertRecurringRule(r: RecurringRule) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO recurring_rules
      (id, title, type, amount, accountId, categoryId, frequency, nextDueDate, isBill, autoLog, remindDaysBefore, active, note, lastLoggedAt, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    r.id, r.title, r.type, r.amount, r.accountId, r.categoryId ?? null, r.frequency,
    r.nextDueDate, r.isBill ? 1 : 0, r.autoLog ? 1 : 0, r.remindDaysBefore, r.active ? 1 : 0,
    r.note ?? null, r.lastLoggedAt ?? null, r.createdAt
  );
}

export async function deleteRecurringRuleRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM recurring_rules WHERE id = ?', id);
}

export async function upsertDebt(d: DebtLoan) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO debts (id, personName, direction, principalAmount, remainingAmount, dueDate, accountId, interestRate, note, status, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    d.id, d.personName, d.direction, d.principalAmount, d.remainingAmount, d.dueDate,
    d.accountId ?? null, d.interestRate ?? null, d.note ?? null, d.status, d.createdAt, d.updatedAt
  );
}

export async function deleteDebtRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM debts WHERE id = ?', id);
  await db.runAsync('DELETE FROM debt_repayments WHERE debtId = ?', id);
}

export async function insertDebtRepayment(r: DebtRepayment) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO debt_repayments (id, debtId, amount, accountId, date, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    r.id, r.debtId, r.amount, r.accountId ?? null, r.date, r.note ?? null, r.createdAt
  );
}

export async function upsertInvestment(inv: InvestmentHolding) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO investments
      (id, name, type, symbol, amountInvested, currentValue, currency, interestRate, maturityDate, purchaseDate, notes, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    inv.id, inv.name, inv.type, inv.symbol ?? null, inv.amountInvested, inv.currentValue,
    inv.currency, inv.interestRate ?? null, inv.maturityDate ?? null, inv.purchaseDate,
    inv.notes ?? null, inv.createdAt, inv.updatedAt
  );
}

export async function adjustInvestmentValue(investmentId: string, delta: number) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE investments SET amountInvested = MAX(0, amountInvested + ?), currentValue = MAX(0, currentValue + ?), updatedAt = ? WHERE id = ?',
    delta,
    delta,
    new Date().toISOString(),
    investmentId
  );
}

export async function deleteInvestmentRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM investments WHERE id = ?', id);
}

export async function upsertOccasion(o: GiftOccasion) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO occasions (id, personName, occasionType, title, date, estimatedAmount, remindDaysBefore, notes, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    o.id, o.personName, o.occasionType, o.title, o.date, o.estimatedAmount ?? null,
    o.remindDaysBefore, o.notes ?? null, o.createdAt
  );
}

export async function deleteOccasionRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM occasions WHERE id = ?', id);
}

export async function upsertPledge(p: GiftPledge) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO pledges (id, personName, occasion, amount, direction, dueDate, status, notes, settledAt, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    p.id, p.personName, p.occasion, p.amount, p.direction, p.dueDate ?? null,
    p.status, p.notes ?? null, p.settledAt ?? null, p.createdAt
  );
}

export async function deletePledgeRow(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM pledges WHERE id = ?', id);
}

export async function insertAuditLog(entry: AuditLogEntry) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO audit_logs (id, entityType, entityId, action, summary, beforeJson, afterJson, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    entry.id, entry.entityType, entry.entityId, entry.action, entry.summary,
    entry.beforeJson ?? null, entry.afterJson ?? null, entry.createdAt
  );
}

export async function insertReconciliation(entry: ReconciliationEntry) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO reconciliations (id, accountId, appBalance, realBalance, difference, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    entry.id, entry.accountId, entry.appBalance, entry.realBalance, entry.difference,
    entry.note ?? null, entry.createdAt
  );
}
