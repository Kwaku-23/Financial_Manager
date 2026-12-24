import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { BRAND } from '../theme/colors';
import { simpleHash } from '../utils/id';
import { useApp } from '../context/AppContext';

export function AppLockScreen() {
  const { settings, hasPin, unlockApp, verifyPinHash } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const tryBiometric = async () => {
    if (!settings.biometricEnabled) return;
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) return;
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock The Accountant',
        fallbackLabel: 'Use PIN',
      });
      if (res.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        unlockApp();
      }
    } catch {
      // Fall back silently to PIN
    }
  };

  useEffect(() => {
    if (settings.biometricEnabled) {
      tryBiometric();
    }
  }, []);

  const handleDigit = async (digit: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setError('');
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      if (!hasPin) {
        unlockApp();
        return;
      }
      const ok = await verifyPinHash(simpleHash(next));
      if (ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        unlockApp();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setError('Incorrect PIN. Try again.');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];

  return (
    <View style={styles.container}>
      <View style={{ alignItems: 'center', marginTop: 40 }}>
        <Image
          source={require('../../assets/icon.png')}
          style={{
            width: 80,
            height: 80,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: 'rgba(248,231,201,0.35)',
            marginBottom: 18,
          }}
        />
        <Text style={styles.title}>The Accountant</Text>
        <Text style={styles.subtitle}>
          {hasPin ? 'Enter your 4-digit PIN to continue' : 'Authenticate to access your finances'}
        </Text>

        <View style={styles.dotsRow}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i < pin.length ? BRAND.cream : 'rgba(248,231,201,0.22)' },
              ]}
            />
          ))}
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : <View style={{ height: 22 }} />}
      </View>

      <View style={styles.pad}>
        {keys.map((k) => {
          if (k === 'bio') {
            return (
              <TouchableOpacity
                key={k}
                style={styles.key}
                onPress={tryBiometric}
                disabled={!settings.biometricEnabled}
              >
                {settings.biometricEnabled ? (
                  <Ionicons name="finger-print" size={28} color={BRAND.cream} />
                ) : null}
              </TouchableOpacity>
            );
          }
          if (k === 'del') {
            return (
              <TouchableOpacity
                key={k}
                style={styles.key}
                onPress={() => setPin((p) => p.slice(0, -1))}
              >
                <Ionicons name="backspace-outline" size={26} color={BRAND.cream} />
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity key={k} style={styles.keyCircle} onPress={() => handleDigit(k)}>
              <Text style={styles.keyText}>{k}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BRAND.emerald,
    justifyContent: 'space-between',
    paddingVertical: 56,
    paddingHorizontal: 30,
    zIndex: 9999,
  },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: BRAND.cream,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: BRAND.cream,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(248,231,201,0.75)',
    marginTop: 6,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 28,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  errorText: {
    color: '#FCA5A5',
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    height: 22,
  },
  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 18,
    paddingHorizontal: 14,
  },
  key: {
    width: '30%',
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyCircle: {
    width: '30%',
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(248,231,201,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    color: BRAND.cream,
    fontSize: 26,
    fontWeight: '700',
  },
});
