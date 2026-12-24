import {
  Account,
  Budget,
  Category,
  DebtLoan,
  InvestmentHolding,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { convertCurrency, monthKey, shiftMonthKey, todayISO } from './format';

export interface CashflowSummary {
  income: number;
  expenses: number;
  net: number;
  savingsRate: number; // %
  giftsGiven: number;
  giftsReceived: number;
}

export function getMonthCashflow(
  transactions: Transaction[],
  accounts: Account[],
  targetMonth: string,
  baseCurrency: string,
  rates: Record<string, number>
): CashflowSummary {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  let income = 0;
  let expenses = 0;
  let giftsGiven = 0;
  let giftsReceived = 0;

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    if (monthKey(tx.date) !== targetMonth) continue;
    const cur = tx.currency || accMap.get(tx.accountId)?.currency || baseCurrency;
    const amt = convertCurrency(tx.amount, cur, baseCurrency, rates);

    if (tx.type === 'income') income += amt;
    else if (tx.type === 'expense') expenses += amt;
    else if (tx.type === 'gift_received') {
      income += amt;
      giftsReceived += amt;
    } else if (tx.type === 'gift_given') {
      expenses += amt;
      giftsGiven += amt;
    }
  }

  const net = income - expenses;
  const savingsRate = income > 0 ? Math.max(-100, Math.min(100, (net / income) * 100)) : 0;
  return { income, expenses, net, savingsRate, giftsGiven, giftsReceived };
}

export function getNetWorth(
  accounts: Account[],
  investments: InvestmentHolding[],
  debts: DebtLoan[],
  baseCurrency: string,
  rates: Record<string, number>
) {
  let cashTotal = 0;
  for (const a of accounts) {
    cashTotal += convertCurrency(a.balance, a.currency, baseCurrency, rates);
  }
  let investTotal = 0;
  let investCost = 0;
  for (const inv of investments) {
    investTotal += convertCurrency(inv.currentValue, inv.currency, baseCurrency, rates);
    investCost += convertCurrency(inv.amountInvested, inv.currency, baseCurrency, rates);
  }
  let debtOwed = 0;
  let debtOwedToMe = 0;
  for (const d of debts) {
    if (d.status === 'settled') continue;
    if (d.direction === 'owe') debtOwed += d.remainingAmount;
    else debtOwedToMe += d.remainingAmount;
  }
  return {
    cashTotal,
    investTotal,
    investCost,
    investGain: investTotal - investCost,
    debtOwed,
    debtOwedToMe,
    netWorth: cashTotal + investTotal + debtOwedToMe - debtOwed,
  };
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amount: number;
  percent: number;
}

export function getSpendingByCategory(
  transactions: Transaction[],
  categories: Category[],
  baseCurrency: string,
  rates: Record<string, number>,
  filter?: { month?: string; year?: string; startDate?: string; endDate?: string }
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    if (tx.type !== 'expense' && tx.type !== 'gift_given') continue;
    if (filter?.month && monthKey(tx.date) !== filter.month) continue;
    if (filter?.year && !tx.date.startsWith(filter.year)) continue;
    if (filter?.startDate && tx.date.slice(0, 10) < filter.startDate) continue;
    if (filter?.endDate && tx.date.slice(0, 10) > filter.endDate) continue;

    const key = tx.categoryId ?? (tx.type === 'gift_given' ? 'cat_gift_given' : 'uncategorized');
    const amt = convertCurrency(tx.amount, tx.currency || baseCurrency, baseCurrency, rates);
    totals.set(key, (totals.get(key) ?? 0) + amt);
  }

  const grand = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  return Array.from(totals.entries())
    .map(([categoryId, amount]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? (categoryId === 'cat_gift_given' ? 'Gifts Given' : 'Other'),
        color: cat?.color ?? '#0A684F',
        icon: cat?.icon ?? 'pricetag-outline',
        amount,
        percent: grand > 0 ? (amount / grand) * 100 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function getSpendingByAccount(
  transactions: Transaction[],
  accounts: Account[],
  baseCurrency: string,
  rates: Record<string, number>,
  targetMonth?: string
) {
  const totals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    if (tx.type !== 'expense' && tx.type !== 'gift_given') continue;
    if (targetMonth && monthKey(tx.date) !== targetMonth) continue;
    const amt = convertCurrency(tx.amount, tx.currency || baseCurrency, baseCurrency, rates);
    totals.set(tx.accountId, (totals.get(tx.accountId) ?? 0) + amt);
  }
  const grand = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  return accounts
    .map((acc) => {
      const amount = totals.get(acc.id) ?? 0;
      return {
        accountId: acc.id,
        name: acc.name,
        color: acc.color,
        icon: acc.icon,
        amount,
        percent: grand > 0 ? (amount / grand) * 100 : 0,
      };
    })
    .filter((i) => i.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

export function getMonthlyTrend(
  transactions: Transaction[],
  accounts: Account[],
  baseCurrency: string,
  rates: Record<string, number>,
  monthsCount = 6
) {
  const cur = monthKey();
  const points: { month: string; label: string; income: number; expenses: number; net: number }[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const m = shiftMonthKey(cur, -i);
    const [y, mo] = m.split('-').map(Number);
    const label = new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'short' });
    const cf = getMonthCashflow(transactions, accounts, m, baseCurrency, rates);
    points.push({ month: m, label, income: cf.income, expenses: cf.expenses, net: cf.net });
  }
  return points;
}

export interface PersonGiftSummary {
  personName: string;
  given: number;
  received: number;
  owed: number;
  net: number; // received - given
  count: number;
  lastDate: string;
  transactions: Transaction[];
}

export function getGiftLedgerByPerson(
  transactions: Transaction[],
  baseCurrency: string,
  rates: Record<string, number>
): PersonGiftSummary[] {
  const map = new Map<string, PersonGiftSummary>();
  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    if (tx.type !== 'gift_given' && tx.type !== 'gift_received' && tx.type !== 'gift_owed') continue;
    const rawName = (tx.personName || 'Unknown').trim();
    const key = rawName.toLowerCase();
    const existing = map.get(key) ?? {
      personName: rawName,
      given: 0,
      received: 0,
      owed: 0,
      net: 0,
      count: 0,
      lastDate: tx.date,
      transactions: [],
    };
    const amt = convertCurrency(tx.amount, tx.currency || baseCurrency, baseCurrency, rates);
    if (tx.type === 'gift_given') existing.given += amt;
    else if (tx.type === 'gift_received') existing.received += amt;
    else existing.owed += amt;
    existing.net = existing.received - existing.given;
    existing.count += 1;
    if (tx.date > existing.lastDate) existing.lastDate = tx.date;
    existing.transactions.push(tx);
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.given + b.received - (a.given + a.received));
}

