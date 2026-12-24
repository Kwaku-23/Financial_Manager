import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  Account,
  AppSettings,
  AuditLogEntry,
  Budget,
  Category,
  DebtLoan,
  DebtRepayment,
  GiftOccasion,
  GiftPledge,
  GoalContribution,
  InvestmentHolding,
  QuickTemplate,
  ReconciliationEntry,
  RecurringRule,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from '../types/finance';
import {
  adjustAccountBalance,
  adjustInvestmentValue,
  clearAllFinancialData,
  DatabaseSnapshot,
  deleteAccountRow,
  deleteBudgetRow,
  deleteCategoryRow,
  deleteDebtRow,
  deleteGoalRow,
  deleteInvestmentRow,
  deleteOccasionRow,
  deletePledgeRow,
  deleteRecurringRuleRow,
  deleteTemplateRow,
  ensureInitialSeed,
  getDefaultSettings,
  insertAuditLog,
  insertDebtRepayment,
  insertGoalContribution,
  insertReconciliation,
  insertTransactionRow,
  loadSettings,
  loadSnapshot,
  markCategoryUsed,
  saveSettings,
  upsertAccount,
  upsertBudget,
  upsertCategory,
  upsertDebt,
  upsertGoal,
  upsertInvestment,
  upsertOccasion,
  upsertPledge,
  upsertRecurringRule,
  upsertTemplate,
} from '../db/database';
import { darkTheme, lightTheme, ThemeColors } from '../theme/colors';
import { addFrequency, formatMoney, monthKey, todayISO } from '../utils/format';
import { makeId } from '../utils/id';
import { scheduleDateReminder, sendLocalAlert } from '../utils/notifications';
import * as SecureStore from 'expo-secure-store';

const PIN_KEY = 'the_accountant_app_lock_pin_hash';

function computeBalanceEffects(tx: Transaction, sign: 1 | -1): { accountId: string; delta: number }[] {
  const amt = tx.amount * sign;
  if (tx.type === 'income' || tx.type === 'gift_received') {
    return [{ accountId: tx.accountId, delta: amt }];
  }
  if (tx.type === 'expense' || tx.type === 'gift_given') {
    return [{ accountId: tx.accountId, delta: -amt }];
  }
  if (tx.type === 'transfer') {
    const ops = [{ accountId: tx.accountId, delta: -amt }];
    if (tx.toAccountId) ops.push({ accountId: tx.toAccountId, delta: amt });
    return ops;
  }
  if (tx.type === 'investment') {
    return [{ accountId: tx.accountId, delta: -amt }];
  }
  // gift_owed does not move cash yet until settled
  return [];
}

async function applyInvestmentEffect(tx: Transaction, sign: 1 | -1) {
  if (tx.type === 'investment' && tx.investmentId) {
    await adjustInvestmentValue(tx.investmentId, tx.amount * sign);
  }
}

export interface UndoBanner {
  id: string;
  label: string;
  txId: string;
}

interface AppContextValue extends DatabaseSnapshot {
  ready: boolean;
  settings: AppSettings;
  colors: ThemeColors;
  locked: boolean;
  hasPin: boolean;
  undoBanner: UndoBanner | null;
  dismissUndo: () => void;
  unlockApp: () => void;
  lockApp: () => void;
  setPinHash: (hash: string | null) => Promise<void>;
  verifyPinHash: (hash: string) => Promise<boolean>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  toggleHideBalances: () => Promise<void>;
  toggleDarkMode: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  effectiveDark: boolean;
  systemScheme: 'light' | 'dark';
  refresh: () => Promise<void>;
  formatAmt: (amount: number, currency?: string, opts?: { compact?: boolean; signed?: boolean; forceShow?: boolean }) => string;

