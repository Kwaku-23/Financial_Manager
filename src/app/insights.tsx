import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Badge, Button, Card, Chip, PageHeader, ProgressBar, Screen, SectionHeader, SheetModal } from '../components/UI';
import { BarTrendChart, DonutChart, ScoreRing } from '../components/Charts';
import { exportCsvReport, exportExcelReport, exportPdfReport } from '../utils/exportReports';
import { BRAND } from '../theme/colors';
import {
  computeFinancialHealthScore,
  generateInsights,
  getForecastToDecember,
  getMonthCashflow,
  getMonthlyTrend,
  getNetWorth,
  getSpendingByAccount,
  getSpendingByCategory,
} from '../utils/analytics';
import { convertCurrency, monthKey, shiftDateISO } from '../utils/format';

type Period = 'weekly' | 'monthly' | 'yearly';

export default function InsightsScreen() {
  const {
    colors,
    settings,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    investments,
    debts,
    formatAmt,
  } = useApp();

  const [period, setPeriod] = useState<Period>('monthly');
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const curMonth = monthKey();
  const curYear = curMonth.slice(0, 4);

  const runExport = async (kind: 'pdf' | 'excel' | 'csv') => {
    setExporting(true);
    try {
      const bundle = { settings, accounts, categories, transactions, budgets, investments, debts };
      if (kind === 'pdf') await exportPdfReport(bundle);
      else if (kind === 'excel') await exportExcelReport(bundle);
      else await exportCsvReport(bundle);
      setExportOpen(false);
    } catch (e) {
      Alert.alert('Export failed', String(e));
    } finally {
      setExporting(false);
    }
  };

  const nw = useMemo(
    () => getNetWorth(accounts, investments, debts, settings.baseCurrency, settings.currencyRates),
    [accounts, investments, debts, settings.baseCurrency, settings.currencyRates]
  );

  const periodTotals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let taxableIncome = 0;
    let deductibleExp = 0;
    const weekStart = shiftDateISO(-7);

    for (const tx of transactions) {
      if (tx.isDeleted) continue;
      const inPeriod =
        period === 'weekly'
          ? tx.date.slice(0, 10) >= weekStart
          : period === 'monthly'
          ? monthKey(tx.date) === curMonth
          : tx.date.startsWith(curYear);
      if (!inPeriod) continue;
      const amt = convertCurrency(tx.amount, tx.currency || settings.baseCurrency, settings.baseCurrency, settings.currencyRates);
      if (tx.type === 'income' || tx.type === 'gift_received') inc += amt;
      if (tx.type === 'expense' || tx.type === 'gift_given') exp += amt;
      if (tx.type === 'income' && (tx.tags.includes('taxable') || tx.categoryId === 'cat_salary' || tx.categoryId === 'cat_dividend')) {
        taxableIncome += amt;
      }
      if (tx.isTaxDeductible || tx.tags.includes('tax-deductible')) {
        deductibleExp += amt;
      }
    }
    const net = inc - exp;
    const savingsRate = inc > 0 ? (net / inc) * 100 : 0;
    return { inc, exp, net, savingsRate, taxableIncome, deductibleExp };
  }, [transactions, period, curMonth, curYear, settings.baseCurrency, settings.currencyRates]);

  const trend = useMemo(
    () => getMonthlyTrend(transactions, accounts, settings.baseCurrency, settings.currencyRates, 6),
    [transactions, accounts, settings.baseCurrency, settings.currencyRates]
  );

  const catSpend = useMemo(
    () =>
      getSpendingByCategory(transactions, categories, settings.baseCurrency, settings.currencyRates, {
        ...(period === 'monthly' ? { month: curMonth } : period === 'yearly' ? { year: curYear } : { startDate: shiftDateISO(-7) }),
      }),
    [transactions, categories, settings.baseCurrency, settings.currencyRates, period, curMonth, curYear]
  );

  const accSpend = useMemo(
    () => getSpendingByAccount(transactions, accounts, settings.baseCurrency, settings.currencyRates, period === 'monthly' ? curMonth : undefined),
    [transactions, accounts, settings.baseCurrency, settings.currencyRates, period, curMonth]
  );

  const forecast = useMemo(
    () => getForecastToDecember(transactions, accounts, settings.baseCurrency, settings.currencyRates),
    [transactions, accounts, settings.baseCurrency, settings.currencyRates]
  );

  const health = useMemo(
    () =>
      computeFinancialHealthScore({
        transactions,
        accounts,
        budgets,
        goals,
        investments,
        debts,
        baseCurrency: settings.baseCurrency,
        rates: settings.currencyRates,
      }),
    [transactions, accounts, budgets, goals, investments, debts, settings.baseCurrency, settings.currencyRates]
  );

  const insights = useMemo(
    () =>
      generateInsights({
        transactions,
        accounts,
        categories,
        budgets,
        investments,
        debts,
        baseCurrency: settings.baseCurrency,
        rates: settings.currencyRates,
        formatAmt: (n) => formatAmt(n),
      }),
    [transactions, accounts, categories, budgets, investments, debts, settings.baseCurrency, settings.currencyRates, formatAmt]
  );

  const yearCf = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (let m = 1; m <= 12; m++) {
      const ym = `${curYear}-${String(m).padStart(2, '0')}`;
      const cf = getMonthCashflow(transactions, accounts, ym, settings.baseCurrency, settings.currencyRates);
      inc += cf.income;
      exp += cf.expenses;
    }
    return { inc, exp, net: inc - exp };
  }, [transactions, accounts, curYear, settings.baseCurrency, settings.currencyRates]);

  return (
    <Screen>
      <PageHeader
        title="Insights & Reports"
        subtitle="Net worth, trends, forecast & tax summary"
        onBack={() => router.back()}
        right={<Button label="Export" small icon="download-outline" onPress={() => setExportOpen(true)} />}
      />

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip label="Weekly" active={period === 'weekly'} onPress={() => setPeriod('weekly')} />
        <Chip label="Monthly" active={period === 'monthly'} onPress={() => setPeriod('monthly')} />
        <Chip label="Yearly" active={period === 'yearly'} onPress={() => setPeriod('yearly')} />
      </View>

      {/* Net worth card */}
      <Card dark style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.72)', letterSpacing: 1 }}>
          NET WORTH (ASSETS − DEBTS)
        </Text>
        <Text style={{ fontSize: 30, fontWeight: '800', color: BRAND.cream, marginTop: 4 }}>
          {formatAmt(nw.netWorth)}
        </Text>
        <Text style={{ fontSize: 12, color: 'rgba(248,231,201,0.8)', marginTop: 6 }}>
          Accounts {formatAmt(nw.cashTotal)} + Investments {formatAmt(nw.investTotal)} + Owed to You {formatAmt(nw.debtOwedToMe)} − Debts {formatAmt(nw.debtOwed)}
        </Text>
      </Card>

      {/* Period Summary */}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>INCOME</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.income, marginTop: 3 }}>
            {formatAmt(periodTotals.inc, undefined, { compact: true })}
          </Text>
        </View>
        <View style={{ width: 1, backgroundColor: colors.border }} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>EXPENSES</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.expense, marginTop: 3 }}>
            {formatAmt(periodTotals.exp, undefined, { compact: true })}
          </Text>
        </View>
        <View style={{ width: 1, backgroundColor: colors.border }} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>SAVINGS RATE</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 }}>
            {Math.round(periodTotals.savingsRate)}%
          </Text>
        </View>
      </Card>

      {/* Forecast */}
      <Card style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: colors.incomeBg, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="sparkles-outline" size={20} color={colors.income} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>Forecast to December</Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
            At your avg monthly net of {formatAmt(forecast.avgMonthlyNet, undefined, { signed: true })}, you'll save ~{formatAmt(forecast.projectedAddition, undefined, { signed: true })} over {forecast.remainingMonths} mo (est. cash {formatAmt(forecast.projectedYearEndCash)}).
          </Text>
        </View>
      </Card>

      {/* Trend Chart */}
      <SectionHeader title="Income vs. Expenses Trend" subtitle="Last 6 months" />
      <Card>
        <BarTrendChart data={trend} />
      </Card>

      {/* Spending by category */}
      <SectionHeader title="Spending by Category" />
      <Card style={{ gap: 12 }}>
        {catSpend.length === 0 ? (
          <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 14 }}>No expenses in this period.</Text>
        ) : (
          <>
            <View style={{ alignItems: 'center', marginBottom: 6 }}>
              <DonutChart
                data={catSpend.slice(0, 6).map((c) => ({ label: c.name, value: c.amount, color: c.color }))}
                size={156}
                strokeWidth={24}
                centerTitle="Total Spent"
                centerValue={formatAmt(periodTotals.exp, undefined, { compact: true })}
              />
            </View>
            {catSpend.map((c) => (
              <View key={c.categoryId}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{c.name}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>
                    {formatAmt(c.amount)} ({c.percent.toFixed(0)}%)
                  </Text>
                </View>
                <ProgressBar progress={c.percent / 100} color={c.color} height={7} />
              </View>
            ))}
          </>
        )}
      </Card>

      {/* Spending by account */}
      {accSpend.length > 0 ? (
        <>
          <SectionHeader title="Spending by Account" />
          <Card style={{ gap: 10 }}>
            {accSpend.map((a) => (
              <View key={a.accountId} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{a.name}</Text>
                  <ProgressBar progress={a.percent / 100} color={colors.emerald} height={6} />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.textSecondary, marginLeft: 12 }}>
                  {formatAmt(a.amount)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {/* Personal insights */}
      {insights.length > 0 ? (
        <>
          <SectionHeader title="Personal Insights" />
          <View style={{ gap: 8 }}>
            {insights.map((ins) => (
              <Card key={ins.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Ionicons
                  name={ins.icon as keyof typeof Ionicons.glyphMap}
                  size={20}
                  color={ins.tone === 'positive' ? colors.income : colors.warning}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{ins.title}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>{ins.body}</Text>
                </View>
              </Card>
            ))}
          </View>
        </>
      ) : null}

      {/* Financial Health Score */}
      <SectionHeader title="Financial Health Score" subtitle="Calculated from 5 pillars" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
          <ScoreRing score={health.score} />
          <View style={{ flex: 1 }}>
            <Badge label={health.label} tone={health.score >= 70 ? 'income' : 'warning'} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 8 }}>
              Your overall wellness rating
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              Focus on the lowest pillar below to raise your score quickly.
            </Text>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          {health.pillars.map((p) => (
            <View key={p.name}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{p.name}</Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary }}>
                  {p.score}/{p.max}
                </Text>
              </View>
              <ProgressBar progress={p.score / p.max} height={7} color={colors.emeraldLight} />
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{p.hint}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Tax / Annual Summary */}
      <SectionHeader title={`${curYear} Annual & Tax Summary`} />
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Total Annual Income</Text>
          <Text style={{ color: colors.income, fontWeight: '800' }}>{formatAmt(yearCf.inc)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Total Annual Expenses</Text>
          <Text style={{ color: colors.expense, fontWeight: '800' }}>{formatAmt(yearCf.exp)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Net Retained</Text>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{formatAmt(yearCf.net, undefined, { signed: true })}</Text>
        </View>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Tagged Taxable Income</Text>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{formatAmt(periodTotals.taxableIncome)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Tax-Deductible Expenses</Text>
          <Text style={{ color: colors.income, fontWeight: '700' }}>{formatAmt(periodTotals.deductibleExp)}</Text>
        </View>
      </Card>

      <Button label="Export Full Report (PDF / Excel / CSV)" icon="share-outline" style={{ marginTop: 14 }} onPress={() => setExportOpen(true)} />

      <SheetModal visible={exportOpen} onClose={() => setExportOpen(false)} title="Export Financial Report">
        <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 14 }}>
          Choose a format to generate and share your report from The Accountant.
        </Text>
        <View style={{ gap: 10 }}>
          <Button label="Export PDF Report" icon="document-text-outline" disabled={exporting} onPress={() => runExport('pdf')} />
          <Button label="Export Excel (.xlsx)" variant="secondary" icon="grid-outline" disabled={exporting} onPress={() => runExport('excel')} />
          <Button label="Export CSV" variant="secondary" icon="download-outline" disabled={exporting} onPress={() => runExport('csv')} />
        </View>
      </SheetModal>
    </Screen>
  );
}