export interface PersonalInsight {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  icon: string;
  title: string;
  body: string;
}

export function generateInsights(params: {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  budgets: Budget[];
  investments: InvestmentHolding[];
  debts: DebtLoan[];
  baseCurrency: string;
  rates: Record<string, number>;
  formatAmt: (n: number) => string;
}): PersonalInsight[] {
  const { transactions, accounts, categories, budgets, investments, debts, baseCurrency, rates, formatAmt } = params;
  const insights: PersonalInsight[] = [];
  const thisMonth = monthKey();
  const lastMonth = shiftMonthKey(thisMonth, -1);

  const curCat = getSpendingByCategory(transactions, categories, baseCurrency, rates, { month: thisMonth });
  const prevCat = getSpendingByCategory(transactions, categories, baseCurrency, rates, { month: lastMonth });
  const prevMap = new Map(prevCat.map((c) => [c.categoryId, c.amount]));

  // Compare biggest category delta
  for (const item of curCat.slice(0, 4)) {
    const prev = prevMap.get(item.categoryId) ?? 0;
    if (prev > 20) {
      const pct = ((item.amount - prev) / prev) * 100;
      if (pct >= 20) {
        insights.push({
          id: `cat_up_${item.categoryId}`,
          tone: 'warning',
          icon: 'trending-up',
          title: `${item.name} is up ${Math.round(pct)}% this month`,
          body: `You spent ${formatAmt(item.amount)} vs ${formatAmt(prev)} last month.`,
        });
        break;
      } else if (pct <= -15) {
        insights.push({
          id: `cat_down_${item.categoryId}`,
          tone: 'positive',
          icon: 'trending-down',
          title: `Nice! ${item.name} is down ${Math.abs(Math.round(pct))}%`,
          body: `You saved ${formatAmt(prev - item.amount)} compared to last month.`,
        });
        break;
      }
    }
  }

  // Budget alerts
  const monthBudgets = budgets.filter((b) => b.month === thisMonth);
  const curCatMap = new Map(curCat.map((c) => [c.categoryId, c]));
  for (const b of monthBudgets) {
    const spent = curCatMap.get(b.categoryId)?.amount ?? 0;
    const catName = categories.find((c) => c.id === b.categoryId)?.name ?? 'Category';
    if (spent > b.limitAmount && b.limitAmount > 0) {
      insights.push({
        id: `over_${b.id}`,
        tone: 'warning',
        icon: 'alert-circle',
        title: `${catName} budget exceeded`,
        body: `Spent ${formatAmt(spent)} of ${formatAmt(b.limitAmount)} (${Math.round((spent / b.limitAmount) * 100)}%).`,
      });
      break;
    }
  }

  // Savings rate & forecast
  const cf = getMonthCashflow(transactions, accounts, thisMonth, baseCurrency, rates);
  if (cf.income > 0) {
    const rate = Math.round(cf.savingsRate);
    const monthsLeft = Math.max(1, 12 - (new Date().getMonth() + 1) + 1);
    const yearForecast = cf.net > 0 ? cf.net * monthsLeft : 0;
    if (cf.net > 0) {
      insights.push({
        id: 'forecast',
        tone: 'positive',
        icon: 'sparkles',
        title: `Saving ${rate}% of your income`,
        body: `At this rate you'll add about ${formatAmt(yearForecast)} more by December.`,
      });
    } else {
      insights.push({
        id: 'deficit',
        tone: 'warning',
        icon: 'warning',
        title: `Spending exceeds income`,
        body: `This month is ${formatAmt(Math.abs(cf.net))} over your recorded income.`,
      });
    }
  }

  // Investment insight
  const nw = getNetWorth(accounts, investments, debts, baseCurrency, rates);
  if (nw.investCost > 0) {
    const roi = ((nw.investTotal - nw.investCost) / nw.investCost) * 100;
    insights.push({
      id: 'inv_roi',
      tone: roi >= 0 ? 'positive' : 'warning',
      icon: roi >= 0 ? 'analytics' : 'trending-down',
      title: `Portfolio return is ${roi >= 0 ? '+' : ''}${roi.toFixed(1)}%`,
      body: `Unrealized ${roi >= 0 ? 'gain' : 'loss'} of ${formatAmt(Math.abs(nw.investGain))} across ${investments.length} holdings.`,
    });
  }

  return insights.slice(0, 5);
}