  // Transactions
  addTransaction: (input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Transaction>;
  updateTransaction: (tx: Transaction) => Promise<void>;
  softDeleteTransaction: (txId: string) => Promise<void>;
  undoDeleteTransaction: (txId: string) => Promise<void>;
  restoreTransaction: (txId: string) => Promise<void>;
  importTransactionsBatch: (rows: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[]) => Promise<number>;

  // Accounts & Reconciliation
  saveAccount: (acc: Omit<Account, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => Promise<void>;
  removeAccount: (id: string) => Promise<void>;
  reconcileAccount: (accountId: string, realBalance: number, note?: string) => Promise<void>;

  // Categories & Templates
  saveCategory: (cat: Category) => Promise<void>;
  removeCategory: (id: string) => Promise<void>;
  saveTemplate: (tpl: Omit<QuickTemplate, 'createdAt'> & { createdAt?: string }) => Promise<void>;
  bumpTemplateUse: (id: string) => Promise<void>;
  removeTemplate: (id: string) => Promise<void>;

  // Budgets & Goals
  saveBudget: (b: Omit<Budget, 'createdAt'> & { createdAt?: string }) => Promise<void>;
  removeBudget: (id: string) => Promise<void>;
  saveGoal: (g: Omit<SavingsGoal, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => Promise<void>;
  contributeToGoal: (goalId: string, amount: number, accountId?: string, note?: string) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;

  // Recurring & Bills
  saveRecurring: (r: Omit<RecurringRule, 'createdAt'> & { createdAt?: string }) => Promise<void>;
  removeRecurring: (id: string) => Promise<void>;
  runDueRecurring: (forceRuleId?: string) => Promise<number>;

  // Debts & Loans
  saveDebt: (d: Omit<DebtLoan, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => Promise<void>;
  recordDebtRepayment: (debtId: string, amount: number, accountId?: string, note?: string) => Promise<void>;
  removeDebt: (id: string) => Promise<void>;

  // Investments
  saveInvestment: (inv: Omit<InvestmentHolding, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }, fundingAccountId?: string | null) => Promise<void>;
  topUpInvestment: (inv: InvestmentHolding, amount: number, fromAccountId: string, note?: string, categoryId?: string | null) => Promise<void>;
  logInvestmentIncome: (inv: InvestmentHolding, amount: number, accountId: string, kind: 'Dividend' | 'Interest') => Promise<void>;
  removeInvestment: (id: string) => Promise<void>;

  // Gifts
  saveOccasion: (o: Omit<GiftOccasion, 'createdAt'> & { createdAt?: string }) => Promise<void>;
  removeOccasion: (id: string) => Promise<void>;
  savePledge: (p: Omit<GiftPledge, 'createdAt'> & { createdAt?: string }) => Promise<void>;
  settlePledge: (pledgeId: string, accountId: string) => Promise<void>;
  removePledge: (id: string) => Promise<void>;

  // Data management
  clearAllData: () => Promise<void>;
}

const emptySnapshot: DatabaseSnapshot = {
  accounts: [],
  categories: [],
  transactions: [],
  templates: [],
  budgets: [],
  goals: [],
  goalContributions: [],
  recurringRules: [],
  debts: [],
  debtRepayments: [],
  investments: [],
  occasions: [],
  pledges: [],
  auditLogs: [],
  reconciliations: [],
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(getDefaultSettings);
  const [snap, setSnap] = useState<DatabaseSnapshot>(emptySnapshot);
  const [locked, setLocked] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [undoBanner, setUndoBanner] = useState<UndoBanner | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const systemScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const effectiveDark =
    settings.themeMode === 'system'
      ? systemScheme === 'dark'
      : settings.themeMode === 'dark';
  const colors = effectiveDark ? darkTheme : lightTheme;

  const refresh = useCallback(async () => {
    const next = await loadSnapshot();
    setSnap(next);
  }, []);

  const logAudit = useCallback(
    async (
      entityType: string,
      entityId: string,
      action: AuditLogEntry['action'],
      summary: string,
      beforeObj?: unknown,
      afterObj?: unknown
    ) => {
      await insertAuditLog({
        id: makeId('aud'),
        entityType,
        entityId,
        action,
        summary,
        beforeJson: beforeObj !== undefined ? JSON.stringify(beforeObj) : null,
        afterJson: afterObj !== undefined ? JSON.stringify(afterObj) : null,
        createdAt: new Date().toISOString(),
      });
    },
    []
  );

  // Initial load + auto-seed + auto-run due recurring rules
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        let s = await loadSettings();
        s = await ensureInitialSeed(s);
        let pinPresent = false;
        try {
          const pin = await SecureStore.getItemAsync(PIN_KEY);
          pinPresent = Boolean(pin);
        } catch {
          pinPresent = false;
        }
        const loaded = await loadSnapshot();
        // Auto-log due recurring rules on launch
        const today = todayISO();
        let autoLogged = false;
        for (const r of loaded.recurringRules) {
          if (r.active && r.autoLog && r.nextDueDate <= today) {
            const now = new Date().toISOString();
            const tx: Transaction = {
              id: makeId('tx'),
              type: r.type,
              amount: r.amount,
              currency: loaded.accounts.find((a) => a.id === r.accountId)?.currency ?? s.baseCurrency,
              accountId: r.accountId,
              categoryId: r.categoryId ?? null,
              date: r.nextDueDate,
              note: `[Auto] ${r.title}`,
              tags: ['recurring'],
              isRecurring: true,
              recurringId: r.id,
              createdAt: now,
              updatedAt: now,
            };
            await insertTransactionRow(tx);
            for (const eff of computeBalanceEffects(tx, 1)) {
              await adjustAccountBalance(eff.accountId, eff.delta);
            }
            const nextDue = addFrequency(r.nextDueDate, r.frequency);
            await upsertRecurringRule({ ...r, nextDueDate: nextDue, lastLoggedAt: now });
            await insertAuditLog({
              id: makeId('aud'),
              entityType: 'transaction',
              entityId: tx.id,
              action: 'create',
              summary: `Auto-logged recurring ${r.title} (${formatMoney(r.amount, tx.currency)})`,
              afterJson: JSON.stringify(tx),
              createdAt: now,
            });
            autoLogged = true;
          }
        }
        const finalSnap = autoLogged ? await loadSnapshot() : loaded;
        if (!mounted) return;
        setSettings(s);
        setHasPin(pinPresent);
        setLocked(Boolean(s.appLockEnabled && (pinPresent || s.biometricEnabled)));
        setSnap(finalSnap);
        setReady(true);
      } catch (e) {
        console.warn('Init error:', e);
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const showUndo = useCallback((label: string, txId: string) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoBanner({ id: makeId('undo'), label, txId });
    undoTimerRef.current = setTimeout(() => {
      setUndoBanner(null);
    }, 6500);
  }, []);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoBanner(null);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const toggleHideBalances = useCallback(async () => {
    await updateSettings({ hideBalances: !settings.hideBalances });
  }, [settings.hideBalances, updateSettings]);

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      const dark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';
      await updateSettings({ themeMode: mode, darkMode: dark });
    },
    [systemScheme, updateSettings]
  );

