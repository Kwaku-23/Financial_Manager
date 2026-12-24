import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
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
  SectionHeader,
  SheetModal,
} from '../components/UI';
import { Account, AccountType, DEFAULT_CURRENCIES } from '../types/finance';
import { formatDateShort } from '../utils/format';
import { makeId } from '../utils/id';

const TYPE_META: Record<AccountType, { label: string; icon: string; color: string }> = {
  bank: { label: 'Bank', icon: 'business-outline', color: '#064E3B' },
  mobile_money: { label: 'Mobile Money', icon: 'phone-portrait-outline', color: '#D97706' },
  cash: { label: 'Cash', icon: 'cash-outline', color: '#0F766E' },
  savings: { label: 'Savings', icon: 'shield-checkmark-outline', color: '#047857' },
};

export default function AccountsScreen() {
  const {
    colors,
    settings,
    accounts,
    reconciliations,
    formatAmt,
    saveAccount,
    removeAccount,
    reconcileAccount,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [currency, setCurrency] = useState(settings.baseCurrency);
  const [balance, setBalance] = useState('0');
  const [institution, setInstitution] = useState('');

  const [recAcc, setRecAcc] = useState<Account | null>(null);
  const [realBal, setRealBal] = useState('');
  const [recNote, setRecNote] = useState('');

  const openAdd = () => {
    setEditing(null);
    setName('');
    setType('bank');
    setCurrency(settings.baseCurrency);
    setBalance('0');
    setInstitution('');
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setCurrency(acc.currency);
    setBalance(String(acc.balance));
    setInstitution(acc.institution ?? '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter an account or wallet name.');
      return;
    }
    const meta = TYPE_META[type];
    await saveAccount({
      id: editing?.id ?? makeId('acc'),
      name: name.trim(),
      type,
      currency,
      balance: parseFloat(balance) || 0,
      icon: meta.icon,
      color: meta.color,
      institution: institution.trim() || null,
      lastReconciledAt: editing?.lastReconciledAt ?? null,
    });
    setModalOpen(false);
  };

  const handleReconcile = async () => {
    if (!recAcc) return;
    const real = parseFloat(realBal);
    if (isNaN(real)) {
      Alert.alert('Invalid balance', 'Enter your actual bank/wallet balance.');
      return;
    }
    await reconcileAccount(recAcc.id, real, recNote.trim() || undefined);
    setRecAcc(null);
    setRealBal('');
    setRecNote('');
    Alert.alert('Reconciled', 'Balance updated and adjustment recorded in audit log.');
  };

  return (
    <Screen>
      <PageHeader
        title="Accounts & Wallets"
        subtitle="Manage balances & reconcile"
        onBack={() => router.back()}
        right={<Button label="Add" small icon="add" onPress={openAdd} />}
      />

      <View style={{ gap: 10 }}>
        {accounts.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No accounts yet"
            subtitle="Create your cash, bank, mobile money, or savings wallets to start tracking balances."
            actionLabel="Add First Account"
            onAction={openAdd}
          />
        ) : (
          accounts.map((acc) => (
          <Card key={acc.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={(acc.icon as keyof typeof Ionicons.glyphMap) || 'wallet-outline'} size={21} color={colors.isDark ? colors.cream : acc.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{acc.name}</Text>
                  <Badge label={TYPE_META[acc.type].label} tone="info" />
                </View>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                  {acc.institution ? `${acc.institution} · ` : ''}{acc.currency}
                  {acc.lastReconciledAt ? ` · Reconciled ${formatDateShort(acc.lastReconciledAt)}` : ''}
                </Text>
              </View>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                {formatAmt(acc.balance, acc.currency)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Button
                label="Transfer"
                small
                icon="swap-horizontal-outline"
                style={{ flex: 1 }}
                onPress={() => router.push(`/quick-add?type=transfer&accountId=${acc.id}` as never)}
              />
              <Button
                label="Reconcile"
                small
                variant="secondary"
                icon="checkmark-done-outline"
                onPress={() => {
                  setRecAcc(acc);
                  setRealBal(String(acc.balance));
                }}
              />
              <Button label="Edit" small variant="secondary" onPress={() => openEdit(acc)} />
              {accounts.length > 1 ? (
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Delete Account', `Delete "${acc.name}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => removeAccount(acc.id) },
                    ])
                  }
                  style={{ justifyContent: 'center', paddingHorizontal: 6 }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.expense} />
                </TouchableOpacity>
              ) : null}
            </View>
          </Card>
        ))
        )}
      </View>

      {reconciliations.length > 0 ? (
        <>
          <SectionHeader title="Reconciliation History" />
          <Card style={{ gap: 8 }}>
            {reconciliations.slice(0, 8).map((r) => {
              const accName = accounts.find((a) => a.id === r.accountId)?.name ?? 'Account';
              return (
                <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{accName}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {formatDateShort(r.createdAt)} · App {formatAmt(r.appBalance)} → Real {formatAmt(r.realBalance)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: r.difference === 0 ? colors.income : colors.warning }}>
                    {formatAmt(r.difference, undefined, { signed: true })}
                  </Text>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}

      <SheetModal visible={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Account' : 'New Account'}>
        <InputField label="Account Name" value={name} onChangeText={setName} placeholder="e.g. Main Bank, MTN MoMo" />
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>TYPE</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(Object.keys(TYPE_META) as AccountType[]).map((k) => (
            <Chip key={k} label={TYPE_META[k].label} active={type === k} onPress={() => setType(k)} />
          ))}
        </View>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>CURRENCY</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {DEFAULT_CURRENCIES.map((c) => (
            <Chip key={c.code} label={c.code} active={currency === c.code} onPress={() => setCurrency(c.code)} />
          ))}
        </View>
        <InputField label="Current Balance" value={balance} onChangeText={setBalance} keyboardType="decimal-pad" />
        <InputField label="Institution (optional)" value={institution} onChangeText={setInstitution} placeholder="Bank or mobile network" />
        <Button label={editing ? 'Update Account' : 'Create Account'} onPress={handleSave} />
      </SheetModal>

      <SheetModal visible={Boolean(recAcc)} onClose={() => setRecAcc(null)} title={`Reconcile ${recAcc?.name ?? ''}`}>
        <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 12 }}>
          App balance: <Text style={{ fontWeight: '800', color: colors.text }}>{recAcc ? formatAmt(recAcc.balance, recAcc.currency) : ''}</Text>. Enter the actual balance shown by your bank, wallet, or cash count.
        </Text>
        <InputField label="Actual Real Balance" value={realBal} onChangeText={setRealBal} keyboardType="decimal-pad" />
        {recAcc && !isNaN(parseFloat(realBal)) ? (
          <Text style={{ fontSize: 13, fontWeight: '700', color: parseFloat(realBal) - recAcc.balance === 0 ? colors.income : colors.warning, marginBottom: 12 }}>
            Difference: {formatAmt(parseFloat(realBal) - recAcc.balance, recAcc.currency, { signed: true })}
          </Text>
        ) : null}
        <InputField label="Reason / Note (optional)" value={recNote} onChangeText={setRecNote} placeholder="e.g. Bank fee adjustment" />
        <Button label="Confirm & Adjust Balance" onPress={handleReconcile} />
      </SheetModal>
    </Screen>
  );
}
