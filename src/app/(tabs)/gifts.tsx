import React, { useMemo, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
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
  Screen,
  SheetModal,
} from '../../components/UI';
import { BRAND } from '../../theme/colors';
import { DatePickerField } from '../../components/DatePickerField';
import { OccasionType } from '../../types/finance';
import { getGiftLedgerByPerson } from '../../utils/analytics';
import { daysUntil, formatDateFull, formatDateShort, todayISO } from '../../utils/format';
import { makeId } from '../../utils/id';

type GiftTab = 'people' | 'occasions' | 'pledges';

export default function GiftsScreen() {
  const {
    colors,
    settings,
    accounts,
    transactions,
    occasions,
    pledges,
    formatAmt,
    saveOccasion,
    removeOccasion,
    savePledge,
    settlePledge,
    removePledge,
  } = useApp();

  const [tab, setTab] = useState<GiftTab>('people');
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null);
  const [occModal, setOccModal] = useState(false);
  const [plgModal, setPlgModal] = useState(false);

  // Occasion form
  const [occPerson, setOccPerson] = useState('');
  const [occTitle, setOccTitle] = useState('');
  const [occType, setOccType] = useState<OccasionType>('birthday');
  const [occDate, setOccDate] = useState(todayISO());
  const [occAmount, setOccAmount] = useState('');
  const [occNotes, setOccNotes] = useState('');

  // Pledge form
  const [plgPerson, setPlgPerson] = useState('');
  const [plgOccasion, setPlgOccasion] = useState('');
  const [plgAmount, setPlgAmount] = useState('');
  const [plgDir, setPlgDir] = useState<'i_owe' | 'owed_to_me'>('i_owe');
  const [plgDue, setPlgDue] = useState(todayISO());
  const [plgNotes, setPlgNotes] = useState('');

  const ledger = useMemo(
    () => getGiftLedgerByPerson(transactions, settings.baseCurrency, settings.currencyRates),
    [transactions, settings.baseCurrency, settings.currencyRates]
  );

  const totals = useMemo(() => {
    const given = ledger.reduce((s, p) => s + p.given, 0);
    const received = ledger.reduce((s, p) => s + p.received, 0);
    const pendingOwed = pledges
      .filter((p) => p.status === 'pending' && p.direction === 'i_owe')
      .reduce((s, p) => s + p.amount, 0);
    const pendingOwedToMe = pledges
      .filter((p) => p.status === 'pending' && p.direction === 'owed_to_me')
      .reduce((s, p) => s + p.amount, 0);
    return { given, received, pendingOwed, pendingOwedToMe };
  }, [ledger, pledges]);

  const handleSaveOccasion = async () => {
    if (!occPerson.trim() || !occTitle.trim()) {
      Alert.alert('Missing fields', 'Enter a person name and occasion title.');
      return;
    }
    await saveOccasion({
      id: makeId('occ'),
      personName: occPerson.trim(),
      title: occTitle.trim(),
      occasionType: occType,
      date: occDate.trim() || todayISO(),
      estimatedAmount: occAmount ? parseFloat(occAmount) : null,
      remindDaysBefore: 3,
      notes: occNotes.trim() || null,
    });
    setOccPerson('');
    setOccTitle('');
    setOccAmount('');
    setOccNotes('');
    setOccModal(false);
  };

  const handleSavePledge = async () => {
    const amt = parseFloat(plgAmount);
    if (!plgPerson.trim() || !plgOccasion.trim() || !amt || amt <= 0) {
      Alert.alert('Missing fields', 'Enter person, occasion, and a positive amount.');
      return;
    }
    await savePledge({
      id: makeId('plg'),
      personName: plgPerson.trim(),
      occasion: plgOccasion.trim(),
      amount: amt,
      direction: plgDir,
      dueDate: plgDue.trim() || null,
      status: 'pending',
      notes: plgNotes.trim() || null,
    });
    setPlgPerson('');
    setPlgOccasion('');
    setPlgAmount('');
    setPlgNotes('');
    setPlgModal(false);
  };

  const handleSettlePledge = (pledgeId: string, person: string, amount: number) => {
    const defaultAcc = accounts[0];
    if (!defaultAcc) {
      Alert.alert('No Account', 'Add an account first.');
      return;
    }
    Alert.alert(
      'Settle Pledge',
      `Log ${formatAmt(amount)} with ${person} using "${defaultAcc.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Settle & Log', onPress: () => settlePledge(pledgeId, defaultAcc.id) },
      ]
    );
  };

  return (
    <Screen>
      <PageHeader
        title="Gift Tracker"
        subtitle="People, occasions & pledges"
        right={
          <Button
            label="Log Gift"
            small
            icon="gift-outline"
            onPress={() => router.push('/quick-add?type=gift_given')}
          />
        }
      />

      {/* Signature Emerald Hero */}
      <Card dark style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.75)', letterSpacing: 1 }}>
          SUPPORT OVERVIEW
        </Text>
        <View style={{ flexDirection: 'row', marginTop: 12, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: 'rgba(248,231,201,0.72)' }}>You Given</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: BRAND.cream, marginTop: 2 }}>
              {formatAmt(totals.given)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: 'rgba(248,231,201,0.2)' }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: 'rgba(248,231,201,0.72)' }}>Received</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#6EE7B7', marginTop: 2 }}>
              {formatAmt(totals.received)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: 'rgba(248,231,201,0.2)' }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: 'rgba(248,231,201,0.72)' }}>Pledged</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#FDE68A', marginTop: 2 }}>
              {formatAmt(totals.pendingOwed)}
            </Text>
          </View>
        </View>
      </Card>

      {/* Sub-tabs */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip label={`People (${ledger.length})`} active={tab === 'people'} onPress={() => setTab('people')} />
        <Chip label={`Occasions (${occasions.length})`} active={tab === 'occasions'} onPress={() => setTab('occasions')} />
        <Chip label={`Pledges (${pledges.filter((p) => p.status === 'pending').length})`} active={tab === 'pledges'} onPress={() => setTab('pledges')} />
      </View>

      {tab === 'people' && (
        <View style={{ gap: 10 }}>
          {ledger.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="No gift records yet"
              subtitle="Track gifts you've given or received per person to always remember who supported you."
              actionLabel="Log First Gift"
              onAction={() => router.push('/quick-add?type=gift_given')}
            />
          ) : (
            ledger.map((person) => {
              const expanded = expandedPerson === person.personName;
              const supportText =
                person.net > 0
                  ? `Supported you +${formatAmt(person.net)}`
                  : person.net < 0
                  ? `You supported ${formatAmt(Math.abs(person.net))}`
                  : 'Even balance';
              return (
                <Card key={person.personName} onPress={() => setExpandedPerson(expanded ? null : person.personName)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        backgroundColor: BRAND.emerald,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 17, fontWeight: '800', color: BRAND.cream }}>
                        {person.personName.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{person.personName}</Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>
                        {supportText} · {person.count} {person.count === 1 ? 'gift' : 'gifts'}
                      </Text>
                    </View>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>GIVEN</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.expense }}>{formatAmt(person.given)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>RECEIVED</Text>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.income }}>{formatAmt(person.received)}</Text>
                    </View>
                    {person.owed > 0 ? (
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>OWED</Text>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.warning }}>{formatAmt(person.owed)}</Text>
                      </View>
                    ) : null}
                  </View>

                  {expanded ? (
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 }}>
                      {person.transactions.map((tx) => (
                        <TouchableOpacity
                          key={tx.id}
                          onPress={() => router.push(`/transaction/${tx.id}` as never)}
                          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                              {tx.occasion || tx.note || tx.type.replace('_', ' ')}
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted }}>{formatDateShort(tx.date)}</Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: '800',
                              color: tx.type === 'gift_received' ? colors.income : tx.type === 'gift_owed' ? colors.warning : colors.expense,
                            }}
                          >
                            {tx.type === 'gift_received' ? '+' : '-'}
                            {formatAmt(tx.amount, tx.currency)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </Card>
              );
            })
          )}
        </View>
      )}

      {tab === 'occasions' && (
        <View style={{ gap: 10 }}>
          <Button label="Add Upcoming Occasion" icon="calendar-outline" onPress={() => setOccModal(true)} />
          {occasions.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No upcoming occasions"
              subtitle="Add birthdays, weddings, funerals, or graduations to get timely reminders."
            />
          ) : (
            occasions.map((o) => {
              const d = daysUntil(o.date);
              return (
                <Card key={o.id}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor: colors.giftBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name={
                          o.occasionType === 'birthday'
                            ? 'balloon-outline'
                            : o.occasionType === 'wedding'
                            ? 'heart-outline'
                            : o.occasionType === 'graduation'
                            ? 'school-outline'
                            : 'flower-outline'
                        }
                        size={21}
                        color={colors.gift}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{o.title}</Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        {o.personName} · {formatDateFull(o.date)}
                      </Text>
                      {o.estimatedAmount ? (
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning, marginTop: 2 }}>
                          Planned gift: {formatAmt(o.estimatedAmount)}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Badge label={d < 0 ? 'Past' : d === 0 ? 'Today!' : `${d}d left`} tone={d <= 7 && d >= 0 ? 'expense' : 'gift'} />
                      <TouchableOpacity onPress={() => removeOccasion(o.id)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  {o.notes ? <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 8 }}>{o.notes}</Text> : null}
                </Card>
              );
            })
          )}
        </View>
      )}

      {tab === 'pledges' && (
        <View style={{ gap: 10 }}>
          <Button label="Add Pledge / Contribution" icon="hand-left-outline" onPress={() => setPlgModal(true)} />
          {pledges.length === 0 ? (
            <EmptyState
              icon="hand-left-outline"
              title="No pledges yet"
              subtitle="Track wedding contributions, funeral donations, or group gifts you've promised."
            />
          ) : (
            pledges.map((p) => (
              <Card key={p.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{p.personName}</Text>
                      <Badge
                        label={p.status === 'settled' ? 'Settled' : p.direction === 'i_owe' ? 'I Owe' : 'Owed to Me'}
                        tone={p.status === 'settled' ? 'income' : p.direction === 'i_owe' ? 'warning' : 'info'}
                      />
                    </View>
                    <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
                      {p.occasion}{p.dueDate ? ` · Due ${formatDateShort(p.dueDate)}` : ''}
                    </Text>
                    {p.notes ? <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 3 }}>{p.notes}</Text> : null}
                  </View>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: p.direction === 'i_owe' ? colors.expense : colors.income }}>
                    {formatAmt(p.amount)}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  {p.status === 'pending' ? (
                    <Button
                      label="Mark Settled & Log"
                      small
                      icon="checkmark-circle-outline"
                      style={{ flex: 1 }}
                      onPress={() => handleSettlePledge(p.id, p.personName, p.amount)}
                    />
                  ) : null}
                  <Button label="Delete" small variant="danger" onPress={() => removePledge(p.id)} />
                </View>
              </Card>
            ))
          )}
        </View>
      )}

      {/* Add Occasion Modal */}
      <SheetModal visible={occModal} onClose={() => setOccModal(false)} title="New Gift Occasion">
        <InputField label="Person Name" value={occPerson} onChangeText={setOccPerson} placeholder="e.g. Ama Boateng" />
        <InputField label="Event Title" value={occTitle} onChangeText={setOccTitle} placeholder="e.g. 30th Birthday Dinner" />
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>OCCASION TYPE</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {(['birthday', 'wedding', 'funeral', 'naming', 'graduation', 'other'] as OccasionType[]).map((t) => (
            <Chip key={t} label={t[0].toUpperCase() + t.slice(1)} active={occType === t} onPress={() => setOccType(t)} />
          ))}
        </View>
        <DatePickerField label="Date" value={occDate} onChange={setOccDate} />
        <InputField label="Estimated Gift Amount (optional)" value={occAmount} onChangeText={setOccAmount} keyboardType="decimal-pad" placeholder="100" />
        <InputField label="Notes" value={occNotes} onChangeText={setOccNotes} placeholder="Gift idea or reminder details" />
        <Button label="Save Occasion & Remind" onPress={handleSaveOccasion} style={{ marginTop: 6 }} />
      </SheetModal>

      {/* Add Pledge Modal */}
      <SheetModal visible={plgModal} onClose={() => setPlgModal(false)} title="New Pledge / Contribution">
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="I Owe" active={plgDir === 'i_owe'} onPress={() => setPlgDir('i_owe')} />
          <Chip label="Owed to Me" active={plgDir === 'owed_to_me'} onPress={() => setPlgDir('owed_to_me')} />
        </View>
        <InputField label="Person / Group" value={plgPerson} onChangeText={setPlgPerson} placeholder="e.g. Kojo & Akosua" />
        <InputField label="Occasion" value={plgOccasion} onChangeText={setPlgOccasion} placeholder="e.g. Wedding Contribution" />
        <InputField label="Amount" value={plgAmount} onChangeText={setPlgAmount} keyboardType="decimal-pad" placeholder="250" />
        <DatePickerField label="Due Date" value={plgDue} onChange={setPlgDue} allowClear />
        <InputField label="Notes" value={plgNotes} onChangeText={setPlgNotes} placeholder="Optional details" />
        <Button label="Save Pledge" onPress={handleSavePledge} style={{ marginTop: 6 }} />
      </SheetModal>
    </Screen>
  );
}
