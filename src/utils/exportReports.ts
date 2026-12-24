import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import * as XLSX from 'xlsx';
import { Alert } from 'react-native';
import {
  Account,
  AppSettings,
  Budget,
  Category,
  DebtLoan,
  InvestmentHolding,
  Transaction,
} from '../types/finance';
import { getGiftLedgerByPerson, getMonthCashflow, getNetWorth, getSpendingByCategory } from './analytics';
import { formatDateFull, formatDateShort, formatMoney, monthKey, todayISO } from './format';

export interface ExportBundle {
  settings: AppSettings;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  investments: InvestmentHolding[];
  debts: DebtLoan[];
}

function buildTransactionRows(bundle: ExportBundle) {
  const active = bundle.transactions.filter((t) => !t.isDeleted);
  return active.map((t) => ({
    Date: t.date,
    Type: t.type,
    Amount: t.amount,
    Currency: t.currency,
    Account: bundle.accounts.find((a) => a.id === t.accountId)?.name ?? '',
    ToAccount: t.toAccountId ? bundle.accounts.find((a) => a.id === t.toAccountId)?.name ?? '' : '',
    ToInvestment: t.investmentId ? bundle.investments.find((i) => i.id === t.investmentId)?.name ?? '' : '',
    Category: bundle.categories.find((c) => c.id === t.categoryId)?.name ?? '',
    Person: t.personName ?? '',
    Occasion: t.occasion ?? '',
    Tags: t.tags.join('; '),
    TaxFlag: t.isTaxDeductible ? 'Yes' : 'No',
    Note: t.note ?? '',
  }));
}

export async function exportCsvReport(bundle: ExportBundle): Promise<void> {
  const rows = buildTransactionRows(bundle);
  const headers = Object.keys(
    rows[0] ?? {
      Date: '',
      Type: '',
      Amount: '',
      Currency: '',
      Account: '',
      ToAccount: '',
      ToInvestment: '',
      Category: '',
      Person: '',
      Occasion: '',
      Tags: '',
      TaxFlag: '',
      Note: '',
    }
  );
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape((r as Record<string, unknown>)[h])).join(',')),
  ].join('\n');

  const file = new File(Paths.cache, `the_accountant_transactions_${todayISO()}.csv`);
  if (file.exists) file.delete();
  file.create();
  await file.write(csv);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export CSV Report' });
  } else {
    Alert.alert('CSV Saved', `Saved to ${file.uri}`);
  }
}

