import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Transaction } from '../types/finance';
import { formatDateShort } from '../utils/format';

export function TransactionRow({
  tx,
  onPress,
}: {
  tx: Transaction;
  onPress?: () => void;
}) {
  const { colors, categories, accounts, investments, formatAmt } = useApp();
  const cat = categories.find((c) => c.id === tx.categoryId);
  const acc = accounts.find((a) => a.id === tx.accountId);
  const toAcc = tx.toAccountId ? accounts.find((a) => a.id === tx.toAccountId) : null;
  const inv = tx.investmentId ? investments.find((i) => i.id === tx.investmentId) : null;

  const isIncome = tx.type === 'income' || tx.type === 'gift_received';
  const isTransfer = tx.type === 'transfer';
  const isInvestment = tx.type === 'investment';
  const isGift = tx.type.startsWith('gift_');

  const iconName: keyof typeof Ionicons.glyphMap = isTransfer
    ? 'swap-horizontal-outline'
    : isInvestment
    ? 'trending-up-outline'
    : (cat?.icon as keyof typeof Ionicons.glyphMap) ||
      (isGift ? 'gift-outline' : isIncome ? 'arrow-down-circle-outline' : 'pricetag-outline');

  const iconBg = isTransfer
    ? colors.infoBg
    : isInvestment
    ? colors.investmentBg
    : isGift
    ? colors.giftBg
    : isIncome
    ? colors.incomeBg
    : colors.surfaceAlt;
  const iconColor = isTransfer
    ? colors.info
    : isInvestment
    ? colors.investment
    : isGift
    ? colors.gift
    : isIncome
    ? colors.income
    : colors.isDark
    ? colors.cream
    : cat?.color ?? colors.emerald;

  const title =
    tx.note?.trim() ||
    (isTransfer
      ? `Transfer to ${toAcc?.name ?? 'Account'}`
      : isInvestment
      ? `Invest in ${inv?.name ?? 'Holding'}`
      : isGift
      ? `${tx.personName ?? 'Gift'}${tx.occasion ? ` · ${tx.occasion}` : ''}`
      : cat?.name ?? tx.type.replace('_', ' '));

  const subtitle = isTransfer
    ? `${acc?.name ?? 'Account'} → ${toAcc?.name ?? 'Account'}`
    : isInvestment
    ? `${acc?.name ?? 'Account'} → ${inv?.name ?? 'Investment'}`
    : `${cat?.name ?? tx.type.replace('_', ' ')} · ${acc?.name ?? 'Account'}${tx.personName ? ` · ${tx.personName}` : ''}`;

  const amountColor = isTransfer
    ? colors.text
    : isInvestment
    ? colors.investment
    : tx.type === 'gift_owed'
    ? colors.warning
    : isIncome
    ? colors.income
    : colors.expense;

  const prefix = isTransfer || isInvestment ? '' : tx.type === 'gift_owed' ? '' : isIncome ? '+' : '-';

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 11,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: iconBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={iconName} size={20} color={iconColor} />
      </View>

      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
          {title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textMuted, flexShrink: 1 }}>
            {subtitle}
          </Text>
          {tx.isRecurring ? <Ionicons name="repeat-outline" size={12} color={colors.info} /> : null}
        </View>
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: amountColor }}>
          {prefix}
          {formatAmt(tx.amount, tx.currency)}
        </Text>
        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
          {tx.type === 'gift_owed' ? 'Owed' : isInvestment ? 'Invest' : formatDateShort(tx.date)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
