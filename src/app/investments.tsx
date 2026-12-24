import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  InputField,
  PageHeader,
  Screen,
  SheetModal,
} from '../components/UI';
import { DonutChart } from '../components/Charts';
import { DatePickerField } from '../components/DatePickerField';
import { BRAND, CHART_PALETTE } from '../theme/colors';
import { InvestmentHolding, InvestmentType } from '../types/finance';
import { convertCurrency, daysUntil, formatDateShort, formatPercent, todayISO } from '../utils/format';
import { makeId } from '../utils/id';

const TYPE_LABELS: Record<InvestmentType, string> = {
  stocks: 'Stocks',
  treasury_bills: 'Treasury Bills',
  mutual_funds: 'Mutual Funds',
  crypto: 'Crypto',
  business: 'Business',
  land: 'Land',
};

const TYPE_TO_CAT: Record<InvestmentType, string> = {
  treasury_bills: 'cat_inv_tbill',
  stocks: 'cat_inv_stocks',
  mutual_funds: 'cat_inv_mutual',
  crypto: 'cat_inv_crypto',
  business: 'cat_inv_business',
  land: 'cat_inv_land',
};

export default function InvestmentsScreen() {
  const {
    colors,
    settings,
    accounts,
    categories,
    investments,
    formatAmt,
    saveInvestment,
    topUpInvestment,
    saveTemplate,
    logInvestmentIncome,
    removeInvestment,
  } = useApp();

  const [filterType, setFilterType] = useState<'all' | InvestmentType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InvestmentHolding | null>(null);

  // Top-up / transfer-to-investment modal
  const [topUpTarget, setTopUpTarget] = useState<InvestmentHolding | null>(null);
  const [topUpAmt, setTopUpAmt] = useState('');
  const [topUpAccId, setTopUpAccId] = useState(accounts[0]?.id ?? '');
  const [topUpCatId, setTopUpCatId] = useState('');
  const [topUpNote, setTopUpNote] = useState('');
  const [topUpSaveTpl, setTopUpSaveTpl] = useState(false);

  // Dividend / interest modal
  const [incomeTarget, setIncomeTarget] = useState<InvestmentHolding | null>(null);
  const [incomeAmt, setIncomeAmt] = useState('');
  const [incomeKind, setIncomeKind] = useState<'Dividend' | 'Interest'>('Interest');

  // Add/Edit holding form fields
  const [name, setName] = useState('');
  const [type, setType] = useState<InvestmentType>('stocks');
  const [symbol, setSymbol] = useState('');
  const [invested, setInvested] = useState('');
  const [currentVal, setCurrentVal] = useState('');
  const [fundingAccountId, setFundingAccountId] = useState<string>(accounts[0]?.id ?? 'none');
  const [rate, setRate] = useState('');
  const [maturity, setMaturity] = useState('');
  const [notes, setNotes] = useState('');

  const investmentCategories = useMemo(
    () => categories.filter((c) => c.type === 'investment'),
    [categories]
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setType('stocks');
    setSymbol('');
    setInvested('');
    setCurrentVal('');
    setFundingAccountId(accounts[0]?.id ?? 'none');
    setRate('');
    setMaturity('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (inv: InvestmentHolding) => {
    setEditing(inv);
    setName(inv.name);
    setType(inv.type);
    setSymbol(inv.symbol ?? '');
    setInvested(String(inv.amountInvested));
    setCurrentVal(String(inv.currentValue));
    setFundingAccountId('none');
    setRate(inv.interestRate ? String(inv.interestRate) : '');
    setMaturity(inv.maturityDate ?? '');
    setNotes(inv.notes ?? '');
    setModalOpen(true);
  };

  const openTopUp = (inv: InvestmentHolding) => {
    setTopUpTarget(inv);
    setTopUpAmt('');
    setTopUpAccId(accounts[0]?.id ?? '');
    setTopUpCatId(TYPE_TO_CAT[inv.type] ?? investmentCategories[0]?.id ?? '');
    setTopUpNote('');
    setTopUpSaveTpl(false);
  };

  const handleSave = async () => {
    const cost = parseFloat(invested);
    const val = currentVal.trim() === '' ? cost : parseFloat(currentVal);
    if (!name.trim() || isNaN(cost) || isNaN(val)) {
      Alert.alert('Missing fields', 'Enter name, invested amount, and current value.');
      return;
    }
    const chosenFundAcc =
      !editing && fundingAccountId !== 'none' && fundingAccountId ? fundingAccountId : null;
    await saveInvestment(
      {
        id: editing?.id ?? makeId('inv'),
        name: name.trim(),
        type,
        symbol: symbol.trim() || null,
        amountInvested: cost,
        currentValue: val,
        currency: editing?.currency ?? settings.baseCurrency,
        interestRate: rate ? parseFloat(rate) : null,
        maturityDate: maturity.trim() || null,
        purchaseDate: editing?.purchaseDate ?? todayISO(),
        notes: notes.trim() || null,
      },
      chosenFundAcc
    );
    setModalOpen(false);
    if (chosenFundAcc && cost > 0) {
      const accName = accounts.find((a) => a.id === chosenFundAcc)?.name ?? 'Account';
      Alert.alert('Investment Funded', `${formatAmt(cost)} deducted from "${accName}" and added to ${name.trim()}.`);
    }
  };

  const handleTopUp = async () => {
    const amt = parseFloat(topUpAmt);
    const chosenAcc = topUpAccId || accounts[0]?.id;
    if (!topUpTarget || !amt || amt <= 0 || !chosenAcc) {
      Alert.alert('Invalid transfer', 'Choose an account and enter a positive amount.');
      return;
    }
    await topUpInvestment(topUpTarget, amt, chosenAcc, topUpNote, topUpCatId || null);

    if (topUpSaveTpl) {
      await saveTemplate({
        id: makeId('tpl'),
        title: `Invest → ${topUpTarget.symbol || topUpTarget.name}`,
        type: 'investment',
        amount: amt,
        accountId: chosenAcc,
        investmentId: topUpTarget.id,
        categoryId: topUpCatId || TYPE_TO_CAT[topUpTarget.type] || null,
        note: topUpNote.trim() || `Added funds to ${topUpTarget.name}`,
        tags: ['investment', topUpTarget.type],
        icon: 'trending-up-outline',
        useCount: 1,
      });
    }

    const accName = accounts.find((a) => a.id === chosenAcc)?.name ?? 'Account';
    setTopUpTarget(null);
    Alert.alert(
      'Invested!',
      `${formatAmt(amt)} transferred from "${accName}" into "${topUpTarget.name}"${topUpSaveTpl ? ' and saved as a 1-tap template on Home.' : '.'}`
    );
  };

  const handleLogIncome = async () => {
    const amt = parseFloat(incomeAmt);
    if (!incomeTarget || !amt || amt <= 0 || !accounts[0]) return;
    await logInvestmentIncome(incomeTarget, amt, accounts[0].id, incomeKind);
    setIncomeAmt('');
    setIncomeTarget(null);
    Alert.alert('Logged as Income', `${incomeKind} of ${formatAmt(amt)} added to ${accounts[0].name}.`);
  };

  const summary = useMemo(() => {
    let cost = 0;
    let value = 0;
    const byType = new Map<InvestmentType, number>();
    for (const i of investments) {
      const c = convertCurrency(i.amountInvested, i.currency, settings.baseCurrency, settings.currencyRates);
      const v = convertCurrency(i.currentValue, i.currency, settings.baseCurrency, settings.currencyRates);
      cost += c;
      value += v;
      byType.set(i.type, (byType.get(i.type) ?? 0) + v);
    }
    const gain = value - cost;
    const roi = cost > 0 ? (gain / cost) * 100 : 0;
    const slices = Array.from(byType.entries()).map(([k, v], idx) => ({
      label: TYPE_LABELS[k],
      value: v,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));
    return { cost, value, gain, roi, slices };
  }, [investments, settings.baseCurrency, settings.currencyRates]);

  const visibleHoldings = useMemo(
    () => (filterType === 'all' ? investments : investments.filter((i) => i.type === filterType)),
    [investments, filterType]
  );

  return (
    <Screen>
      <PageHeader
        title="Investments"
        subtitle="Portfolio allocation & funding"
        onBack={() => router.back()}
        right={<Button label="Add" small icon="add" onPress={openAdd} />}
      />

      {/* Hero Summary */}
      <Card dark style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.72)', letterSpacing: 1 }}>
          TOTAL PORTFOLIO VALUE
        </Text>
        <Text style={{ fontSize: 30, fontWeight: '800', color: BRAND.cream, marginTop: 4 }}>
          {formatAmt(summary.value)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
          <View>
            <Text style={{ fontSize: 11, color: 'rgba(248,231,201,0.7)' }}>Invested</Text>
            <Text style={{ fontSize: 15, fontWeight: '700', color: BRAND.cream }}>{formatAmt(summary.cost)}</Text>
          </View>
          <View>
            <Text style={{ fontSize: 11, color: 'rgba(248,231,201,0.7)' }}>Profit / Loss</Text>
            <Text style={{ fontSize: 15, fontWeight: '800', color: summary.gain >= 0 ? '#6EE7B7' : '#FCA5A5' }}>
              {formatAmt(summary.gain, undefined, { signed: true })} ({formatPercent(summary.roi)})
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <TouchableOpacity
            onPress={() => router.push('/quick-add?type=investment')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: BRAND.cream,
              paddingVertical: 8,
              paddingHorizontal: 13,
              borderRadius: 999,
            }}
          >
            <Ionicons name="swap-horizontal" size={15} color={BRAND.emerald} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: BRAND.emerald }}>Transfer to Investment</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Allocation Chart */}
      {summary.slices.length > 0 ? (
        <Card style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <DonutChart
            data={summary.slices}
            size={140}
            strokeWidth={22}
            centerTitle="Holdings"
            centerValue={String(investments.length)}
          />
          <View style={{ flex: 1, gap: 6 }}>
            {summary.slices.map((s) => {
              const pct = summary.value > 0 ? (s.value / summary.value) * 100 : 0;
              return (
                <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
                  <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontWeight: '600', color: colors.text }}>
                    {s.label}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary }}>
                    {pct.toFixed(0)}%
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      {/* Type filter */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Chip label="All" active={filterType === 'all'} onPress={() => setFilterType('all')} />
        {(Object.keys(TYPE_LABELS) as InvestmentType[]).map((k) => (
          <Chip key={k} label={TYPE_LABELS[k]} active={filterType === k} onPress={() => setFilterType(k)} />
        ))}
      </View>

      {visibleHoldings.length === 0 ? (
        <EmptyState
          icon="trending-up-outline"
          title="No holdings in this view"
          subtitle="Add stocks, treasury bills, mutual funds, crypto, business, or land."
          actionLabel="Add Holding"
          onAction={openAdd}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {visibleHoldings.map((inv) => {
            const pl = inv.currentValue - inv.amountInvested;
            const roi = inv.amountInvested > 0 ? (pl / inv.amountInvested) * 100 : 0;
            const matDays = inv.maturityDate ? daysUntil(inv.maturityDate) : null;
            return (
              <Card key={inv.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{inv.name}</Text>
                      <Badge label={TYPE_LABELS[inv.type]} tone="investment" />
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 3 }}>
                      Invested {formatAmt(inv.amountInvested, inv.currency)}
                      {inv.interestRate ? ` · ${inv.interestRate}% APY` : ''}
                    </Text>
                    {inv.maturityDate ? (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: matDays !== null && matDays <= 30 ? colors.warning : colors.info, marginTop: 2 }}>
                        Matures {formatDateShort(inv.maturityDate)} ({matDays !== null && matDays >= 0 ? `${matDays}d left` : 'matured'})
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                      {formatAmt(inv.currentValue, inv.currency)}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: pl >= 0 ? colors.income : colors.expense, marginTop: 2 }}>
                      {formatAmt(pl, inv.currency, { signed: true })} ({formatPercent(roi)})
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <Button
                    label="Invest / Top Up"
                    small
                    icon="add-circle-outline"
                    style={{ flex: 1 }}
                    onPress={() => openTopUp(inv)}
                  />
                  <Button
                    label="Dividend/Int."
                    small
                    variant="secondary"
                    icon="cash-outline"
                    onPress={() => {
                      setIncomeTarget(inv);
                      setIncomeKind(inv.type === 'treasury_bills' || inv.type === 'mutual_funds' ? 'Interest' : 'Dividend');
                    }}
                  />
                  <Button label="Edit" small variant="secondary" onPress={() => openEdit(inv)} />
                  <TouchableOpacity onPress={() => removeInvestment(inv.id)} style={{ justifyContent: 'center', paddingHorizontal: 4 }}>
                    <Ionicons name="trash-outline" size={18} color={colors.expense} />
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Add/Edit Investment Modal */}
      <SheetModal visible={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Holding' : 'New Investment Holding'}>
        <InputField label="Name" value={name} onChangeText={setName} placeholder="e.g. 182-Day Treasury Bill" />
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>ASSET TYPE</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(Object.keys(TYPE_LABELS) as InvestmentType[]).map((k) => (
            <Chip key={k} label={TYPE_LABELS[k]} active={type === k} onPress={() => setType(k)} />
          ))}
        </View>

        {!editing ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
              FUNDING ACCOUNT (WHICH ACCOUNT MONEY?)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
              <Chip
                label="Don't deduct (already owned)"
                active={fundingAccountId === 'none'}
                onPress={() => setFundingAccountId('none')}
              />
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={`${a.name} (${formatAmt(a.balance, a.currency, { compact: true })})`}
                  active={fundingAccountId === a.id}
                  onPress={() => setFundingAccountId(a.id)}
                />
              ))}
            </ScrollView>
          </>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <InputField containerStyle={{ flex: 1 }} label="Amount Invested" value={invested} onChangeText={setInvested} keyboardType="decimal-pad" />
          <InputField containerStyle={{ flex: 1 }} label="Current Value" value={currentVal} onChangeText={setCurrentVal} keyboardType="decimal-pad" placeholder="Same as invested" />
        </View>
        <InputField label="Interest Rate % (opt.)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="16.5" />
        <DatePickerField label="Maturity Date (opt.)" value={maturity} onChange={setMaturity} placeholder="No maturity date" allowClear />
        <InputField label="Symbol / Ref (opt.)" value={symbol} onChangeText={setSymbol} placeholder="e.g. VT, TB-182" />
        <InputField label="Notes" value={notes} onChangeText={setNotes} placeholder="Broker, rollover, title ref..." />
        <Button label={editing ? 'Update Holding' : 'Save & Fund Holding'} onPress={handleSave} />
      </SheetModal>

      {/* Top Up / Transfer to Investment Modal */}
      <SheetModal
        visible={Boolean(topUpTarget)}
        onClose={() => setTopUpTarget(null)}
        title={`Invest in ${topUpTarget?.name ?? ''}`}
      >
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
          FROM ACCOUNT
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
          {accounts.map((a) => (
            <Chip
              key={a.id}
              label={`${a.name} (${formatAmt(a.balance, a.currency, { compact: true })})`}
              active={(topUpAccId || accounts[0]?.id) === a.id}
              onPress={() => setTopUpAccId(a.id)}
            />
          ))}
        </ScrollView>

        <InputField label="Amount to Transfer" value={topUpAmt} onChangeText={setTopUpAmt} keyboardType="decimal-pad" placeholder="500" />

        {investmentCategories.length > 0 ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
              INVESTMENT CATEGORY
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {investmentCategories.map((c) => (
                <Chip key={c.id} label={c.name} active={topUpCatId === c.id} onPress={() => setTopUpCatId(c.id)} />
              ))}
            </View>
          </>
        ) : null}

        <InputField label="Note (optional)" value={topUpNote} onChangeText={setTopUpNote} placeholder="e.g. Monthly auto-invest" />

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Save as 1-tap quick template</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              Tap once on Home later to send this exact amount here
            </Text>
          </View>
          <Switch value={topUpSaveTpl} onValueChange={setTopUpSaveTpl} trackColor={{ true: BRAND.emeraldLight }} />
        </View>

        <Button label="Send to Investment" icon="trending-up" onPress={handleTopUp} />
      </SheetModal>

      {/* Log Dividend / Interest Modal */}
      <SheetModal visible={Boolean(incomeTarget)} onClose={() => setIncomeTarget(null)} title={`Log ${incomeKind} Income`}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="Interest" active={incomeKind === 'Interest'} onPress={() => setIncomeKind('Interest')} />
          <Chip label="Dividend" active={incomeKind === 'Dividend'} onPress={() => setIncomeKind('Dividend')} />
        </View>
        <InputField label="Amount Received" value={incomeAmt} onChangeText={setIncomeAmt} keyboardType="decimal-pad" placeholder="125" />
        <Button label="Log as Income Transaction" onPress={handleLogIncome} />
      </SheetModal>
    </Screen>
  );
}
