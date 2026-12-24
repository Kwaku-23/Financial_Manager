import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../context/AppContext';
import { Badge, Card, ProgressBar, Screen, SectionHeader } from '../../components/UI';
import { TransactionRow } from '../../components/TransactionRow';
import { BRAND } from '../../theme/colors';
import {
  computeFinancialHealthScore,
  generateInsights,
  getMonthCashflow,
  getNetWorth,
  getSpendingByCategory,
} from '../../utils/analytics';
import { daysUntil, formatDateShort, formatMonthLabel, monthKey, todayISO } from '../../utils/format';

export default function DashboardScreen() {
  const {
    colors,
    settings,
    accounts,
    categories,
    transactions,
    templates,
    budgets,
    goals,
    recurringRules,
    debts,
    investments,
    occasions,
    formatAmt,
    toggleHideBalances,
    addTransaction,
    bumpTemplateUse,
  } = useApp();

  const curMonth = monthKey();
  const visibleWidgets = settings.dashboardWidgets;

  const nw = useMemo(
    () => getNetWorth(accounts, investments, debts, settings.baseCurrency, settings.currencyRates),
    [accounts, investments, debts, settings.baseCurrency, settings.currencyRates]
  );

  const cf = useMemo(
    () => getMonthCashflow(transactions, accounts, curMonth, settings.baseCurrency, settings.currencyRates),
    [transactions, accounts, curMonth, settings.baseCurrency, settings.currencyRates]
  );

  const catSpend = useMemo(
    () =>
      getSpendingByCategory(transactions, categories, settings.baseCurrency, settings.currencyRates, {
        month: curMonth,
      }),
    [transactions, categories, settings.baseCurrency, settings.currencyRates, curMonth]
  );

  const budgetAlerts = useMemo(() => {
    const spendMap = new Map(catSpend.map((c) => [c.categoryId, c.amount]));
    return budgets
      .filter((b) => b.month === curMonth && b.limitAmount > 0)
      .map((b) => {
        const spent = spendMap.get(b.categoryId) ?? 0;
        const pct = spent / b.limitAmount;
        const cat = categories.find((c) => c.id === b.categoryId);
        return { budget: b, spent, pct, catName: cat?.name ?? 'Category', color: cat?.color ?? colors.emerald };
      })
      .filter((x) => x.pct >= x.budget.alertThreshold)
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, catSpend, categories, colors.emerald, curMonth]);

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

  const upcomingItems = useMemo(() => {
    const bills = recurringRules
      .filter((r) => r.active && r.isBill)
      .map((r) => ({
        id: `bill_${r.id}`,
        title: r.title,
        subtitle: `Bill · ${formatAmt(r.amount)}`,
        date: r.nextDueDate,
        days: daysUntil(r.nextDueDate),
        icon: 'document-text-outline' as const,
        route: '/(tabs)/plan',
      }));
    const occs = occasions.map((o) => ({
      id: `occ_${o.id}`,
      title: o.title,
      subtitle: `${o.personName} · ${o.occasionType}`,
      date: o.date,
      days: daysUntil(o.date),
      icon: 'gift-outline' as const,
      route: '/(tabs)/gifts',
    }));
    return [...bills, ...occs]
      .filter((i) => i.days >= -3 && i.days <= 45)
      .sort((a, b) => a.days - b.days)
      .slice(0, 4);
  }, [recurringRules, occasions, formatAmt]);

  const recentTx = useMemo(
    () => transactions.filter((t) => !t.isDeleted).slice(0, 5),
    [transactions]
  );

  const handleQuickTemplate = async (tplId: string) => {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const accCur = accounts.find((a) => a.id === tpl.accountId)?.currency ?? settings.baseCurrency;
    await addTransaction({
      type: tpl.type,
      amount: tpl.amount,
      currency: accCur,
      accountId: tpl.accountId,
      toAccountId: tpl.toAccountId ?? null,
      investmentId: tpl.investmentId ?? null,
      categoryId: tpl.categoryId ?? null,
      date: todayISO(),
      note: tpl.note || tpl.title,
      tags: tpl.tags,
      personName: tpl.personName ?? null,
      occasion: tpl.occasion ?? null,
    });
    await bumpTemplateUse(tpl.id);
  };

  const renderWidget = (key: string) => {
    switch (key) {
      case 'net_worth':
        return (
          <LinearGradient
            key={key}
            colors={[BRAND.emerald, BRAND.emeraldDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={styles.heroLabel}>TOTAL NET WORTH</Text>
                <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatAmt(nw.netWorth)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={toggleHideBalances}
                style={styles.eyeBtn}
                hitSlop={10}
              >
                <Ionicons
                  name={settings.hideBalances ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={BRAND.cream}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.heroStatsRow}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Cash</Text>
                <Text style={styles.heroStatVal}>{formatAmt(nw.cashTotal, undefined, { compact: true })}</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Invested</Text>
                <Text style={styles.heroStatVal}>{formatAmt(nw.investTotal, undefined, { compact: true })}</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Debts</Text>
                <Text style={[styles.heroStatVal, { color: '#FDE68A' }]}>
                  {formatAmt(nw.debtOwed, undefined, { compact: true })}
                </Text>
              </View>
            </View>

            <View style={styles.heroActions}>
              <TouchableOpacity style={styles.heroPill} onPress={() => router.push('/quick-add')}>
                <Ionicons name="add-circle" size={16} color={BRAND.emerald} />
                <Text style={styles.heroPillText}>Quick Add</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.heroPill, styles.heroPillOutline]}
                onPress={() => router.push('/quick-add?type=transfer')}
              >
                <Ionicons name="swap-horizontal" size={16} color={BRAND.cream} />
                <Text style={[styles.heroPillText, { color: BRAND.cream }]}>Transfer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.heroPill, styles.heroPillOutline]}
                onPress={() => router.push('/insights')}
              >
                <Ionicons name="analytics" size={16} color={BRAND.cream} />
                <Text style={[styles.heroPillText, { color: BRAND.cream }]}>Reports</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        );

      case 'cashflow':
        return (
          <View key={key} style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            <Card style={{ flex: 1, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: colors.incomeBg, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="arrow-down" size={14} color={colors.income} />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>Income</Text>
              </View>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.income, marginTop: 8 }} numberOfLines={1} adjustsFontSizeToFit>
                {formatAmt(cf.income)}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{formatMonthLabel(curMonth)}</Text>
            </Card>
            <Card style={{ flex: 1, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: colors.expenseBg, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="arrow-up" size={14} color={colors.expense} />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>Expenses</Text>
              </View>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.expense, marginTop: 8 }} numberOfLines={1} adjustsFontSizeToFit>
                {formatAmt(cf.expenses)}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                Savings rate {Math.round(cf.savingsRate)}%
              </Text>
            </Card>
          </View>
        );

      case 'quick_templates':
        if (templates.length === 0) return null;
        return (
          <View key={key}>
            <SectionHeader title="1-Tap Quick Add" subtitle="Saved templates — log in under 2 seconds" actionLabel="Custom" onAction={() => router.push('/quick-add')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {templates.map((tpl) => (
                <TouchableOpacity
                  key={tpl.id}
                  activeOpacity={0.8}
                  onPress={() => handleQuickTemplate(tpl.id)}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 16,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Ionicons
                    name={(tpl.icon as keyof typeof Ionicons.glyphMap) || (tpl.type === 'investment' ? 'trending-up-outline' : 'flash-outline')}
                    size={16}
                    color={tpl.type === 'investment' ? colors.investment : colors.isDark ? colors.cream : colors.emerald}
                  />
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{tpl.title}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>{formatAmt(tpl.amount)}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        );

      case 'accounts':
        return (
          <View key={key}>
            <SectionHeader title="Accounts & Wallets" actionLabel={accounts.length > 0 ? 'Manage' : 'Add First'} onAction={() => router.push('/accounts')} />
            {accounts.length === 0 ? (
              <Card onPress={() => router.push('/accounts')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add-circle-outline" size={22} color={colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Add your first account</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>Cash, bank, mobile money, or savings</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Card>
            ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {accounts.map((acc) => (
                <TouchableOpacity
                  key={acc.id}
                  activeOpacity={0.85}
                  onPress={() => router.push('/accounts')}
                  style={{
                    width: 152,
                    backgroundColor: colors.surface,
                    borderRadius: 18,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: colors.surfaceAlt,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name={(acc.icon as keyof typeof Ionicons.glyphMap) || 'wallet-outline'}
                        size={17}
                        color={colors.isDark ? colors.cream : acc.color}
                      />
                    </View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                      {acc.currency}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 12 }}>
                    {acc.name}
                  </Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 2 }}>
                    {formatAmt(acc.balance, acc.currency)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            )}
          </View>
        );

      case 'health_score':
        return (
          <Card key={key} onPress={() => router.push('/insights')} style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View
              style={{
                width: 54,
                height: 54,
                borderRadius: 27,
                backgroundColor: BRAND.emerald,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 3,
                borderColor: health.score >= 70 ? '#34D399' : '#F59E0B',
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: '800', color: BRAND.cream }}>{health.score}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>Financial Health</Text>
                <Badge label={health.label} tone={health.score >= 70 ? 'income' : 'warning'} />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 3 }}>
                Savings rate {Math.round(cf.savingsRate)}% · {investments.length} investments · Tap for breakdown
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        );

      case 'budget_alerts':
        if (budgetAlerts.length === 0) return null;
        return (
          <View key={key}>
            <SectionHeader title="Budget Alerts" actionLabel="Budgets" onAction={() => router.push('/(tabs)/plan')} />
            <Card style={{ gap: 12 }}>
              {budgetAlerts.slice(0, 3).map((item) => (
                <View key={item.budget.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{item.catName}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: item.pct > 1 ? colors.expense : colors.warning }}>
                      {formatAmt(item.spent)} / {formatAmt(item.budget.limitAmount)}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={item.pct}
                    color={item.pct > 1 ? colors.expense : colors.warning}
                  />
                </View>
              ))}
            </Card>
          </View>
        );

      case 'upcoming':
        if (upcomingItems.length === 0) return null;
        return (
          <View key={key}>
            <SectionHeader title="Upcoming Bills & Occasions" />
            <Card style={{ paddingVertical: 8 }}>
              {upcomingItems.map((it, idx) => (
                <TouchableOpacity
                  key={it.id}
                  onPress={() => router.push(it.route as never)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: idx < upcomingItems.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: it.icon === 'gift-outline' ? colors.giftBg : colors.warningBg, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={it.icon} size={18} color={it.icon === 'gift-outline' ? colors.gift : colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{it.title}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{it.subtitle}</Text>
                  </View>
                  <Badge
                    label={it.days <= 0 ? 'Due!' : it.days === 1 ? 'Tomorrow' : `${it.days}d`}
                    tone={it.days <= 3 ? 'expense' : 'info'}
                  />
                </TouchableOpacity>
              ))}
            </Card>
          </View>
        );

      case 'insights':
        if (insights.length === 0) return null;
        return (
          <View key={key}>
            <SectionHeader title="Personal Insights" actionLabel="See All" onAction={() => router.push('/insights')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {insights.map((ins) => (
                <Card key={ins.id} style={{ width: 255, padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Ionicons
                      name={ins.icon as keyof typeof Ionicons.glyphMap}
                      size={18}
                      color={ins.tone === 'positive' ? colors.income : ins.tone === 'warning' ? colors.warning : colors.info}
                    />
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: colors.text, flex: 1 }}>
                      {ins.title}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17 }}>{ins.body}</Text>
                </Card>
              ))}
            </ScrollView>
          </View>
        );

      case 'money_checkin':
        return (
          <Card
            key={key}
            dark
            onPress={() => router.push('/checkin')}
            style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.72)', letterSpacing: 0.8 }}>
                MONTHLY MONEY CHECK-IN
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: BRAND.cream, marginTop: 4 }}>
                Your {formatMonthLabel(curMonth).split(' ')[0]} Snapshot
              </Text>
              <Text style={{ fontSize: 12, color: 'rgba(248,231,201,0.8)', marginTop: 2 }}>
                Net {formatAmt(cf.net, undefined, { signed: true })} · Gifts {formatAmt(cf.giftsGiven)} given
              </Text>
            </View>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: BRAND.cream, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="sparkles" size={20} color={BRAND.emerald} />
            </View>
          </Card>
        );

      case 'recent_tx':
        return (
          <View key={key}>
            <SectionHeader title="Recent Activity" actionLabel="View All" onAction={() => router.push('/(tabs)/transactions')} />
            <Card style={{ paddingVertical: 6 }}>
              {recentTx.length === 0 ? (
                <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 18 }}>
                  No transactions yet. Tap + to add one.
                </Text>
              ) : (
                recentTx.map((tx, idx) => (
                  <View
                    key={tx.id}
                    style={{
                      borderBottomWidth: idx < recentTx.length - 1 ? 1 : 0,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <TransactionRow tx={tx} onPress={() => router.push(`/transaction/${tx.id}` as never)} />
                  </View>
                ))
              )}
            </Card>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <Screen>
      {/* Top Greeting Bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image
            source={require('../../../assets/icon.png')}
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              borderWidth: colors.isDark ? 1 : 0,
              borderColor: BRAND.cream,
            }}
          />
          <View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.4 }}>The Accountant</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
              {formatDateShort(todayISO())} · {settings.baseCurrency}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={() => router.push('/settings')}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="options-outline" size={19} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/investments')}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="trending-up-outline" size={19} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {visibleWidgets.map((k) => renderWidget(k))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 24,
    padding: 20,
    shadowColor: '#04271E',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(248,231,201,0.75)',
    letterSpacing: 1.1,
  },
  heroValue: {
    fontSize: 33,
    fontWeight: '800',
    color: BRAND.cream,
    marginTop: 4,
    letterSpacing: -0.8,
  },
  eyeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(248,231,201,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatsRow: {
    flexDirection: 'row',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(248,231,201,0.16)',
    alignItems: 'center',
  },
  heroStat: { flex: 1 },
  heroStatLabel: { fontSize: 11, color: 'rgba(248,231,201,0.7)', fontWeight: '600' },
  heroStatVal: { fontSize: 15, color: BRAND.cream, fontWeight: '800', marginTop: 2 },
  heroDivider: { width: 1, height: 26, backgroundColor: 'rgba(248,231,201,0.16)', marginHorizontal: 10 },
  heroActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BRAND.cream,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 999,
  },
  heroPillOutline: {
    backgroundColor: 'rgba(248,231,201,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248,231,201,0.28)',
  },
  heroPillText: { fontSize: 12, fontWeight: '800', color: BRAND.emerald },
});