export async function exportExcelReport(bundle: ExportBundle): Promise<void> {
  const { settings, accounts, investments, debts, transactions } = bundle;
  const wb = XLSX.utils.book_new();
  const nw = getNetWorth(accounts, investments, debts, settings.baseCurrency, settings.currencyRates);
  const cf = getMonthCashflow(transactions, accounts, monthKey(), settings.baseCurrency, settings.currencyRates);
  const gifts = getGiftLedgerByPerson(transactions, settings.baseCurrency, settings.currencyRates);

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Metric: 'Report Date', Value: todayISO() },
      { Metric: 'Base Currency', Value: settings.baseCurrency },
      { Metric: 'Cash / Accounts Balance', Value: Number(nw.cashTotal.toFixed(2)) },
      { Metric: 'Investments Value', Value: Number(nw.investTotal.toFixed(2)) },
      { Metric: 'Money Owed to You', Value: Number(nw.debtOwedToMe.toFixed(2)) },
      { Metric: 'Debts You Owe', Value: Number(nw.debtOwed.toFixed(2)) },
      { Metric: 'Total Net Worth', Value: Number(nw.netWorth.toFixed(2)) },
      { Metric: 'This Month Income', Value: Number(cf.income.toFixed(2)) },
      { Metric: 'This Month Expenses', Value: Number(cf.expenses.toFixed(2)) },
      { Metric: 'This Month Net Cashflow', Value: Number(cf.net.toFixed(2)) },
      { Metric: 'Savings Rate (%)', Value: Number(cf.savingsRate.toFixed(1)) },
    ]),
    'Summary'
  );

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(buildTransactionRows(bundle)), 'Transactions');

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      accounts.map((a) => ({
        Name: a.name,
        Type: a.type,
        Currency: a.currency,
        Balance: a.balance,
        Institution: a.institution ?? '',
      }))
    ),
    'Accounts'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      investments.map((i) => ({
        Name: i.name,
        Type: i.type,
        Symbol: i.symbol ?? '',
        Invested: i.amountInvested,
        CurrentValue: i.currentValue,
        ProfitLoss: i.currentValue - i.amountInvested,
        InterestRate: i.interestRate ?? '',
        MaturityDate: i.maturityDate ?? '',
      }))
    ),
    'Investments'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      gifts.map((g) => ({
        Person: g.personName,
        Given: Number(g.given.toFixed(2)),
        Received: Number(g.received.toFixed(2)),
        Owed: Number(g.owed.toFixed(2)),
        NetSupport: Number(g.net.toFixed(2)),
        Count: g.count,
      }))
    ),
    'Gifts'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      debts.map((d) => ({
        Person: d.personName,
        Direction: d.direction,
        Principal: d.principalAmount,
        Remaining: d.remainingAmount,
        DueDate: d.dueDate,
        Status: d.status,
      }))
    ),
    'Debts'
  );

  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const file = new File(Paths.cache, `the_accountant_report_${todayISO()}.xlsx`);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: 'base64' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Export Excel Report',
    });
  } else {
    Alert.alert('Excel Saved', `Saved to ${file.uri}`);
  }
}

