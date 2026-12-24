import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as XLSX from 'xlsx';
import { useApp } from '../context/AppContext';
import { Badge, Button, Card, PageHeader, Screen, SectionHeader } from '../components/UI';
import { TransactionType } from '../types/finance';
import { formatDateShort, todayISO } from '../utils/format';
import { exportCsvReport, exportExcelReport, exportPdfReport } from '../utils/exportReports';

export default function DataSafetyScreen() {
  const {
    colors,
    settings,
    accounts,
    categories,
    transactions,
    budgets,
    investments,
    debts,
    auditLogs,
    formatAmt,
    restoreTransaction,
    importTransactionsBatch,
    clearAllData,
  } = useApp();

  const [busy, setBusy] = useState(false);

  const deletedTx = useMemo(() => transactions.filter((t) => t.isDeleted), [transactions]);
  const bundle = { settings, accounts, categories, transactions, budgets, investments, debts };

  const runExport = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Export failed', String(e));
    } finally {
      setBusy(false);
    }
  };

  const importCSV = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const file = new File(asset.uri);
      const text = await file.text();
      const wb = XLSX.read(text, { type: 'string' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
      if (rows.length === 0) {
        Alert.alert('Empty CSV', 'No rows were found in that file.');
        return;
      }
      const defaultAccId = accounts[0]?.id;
      if (!defaultAccId) {
        Alert.alert('No Account', 'Create an account first.');
        return;
      }
      const parsed = rows
        .map((r) => {
          const amt = parseFloat(String(r.Amount ?? r.amount ?? '0').replace(/[^0-9.-]/g, ''));
          if (!amt || isNaN(amt)) return null;
          const rawType = String(r.Type ?? r.type ?? (amt < 0 ? 'expense' : 'income')).toLowerCase();
          const type: TransactionType =
            rawType.includes('inc') ? 'income'
            : rawType.includes('trans') ? 'transfer'
            : rawType.includes('gift_rec') ? 'gift_received'
            : rawType.includes('gift_giv') ? 'gift_given'
            : 'expense';
          return {
            type,
            amount: Math.abs(amt),
            currency: String(r.Currency ?? r.currency ?? settings.baseCurrency),
            accountId: defaultAccId,
            date: String(r.Date ?? r.date ?? todayISO()).slice(0, 10),
            note: String(r.Note ?? r.note ?? r.Description ?? 'Imported CSV row'),
            personName: r.Person ? String(r.Person) : null,
            occasion: r.Occasion ? String(r.Occasion) : null,
            tags: ['imported'],
          };
        })
        .filter(Boolean) as any[];

      Alert.alert(
        'Confirm CSV Import',
        `Ready to import ${parsed.length} transaction(s) into "${accounts[0].name}". Continue?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Import',
            onPress: async () => {
              const count = await importTransactionsBatch(parsed);
              Alert.alert('Imported', `Successfully imported ${count} transactions.`);
            },
          },
        ]
      );
    } catch (e) {
      Alert.alert('Import failed', String(e));
    }
  };

  return (
    <Screen>
      <PageHeader title="Data Safety & Export" subtitle="Backup, import, restore & audit trail" onBack={() => router.back()} />

      <SectionHeader title="Export Full Report" subtitle="PDF includes Net Worth, Accounts, Categories, Investments, Gifts & Transactions" />
      <Card style={{ gap: 10 }}>
        <Button label="Export PDF Report" icon="document-text-outline" disabled={busy} onPress={() => runExport(() => exportPdfReport(bundle))} />
        <Button label="Export Excel (.xlsx)" variant="secondary" icon="grid-outline" disabled={busy} onPress={() => runExport(() => exportExcelReport(bundle))} />
        <Button label="Export CSV" variant="secondary" icon="download-outline" disabled={busy} onPress={() => runExport(() => exportCsvReport(bundle))} />
      </Card>

      <SectionHeader title="Import Data" subtitle="Supports CSV with Date, Type, Amount, Note columns" />
      <Card>
        <Button label="Import Transactions from CSV" icon="cloud-upload-outline" variant="secondary" onPress={importCSV} />
      </Card>

      {deletedTx.length > 0 ? (
        <>
          <SectionHeader title={`Recently Deleted (${deletedTx.length})`} subtitle="Undo or restore deleted entries" />
          <Card style={{ gap: 10 }}>
            {deletedTx.map((tx) => (
              <View key={tx.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tx.note || tx.type}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {formatAmt(tx.amount, tx.currency)} · {formatDateShort(tx.date)}
                  </Text>
                </View>
                <Button label="Restore" small variant="secondary" onPress={() => restoreTransaction(tx.id)} />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Audit Log" subtitle="Recent create, edit, delete & reconciliation history" />
      <Card style={{ gap: 10 }}>
        {auditLogs.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>No audit entries recorded yet.</Text>
        ) : (
          auditLogs.slice(0, 25).map((log) => (
            <View key={log.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                <Badge
                  label={log.action.toUpperCase()}
                  tone={log.action === 'delete' ? 'expense' : log.action === 'create' || log.action === 'restore' ? 'income' : 'info'}
                />
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{formatDateShort(log.createdAt)}</Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.text }}>{log.summary}</Text>
            </View>
          ))
        )}
      </Card>

      <SectionHeader title="Database Controls" />
      <Card style={{ gap: 10 }}>
        <Button
          label="Clear All Financial Data"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            Alert.alert('Clear Everything', 'Delete all local accounts, transactions, goals, and investments?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear All', style: 'destructive', onPress: clearAllData },
            ])
          }
        />
      </Card>
    </Screen>
  );
}