  const toggleDarkMode = useCallback(async () => {
    const nextDark = !effectiveDark;
    await updateSettings({ themeMode: nextDark ? 'dark' : 'light', darkMode: nextDark });
  }, [effectiveDark, updateSettings]);

  const setPinHash = useCallback(async (hash: string | null) => {
    if (hash) {
      await SecureStore.setItemAsync(PIN_KEY, hash);
      setHasPin(true);
    } else {
      await SecureStore.deleteItemAsync(PIN_KEY);
      setHasPin(false);
    }
  }, []);

  const verifyPinHash = useCallback(async (hash: string) => {
    const stored = await SecureStore.getItemAsync(PIN_KEY);
    return stored === hash;
  }, []);

  const formatAmt = useCallback(
    (
      amount: number,
      currency?: string,
      opts?: { compact?: boolean; signed?: boolean; forceShow?: boolean }
    ) => {
      return formatMoney(amount, currency ?? settings.baseCurrency, {
        hide: opts?.forceShow ? false : settings.hideBalances,
        compact: opts?.compact,
        signed: opts?.signed,
      });
    },
    [settings.baseCurrency, settings.hideBalances]
  );

  // --- Transactions ---
  const addTransaction = useCallback(
    async (input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const tx: Transaction = {
        ...input,
        id: input.id ?? makeId('tx'),
        tags: input.tags ?? [],
        isDeleted: false,
        createdAt: now,
        updatedAt: now,
      };
      await insertTransactionRow(tx);
      for (const eff of computeBalanceEffects(tx, 1)) {
        await adjustAccountBalance(eff.accountId, eff.delta);
      }
      await applyInvestmentEffect(tx, 1);
      if (tx.categoryId) await markCategoryUsed(tx.categoryId);
      await logAudit('transaction', tx.id, 'create', `Added ${tx.type.replace('_', ' ')}: ${formatMoney(tx.amount, tx.currency)} ${tx.note ? `(${tx.note})` : ''}`, undefined, tx);

      // Smart alerts for unusual spending or budget overspend
      if (settings.unusualSpendAlertsEnabled && tx.type === 'expense' && tx.amount >= 500) {
        sendLocalAlert('Large Expense Recorded', `${formatMoney(tx.amount, tx.currency)} logged${tx.note ? ` for ${tx.note}` : ''}.`).catch(() => {});
      }
      if (settings.goalAlertsEnabled && tx.type === 'expense' && tx.categoryId) {
        const b = snap.budgets.find((bu) => bu.categoryId === tx.categoryId && bu.month === monthKey(tx.date));
        if (b && b.limitAmount > 0) {
          const spentSoFar =
            snap.transactions
              .filter((t) => !t.isDeleted && t.type === 'expense' && t.categoryId === tx.categoryId && monthKey(t.date) === b.month)
              .reduce((s, t) => s + t.amount, 0) + tx.amount;
          if (spentSoFar > b.limitAmount) {
            const catName = snap.categories.find((c) => c.id === tx.categoryId)?.name ?? 'Category';
            sendLocalAlert('Budget Exceeded', `${catName} is now at ${formatMoney(spentSoFar, tx.currency)} / ${formatMoney(b.limitAmount, tx.currency)}.`).catch(() => {});
          }
        }
      }

      await refresh();
      return tx;
    },
    [logAudit, refresh, settings.goalAlertsEnabled, settings.unusualSpendAlertsEnabled, snap.budgets, snap.categories, snap.transactions]
  );