export async function exportPdfReport(bundle: ExportBundle): Promise<void> {
  const { settings, accounts, categories, transactions, investments, debts } = bundle;
  const cur = settings.baseCurrency;
  const ym = monthKey();
  const fmt = (n: number, c = cur) => formatMoney(n, c);

  const nw = getNetWorth(accounts, investments, debts, cur, settings.currencyRates);
  const cf = getMonthCashflow(transactions, accounts, ym, cur, settings.currencyRates);
  const catSpend = getSpendingByCategory(transactions, categories, cur, settings.currencyRates, { month: ym });
  const gifts = getGiftLedgerByPerson(transactions, cur, settings.currencyRates);
  const activeTx = transactions.filter((t) => !t.isDeleted);

  const accRows = accounts
    .map(
      (a) =>
        `<tr><td>${a.name}</td><td>${a.type.replace('_', ' ')}</td><td style="text-align:right;font-weight:700;">${fmt(a.balance, a.currency)}</td></tr>`
    )
    .join('');

  const catRows = catSpend
    .map(
      (c) =>
        `<tr><td>${c.name}</td><td style="text-align:right;">${fmt(c.amount)}</td><td style="text-align:right;">${c.percent.toFixed(0)}%</td></tr>`
    )
    .join('');

  const invRows = investments
    .map((i) => {
      const pl = i.currentValue - i.amountInvested;
      return `<tr><td>${i.name}</td><td>${i.type.replace('_', ' ')}</td><td style="text-align:right;">${fmt(i.amountInvested, i.currency)}</td><td style="text-align:right;font-weight:700;">${fmt(i.currentValue, i.currency)}</td><td style="text-align:right;color:${pl >= 0 ? '#047857' : '#B42318'};font-weight:700;">${pl >= 0 ? '+' : ''}${fmt(pl, i.currency)}</td></tr>`;
    })
    .join('');

  const giftRows = gifts
    .map(
      (g) =>
        `<tr><td>${g.personName}</td><td style="text-align:right;">${fmt(g.given)}</td><td style="text-align:right;">${fmt(g.received)}</td><td style="text-align:right;font-weight:700;">${g.net >= 0 ? '+' : ''}${fmt(g.net)}</td></tr>`
    )
    .join('');

  const txRows = activeTx
    .slice(0, 120)
    .map((t) => {
      const isIn = t.type === 'income' || t.type === 'gift_received';
      const catName = categories.find((c) => c.id === t.categoryId)?.name ?? '';
      return `<tr>
        <td>${formatDateShort(t.date)}</td>
        <td>${t.type.replace('_', ' ')}</td>
        <td>${catName}</td>
        <td>${t.note ?? t.personName ?? ''}</td>
        <td style="text-align:right;font-weight:700;color:${t.type === 'transfer' ? '#063B2C' : t.type === 'investment' ? '#1D4ED8' : isIn ? '#047857' : '#B42318'}">${t.type === 'transfer' || t.type === 'investment' ? '' : isIn ? '+' : '-'}${fmt(t.amount, t.currency)}</td>
      </tr>`;
    })
    .join('');

  const html = `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #063B2C; padding: 24px; line-height: 1.4; }
          .hero { background: #064E3B; color: #F8E7C9; padding: 22px; border-radius: 14px; }
          .hero h1 { margin: 0; font-size: 24px; }
          .hero p { margin: 4px 0 0; opacity: 0.85; font-size: 12px; }
          .grid { display: flex; gap: 12px; margin: 16px 0; }
          .box { flex: 1; background: #FFFBF2; border: 1px solid #E5CFA7; padding: 12px; border-radius: 10px; }
          .box .lbl { font-size: 11px; color: #537368; font-weight: 700; text-transform: uppercase; }
          .box .val { font-size: 17px; font-weight: 800; margin-top: 4px; }
          h2 { font-size: 15px; margin: 20px 0 6px; border-bottom: 2px solid #064E3B; padding-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
          th { text-align: left; background: #F8E7C9; padding: 7px 6px; }
          td { border-bottom: 1px solid #E5CFA7; padding: 6px; }
        </style>
      </head>
      <body>
        <div class="hero">
          <h1>The Accountant — Financial Report</h1>
          <p>Generated ${formatDateFull(todayISO())} · Base Currency: ${cur} · Month: ${ym}</p>
        </div>

        <div class="grid">
          <div class="box"><div class="lbl">Net Worth</div><div class="val">${fmt(nw.netWorth)}</div></div>
          <div class="box"><div class="lbl">Month Income</div><div class="val" style="color:#047857;">${fmt(cf.income)}</div></div>
          <div class="box"><div class="lbl">Month Expenses</div><div class="val" style="color:#B42318;">${fmt(cf.expenses)}</div></div>
          <div class="box"><div class="lbl">Savings Rate</div><div class="val">${Math.round(cf.savingsRate)}%</div></div>
        </div>

        <h2>Accounts & Balances (${fmt(nw.cashTotal)})</h2>
        <table><thead><tr><th>Account</th><th>Type</th><th style="text-align:right;">Balance</th></tr></thead><tbody>${accRows || '<tr><td colspan="3">No accounts recorded.</td></tr>'}</tbody></table>

        ${catRows ? `<h2>This Month Spending by Category</h2><table><thead><tr><th>Category</th><th style="text-align:right;">Amount</th><th style="text-align:right;">Share</th></tr></thead><tbody>${catRows}</tbody></table>` : ''}

        ${invRows ? `<h2>Investments (${fmt(nw.investTotal)})</h2><table><thead><tr><th>Holding</th><th>Type</th><th style="text-align:right;">Invested</th><th style="text-align:right;">Current</th><th style="text-align:right;">P/L</th></tr></thead><tbody>${invRows}</tbody></table>` : ''}

        ${giftRows ? `<h2>Gift Ledger by Person</h2><table><thead><tr><th>Person</th><th style="text-align:right;">Given</th><th style="text-align:right;">Received</th><th style="text-align:right;">Net</th></tr></thead><tbody>${giftRows}</tbody></table>` : ''}

        <h2>Transactions (${activeTx.length} total, showing up to 120)</h2>
        <table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Note / Person</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${txRows || '<tr><td colspan="5">No transactions recorded.</td></tr>'}</tbody></table>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export PDF Report' });
  } else {
    Alert.alert('PDF Saved', `Saved to ${uri}`);
  }
}
