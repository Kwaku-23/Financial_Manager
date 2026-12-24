import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleProp,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { BRAND } from '../theme/colors';
import { formatDateFull, shiftDateISO, todayISO } from '../utils/format';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseISO(value?: string | null): { y: number; m: number; d: number } | null {
  if (!value) return null;
  const parts = value.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return { y: parts[0], m: parts[1] - 1, d: parts[2] };
}

function toISO(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function DatePickerField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  allowClear = false,
  containerStyle,
}: {
  label?: string;
  value: string;
  onChange: (nextISO: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);

  const today = todayISO();
  const initialParsed = parseISO(value) ?? parseISO(today)!;
  const [viewYear, setViewYear] = useState(initialParsed.y);
  const [viewMonth, setViewMonth] = useState(initialParsed.m);

  const openPicker = () => {
    const p = parseISO(value) ?? parseISO(today)!;
    setViewYear(p.y);
    setViewMonth(p.m);
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const selectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const displayText = value?.trim() ? formatDateFull(value) : placeholder;

  return (
    <View style={[{ marginBottom: 12 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: colors.textSecondary,
            marginBottom: 6,
            textTransform: 'uppercase',
            letterSpacing: 0.4,
          }}
        >
          {label}
        </Text>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.82}
        onPress={openPicker}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: colors.inputBg,
          borderColor: colors.inputBorder,
          borderWidth: 1,
          borderRadius: 14,
          paddingLeft: 14,
          paddingRight: 8,
          paddingVertical: 8,
          minHeight: 48,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: 15,
            fontWeight: '600',
            color: value?.trim() ? colors.text : colors.textMuted,
            flex: 1,
          }}
        >
          {displayText}
        </Text>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            backgroundColor: colors.isDark ? BRAND.cream : BRAND.emerald,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 10,
          }}
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={colors.isDark ? BRAND.emerald : BRAND.cream}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '800',
              color: colors.isDark ? BRAND.emerald : BRAND.cream,
            }}
          >
            Date
          </Text>
        </View>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 20,
          }}
        >
          <Pressable
            style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
            onPress={() => setOpen(false)}
          />
          <View
            style={{
              width: '100%',
              maxWidth: 360,
              backgroundColor: colors.surface,
              borderRadius: 24,
              padding: 18,
              borderWidth: 1,
              borderColor: colors.border,
              shadowColor: '#000',
              shadowOpacity: 0.28,
              shadowRadius: 16,
              elevation: 10,
            }}
          >
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="calendar" size={18} color={colors.isDark ? BRAND.cream : BRAND.emerald} />
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                  {label || 'Select Date'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={8}>
                <Ionicons name="close-circle" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Quick shortcuts */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {[
                { lbl: 'Today', iso: today },
                { lbl: 'Yesterday', iso: shiftDateISO(-1) },
                { lbl: '+1 wk', iso: shiftDateISO(7) },
                { lbl: '+1 mo', iso: shiftDateISO(30) },
              ].map((s) => {
                const active = value?.slice(0, 10) === s.iso;
                return (
                  <TouchableOpacity
                    key={s.lbl}
                    onPress={() => selectDate(s.iso)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? colors.chipActiveBg : colors.chipBg,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: active ? colors.chipActiveText : colors.chipText,
                      }}
                    >
                      {s.lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Month / Year controls */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <TouchableOpacity
                onPress={() => shiftMonth(-1)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-back" size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity
                onPress={() => shiftMonth(1)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="chevron-forward" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Weekday labels */}
            <View style={{ flexDirection: 'row', marginBottom: 4 }}>
              {WEEKDAYS.map((w) => (
                <Text
                  key={w}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontSize: 11,
                    fontWeight: '700',
                    color: colors.textMuted,
                    paddingVertical: 4,
                  }}
                >
                  {w}
                </Text>
              ))}
            </View>

            {/* Day grid */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {cells.map((day, idx) => {
                if (day === null) {
                  return <View key={`empty_${idx}`} style={{ width: '14.285%', height: 38 }} />;
                }
                const iso = toISO(viewYear, viewMonth, day);
                const isSelected = value?.slice(0, 10) === iso;
                const isToday = iso === today;
                return (
                  <TouchableOpacity
                    key={iso}
                    onPress={() => selectDate(iso)}
                    style={{
                      width: '14.285%',
                      height: 38,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isSelected
                          ? colors.isDark
                            ? BRAND.cream
                            : BRAND.emerald
                          : 'transparent',
                        borderWidth: isToday && !isSelected ? 1.5 : 0,
                        borderColor: colors.isDark ? BRAND.cream : BRAND.emerald,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected || isToday ? '800' : '600',
                          color: isSelected
                            ? colors.isDark
                              ? BRAND.emerald
                              : BRAND.cream
                            : colors.text,
                        }}
                      >
                        {day}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Footer */}
            <View style={{ flexDirection: 'row', justifyContent: allowClear ? 'space-between' : 'flex-end', marginTop: 12, gap: 10 }}>
              {allowClear && value ? (
                <TouchableOpacity onPress={() => selectDate('')} style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.expense }}>Clear Date</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
