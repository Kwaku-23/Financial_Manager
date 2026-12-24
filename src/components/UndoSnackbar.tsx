import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { BRAND } from '../theme/colors';

export function UndoSnackbar() {
  const { undoBanner, undoDeleteTransaction, dismissUndo } = useApp();
  if (!undoBanner) return null;

  return (
    <View
      style={{
        position: 'absolute',
        bottom: 92,
        left: 16,
        right: 16,
        backgroundColor: BRAND.emeraldDeep,
        borderWidth: 1,
        borderColor: BRAND.cream,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 13,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 999,
        shadowColor: '#000',
        shadowOpacity: 0.28,
        shadowRadius: 10,
        elevation: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <Ionicons name="trash-outline" size={18} color={BRAND.cream} />
        <Text style={{ color: BRAND.cream, fontSize: 13, fontWeight: '600', flex: 1 }} numberOfLines={1}>
          {undoBanner.label}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <TouchableOpacity onPress={() => undoDeleteTransaction(undoBanner.txId)}>
          <Text style={{ color: '#34D399', fontSize: 13, fontWeight: '800', letterSpacing: 0.4 }}>UNDO</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={dismissUndo} hitSlop={8}>
          <Ionicons name="close" size={18} color={BRAND.cream} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
