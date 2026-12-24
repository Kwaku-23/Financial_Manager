import React, { useMemo } from 'react';
import { Alert, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Badge, Button, Card, PageHeader, Screen } from '../components/UI';
import { ScoreRing } from '../components/Charts';
import { exportPdfReport } from '../utils/exportReports';
import { BRAND } from '../theme/colors';
import {
  computeFinancialHealthScore,
  getMonthCashflow,
  getNetWorth,
  getSpendingByCategory,
} from '../utils/analytics';
import { formatMonthLabel, monthKey, shiftMonthKey } from '../utils/format';

export default function CheckInScreen() {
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

  const curMonth = monthKey();
  const prevMonth = shiftMonthKey(curMonth, -1);

  const cf = useMemo(
    () => getMonthCashflow(transactions, accounts, curMonth, settings.baseCurrency, settings.currencyRates),
    [transactions, accounts, curMonth, settings.baseCurrency, settings.currencyRates]
  );
  const prevCf = useMemo(
    () => getMonthCashflow(transactions, accounts, prevMonth, settings.baseCurrency, settings.currencyRates),
    [transactions, accounts, prevMonth, settings.baseCurrency, settings.currencyRates]
  );
  const topCat = useMemo(
    () =>
      getSpendingByCategory(transactions, categories, settings.baseCurrency, settings.currencyRates, {
        month: curMonth,
      })[0],
    [transactions, categories, settings.baseCurrency, settings.currencyRates, curMonth]
  );
  const nw = useMemo(
    () => getNetWorth(accounts, investments, debts, settings.baseCurrency, settings.currencyRates),
    [accounts, investments, debts, settings.baseCurrency, settings.currencyRates]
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

  const delta = cf.net - prevCf.net;

  return (
    <Screen edges={['top', 'bottom']}>
      <PageHeader title="Money Check-In" subtitle={formatMonthLabel(curMonth)} onBack={() => router.back()} />

      <Card dark style={{ alignItems: 'center', paddingVertical: 24, marginBottom: 14 }}>
        <Ionicons name="sparkles" size={28} color={BRAND.cream} />
        <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(248,231,201,0.75)', letterSpacing: 1.1, marginTop: 8 }}>
          MONTHLY NET CASHFLOW
        </Text>
        <Text style={{ fontSize: 36, fontWeight: '800', color: cf.net >= 0 ? '#6EE7B7' : '#FCA5A5', marginTop: 4 }}>
          {formatAmt(cf.net, undefined, { signed: true })}
        </Text>
        <Text style={{ fontSize: 13, color: 'rgba(248,231,201,0.82)', marginTop: 6 }}>
          {delta >= 0 ? `Up ${formatAmt(delta)}` : `Down ${formatAmt(Math.abs(delta))}`} compared to {formatMonthLabel(prevMonth).split(' ')[0]}
        </Text>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>INCOME</Text>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.income, marginTop: 4 }}>{formatAmt(cf.income)}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>EXPENSES</Text>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.expense, marginTop: 4 }}>{formatAmt(cf.expenses)}</Text>
        </Card>
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 12 }}>
        <ScoreRing score={health.score} size={90} stroke={9} />
        <View style={{ flex: 1 }}>
          <Badge label={health.label} tone={health.score >= 70 ? 'income' : 'warning'} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 6 }}>
            Savings Rate: {Math.round(cf.savingsRate)}%
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
            Net worth is {formatAmt(nw.netWorth)} across accounts, investments, and debts.
          </Text>
        </View>
      </Card>

      <Card style={{ gap: 10, marginBottom: 14 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>Highlights</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          • Biggest spending category:{' '}
          <Text style={{ fontWeight: '800', color: colors.text }}>
            {topCat ? `${topCat.name} (${formatAmt(topCat.amount)})` : 'No expenses yet'}
          </Text>
        </Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          • Gifts this month:{' '}
          <Text style={{ fontWeight: '800', color: colors.text }}>
            {formatAmt(cf.giftsGiven)} given · {formatAmt(cf.giftsReceived)} received
          </Text>
        </Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          • Next month focus:{' '}
          <Text style={{ fontWeight: '800', color: colors.text }}>
            {cf.savingsRate < 20
              ? 'Trim your top spending category by 10–15% to raise your savings rate.'
              : 'Great discipline! Move surplus cash into a goal or fixed-income investment.'}
          </Text>
        </Text>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          label="Export PDF"
          variant="secondary"
          icon="download-outline"
          style={{ flex: 1 }}
          onPress={async () => {
            try {
              await exportPdfReport({ settings, accounts, categories, transactions, budgets, investments, debts });
            } catch (e) {
              Alert.alert('Export failed', String(e));
            }
          }}
        />
        <Button label="Done" style={{ flex: 1 }} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
