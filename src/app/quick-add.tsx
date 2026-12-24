import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import { Button, Card, Chip, InputField, PageHeader, Screen } from '../components/UI';
import { DatePickerField } from '../components/DatePickerField';
import { BRAND } from '../theme/colors';
import { TransactionType } from '../types/finance';
import { todayISO } from '../utils/format';
import { makeId } from '../utils/id';

const TYPE_OPTIONS: { key: TransactionType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'expense', label: 'Expense', icon: 'arrow-up-circle-outline' },
  { key: 'income', label: 'Income', icon: 'arrow-down-circle-outline' },
  { key: 'transfer', label: 'Transfer', icon: 'swap-horizontal-outline' },
  { key: 'investment', label: 'Invest', icon: 'trending-up-outline' },
  { key: 'gift_given', label: 'Gift Given', icon: 'gift-outline' },
  { key: 'gift_received', label: 'Gift Recv', icon: 'heart-outline' },
  { key: 'gift_owed', label: 'Gift Owed', icon: 'hourglass-outline' },
];

export default function QuickAddScreen() {
  const params = useLocalSearchParams<{ type?: string; accountId?: string; investmentId?: string }>();
  const {
    colors,
    settings,
    accounts,
    categories,
    investments,
    templates,
    formatAmt,
    addTransaction,
    saveTemplate,
    bumpTemplateUse,
  } = useApp();

  const initialType = (TYPE_OPTIONS.find((t) => t.key === params.type)?.key ?? 'expense') as TransactionType;
  const initialAccountId =
    params.accountId && accounts.some((a) => a.id === params.accountId)
      ? params.accountId
      : accounts[0]?.id ?? '';

  const [type, setType] = useState<TransactionType>(initialType);
  const [transferDest, setTransferDest] = useState<'account' | 'investment'>(
    params.investmentId ? 'investment' : 'account'
  );
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(initialAccountId);
  const [toAccountId, setToAccountId] = useState(
    accounts.find((a) => a.id !== initialAccountId)?.id ?? accounts[0]?.id ?? ''
  );
  const [investmentId, setInvestmentId] = useState(params.investmentId ?? investments[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [personName, setPersonName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [isTaxDeductible, setIsTaxDeductible] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [saving, setSaving] = useState(false);

  const isGift = type.startsWith('gift_');
  const isTransfer = type === 'transfer';
  const isInvestment = type === 'investment' || (isTransfer && transferDest === 'investment');

  const matchingCategories = useMemo(() => {
    const wanted = isGift
      ? 'gift'
      : isInvestment
      ? 'investment'
      : isTransfer
      ? 'savings'
      : type === 'income'
      ? 'income'
      : 'expense';
    const list = categories.filter((c) => c.type === wanted);
    return list.sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''));
  }, [categories, isGift, isInvestment, isTransfer, type]);

  const applyTemplate = async (tplId: string) => {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    Haptics.selectionAsync().catch(() => {});
    setType(tpl.type);
    if (tpl.type === 'investment') setTransferDest('investment');
    else if (tpl.type === 'transfer') setTransferDest('account');
    setAmount(String(tpl.amount));
    setAccountId(tpl.accountId);
    if (tpl.toAccountId) setToAccountId(tpl.toAccountId);
    if (tpl.investmentId) setInvestmentId(tpl.investmentId);
    setCategoryId(tpl.categoryId ?? '');
    setNote(tpl.note ?? tpl.title);
    setTagsText(tpl.tags.join(', '));
    setPersonName(tpl.personName ?? '');
    setOccasion(tpl.occasion ?? '');
    await bumpTemplateUse(tpl.id);
  };

  const handleSave = async () => {
    const num = parseFloat(amount.replace(/,/g, ''));
    if (!num || num <= 0) {
      Alert.alert('Enter an amount', 'Please enter a valid positive amount.');
      return;
    }
    const chosenAccId = accountId || accounts[0]?.id;
    if (!chosenAccId) {
      Alert.alert('No account', 'Create an account first in Wealth → Accounts.');
      return;
    }

    const effectiveType: TransactionType = isInvestment ? 'investment' : type;
    const isAccountTransfer = effectiveType === 'transfer';

    if (isAccountTransfer && toAccountId === chosenAccId && accounts.length > 1) {
      Alert.alert('Same account', 'Choose two different accounts for a transfer.');
      return;
    }
    if (isAccountTransfer && !toAccountId) {
      Alert.alert('Destination needed', 'Create a second account or select an investment holding.');
      return;
    }
    const chosenInvId = effectiveType === 'investment' ? (investmentId || investments[0]?.id || '') : '';
    if (effectiveType === 'investment' && !chosenInvId) {
      Alert.alert('Choose an investment', 'Create an investment holding first in Wealth → Investments.');
      return;
    }

    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const acc = accounts.find((a) => a.id === chosenAccId);
      const targetInv = effectiveType === 'investment' ? investments.find((i) => i.id === chosenInvId) : null;
      const resolvedCat =
        categoryId ||
        (effectiveType === 'gift_given'
          ? 'cat_gift_given'
          : effectiveType === 'gift_received'
          ? 'cat_gift_received'
          : effectiveType === 'transfer'
          ? null
          : matchingCategories[0]?.id ?? null);

      const resolvedNote =
        note.trim() || (effectiveType === 'investment' && targetInv ? `Transferred to ${targetInv.name}` : null);

      await addTransaction({
        type: effectiveType,
        amount: num,
        currency: acc?.currency ?? settings.baseCurrency,
        accountId: chosenAccId,
        toAccountId: isAccountTransfer ? toAccountId : null,
        investmentId: effectiveType === 'investment' ? chosenInvId : null,
        categoryId: resolvedCat,
        date: date.trim() || todayISO(),
        note: resolvedNote,
        tags: effectiveType === 'investment' && !tags.includes('investment') ? ['investment', ...tags] : tags,
        personName: isGift ? personName.trim() || null : null,
        occasion: isGift ? occasion.trim() || null : null,
        isTaxDeductible,
      });

      if (saveAsTemplate) {
        const tplTitle =
          note.trim() ||
          (effectiveType === 'investment' && targetInv
            ? `Invest → ${targetInv.symbol || targetInv.name}`
            : isGift
            ? personName.trim() || 'Gift'
            : isAccountTransfer
            ? 'Save / Transfer'
            : 'Saved Entry');

        await saveTemplate({
          id: makeId('tpl'),
          title: tplTitle,
          type: effectiveType,
          amount: num,
          accountId: chosenAccId,
          toAccountId: isAccountTransfer ? toAccountId : null,
          investmentId: effectiveType === 'investment' ? chosenInvId : null,
          categoryId: resolvedCat,
          note: resolvedNote,
          tags,
          personName: isGift ? personName.trim() || null : null,
          occasion: isGift ? occasion.trim() || null : null,
          icon:
            effectiveType === 'investment'
              ? 'trending-up-outline'
              : isGift
              ? 'gift-outline'
              : isAccountTransfer
              ? 'swap-horizontal-outline'
              : 'flash-outline',
          useCount: 1,
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <PageHeader title="Quick Add" subtitle="Log in under 10 seconds" onBack={() => router.back()} />

      {/* Templates bar */}
      {templates.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
          {templates.map((t) => (
            <Chip
              key={t.id}
              label={`${t.title} (${t.amount})`}
              icon={t.type === 'investment' ? 'trending-up-outline' : 'flash-outline'}
              onPress={() => applyTemplate(t.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {/* Type selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
        {TYPE_OPTIONS.map((opt) => (
          <Chip
            key={opt.key}
            label={opt.label}
            icon={opt.icon}
            active={type === opt.key}
            onPress={() => {
              setType(opt.key);
              if (opt.key === 'investment') setTransferDest('investment');
              else if (opt.key === 'transfer') setTransferDest('account');
              setCategoryId('');
            }}
          />
        ))}
      </ScrollView>

      {/* Big Amount Card */}
      <Card dark style={{ marginBottom: 14, alignItems: 'center', paddingVertical: 18 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.72)', letterSpacing: 1 }}>
          AMOUNT ({accounts.find((a) => a.id === accountId)?.currency ?? settings.baseCurrency})
        </Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          placeholderTextColor="rgba(248,231,201,0.35)"
          keyboardType="decimal-pad"
          autoFocus
          style={{
            fontSize: 42,
            fontWeight: '800',
            color: BRAND.cream,
            textAlign: 'center',
            minWidth: 180,
            marginTop: 4,
          }}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {[10, 25, 50, 100, 250].map((preset) => (
            <TouchableOpacity
              key={preset}
              onPress={() => setAmount(String(preset))}
              style={{
                backgroundColor: 'rgba(248,231,201,0.14)',
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: BRAND.cream, fontSize: 12, fontWeight: '700' }}>+{preset}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      {/* Account selection */}
      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
        {isTransfer || isInvestment ? 'FROM ACCOUNT' : 'ACCOUNT'}
      </Text>
      {accounts.length === 0 ? (
        <Card onPress={() => router.push('/accounts')} style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.warning }}>Create an account first to log transactions</Text>
          <Ionicons name="arrow-forward-circle" size={20} color={colors.warning} />
        </Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
          {accounts.map((a) => (
            <Chip
              key={a.id}
              label={`${a.name} (${formatAmt(a.balance, a.currency, { compact: true })})`}
              active={(accountId || accounts[0]?.id) === a.id}
              onPress={() => setAccountId(a.id)}
            />
          ))}
        </ScrollView>
      )}

      {/* Unified Transfer Destination: Account OR Investment */}
      {isTransfer ? (
        <>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
            TRANSFER TO
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <Chip
              label="Another Account"
              icon="wallet-outline"
              active={transferDest === 'account'}
              onPress={() => {
                setTransferDest('account');
                setCategoryId('');
              }}
            />
            <Chip
              label="Investment Holding"
              icon="trending-up-outline"
              active={transferDest === 'investment'}
              onPress={() => {
                setTransferDest('investment');
                setCategoryId('');
              }}
            />
          </View>
        </>
      ) : null}

      {isTransfer && transferDest === 'account' ? (
        <>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>TO ACCOUNT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
            {accounts.map((a) => (
              <Chip
                key={a.id}
                label={`${a.name} (${formatAmt(a.balance, a.currency, { compact: true })})`}
                active={toAccountId === a.id}
                onPress={() => setToAccountId(a.id)}
              />
            ))}
          </ScrollView>
        </>
      ) : null}

      {isInvestment ? (
        <>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
            TO INVESTMENT HOLDING
          </Text>
          {investments.length === 0 ? (
            <Card onPress={() => router.push('/investments')} style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.warning }}>Add an investment holding first</Text>
              <Ionicons name="arrow-forward-circle" size={20} color={colors.warning} />
            </Card>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
              {investments.map((inv) => (
                <Chip
                  key={inv.id}
                  label={`${inv.name} (${formatAmt(inv.currentValue, inv.currency, { compact: true })})`}
                  icon="trending-up-outline"
                  active={(investmentId || investments[0]?.id) === inv.id}
                  onPress={() => setInvestmentId(inv.id)}
                />
              ))}
            </ScrollView>
          )}
        </>
      ) : null}

      {/* Categories */}
      {matchingCategories.length > 0 ? (
        <>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
            {isInvestment
              ? 'INVESTMENT CATEGORY'
              : isTransfer
              ? 'SAVINGS / TRANSFER CATEGORY (OPTIONAL)'
              : 'CATEGORY (RECENT FIRST)'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {matchingCategories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                icon={c.icon as keyof typeof Ionicons.glyphMap}
                active={(categoryId || (isTransfer && !isInvestment ? '' : matchingCategories[0]?.id)) === c.id}
                onPress={() => setCategoryId(categoryId === c.id && isTransfer && !isInvestment ? '' : c.id)}
              />
            ))}
          </View>
        </>
      ) : null}

      {isGift ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <InputField
            containerStyle={{ flex: 1 }}
            label="Person Name"
            value={personName}
            onChangeText={setPersonName}
            placeholder="e.g. Ama Boateng"
          />
          <InputField
            containerStyle={{ flex: 1 }}
            label="Occasion"
            value={occasion}
            onChangeText={setOccasion}
            placeholder="Wedding, Birthday..."
          />
        </View>
      ) : null}

      <InputField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder={isInvestment ? 'e.g. Monthly T-Bill top-up' : 'What was this for?'}
      />
      <DatePickerField label="Date" value={date} onChange={setDate} />
      <InputField label="Tags (comma separated)" value={tagsText} onChangeText={setTagsText} placeholder="food, work" />

      <Card style={{ gap: 10, marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Save as 1-tap quick template</Text>
            {isInvestment ? (
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>
                Sends money straight to this investment from Home in 1 tap
              </Text>
            ) : null}
          </View>
          <Switch value={saveAsTemplate} onValueChange={setSaveAsTemplate} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        {!isTransfer && !isInvestment ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Mark tax-deductible / taxable</Text>
            <Switch value={isTaxDeductible} onValueChange={setIsTaxDeductible} trackColor={{ true: BRAND.emeraldLight }} />
          </View>
        ) : null}
      </Card>

      <Button
        label={saving ? 'Saving...' : isInvestment ? 'Transfer to Investment' : 'Save Transaction'}
        icon={isInvestment ? 'trending-up' : 'checkmark-circle'}
        disabled={saving}
        onPress={handleSave}
      />
    </Screen>
  );
}