export interface HealthScoreResult {
  score: number; // 0 - 100
  label: string;
  pillars: { name: string; score: number; max: number; hint: string }[];
}

export function computeFinancialHealthScore(params: {
  transactions: Transaction[];
  accounts: Account[];
  budgets: Budget[];
  goals: SavingsGoal[];
  investments: InvestmentHolding[];
  debts: DebtLoan[];
  baseCurrency: string;
  rates: Record<string, number>;
}): HealthScoreResult {
  const { transactions, accounts, budgets, goals, investments, debts, baseCurrency, rates } = params;
  const thisMonth = monthKey();
  const cf = getMonthCashflow(transactions, accounts, thisMonth, baseCurrency, rates);
  const nw = getNetWorth(accounts, investments, debts, baseCurrency, rates);

  // 1. Savings Rate (30 pts)
  const srScore = Math.max(0, Math.min(30, Math.round((cf.savingsRate / 25) * 30)));

  // 2. Emergency Buffer (25 pts) — target 3 months of expenses
  const monthlyBurn = Math.max(1, cf.expenses);
  const monthsRunway = cf.expenses > 0 ? nw.cashTotal / monthlyBurn : nw.cashTotal > 0 ? 4 : 0;
  const bufScore = Math.max(0, Math.min(25, Math.round((monthsRunway / 3) * 25)));

  // 3. Debt Ratio (20 pts)
  const totalAssets = Math.max(1, nw.cashTotal + nw.investTotal);
  const debtRatio = nw.debtOwed / totalAssets;
  const debtScore = nw.debtOwed === 0 ? 20 : Math.max(0, Math.min(20, Math.round((1 - debtRatio) * 20)));

  // 4. Planning & Discipline (15 pts) — budgets + goals set
  const monthBudgets = budgets.filter((b) => b.month === thisMonth).length;
  const planScore = Math.min(15, (monthBudgets > 0 ? 8 : 0) + (goals.length > 0 ? 7 : 0));

  // 5. Investing & Diversification (10 pts)
  const distinctTypes = new Set(investments.map((i) => i.type)).size;
  const invScore = Math.min(10, investments.length > 0 ? 4 + distinctTypes * 2 : 0);

  const score = Math.max(0, Math.min(100, srScore + bufScore + debtScore + planScore + invScore));
  const label =
    score >= 80 ? 'Thriving' : score >= 65 ? 'Strong' : score >= 45 ? 'Steady' : 'Building';

  return {
    score,
    label,
    pillars: [
      { name: 'Savings Rate', score: srScore, max: 30, hint: `${Math.round(cf.savingsRate)}% saved this month (goal: 25%+)` },
      { name: 'Cash Cushion', score: bufScore, max: 25, hint: `${monthsRunway.toFixed(1)} months runway (goal: 3+ mo)` },
      { name: 'Debt Health', score: debtScore, max: 20, hint: `Debt is ${Math.round(debtRatio * 100)}% of total assets` },
      { name: 'Planning Habits', score: planScore, max: 15, hint: `${monthBudgets} budgets, ${goals.length} active goals` },
      { name: 'Diversification', score: invScore, max: 10, hint: `${distinctTypes} asset classes invested` },
    ],
  };
}

export function getForecastToDecember(
  transactions: Transaction[],
  accounts: Account[],
  baseCurrency: string,
  rates: Record<string, number>
) {
  const trend = getMonthlyTrend(transactions, accounts, baseCurrency, rates, 3);
  const avgMonthlyNet =
    trend.length > 0 ? trend.reduce((s, p) => s + p.net, 0) / trend.length : 0;
  const curMonthIdx = new Date().getMonth(); // 0..11
  const remainingMonths = Math.max(1, 11 - curMonthIdx + 1);
  const projectedAddition = avgMonthlyNet * remainingMonths;
  const cashTotal = accounts.reduce(
    (sum, a) => sum + convertCurrency(a.balance, a.currency, baseCurrency, rates),
    0
  );
  return {
    avgMonthlyNet,
    remainingMonths,
    projectedAddition,
    projectedYearEndCash: cashTotal + projectedAddition,
    today: todayISO(),
  };
}
