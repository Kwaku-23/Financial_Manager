import React, { useMemo, useState } from 'react';
import { Alert, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  InputField,
  PageHeader,
  ProgressBar,
  Screen,
  SheetModal,
} from '../../components/UI';
import { RecurringFrequency } from '../../types/finance';
import { DatePickerField } from '../../components/DatePickerField';
import { getSpendingByCategory } from '../../utils/analytics';
import { daysUntil, formatDateShort, formatMonthLabel, monthKey, shiftDateISO } from '../../utils/format';
import { makeId } from '../../utils/id';

type PlanTab = 'budgets' | 'goals' | 'recurring' | 'debts';

export default function PlanScreen() {
  const {
    colors,
    settings,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    goalContributions,
    recurringRules,
    debts,
    debtRepayments,
    formatAmt,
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
  } = useApp();

  const [tab, setTab] = useState<PlanTab>('budgets');
  const curMonth = monthKey();

  // Modals
  const [budgetModal, setBudgetModal] = useState(false);
  const [bCatId, setBCatId] = useState(categories.find((c) => c.type === 'expense')?.id ?? '');
  const [bLimit, setBLimit] = useState('');

  const [goalModal, setGoalModal] = useState(false);
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('0');
  const [gDeadline, setGDeadline] = useState(shiftDateISO(180));
  const [contribGoalId, setContribGoalId] = useState<string | null>(null);
  const [contribAmt, setContribAmt] = useState('');

  const [recModal, setRecModal] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rType, setRType] = useState<'expense' | 'income'>('expense');
  const [rAmount, setRAmount] = useState('');
  const [rFreq, setRFreq] = useState<RecurringFrequency>('monthly');
  const [rNextDue, setRNextDue] = useState(shiftDateISO(7));
  const [rIsBill, setRIsBill] = useState(true);
  const [rAutoLog, setRAutoLog] = useState(true);

  const [debtModal, setDebtModal] = useState(false);
  const [dPerson, setDPerson] = useState('');
  const [dDir, setDDir] = useState<'owe' | 'owed_to_me'>('owe');
  const [dAmount, setDAmount] = useState('');
  const [dDue, setDDue] = useState(shiftDateISO(30));
  const [dNote, setDNote] = useState('');
  const [repayDebtId, setRepayDebtId] = useState<string | null>(null);
  const [repayAmt, setRepayAmt] = useState('');

  const spendByCat = useMemo(
    () =>
      getSpendingByCategory(transactions, categories, settings.baseCurrency, settings.currencyRates, {
        month: curMonth,
      }),
    [transactions, categories, settings.baseCurrency, settings.currencyRates, curMonth]
  );
  const spendMap = useMemo(() => new Map(spendByCat.map((s) => [s.categoryId, s.amount])), [spendByCat]);
  const monthBudgets = useMemo(() => budgets.filter((b) => b.month === curMonth), [budgets, curMonth]);
  const expenseCats = useMemo(() => categories.filter((c) => c.type === 'expense'), [categories]);

  const handleSaveBudget = async () => {
    const limit = parseFloat(bLimit);
    const chosenCat = bCatId || expenseCats[0]?.id || '';
    if (!chosenCat || !limit || limit <= 0) {
      Alert.alert('Invalid budget', 'Choose a category and enter a positive monthly limit.');
      return;
    }
    const existing = monthBudgets.find((b) => b.categoryId === chosenCat);
    await saveBudget({
      id: existing?.id ?? makeId('bud'),
      categoryId: chosenCat,
      month: curMonth,
      limitAmount: limit,
      alertThreshold: 0.8,
    });
    setBLimit('');
    setBudgetModal(false);
  };

  const handleSaveGoal = async () => {
    const target = parseFloat(gTarget);
    if (!gName.trim() || !target || target <= 0) {
      Alert.alert('Invalid goal', 'Enter a goal name and positive target.');
      return;
    }
    await saveGoal({
      id: makeId('goal'),
      name: gName.trim(),
      targetAmount: target,
      currentAmount: parseFloat(gCurrent) || 0,
      deadline: gDeadline.trim() || shiftDateISO(180),
      accountId: accounts.find((a) => a.type === 'savings')?.id ?? accounts[0]?.id ?? null,
      icon: 'flag-outline',
      color: colors.emerald,
    });
    setGName('');
    setGTarget('');
    setGCurrent('0');
    setGoalModal(false);
  };

  const handleContribute = async () => {
    const amt = parseFloat(contribAmt);
    if (!contribGoalId || !amt || amt <= 0) return;
    await contributeToGoal(contribGoalId, amt, accounts[0]?.id, 'Manual contribution');
    setContribAmt('');
    setContribGoalId(null);
  };

  const handleSaveRecurring = async () => {
    const amt = parseFloat(rAmount);
    if (!rTitle.trim() || !amt || amt <= 0 || !accounts[0]) {
      Alert.alert('Invalid rule', 'Fill in title, amount, and ensure an account exists.');
      return;
    }
    await saveRecurring({
      id: makeId('rec'),
      title: rTitle.trim(),
      type: rType,
      amount: amt,
      accountId: accounts[0].id,
      categoryId: rType === 'income' ? 'cat_salary' : 'cat_utilities',
      frequency: rFreq,
      nextDueDate: rNextDue.trim() || shiftDateISO(7),
      isBill: rType === 'expense' ? rIsBill : false,
      autoLog: rAutoLog,
      remindDaysBefore: 2,
      active: true,
    });
    setRTitle('');
    setRAmount('');
    setRecModal(false);
  };

  const handleSaveDebt = async () => {
    const amt = parseFloat(dAmount);
    if (!dPerson.trim() || !amt || amt <= 0) {
      Alert.alert('Invalid entry', 'Enter person/lender name and amount.');
      return;
    }
    await saveDebt({
      id: makeId('debt'),
      personName: dPerson.trim(),
      direction: dDir,
      principalAmount: amt,
      remainingAmount: amt,
      dueDate: dDue.trim() || shiftDateISO(30),
      accountId: accounts[0]?.id ?? null,
      note: dNote.trim() || null,
      status: 'active',
    });
    setDPerson('');
    setDAmount('');
    setDNote('');
    setDebtModal(false);
  };

  const handleRepay = async () => {
    const amt = parseFloat(repayAmt);
    if (!repayDebtId || !amt || amt <= 0) return;
    await recordDebtRepayment(repayDebtId, amt, accounts[0]?.id);
    setRepayAmt('');
    setRepayDebtId(null);
  };

  return (
    <Screen>
      <PageHeader title="Planning" subtitle={`${formatMonthLabel(curMonth)} budgets, goals & bills`} />

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <Chip label="Budgets" active={tab === 'budgets'} onPress={() => setTab('budgets')} />
        <Chip label="Goals" active={tab === 'goals'} onPress={() => setTab('goals')} />
        <Chip label="Bills & Auto" active={tab === 'recurring'} onPress={() => setTab('recurring')} />
        <Chip label="Debts & Loans" active={tab === 'debts'} onPress={() => setTab('debts')} />
      </View>

      {tab === 'budgets' && (
        <View style={{ gap: 10 }}>
          <Button label="Set Category Budget" icon="add-circle-outline" onPress={() => setBudgetModal(true)} />
          {monthBudgets.length === 0 ? (
            <EmptyState icon="pie-chart-outline" title="No budgets yet" subtitle="Set monthly limits per category to receive overspend alerts." />
          ) : (
            monthBudgets.map((b) => {
              const cat = categories.find((c) => c.id === b.categoryId);
              const spent = spendMap.get(b.categoryId) ?? 0;
              const pct = b.limitAmount > 0 ? spent / b.limitAmount : 0;
              const status = pct > 1 ? 'over' : pct >= b.alertThreshold ? 'warn' : 'ok';
              return (
                <Card key={b.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name={(cat?.icon as keyof typeof Ionicons.glyphMap) || 'pricetag-outline'} size={18} color={colors.text} />
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{cat?.name ?? 'Category'}</Text>
                      {status === 'over' ? <Badge label="Overspent" tone="expense" /> : status === 'warn' ? <Badge label="Near Limit" tone="warning" /> : null}
                    </View>
                    <TouchableOpacity onPress={() => removeBudget(b.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                  <ProgressBar
                    progress={pct}
                    height={10}
                    color={status === 'over' ? colors.expense : status === 'warn' ? colors.warning : colors.income}
                  />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: status === 'over' ? colors.expense : colors.textSecondary }}>
                      {formatAmt(spent)} spent
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textMuted }}>
                      {formatAmt(Math.max(0, b.limitAmount - spent))} left of {formatAmt(b.limitAmount)}
                    </Text>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      )}

      {tab === 'goals' && (
        <View style={{ gap: 10 }}>
          <Button label="Create Savings Goal" icon="flag-outline" onPress={() => setGoalModal(true)} />
          {goals.length === 0 ? (
            <EmptyState icon="trophy-outline" title="No savings goals" subtitle="Set a target and deadline for an emergency fund, land, or big purchase." />
          ) : (
            goals.map((g) => {
              const pct = g.targetAmount > 0 ? g.currentAmount / g.targetAmount : 0;
              const contribs = goalContributions.filter((c) => c.goalId === g.id);
              const left = daysUntil(g.deadline);
              return (
                <Card key={g.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{g.name}</Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        Due {formatDateShort(g.deadline)} ({left >= 0 ? `${left}d left` : 'past due'})
                      </Text>
                    </View>
                    <Badge label={`${Math.round(pct * 100)}%`} tone={pct >= 1 ? 'income' : 'info'} />
                  </View>
                  <View style={{ marginVertical: 10 }}>
                    <ProgressBar progress={pct} height={10} color={colors.emeraldLight} />
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                      {formatAmt(g.currentAmount)} <Text style={{ color: colors.textMuted, fontWeight: '600' }}>/ {formatAmt(g.targetAmount)}</Text>
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button label="+ Contribute" small onPress={() => setContribGoalId(g.id)} />
                      <TouchableOpacity onPress={() => removeGoal(g.id)} style={{ justifyContent: 'center', paddingHorizontal: 4 }}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  {contribs.length > 0 ? (
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 8 }}>
                      Last contribution: {formatAmt(contribs[0].amount)} on {formatDateShort(contribs[0].date)}
                    </Text>
                  ) : null}
                </Card>
              );
            })
          )}
        </View>
      )}

      {tab === 'recurring' && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Add Rule / Bill" icon="repeat-outline" style={{ flex: 1 }} onPress={() => setRecModal(true)} />
            <Button
              label="Log Due"
              variant="secondary"
              icon="play-outline"
              onPress={async () => {
                const n = await runDueRecurring();
                Alert.alert('Recurring Check', n > 0 ? `Auto-logged ${n} due transaction(s).` : 'No recurring items are currently due.');
              }}
            />
          </View>
          {recurringRules.length === 0 ? (
            <EmptyState icon="repeat-outline" title="No recurring rules" subtitle="Add salary, rent, or bills to auto-log and get due-date reminders." />
          ) : (
            recurringRules.map((r) => {
              const days = daysUntil(r.nextDueDate);
              return (
                <Card key={r.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{r.title}</Text>
                        {r.isBill ? <Badge label="Bill" tone="warning" /> : null}
                        {r.autoLog ? <Badge label="Auto" tone="info" /> : null}
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        {r.frequency} · Next due {formatDateShort(r.nextDueDate)} ({days <= 0 ? 'due now' : `in ${days}d`})
                      </Text>
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: r.type === 'income' ? colors.income : colors.expense }}>
                      {r.type === 'income' ? '+' : '-'}
                      {formatAmt(r.amount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Button label="Log Now" small variant="secondary" icon="flash-outline" style={{ flex: 1 }} onPress={() => runDueRecurring(r.id)} />
                    <Button label="Delete" small variant="danger" onPress={() => removeRecurring(r.id)} />
                  </View>
                </Card>
              );
            })
          )}
        </View>
      )}

      {tab === 'debts' && (
        <View style={{ gap: 10 }}>
          <Button label="Add Debt or Loan" icon="card-outline" onPress={() => setDebtModal(true)} />
          {debts.length === 0 ? (
            <EmptyState icon="card-outline" title="Debt free!" subtitle="Record money you owe or lent to others with due dates and repayment history." />
          ) : (
            debts.map((d) => {
              const paid = d.principalAmount - d.remainingAmount;
              const pct = d.principalAmount > 0 ? paid / d.principalAmount : 1;
              const reps = debtRepayments.filter((r) => r.debtId === d.id);
              return (
                <Card key={d.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{d.personName}</Text>
                        <Badge
                          label={d.status === 'settled' ? 'Settled' : d.direction === 'owe' ? 'You Owe' : 'Owed to You'}
                          tone={d.status === 'settled' ? 'income' : d.direction === 'owe' ? 'expense' : 'info'}
                        />
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        Due {formatDateShort(d.dueDate)}{d.interestRate ? ` · ${d.interestRate}% APR` : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 17, fontWeight: '800', color: d.direction === 'owe' ? colors.expense : colors.income }}>
                        {formatAmt(d.remainingAmount)}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>of {formatAmt(d.principalAmount)}</Text>
                    </View>
                  </View>
                  <View style={{ marginVertical: 10 }}>
                    <ProgressBar progress={pct} color={d.status === 'settled' ? colors.income : colors.emerald} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {d.status === 'active' ? (
                      <Button label="Record Repayment" small style={{ flex: 1 }} onPress={() => setRepayDebtId(d.id)} />
                    ) : null}
                    <Button label="Delete" small variant="danger" onPress={() => removeDebt(d.id)} />
                  </View>
                  {reps.length > 0 ? (
                    <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 3 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>REPAYMENT HISTORY</Text>
                      {reps.slice(0, 3).map((rp) => (
                        <Text key={rp.id} style={{ fontSize: 12, color: colors.textSecondary }}>
                          • {formatDateShort(rp.date)}: {formatAmt(rp.amount)}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </Card>
              );
            })
          )}
        </View>
      )}

      {/* Budget Modal */}
      <SheetModal visible={budgetModal} onClose={() => setBudgetModal(false)} title="Set Monthly Budget">
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 }}>CATEGORY</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {expenseCats.map((c) => (
            <Chip key={c.id} label={c.name} active={bCatId === c.id} onPress={() => setBCatId(c.id)} />
          ))}
        </View>
        <InputField label="Monthly Limit" value={bLimit} onChangeText={setBLimit} keyboardType="decimal-pad" placeholder="250" />
        <Button label="Save Budget" onPress={handleSaveBudget} />
      </SheetModal>

      {/* Goal Modal */}
      <SheetModal visible={goalModal} onClose={() => setGoalModal(false)} title="New Savings Goal">
        <InputField label="Goal Name" value={gName} onChangeText={setGName} placeholder="e.g. New Car Fund" />
        <InputField label="Target Amount" value={gTarget} onChangeText={setGTarget} keyboardType="decimal-pad" placeholder="5000" />
        <InputField label="Starting Amount" value={gCurrent} onChangeText={setGCurrent} keyboardType="decimal-pad" placeholder="0" />
        <DatePickerField label="Deadline" value={gDeadline} onChange={setGDeadline} />
        <Button label="Create Goal" onPress={handleSaveGoal} />
      </SheetModal>

      {/* Contribute Goal Modal */}
      <SheetModal visible={Boolean(contribGoalId)} onClose={() => setContribGoalId(null)} title="Add Contribution">
        <InputField label="Amount" value={contribAmt} onChangeText={setContribAmt} keyboardType="decimal-pad" placeholder="100" />
        <Button label="Add to Goal" onPress={handleContribute} />
      </SheetModal>

      {/* Recurring Modal */}
      <SheetModal visible={recModal} onClose={() => setRecModal(false)} title="New Recurring Rule">
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="Expense / Bill" active={rType === 'expense'} onPress={() => setRType('expense')} />
          <Chip label="Income / Salary" active={rType === 'income'} onPress={() => setRType('income')} />
        </View>
        <InputField label="Title" value={rTitle} onChangeText={setRTitle} placeholder="e.g. Netflix, Rent, Salary" />
        <InputField label="Amount" value={rAmount} onChangeText={setRAmount} keyboardType="decimal-pad" placeholder="15" />
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>FREQUENCY</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(['daily', 'weekly', 'biweekly', 'monthly', 'yearly'] as RecurringFrequency[]).map((f) => (
            <Chip key={f} label={f} active={rFreq === f} onPress={() => setRFreq(f)} />
          ))}
        </View>
        <DatePickerField label="Next Due Date" value={rNextDue} onChange={setRNextDue} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Auto-log when due</Text>
          <Switch value={rAutoLog} onValueChange={setRAutoLog} trackColor={{ true: colors.emerald }} />
        </View>
        {rType === 'expense' ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Show as Bill Reminder</Text>
            <Switch value={rIsBill} onValueChange={setRIsBill} trackColor={{ true: colors.emerald }} />
          </View>
        ) : null}
        <Button label="Save Rule" onPress={handleSaveRecurring} />
      </SheetModal>

      {/* Debt Modal */}
      <SheetModal visible={debtModal} onClose={() => setDebtModal(false)} title="New Debt or Loan">
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="I Owe" active={dDir === 'owe'} onPress={() => setDDir('owe')} />
          <Chip label="Owed to Me" active={dDir === 'owed_to_me'} onPress={() => setDDir('owed_to_me')} />
        </View>
        <InputField label="Person / Lender" value={dPerson} onChangeText={setDPerson} placeholder="e.g. Daniel Osei" />
        <InputField label="Amount" value={dAmount} onChangeText={setDAmount} keyboardType="decimal-pad" placeholder="500" />
        <DatePickerField label="Due Date" value={dDue} onChange={setDDue} />
        <InputField label="Note" value={dNote} onChangeText={setDNote} placeholder="Optional details" />
        <Button label="Save Debt / Loan" onPress={handleSaveDebt} />
      </SheetModal>

      {/* Repay Debt Modal */}
      <SheetModal visible={Boolean(repayDebtId)} onClose={() => setRepayDebtId(null)} title="Record Repayment">
        <InputField label="Repayment Amount" value={repayAmt} onChangeText={setRepayAmt} keyboardType="decimal-pad" placeholder="100" />
        <Button label="Log Repayment" onPress={handleRepay} />
      </SheetModal>
    </Screen>
  );
}
