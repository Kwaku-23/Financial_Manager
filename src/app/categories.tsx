import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { Button, Card, Chip, InputField, PageHeader, Screen, SectionHeader, SheetModal } from '../components/UI';
import { CategoryType } from '../types/finance';
import { makeId } from '../utils/id';

const ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'pricetag-outline',
  'restaurant-outline',
  'cart-outline',
  'car-outline',
  'home-outline',
  'flash-outline',
  'medkit-outline',
  'bag-handle-outline',
  'school-outline',
  'briefcase-outline',
  'gift-outline',
  'heart-outline',
  'shield-checkmark-outline',
  'trending-up-outline',
  'pie-chart-outline',
  'document-text-outline',
  'airplane-outline',
  'map-outline',
  'storefront-outline',
  'wallet-outline',
];

const SWATCHES = ['#064E3B', '#059669', '#0F766E', '#D97706', '#B45309', '#9A3412', '#1D4ED8', '#BE123C', '#7C3AED'];

const TYPE_TABS: { key: CategoryType; label: string }[] = [
  { key: 'expense', label: 'Expenses' },
  { key: 'income', label: 'Income' },
  { key: 'gift', label: 'Gifts' },
  { key: 'savings', label: 'Savings' },
  { key: 'investment', label: 'Investments' },
];

export default function CategoriesScreen() {
  const { colors, categories, transactions, saveCategory, removeCategory } = useApp();
  const [filterType, setFilterType] = useState<CategoryType>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [icon, setIcon] = useState<string>('pricetag-outline');
  const [color, setColor] = useState(SWATCHES[0]);

  const filtered = useMemo(() => categories.filter((c) => c.type === filterType), [categories, filterType]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.isDeleted) continue;
      for (const t of tx.tags) {
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [transactions]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a category name.');
      return;
    }
    await saveCategory({
      id: makeId('cat'),
      name: name.trim(),
      type: catType,
      icon,
      color,
      isCustom: true,
    });
    setName('');
    setModalOpen(false);
  };

  return (
    <Screen>
      <PageHeader
        title="Categories & Tags"
        subtitle="Income, expenses, gifts, savings & investments"
        onBack={() => router.back()}
        right={<Button label="Add" small icon="add" onPress={() => { setCatType(filterType); setModalOpen(true); }} />}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
        {TYPE_TABS.map((t) => (
          <Chip key={t.key} label={t.label} active={filterType === t.key} onPress={() => setFilterType(t.key)} />
        ))}
      </ScrollView>

      <Card style={{ paddingVertical: 6 }}>
        {filtered.length === 0 ? (
          <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 18 }}>
            No categories in this group yet. Tap Add to create one.
          </Text>
        ) : (
          filtered.map((c, idx) => (
            <View
              key={c.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 11,
                borderBottomWidth: idx < filtered.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: `${c.color}20`, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={c.icon as keyof typeof Ionicons.glyphMap} size={19} color={colors.isDark ? colors.cream : c.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{c.name}</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{c.isCustom ? 'Custom category' : 'Built-in'}</Text>
              </View>
              {c.isCustom ? (
                <TouchableOpacity onPress={() => removeCategory(c.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={colors.expense} />
                </TouchableOpacity>
              ) : null}
            </View>
          ))
        )}
      </Card>

      <SectionHeader title="Tags In Use" subtitle="Add new tags right inside Quick Add or Edit" />
      <Card>
        {tagCounts.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>No tags used yet.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {tagCounts.map(([tag, count]) => (
              <Chip key={tag} label={`#${tag} (${count})`} />
            ))}
          </View>
        )}
      </Card>

      <SheetModal visible={modalOpen} onClose={() => setModalOpen(false)} title="New Custom Category">
        <InputField label="Category Name" value={name} onChangeText={setName} placeholder="e.g. Treasury Bills, Car Savings, Tithe" />
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>TYPE</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {TYPE_TABS.map((t) => (
            <Chip key={t.key} label={t.label} active={catType === t.key} onPress={() => setCatType(t.key)} />
          ))}
        </View>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 }}>ICON</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {ICONS.map((ic) => (
            <TouchableOpacity
              key={ic}
              onPress={() => setIcon(ic)}
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: icon === ic ? colors.primary : colors.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={ic} size={20} color={icon === ic ? colors.primaryText : colors.text} />
            </TouchableOpacity>
          ))}
        </View>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 }}>COLOR</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          {SWATCHES.map((sw) => (
            <TouchableOpacity
              key={sw}
              onPress={() => setColor(sw)}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: sw,
                borderWidth: color === sw ? 3 : 0,
                borderColor: colors.text,
              }}
            />
          ))}
        </View>
        <Button label="Save Category" onPress={handleSave} />
      </SheetModal>
    </Screen>
  );
}
