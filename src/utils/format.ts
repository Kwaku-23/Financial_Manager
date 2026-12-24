import { DEFAULT_CURRENCIES } from '../types/finance';

export function getCurrencySymbol(code: string): string {
  return DEFAULT_CURRENCIES.find((c) => c.code === code)?.symbol ?? code + ' ';
}

/**
 * Convert an amount from one currency to another using USD-anchored rates map
 * where rates[code] = units of `code` per 1 USD.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): number {
  if (fromCurrency === toCurrency) return amount;
  const fromRate = rates[fromCurrency] ?? DEFAULT_CURRENCIES.find((c) => c.code === fromCurrency)?.usdRate ?? 1;
  const toRate = rates[toCurrency] ?? DEFAULT_CURRENCIES.find((c) => c.code === toCurrency)?.usdRate ?? 1;
  if (!fromRate) return amount;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function formatMoney(
  amount: number,
  currency: string,
  opts?: { hide?: boolean; compact?: boolean; signed?: boolean }
): string {
  if (opts?.hide) {
    return `${getCurrencySymbol(currency)}•••••`;
  }
  const symbol = getCurrencySymbol(currency);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : opts?.signed && amount > 0 ? '+' : '';

  if (opts?.compact) {
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`;
  }

  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 && opts?.compact ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatPercent(value: number, signed = true): string {
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function monthKey(dateStr?: string): string {
  const s = dateStr ?? todayISO();
  return s.slice(0, 7);
}

export function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateFull(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function daysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 9999;
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function addFrequency(dateStr: string, freq: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly'): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (freq === 'daily') dt.setDate(dt.getDate() + 1);
  else if (freq === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (freq === 'biweekly') dt.setDate(dt.getDate() + 14);
  else if (freq === 'monthly') dt.setMonth(dt.getMonth() + 1);
  else if (freq === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function shiftDateISO(daysDelta: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftMonthKey(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}
