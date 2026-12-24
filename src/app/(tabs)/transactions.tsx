import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { Button, Card, Chip, EmptyState, PageHeader, Screen, SheetModal } from '../../components/UI';
import { TransactionRow } from '../../components/TransactionRow';
import { TransactionType } from '../../types/finance';
import { formatDateFull } from '../../utils/format';

type FilterType = 'all' | TransactionType;
type SortMode = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export default function TransactionsScreen() {
  const { colors, transactions, accounts, categories, formatAmt } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');
  const [filterOpen, setFilterOpen] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (!tx.isDeleted) tx.tags.forEach((t) => set.add(t));
    }
    return Array.from(set).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (tx.isDeleted) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (accountFilter !== 'all' && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (tagFilter !== 'all' && !tx.tags.includes(tagFilter)) return false;
      if (q) {
        const catName = categories.find((c) => c.id === tx.categoryId)?.name ?? '';
        const accName = accounts.find((a) => a.id === tx.accountId)?.name ?? '';
        const hay = `${tx.note ?? ''} ${catName} ${accName} ${tx.personName ?? ''} ${tx.occasion ?? ''} ${tx.tags.join(' ')} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'date_desc') return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      if (sortMode === 'date_asc') return a.date.localeCompare(b.date);
      if (sortMode === 'amount_desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });
    return list;
  }, [transactions, search, typeFilter, accountFilter, categoryFilter, tagFilter, sortMode, categories, accounts]);

  const grouped = useMemo(() => {
    if (sortMode.startsWith('amount')) {
      return [{ label: 'Sorted by Amount', items: filtered }];
    }
    const map = new Map<string, typeof filtered>();
    for (const tx of filtered) {
      const key = tx.date.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(tx);
    }
    return Array.from(map.entries()).map(([date, items]) => ({
      label: formatDateFull(date),
      items,
    }));
  }, [filtered, sortMode]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      if (tx.type === 'income' || tx.type === 'gift_received') inc += tx.amount;
      else if (tx.type === 'expense' || tx.type === 'gift_given') exp += tx.amount;
    }
    return { inc, exp };
  }, [filtered]);

  const activeFiltersCount =
    (accountFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (tagFilter !== 'all' ? 1 : 0);

  return (
    <Screen>
      <PageHeader
        title="Activity"
        subtitle={`${filtered.length} transactions`}
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => router.push('/data-safety')}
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
              <Ionicons name="download-outline" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setFilterOpen(true)}
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: activeFiltersCount > 0 ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: activeFiltersCount > 0 ? colors.primary : colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="funnel-outline"
                size={18}
                color={activeFiltersCount > 0 ? colors.primaryText : colors.text}
              />
            </TouchableOpacity>
          </View>
        }
      />

      {/* Search bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: colors.surface,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 12,
          paddingVertical: 10,
          marginBottom: 12,
        }}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search notes, people, tags, categories..."
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: '500' }}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Type filter pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
        {(
          [
            ['all', 'All'],
            ['expense', 'Expenses'],
            ['income', 'Income'],
            ['transfer', 'Transfers'],
            ['investment', 'Invest'],
            ['gift_given', 'Gifts Given'],
            ['gift_received', 'Gifts Recv'],
            ['gift_owed', 'Owed'],
          ] as [FilterType, string][]
        ).map(([k, lbl]) => (
          <Chip key={k} label={lbl} active={typeFilter === k} onPress={() => setTypeFilter(k)} />
        ))}
      </ScrollView>

      {/* Filtered summary */}
      <Card style={{ flexDirection: 'row', paddingVertical: 12, marginBottom: 14 }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>INFLOW</Text>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.income, marginTop: 2 }}>
            {formatAmt(totals.inc)}
          </Text>
        </View>
        <View style={{ width: 1, backgroundColor: colors.border }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>OUTFLOW</Text>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.expense, marginTop: 2 }}>
            {formatAmt(totals.exp)}
          </Text>
        </View>
        <View style={{ width: 1, backgroundColor: colors.border }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>NET</Text>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 2 }}>
            {formatAmt(totals.inc - totals.exp, undefined, { signed: true })}
          </Text>
        </View>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No matching transactions"
          subtitle="Try adjusting your search or filters, or log a new entry with the + button."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setTypeFilter('all');
            setAccountFilter('all');
            setCategoryFilter('all');
            setTagFilter('all');
          }}
        />
      ) : (
        grouped.map((g) => (
          <View key={g.label} style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6, marginLeft: 4 }}>
              {g.label}
            </Text>
            <Card style={{ paddingVertical: 4 }}>
              {g.items.map((tx, idx) => (
                <View
                  key={tx.id}
                  style={{
                    borderBottomWidth: idx < g.items.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <TransactionRow tx={tx} onPress={() => router.push(`/transaction/${tx.id}` as never)} />
                </View>
              ))}
            </Card>
          </View>
        ))
      )}

      <SheetModal visible={filterOpen} onClose={() => setFilterOpen(false)} title="Filter & Sort">
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>SORT BY</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {(
            [
              ['date_desc', 'Newest'],
              ['date_asc', 'Oldest'],
              ['amount_desc', 'Highest Amount'],
              ['amount_asc', 'Lowest Amount'],
            ] as [SortMode, string][]
          ).map(([k, lbl]) => (
            <Chip key={k} label={lbl} active={sortMode === k} onPress={() => setSortMode(k)} />
          ))}
        </View>

        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>ACCOUNT</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <Chip label="All Accounts" active={accountFilter === 'all'} onPress={() => setAccountFilter('all')} />
          {accounts.map((a) => (
            <Chip key={a.id} label={a.name} active={accountFilter === a.id} onPress={() => setAccountFilter(a.id)} />
          ))}
        </View>

        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>CATEGORY</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <Chip label="All Categories" active={categoryFilter === 'all'} onPress={() => setCategoryFilter('all')} />
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} active={categoryFilter === c.id} onPress={() => setCategoryFilter(c.id)} />
          ))}
        </View>

        {allTags.length > 0 ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8 }}>TAG</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
              <Chip label="All Tags" active={tagFilter === 'all'} onPress={() => setTagFilter('all')} />
              {allTags.map((t) => (
                <Chip key={t} label={`#${t}`} active={tagFilter === t} onPress={() => setTagFilter(t)} />
              ))}
            </View>
          </>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Reset"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              setAccountFilter('all');
              setCategoryFilter('all');
              setTagFilter('all');
              setSortMode('date_desc');
            }}
          />
          <Button label="Apply" style={{ flex: 1 }} onPress={() => setFilterOpen(false)} />
        </View>
      </SheetModal>
    </Screen>
  );
}
