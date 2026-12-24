import React from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { Chip, Card, PageHeader, Screen, SectionHeader } from '../../components/UI';
import { BRAND } from '../../theme/colors';
import { getNetWorth } from '../../utils/analytics';

interface HubItem {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  tint: string;
}

export default function MoreScreen() {
  const {
    colors,
    settings,
    accounts,
    investments,
    debts,
    formatAmt,
    setThemeMode,
    systemScheme,
    toggleHideBalances,
  } = useApp();

  const nw = getNetWorth(accounts, investments, debts, settings.baseCurrency, settings.currencyRates);

  const wealthItems: HubItem[] = [
    {
      title: 'Investments Portfolio',
      subtitle: `${investments.length} holdings · ${formatAmt(nw.investTotal, undefined, { compact: true })}`,
      icon: 'trending-up-outline',
      route: '/investments',
      tint: '#064E3B',
    },
    {
      title: 'Insights & Reports',
      subtitle: 'Trends, forecasts, health score & tax summary',
      icon: 'analytics-outline',
      route: '/insights',
      tint: '#0F766E',
    },
    {
      title: 'Accounts & Reconciliation',
      subtitle: `${accounts.length} wallets · Match real balances`,
      icon: 'wallet-outline',
      route: '/accounts',
      tint: '#B45309',
    },
    {
      title: 'Monthly Money Check-In',
      subtitle: 'Guided review of your month',
      icon: 'sparkles-outline',
      route: '/checkin',
      tint: '#9A3412',
    },
  ];

  const systemItems: HubItem[] = [
    {
      title: 'Categories & Tags',
      subtitle: 'Create custom categories & icons',
      icon: 'pricetags-outline',
      route: '/categories',
      tint: '#047857',
    },
    {
      title: 'Data Safety & Export',
      subtitle: 'PDF, Excel, CSV export/import & audit log',
      icon: 'shield-checkmark-outline',
      route: '/data-safety',
      tint: '#1D4ED8',
    },
    {
      title: 'Settings, Security & Widgets',
      subtitle: 'App lock, currency rates, dark mode & dashboard',
      icon: 'settings-outline',
      route: '/settings',
      tint: '#334155',
    },
  ];

  const renderTile = (item: HubItem) => (
    <TouchableOpacity
      key={item.title}
      activeOpacity={0.82}
      onPress={() => router.push(item.route as never)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 13,
          backgroundColor: colors.isDark ? colors.surfaceAlt : `${item.tint}18`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={item.icon} size={20} color={colors.isDark ? colors.cream : item.tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.title}</Text>
        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>{item.subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <Screen>
      <PageHeader title="Wealth & Tools" subtitle="Investments, analytics, safety & preferences" />

      {/* Quick Portfolio Banner */}
      <Card dark onPress={() => router.push('/investments')} style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(248,231,201,0.72)', letterSpacing: 1 }}>
              NET WORTH SNAPSHOT
            </Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: BRAND.cream, marginTop: 3 }}>
              {formatAmt(nw.netWorth)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 11, color: 'rgba(248,231,201,0.72)' }}>Invest P/L</Text>
            <Text
              style={{
                fontSize: 15,
                fontWeight: '800',
                color: nw.investGain >= 0 ? '#6EE7B7' : '#FCA5A5',
                marginTop: 2,
              }}
            >
              {formatAmt(nw.investGain, undefined, { signed: true })}
            </Text>
          </View>
        </View>
      </Card>

      <SectionHeader title="Wealth & Insights" />
      <Card style={{ paddingVertical: 4 }}>
        {wealthItems.map((it, idx) => (
          <View key={it.title} style={{ borderBottomWidth: idx < wealthItems.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            {renderTile(it)}
          </View>
        ))}
      </Card>

      <SectionHeader title="Safety & Configuration" />
      <Card style={{ paddingVertical: 4 }}>
        {systemItems.map((it, idx) => (
          <View key={it.title} style={{ borderBottomWidth: idx < systemItems.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            {renderTile(it)}
          </View>
        ))}
      </Card>

      <SectionHeader title="Quick Comfort Toggles" />
      <Card style={{ gap: 12 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="contrast-outline" size={20} color={colors.text} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Theme</Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {settings.themeMode === 'system' ? `Device (${systemScheme})` : settings.themeMode}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip label="Device" active={settings.themeMode === 'system'} onPress={() => setThemeMode('system')} />
            <Chip label="Light" active={settings.themeMode === 'light'} onPress={() => setThemeMode('light')} />
            <Chip label="Dark" active={settings.themeMode === 'dark'} onPress={() => setThemeMode('dark')} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="eye-off-outline" size={20} color={colors.text} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Hide Balances Mode</Text>
          </View>
          <Switch value={settings.hideBalances} onValueChange={toggleHideBalances} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
      </Card>
    </Screen>
  );
}
