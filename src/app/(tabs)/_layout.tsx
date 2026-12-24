import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../context/AppContext';
import { BRAND } from '../../theme/colors';

function QuickAddButton() {
  const { colors } = useApp();
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        router.push('/quick-add');
      }}
      style={[
        styles.fab,
        {
          backgroundColor: colors.isDark ? BRAND.cream : BRAND.emerald,
          borderColor: colors.bg,
        },
      ]}
    >
      <Ionicons name="add" size={30} color={colors.isDark ? BRAND.emerald : BRAND.cream} />
    </TouchableOpacity>
  );
}

export default function TabsLayout() {
  const { colors } = useApp();

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.tabActive,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarStyle: {
            backgroundColor: colors.tabBarBg,
            borderTopColor: 'rgba(248,231,201,0.12)',
            borderTopWidth: 1,
            height: Platform.OS === 'ios' ? 84 : 68,
            paddingTop: 8,
            paddingBottom: Platform.OS === 'ios' ? 26 : 10,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={size - 1} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: 'Activity',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size - 1} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="gifts"
          options={{
            title: 'Gifts',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'gift' : 'gift-outline'} size={size - 1} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="plan"
          options={{
            title: 'Plan',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={size - 1} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'Wealth',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size - 1} color={String(color)} />
            ),
          }}
        />
      </Tabs>
      <QuickAddButton />
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    bottom: Platform.OS === 'ios' ? 98 : 82,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    shadowColor: '#04271E',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
});