  const updateTransaction = useCallback(
    async (tx: Transaction) => {
      const existing = snap.transactions.find((t) => t.id === tx.id);
      if (existing && !existing.isDeleted) {
        for (const eff of computeBalanceEffects(existing, -1)) {
          await adjustAccountBalance(eff.accountId, eff.delta);
        }
        await applyInvestmentEffect(existing, -1);
      }
      const updated: Transaction = { ...tx, updatedAt: new Date().toISOString() };
      await insertTransactionRow(updated);
      if (!updated.isDeleted) {
        for (const eff of computeBalanceEffects(updated, 1)) {
          await adjustAccountBalance(eff.accountId, eff.delta);
        }
        await applyInvestmentEffect(updated, 1);
      }
      await logAudit('transaction', tx.id, 'update', `Edited ${tx.type.replace('_', ' ')}: ${formatMoney(tx.amount, tx.currency)}`, existing, updated);
      await refresh();
    },
    [logAudit, refresh, snap.transactions]
  );

  const softDeleteTransaction = useCallback(
    async (txId: string) => {
      const existing = snap.transactions.find((t) => t.id === txId);
      if (!existing || existing.isDeleted) return;
      for (const eff of computeBalanceEffects(existing, -1)) {
        await adjustAccountBalance(eff.accountId, eff.delta);
      }
      await applyInvestmentEffect(existing, -1);
      const updated: Transaction = {
        ...existing,
        isDeleted: true,
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await insertTransactionRow(updated);
      await logAudit('transaction', txId, 'delete', `Deleted ${existing.type.replace('_', ' ')}: ${formatMoney(existing.amount, existing.currency)} ${existing.note ? `(${existing.note})` : ''}`, existing, updated);
      showUndo(`Deleted ${formatMoney(existing.amount, existing.currency)}`, txId);
      await refresh();
    },
    [logAudit, refresh, showUndo, snap.transactions]
  );

  const restoreTransaction = useCallback(
    async (txId: string) => {
      const existing = snap.transactions.find((t) => t.id === txId);
      if (!existing || !existing.isDeleted) return;
      const updated: Transaction = {
        ...existing,
        isDeleted: false,
        deletedAt: null,
        updatedAt: new Date().toISOString(),
      };
      await insertTransactionRow(updated);
      for (const eff of computeBalanceEffects(updated, 1)) {
        await adjustAccountBalance(eff.accountId, eff.delta);
      }
      await applyInvestmentEffect(updated, 1);
      await logAudit('transaction', txId, 'restore', `Restored ${existing.type.replace('_', ' ')}: ${formatMoney(existing.amount, existing.currency)}`, existing, updated);
      await refresh();
    },
    [logAudit, refresh, snap.transactions]
  );

  const undoDeleteTransaction = useCallback(
    async (txId: string) => {
      dismissUndo();
      await restoreTransaction(txId);
    },
    [dismissUndo, restoreTransaction]
  );

  const importTransactionsBatch = useCallback(
    async (rows: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[]) => {
      const now = new Date().toISOString();
      let count = 0;
      for (const r of rows) {
        const tx: Transaction = {
          ...r,
          id: makeId('tx'),
          createdAt: now,
          updatedAt: now,
        };
        await insertTransactionRow(tx);
        for (const eff of computeBalanceEffects(tx, 1)) {
          await adjustAccountBalance(eff.accountId, eff.delta);
        }
        count++;
      }
      await logAudit('transaction', 'csv_import', 'import', `Imported ${count} transactions from CSV`);
      await refresh();
      return count;
    },
    [logAudit, refresh]
  );

  // --- Accounts & Reconciliation ---
  const saveAccount = useCallback(
    async (acc: Omit<Account, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => {
      const now = new Date().toISOString();
      const existing = snap.accounts.find((a) => a.id === acc.id);
      const record: Account = {
        ...acc,
        createdAt: acc.createdAt ?? existing?.createdAt ?? now,
        updatedAt: now,
      };
      await upsertAccount(record);
      await logAudit('account', record.id, existing ? 'update' : 'create', `${existing ? 'Updated' : 'Created'} account ${record.name}`, existing, record);
      await refresh();
    },
    [logAudit, refresh, snap.accounts]
  );

  const removeAccount = useCallback(
    async (id: string) => {
      const existing = snap.accounts.find((a) => a.id === id);
      await deleteAccountRow(id);
      await logAudit('account', id, 'delete', `Deleted account ${existing?.name ?? id}`, existing);
      await refresh();
    },
    [logAudit, refresh, snap.accounts]
  );

  const reconcileAccount = useCallback(
    async (accountId: string, realBalance: number, note?: string) => {
      const acc = snap.accounts.find((a) => a.id === accountId);
      if (!acc) return;
      const diff = realBalance - acc.balance;
      const now = new Date().toISOString();
      await insertReconciliation({
        id: makeId('rec'),
        accountId,
        appBalance: acc.balance,
        realBalance,
        difference: diff,
        note: note ?? null,
        createdAt: now,
      });
      await upsertAccount({ ...acc, balance: realBalance, lastReconciledAt: now, updatedAt: now });
      if (Math.abs(diff) >= 0.01) {
        const adjTx: Transaction = {
          id: makeId('tx'),
          type: diff >= 0 ? 'income' : 'expense',
          amount: Math.abs(diff),
          currency: acc.currency,
          accountId,
          date: todayISO(),
          note: note ? `Reconciliation: ${note}` : 'Balance reconciliation adjustment',
          tags: ['reconciliation'],
          createdAt: now,
          updatedAt: now,
        };
        await insertTransactionRow(adjTx);
      }
      await logAudit(
        'account',
        accountId,
        'reconcile',
        `Reconciled ${acc.name}: ${formatMoney(acc.balance, acc.currency)} → ${formatMoney(realBalance, acc.currency)} (diff ${formatMoney(diff, acc.currency, { signed: true })})`
      );
      await refresh();
    },
    [logAudit, refresh, snap.accounts]
  );

  // --- Categories & Templates ---
  const saveCategory = useCallback(
    async (cat: Category) => {
      await upsertCategory(cat);
      await refresh();
    },
    [refresh]
  );

  const removeCategory = useCallback(
    async (id: string) => {
      await deleteCategoryRow(id);
      await refresh();
    },
    [refresh]
  );

  const saveTemplate = useCallback(
    async (tpl: Omit<QuickTemplate, 'createdAt'> & { createdAt?: string }) => {
      await upsertTemplate({ ...tpl, createdAt: tpl.createdAt ?? new Date().toISOString() });
      await refresh();
    },
    [refresh]
  );

  const bumpTemplateUse = useCallback(
    async (id: string) => {
      const tpl = snap.templates.find((t) => t.id === id);
      if (!tpl) return;
      await upsertTemplate({ ...tpl, useCount: tpl.useCount + 1 });
      await refresh();
    },
    [refresh, snap.templates]
  );

  const removeTemplate = useCallback(
    async (id: string) => {
      await deleteTemplateRow(id);
      await refresh();
    },
    [refresh]
  );

  // --- Budgets & Goals ---
  const saveBudget = useCallback(
    async (b: Omit<Budget, 'createdAt'> & { createdAt?: string }) => {
      await upsertBudget({ ...b, createdAt: b.createdAt ?? new Date().toISOString() });
      await refresh();
    },
    [refresh]
  );

  const removeBudget = useCallback(
    async (id: string) => {
      await deleteBudgetRow(id);
      await refresh();
    },
    [refresh]
  );

  const saveGoal = useCallback(
    async (g: Omit<SavingsGoal, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => {
      const now = new Date().toISOString();
      await upsertGoal({ ...g, createdAt: g.createdAt ?? now, updatedAt: now });
      await refresh();
    },
    [refresh]
  );

  const contributeToGoal = useCallback(
    async (goalId: string, amount: number, accountId?: string, note?: string) => {
      const goal = snap.goals.find((g) => g.id === goalId);
      if (!goal) return;
      const now = new Date().toISOString();
      await insertGoalContribution({
        id: makeId('gc'),
        goalId,
        amount,
        accountId: accountId ?? null,
        date: todayISO(),
        note: note ?? null,
        createdAt: now,
      });
      const newAmount = goal.currentAmount + amount;
      await upsertGoal({ ...goal, currentAmount: newAmount, updatedAt: now });
      if (accountId && goal.accountId && accountId !== goal.accountId) {
        await addTransaction({
          type: 'transfer',
          amount,
          currency: settings.baseCurrency,
          accountId,
          toAccountId: goal.accountId,
          date: todayISO(),
          note: note ? `Goal: ${goal.name} - ${note}` : `Goal contribution: ${goal.name}`,
          tags: ['goal'],
        });
      } else {
        await refresh();
      }
      if (settings.goalAlertsEnabled && newAmount >= goal.targetAmount && goal.currentAmount < goal.targetAmount) {
        sendLocalAlert('Goal Reached!', `Congratulations — you reached "${goal.name}"!`).catch(() => {});
      }
    },
    [addTransaction, refresh, settings.baseCurrency, settings.goalAlertsEnabled, snap.goals]
  );

  const removeGoal = useCallback(
    async (id: string) => {
      await deleteGoalRow(id);
      await refresh();
    },
    [refresh]
  );

  // --- Recurring ---
  const saveRecurring = useCallback(
    async (r: Omit<RecurringRule, 'createdAt'> & { createdAt?: string }) => {
      await upsertRecurringRule({ ...r, createdAt: r.createdAt ?? new Date().toISOString() });
      if (settings.billRemindersEnabled && r.isBill && r.active) {
        scheduleDateReminder(`Bill Due: ${r.title}`, `${formatMoney(r.amount, settings.baseCurrency)} due on ${r.nextDueDate}.`, r.nextDueDate, r.remindDaysBefore).catch(() => {});
      }
      await refresh();
    },
    [refresh, settings.baseCurrency, settings.billRemindersEnabled]
  );

  const removeRecurring = useCallback(
    async (id: string) => {
      await deleteRecurringRuleRow(id);
      await refresh();
    },
    [refresh]
  );

  const runDueRecurring = useCallback(
    async (forceRuleId?: string) => {
      const today = todayISO();
      let count = 0;
      for (const r of snap.recurringRules) {
        const shouldRun = forceRuleId ? r.id === forceRuleId : r.active && r.nextDueDate <= today;
        if (!shouldRun) continue;
        const cur = snap.accounts.find((a) => a.id === r.accountId)?.currency ?? settings.baseCurrency;
        await addTransaction({
          type: r.type,
          amount: r.amount,
          currency: cur,
          accountId: r.accountId,
          categoryId: r.categoryId ?? null,
          date: forceRuleId ? today : r.nextDueDate,
          note: `[Recurring] ${r.title}`,
          tags: ['recurring', ...(r.isBill ? ['bill'] : [])],
          isRecurring: true,
          recurringId: r.id,
        });
        await upsertRecurringRule({
          ...r,
          nextDueDate: addFrequency(r.nextDueDate, r.frequency),
          lastLoggedAt: new Date().toISOString(),
        });
        count++;
      }
      await refresh();
      return count;
    },
    [addTransaction, refresh, settings.baseCurrency, snap.accounts, snap.recurringRules]
  );

  // --- Debts ---
  const saveDebt = useCallback(
    async (d: Omit<DebtLoan, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => {
      const now = new Date().toISOString();
      await upsertDebt({ ...d, createdAt: d.createdAt ?? now, updatedAt: now });
      await refresh();
    },
    [refresh]
  );

  const recordDebtRepayment = useCallback(
    async (debtId: string, amount: number, accountId?: string, note?: string) => {
      const debt = snap.debts.find((d) => d.id === debtId);
      if (!debt) return;
      const now = new Date().toISOString();
      await insertDebtRepayment({
        id: makeId('dr'),
        debtId,
        amount,
        accountId: accountId ?? null,
        date: todayISO(),
        note: note ?? null,
        createdAt: now,
      });
      const remaining = Math.max(0, debt.remainingAmount - amount);
      await upsertDebt({
        ...debt,
        remainingAmount: remaining,
        status: remaining <= 0.01 ? 'settled' : 'active',
        updatedAt: now,
      });
      if (accountId) {
        await addTransaction({
          type: debt.direction === 'owe' ? 'expense' : 'income',
          amount,
          currency: settings.baseCurrency,
          accountId,
          date: todayISO(),
          note: `Debt repayment (${debt.personName})${note ? ` - ${note}` : ''}`,
          tags: ['debt'],
          personName: debt.personName,
        });
      } else {
        await refresh();
      }
    },
    [addTransaction, refresh, settings.baseCurrency, snap.debts]
  );

  const removeDebt = useCallback(
    async (id: string) => {
      await deleteDebtRow(id);
      await refresh();
    },
    [refresh]
  );

  // --- Investments ---
  const saveInvestment = useCallback(
    async (
      inv: Omit<InvestmentHolding, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string },
      fundingAccountId?: string | null
    ) => {
      const now = new Date().toISOString();
      const existing = snap.investments.find((i) => i.id === inv.id);
      const record: InvestmentHolding = { ...inv, createdAt: inv.createdAt ?? existing?.createdAt ?? now, updatedAt: now };
      await upsertInvestment(record);

      // Only deduct from funding account when creating a brand-new holding with funding selected
      if (!existing && fundingAccountId && record.amountInvested > 0) {
        const typeCatMap: Record<string, string> = {
          treasury_bills: 'cat_inv_tbill',
          stocks: 'cat_inv_stocks',
          mutual_funds: 'cat_inv_mutual',
          crypto: 'cat_inv_crypto',
          business: 'cat_inv_business',
          land: 'cat_inv_land',
        };
        const acc = snap.accounts.find((a) => a.id === fundingAccountId);
        const tx: Transaction = {
          id: makeId('tx'),
          type: 'investment',
          amount: record.amountInvested,
          currency: acc?.currency ?? record.currency,
          accountId: fundingAccountId,
          investmentId: record.id,
          categoryId: typeCatMap[record.type] ?? null,
          date: record.purchaseDate || todayISO(),
          note: `Invested in ${record.name}`,
          tags: ['investment', record.type],
          createdAt: now,
          updatedAt: now,
        };
        await insertTransactionRow(tx);
        await adjustAccountBalance(fundingAccountId, -record.amountInvested);
        await logAudit(
          'transaction',
          tx.id,
          'create',
          `Funded new investment ${record.name} (${formatMoney(record.amountInvested, tx.currency)}) from ${acc?.name ?? 'Account'}`,
          undefined,
          tx
        );
      }
      await refresh();
    },
    [logAudit, refresh, snap.accounts, snap.investments]
  );

  const topUpInvestment = useCallback(
    async (
      inv: InvestmentHolding,
      amount: number,
      fromAccountId: string,
      note?: string,
      categoryId?: string | null
    ) => {
      const typeCatMap: Record<string, string> = {
        treasury_bills: 'cat_inv_tbill',
        stocks: 'cat_inv_stocks',
        mutual_funds: 'cat_inv_mutual',
        crypto: 'cat_inv_crypto',
        business: 'cat_inv_business',
        land: 'cat_inv_land',
      };
      const acc = snap.accounts.find((a) => a.id === fromAccountId);
      await addTransaction({
        type: 'investment',
        amount,
        currency: acc?.currency ?? inv.currency,
        accountId: fromAccountId,
        investmentId: inv.id,
        categoryId: categoryId ?? typeCatMap[inv.type] ?? null,
        date: todayISO(),
        note: note?.trim() || `Added funds to ${inv.name}`,
        tags: ['investment', inv.type],
      });
    },
    [addTransaction, snap.accounts]
  );

  const logInvestmentIncome = useCallback(
    async (inv: InvestmentHolding, amount: number, accountId: string, kind: 'Dividend' | 'Interest') => {
      await addTransaction({
        type: 'income',
        amount,
        currency: inv.currency || settings.baseCurrency,
        accountId,
        categoryId: 'cat_dividend',
        date: todayISO(),
        note: `${kind} from ${inv.name}`,
        tags: ['investment', kind.toLowerCase(), 'taxable'],
      });
    },
    [addTransaction, settings.baseCurrency]
  );

  const removeInvestment = useCallback(
    async (id: string) => {
      await deleteInvestmentRow(id);
      await refresh();
    },
    [refresh]
  );

  // --- Gifts ---
  const saveOccasion = useCallback(
    async (o: Omit<GiftOccasion, 'createdAt'> & { createdAt?: string }) => {
      await upsertOccasion({ ...o, createdAt: o.createdAt ?? new Date().toISOString() });
      if (settings.giftRemindersEnabled) {
        scheduleDateReminder(`Upcoming: ${o.title}`, `Occasion for ${o.personName} on ${o.date}.`, o.date, o.remindDaysBefore).catch(() => {});
      }
      await refresh();
    },
    [refresh, settings.giftRemindersEnabled]
  );

  const removeOccasion = useCallback(
    async (id: string) => {
      await deleteOccasionRow(id);
      await refresh();
    },
    [refresh]
  );

  const savePledge = useCallback(
    async (p: Omit<GiftPledge, 'createdAt'> & { createdAt?: string }) => {
      await upsertPledge({ ...p, createdAt: p.createdAt ?? new Date().toISOString() });
      await refresh();
    },
    [refresh]
  );

  const settlePledge = useCallback(
    async (pledgeId: string, accountId: string) => {
      const p = snap.pledges.find((x) => x.id === pledgeId);
      if (!p) return;
      await upsertPledge({ ...p, status: 'settled', settledAt: new Date().toISOString() });
      await addTransaction({
        type: p.direction === 'i_owe' ? 'gift_given' : 'gift_received',
        amount: p.amount,
        currency: settings.baseCurrency,
        accountId,
        categoryId: p.direction === 'i_owe' ? 'cat_gift_given' : 'cat_gift_received',
        date: todayISO(),
        note: `Settled pledge: ${p.occasion}`,
        personName: p.personName,
        occasion: p.occasion,
        tags: ['gift', 'pledge'],
      });
    },
    [addTransaction, settings.baseCurrency, snap.pledges]
  );

  const removePledge = useCallback(
    async (id: string) => {
      await deletePledgeRow(id);
      await refresh();
    },
    [refresh]
  );

  const clearAllData = useCallback(async () => {
    await clearAllFinancialData();
    await refresh();
  }, [refresh]);

  const value = useMemo<AppContextValue>(
    () => ({
      ...snap,
      ready,
      settings,
      colors,
      locked,
      hasPin,
      undoBanner,
      dismissUndo,
      unlockApp: () => setLocked(false),
      lockApp: () => setLocked(true),
      setPinHash,
      verifyPinHash,
      updateSettings,
      toggleHideBalances,
      toggleDarkMode,
      setThemeMode,
      effectiveDark,
      systemScheme,
      refresh,
      formatAmt,
      addTransaction,
      updateTransaction,
      softDeleteTransaction,
      undoDeleteTransaction,
      restoreTransaction,
      importTransactionsBatch,
      saveAccount,
      removeAccount,
      reconcileAccount,
      saveCategory,
      removeCategory,
      saveTemplate,
      bumpTemplateUse,
      removeTemplate,
      saveBudget,
      removeBudget,
      saveGoal,
      contributeToGoal,
      removeGoal,
      saveRecurring,
      removeRecurring,
      runDueRecurring,
      saveDebt,
      recordDebtRepayment,
      removeDebt,
      saveInvestment,
      topUpInvestment,
      logInvestmentIncome,
      removeInvestment,
      saveOccasion,
      removeOccasion,
      savePledge,
      settlePledge,
      removePledge,
      clearAllData,
    }),
    [
      snap,
      ready,
      settings,
      colors,
      locked,
      hasPin,
      undoBanner,
      dismissUndo,
      setPinHash,
      verifyPinHash,
      updateSettings,
      toggleHideBalances,
      toggleDarkMode,
      setThemeMode,
      effectiveDark,
      systemScheme,
      refresh,
      formatAmt,
      addTransaction,
      updateTransaction,
      softDeleteTransaction,
      undoDeleteTransaction,
      restoreTransaction,
      importTransactionsBatch,
      saveAccount,
      removeAccount,
      reconcileAccount,
      saveCategory,
      removeCategory,
      saveTemplate,
      bumpTemplateUse,
      removeTemplate,
      saveBudget,
      removeBudget,
      saveGoal,
      contributeToGoal,
      removeGoal,
      saveRecurring,
      removeRecurring,
      runDueRecurring,
      saveDebt,
      recordDebtRepayment,
      removeDebt,
      saveInvestment,
      topUpInvestment,
      logInvestmentIncome,
      removeInvestment,
      saveOccasion,
      removeOccasion,
      savePledge,
      settlePledge,
      removePledge,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
