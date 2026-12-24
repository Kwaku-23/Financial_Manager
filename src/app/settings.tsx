import React, { useState } from 'react';
import { Alert, Switch, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useApp } from '../context/AppContext';
import { Button, Card, Chip, InputField, PageHeader, Screen, SectionHeader, SheetModal } from '../components/UI';
import { BRAND } from '../theme/colors';
import { DashboardWidgetKey, DEFAULT_CURRENCIES, DEFAULT_DASHBOARD_WIDGETS } from '../types/finance';
import { simpleHash } from '../utils/id';
import { sendLocalAlert } from '../utils/notifications';

const WIDGET_LABELS: Record<DashboardWidgetKey, string> = {
  net_worth: 'Net Worth Hero Card',
  cashflow: 'Monthly Income vs. Expenses',
  quick_templates: '1-Tap Quick-Add Templates',
  accounts: 'Accounts & Wallets Carousel',
  health_score: 'Financial Health Score Badge',
  budget_alerts: 'Budget Overspend Alerts',
  upcoming: 'Upcoming Bills & Gift Occasions',
  insights: 'Personal Insights Strip',
  money_checkin: 'Monthly Money Check-In Card',
  recent_tx: 'Recent Activity Feed',
};

export default function SettingsScreen() {
  const {
    colors,
    settings,
    hasPin,
    systemScheme,
    updateSettings,
    setThemeMode,
    toggleHideBalances,
    setPinHash,
    lockApp,
  } = useApp();

  const [pinModal, setPinModal] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [ratesModal, setRatesModal] = useState(false);
  const [draftRates, setDraftRates] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const c of DEFAULT_CURRENCIES) out[c.code] = String(settings.currencyRates[c.code] ?? c.usdRate);
    return out;
  });

  const handleSetPin = async () => {
    if (!/^\d{4}$/.test(newPin)) {
      Alert.alert('4 Digits Required', 'Please enter exactly 4 numeric digits.');
      return;
    }
    await setPinHash(simpleHash(newPin));
    await updateSettings({ appLockEnabled: true });
    setNewPin('');
    setPinModal(false);
    Alert.alert('PIN Enabled', 'The Accountant will now lock with your 4-digit PIN.');
  };

  const toggleBiometrics = async (val: boolean) => {
    if (val) {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        Alert.alert('Not Available', 'Set up fingerprint or Face ID in your device settings first.');
        return;
      }
      await updateSettings({ biometricEnabled: true, appLockEnabled: true });
    } else {
      await updateSettings({ biometricEnabled: false });
    }
  };

  const saveRates = async () => {
    const next: Record<string, number> = { ...settings.currencyRates };
    for (const [code, str] of Object.entries(draftRates)) {
      const num = parseFloat(str);
      if (num > 0) next[code] = num;
    }
    await updateSettings({ currencyRates: next });
    setRatesModal(false);
  };

  const toggleWidget = (key: DashboardWidgetKey) => {
    const active = settings.dashboardWidgets.includes(key);
    const next = active
      ? settings.dashboardWidgets.filter((k) => k !== key)
      : [...settings.dashboardWidgets, key];
    if (next.length === 0) return;
    updateSettings({ dashboardWidgets: next });
  };

  const moveWidget = (key: DashboardWidgetKey, dir: -1 | 1) => {
    const idx = settings.dashboardWidgets.indexOf(key);
    if (idx < 0) return;
    const target = idx + dir;
    if (target < 0 || target >= settings.dashboardWidgets.length) return;
    const copy = [...settings.dashboardWidgets];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateSettings({ dashboardWidgets: copy });
  };

  return (
    <Screen>
      <PageHeader title="Settings & Security" subtitle="Appearance, lock, currencies & widgets" onBack={() => router.back()} />

      <SectionHeader title="Appearance & Privacy" />
      <Card style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Theme Mode</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {settings.themeMode === 'system'
                ? `Following device (${systemScheme})`
                : `Manual (${settings.themeMode})`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip
              label="Device"
              icon="phone-portrait-outline"
              active={settings.themeMode === 'system'}
              onPress={() => setThemeMode('system')}
            />
            <Chip
              label="Light"
              icon="sunny-outline"
              active={settings.themeMode === 'light'}
              onPress={() => setThemeMode('light')}
            />
            <Chip
              label="Dark"
              icon="moon-outline"
              active={settings.themeMode === 'dark'}
              onPress={() => setThemeMode('dark')}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Hide Balances Mode</Text>
          <Switch value={settings.hideBalances} onValueChange={toggleHideBalances} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
      </Card>

      <SectionHeader title="App Lock (PIN & Biometrics)" />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>App Lock Enabled</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{hasPin ? '4-digit PIN configured' : 'No PIN set yet'}</Text>
          </View>
          <Switch
            value={settings.appLockEnabled}
            onValueChange={(v) => {
              if (v && !hasPin && !settings.biometricEnabled) setPinModal(true);
              else updateSettings({ appLockEnabled: v });
            }}
            trackColor={{ true: BRAND.emeraldLight }}
          />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Fingerprint / Face ID</Text>
          <Switch value={settings.biometricEnabled} onValueChange={toggleBiometrics} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label={hasPin ? 'Change PIN' : 'Set 4-Digit PIN'} small variant="secondary" style={{ flex: 1 }} onPress={() => setPinModal(true)} />
          {hasPin ? (
            <Button label="Remove PIN" small variant="danger" onPress={async () => { await setPinHash(null); await updateSettings({ appLockEnabled: false }); }} />
          ) : null}
        </View>
        {settings.appLockEnabled ? (
          <Button label="Lock App Now" small icon="lock-closed-outline" onPress={lockApp} />
        ) : null}
      </Card>

      <SectionHeader title="Multi-Currency & Exchange Rates" subtitle="All net worth & reports convert to your base currency" />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DEFAULT_CURRENCIES.map((c) => (
            <Chip
              key={c.code}
              label={`${c.code} (${c.symbol})`}
              active={settings.baseCurrency === c.code}
              onPress={() => updateSettings({ baseCurrency: c.code })}
            />
          ))}
        </View>
        <Button label="Edit Exchange Rates" small variant="secondary" icon="swap-horizontal-outline" onPress={() => setRatesModal(true)} />
      </Card>

      <SectionHeader title="Notifications" />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Bill Due Reminders</Text>
          <Switch value={settings.billRemindersEnabled} onValueChange={(v) => updateSettings({ billRemindersEnabled: v })} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Goal & Budget Alerts</Text>
          <Switch value={settings.goalAlertsEnabled} onValueChange={(v) => updateSettings({ goalAlertsEnabled: v })} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Unusual Spending Alerts</Text>
          <Switch value={settings.unusualSpendAlertsEnabled} onValueChange={(v) => updateSettings({ unusualSpendAlertsEnabled: v })} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Gift Occasion Reminders</Text>
          <Switch value={settings.giftRemindersEnabled} onValueChange={(v) => updateSettings({ giftRemindersEnabled: v })} trackColor={{ true: BRAND.emeraldLight }} />
        </View>
        <Button
          label="Send Test Notification"
          small
          variant="secondary"
          icon="notifications-outline"
          onPress={async () => {
            const ok = await sendLocalAlert('The Accountant', 'Local bill & gift reminders are working!');
            if (!ok) Alert.alert('Permission needed', 'Allow notifications on your device (note: remote push requires a dev build; local reminders work on device).');
          }}
        />
      </Card>

      <SectionHeader title="Customize Dashboard" subtitle="Toggle visibility or reorder cards on Home" />
      <Card style={{ gap: 10 }}>
        {DEFAULT_DASHBOARD_WIDGETS.map((key) => {
          const active = settings.dashboardWidgets.includes(key);
          const idx = settings.dashboardWidgets.indexOf(key);
          return (
            <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={() => toggleWidget(key)}>
                <Ionicons name={active ? 'checkbox' : 'square-outline'} size={20} color={active ? (colors.isDark ? BRAND.cream : BRAND.emerald) : colors.textMuted} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: active ? colors.text : colors.textMuted }}>
                  {WIDGET_LABELS[key]}
                </Text>
              </TouchableOpacity>
              {active ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity onPress={() => moveWidget(key, -1)} disabled={idx === 0} style={{ opacity: idx === 0 ? 0.3 : 1 }}>
                    <Ionicons name="arrow-up-circle-outline" size={22} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => moveWidget(key, 1)} disabled={idx === settings.dashboardWidgets.length - 1} style={{ opacity: idx === settings.dashboardWidgets.length - 1 ? 0.3 : 1 }}>
                    <Ionicons name="arrow-down-circle-outline" size={22} color={colors.text} />
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

      <SectionHeader title="Home-Screen Quick-Add Widget" />
      <Card>
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          Inside <Text style={{ fontWeight: '800' }}>Expo Go</Text>, OS home-screen widgets aren't supported because Android/iOS require native widget extensions. Use the floating <Text style={{ fontWeight: '800' }}>+</Text> button and <Text style={{ fontWeight: '800' }}>1-Tap Quick-Add Templates</Text> on Home for instant logging now — and when you later create an EAS development/production build, this deep link opens Quick Add directly:
        </Text>
        <View style={{ backgroundColor: colors.surfaceAlt, padding: 10, borderRadius: 10, marginTop: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>theaccountant://quick-add?type=expense</Text>
        </View>
      </Card>

      {/* PIN Modal */}
      <SheetModal visible={pinModal} onClose={() => setPinModal(false)} title="Set 4-Digit PIN">
        <InputField
          label="New PIN"
          value={newPin}
          onChangeText={(t) => setNewPin(t.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={4}
          placeholder="••••"
        />
        <Button label="Save PIN & Enable Lock" onPress={handleSetPin} />
      </SheetModal>

      {/* Exchange Rates Modal */}
      <SheetModal visible={ratesModal} onClose={() => setRatesModal(false)} title="Exchange Rates (per 1 USD)">
        {DEFAULT_CURRENCIES.map((c) => (
          <InputField
            key={c.code}
            label={`${c.code} — ${c.name}`}
            value={draftRates[c.code] ?? ''}
            onChangeText={(v) => setDraftRates((prev) => ({ ...prev, [c.code]: v }))}
            keyboardType="decimal-pad"
          />
        ))}
        <Button label="Save Exchange Rates" onPress={saveRates} />
      </SheetModal>
    </Screen>
  );
}
