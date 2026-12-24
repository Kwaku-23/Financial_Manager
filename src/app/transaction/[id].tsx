import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { Badge, Button, Card, Chip, InputField, PageHeader, Screen, SectionHeader } from '../../components/UI';
import { DatePickerField } from '../../components/DatePickerField';
import { formatDateShort } from '../../utils/format';

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    colors,
    transactions,
    accounts,
    investments,
    categories,
    auditLogs,
    formatAmt,
    updateTransaction,
    softDeleteTransaction,
  } = useApp();

  const tx = transactions.find((t) => t.id === id);

  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(tx ? String(tx.amount) : '');
  const [note, setNote] = useState(tx?.note ?? '');
  const [date, setDate] = useState(tx?.date ?? '');
  const [person, setPerson] = useState(tx?.personName ?? '');
  const [occasion, setOccasion] = useState(tx?.occasion ?? '');
  const [tags, setTags] = useState(tx?.tags.join(', ') ?? '');
  const [catId, setCatId] = useState(tx?.categoryId ?? '');

  const txAudits = useMemo(
    () => auditLogs.filter((l) => l.entityId === id),
    [auditLogs, id]
  );

  if (!tx) {
    return (
      <Screen>
        <PageHeader title="Not Found" onBack={() => router.back()} />
        <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 40 }}>
          This transaction no longer exists.
        </Text>
      </Screen>
    );
  }

  const acc = accounts.find((a) => a.id === tx.accountId);
  const toAcc = tx.toAccountId ? accounts.find((a) => a.id === tx.toAccountId) : null;
  const inv = tx.investmentId ? investments.find((i) => i.id === tx.investmentId) : null;
  const cat = categories.find((c) => c.id === tx.categoryId);

  const handleSaveEdit = async () => {
    const num = parseFloat(amount);
    if (!num || num <= 0) {
      Alert.alert('Invalid amount', 'Enter a positive amount.');
      return;
    }
    await updateTransaction({
      ...tx,
      amount: num,
      note: note.trim() || null,
      date: date.trim() || tx.date,
      personName: tx.type.startsWith('gift_') ? person.trim() || null : tx.personName,
      occasion: tx.type.startsWith('gift_') ? occasion.trim() || null : tx.occasion,
      categoryId: catId || tx.categoryId,
      tags: tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
    });
    setEditing(false);
  };

  const handleDelete = () => {
    Alert.alert('Delete Transaction', 'You can undo this immediately from the snackbar or restore it in Data Safety.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteTransaction(tx.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen>
      <PageHeader
        title="Transaction"
        subtitle={tx.type.replace('_', ' ').toUpperCase()}
        onBack={() => router.back()}
        right={<Button label={editing ? 'Cancel' : 'Edit'} small variant="secondary" onPress={() => setEditing(!editing)} />}
      />

      {!editing ? (
        <>
          <Card dark style={{ alignItems: 'center', paddingVertical: 22, marginBottom: 14 }}>
            <Text style={{ fontSize: 34, fontWeight: '800', color: '#F8E7C9' }}>
              {tx.type === 'income' || tx.type === 'gift_received' ? '+' : tx.type === 'transfer' || tx.type === 'investment' ? '' : '-'}
              {formatAmt(tx.amount, tx.currency)}
            </Text>
            <Text style={{ fontSize: 14, color: 'rgba(248,231,201,0.8)', marginTop: 4 }}>
              {tx.note || cat?.name || tx.type.replace('_', ' ')}
            </Text>
          </Card>

          <Card style={{ gap: 10, marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Account</Text>
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {acc?.name ?? 'Account'}{toAcc ? ` → ${toAcc.name}` : inv ? ` → ${inv.name}` : ''}
              </Text>
            </View>
            {cat ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Category</Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{cat.name}</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Date</Text>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{formatDateShort(tx.date)}</Text>
            </View>
            {tx.personName ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Person</Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{tx.personName}</Text>
              </View>
            ) : null}
            {tx.occasion ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Occasion</Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{tx.occasion}</Text>
              </View>
            ) : null}
            {tx.tags.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {tx.tags.map((t) => (
                  <Chip key={t} label={`#${t}`} />
                ))}
              </View>
            ) : null}
          </Card>

          <Button label="Delete Transaction (with Undo)" variant="danger" icon="trash-outline" onPress={handleDelete} />
        </>
      ) : (
        <Card style={{ marginBottom: 14 }}>
          <InputField label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <InputField label="Note" value={note} onChangeText={setNote} />
          <DatePickerField label="Date" value={date} onChange={setDate} />
          {tx.type.startsWith('gift_') ? (
            <>
              <InputField label="Person" value={person} onChangeText={setPerson} />
              <InputField label="Occasion" value={occasion} onChangeText={setOccasion} />
            </>
          ) : null}
          <InputField label="Tags (comma separated)" value={tags} onChangeText={setTags} />
          {tx.type !== 'transfer' ? (
            <>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>CATEGORY</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                {categories
                  .filter((c) =>
                    tx.type.startsWith('gift_')
                      ? c.type === 'gift'
                      : tx.type === 'investment'
                      ? c.type === 'investment'
                      : tx.type === 'transfer'
                      ? c.type === 'savings'
                      : c.type === tx.type
                  )
                  .map((c) => (
                    <Chip key={c.id} label={c.name} active={catId === c.id} onPress={() => setCatId(c.id)} />
                  ))}
              </View>
            </>
          ) : null}
          <Button label="Save Changes" icon="checkmark-circle" onPress={handleSaveEdit} />
        </Card>
      )}

      {txAudits.length > 0 ? (
        <>
          <SectionHeader title="Edit / Audit History" />
          <Card style={{ gap: 8 }}>
            {txAudits.map((a) => (
              <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Badge label={a.action.toUpperCase()} tone={a.action === 'delete' ? 'expense' : 'info'} />
                <Text style={{ flex: 1, fontSize: 12, color: colors.text }}>{a.summary}</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{formatDateShort(a.createdAt)}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
