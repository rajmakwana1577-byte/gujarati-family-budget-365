import type { SalarySourceConfig, SalarySourceId } from '../types/budget';

export const APP_TIMEZONE = 'Asia/Kolkata';

/** Exact rounding to 2 decimal places using paise arithmetic to avoid floating point drift. */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumMoney(values: number[]): number {
  const totalPaise = values.reduce((acc, v) => acc + Math.round((Number.isFinite(v) ? v : 0) * 100), 0);
  return totalPaise / 100;
}

export function subtractMoney(a: number, b: number): number {
  return (Math.round(a * 100) - Math.round(b * 100)) / 100;
}

/** Get current calendar date parts in Asia/Kolkata timezone. */
export function getKolkataTodayParts(): { year: number; month: number; day: number; iso: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? new Date().getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? new Date().getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? new Date().getDate());
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return { year, month, day, iso: `${year}-${mm}-${dd}` };
}

/** Format YYYY-MM-DD into DD/MM/YYYY. */
export function formatDateIN(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Format a number in Indian numbering style with ₹ symbol. */
export function formatINR(amount: number, hideBalance = false, showDecimals = false): string {
  if (hideBalance) return '₹ ••••••';
  const safe = roundMoney(amount);
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const hasDecimals = showDecimals || Math.abs(abs - Math.round(abs)) > 0.001;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(abs);
  return `${isNeg ? '−' : ''}₹${formatted}`;
}

export function formatINRCompact(amount: number, hideBalance = false): string {
  if (hideBalance) return '₹•••';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2).replace(/\.00$/, '')} કરોડ`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2).replace(/\.00$/, '')} લાખ`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1).replace(/\.0$/, '')} હજાર`;
  return formatINR(amount, false);
}

export function formatPercent(value: number, hideBalance = false): string {
  if (hideBalance) return '••%';
  if (!Number.isFinite(value)) return '0%';
  return `${roundMoney(value).toFixed(1).replace(/\.0$/, '')}%`;
}

export function getSalaryDisplayName(sources: SalarySourceConfig[], id: SalarySourceId): string {
  const found = sources.find((s) => s.id === id);
  if (!found) return `પગાર ${id}`;
  return found.name.trim() || found.defaultLabel;
}

export function getSalaryFullLabel(sources: SalarySourceConfig[], id: SalarySourceId): string {
  const found = sources.find((s) => s.id === id);
  if (!found) return `પગાર ${id}`;
  const trimmed = found.name.trim();
  return trimmed ? `${trimmed} (${found.defaultLabel})` : found.defaultLabel;
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Clamp day (1..31) to the last valid day of the given month/year. */
export function buildDateISO(year: number, month: number, day: number): string {
  const maxDay = new Date(year, month, 0).getDate();
  const clamped = Math.max(1, Math.min(day, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function parseMonthYearFromISO(iso: string): { year: number; month: number } {
  const parts = iso.split('-');
  return {
    year: Number(parts[0]) || getKolkataTodayParts().year,
    month: Number(parts[1]) || getKolkataTodayParts().month,
  };
}

/** Parse numeric text safely; returns null for empty strings. */
export function parseOptionalAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, '');
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundMoney(num);
}

/** Compare ISO dates safely (YYYY-MM-DD). */
export function isDatePast(isoDate: string, todayIso: string): boolean {
  if (!isoDate) return false;
  return isoDate.slice(0, 10) < todayIso.slice(0, 10);
}

/** Start of current ISO week (Monday) and end (Sunday) for a given YYYY-MM-DD date. */
export function getWeekBounds(isoDate: string): { start: string; end: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const startDt = new Date(dt);
  startDt.setDate(dt.getDate() + diffToMon);
  const endDt = new Date(startDt);
  endDt.setDate(startDt.getDate() + 6);
  const fmt = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  return { start: fmt(startDt), end: fmt(endDt) };
}

/** Sanitize CSV cells against formula injection while preserving Gujarati and ₹. */
export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
