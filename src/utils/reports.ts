import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import * as XLSX from 'xlsx';
import {
  GUJARATI_MONTHS,
  type AppSettings,
  type DailyExpense,
  type EmiPayment,
  type LoanRecord,
  type MonthlyBill,
  type MonthlySummary,
} from '../types/budget';
import {
  escapeCsvCell,
  formatDateIN,
  formatINR,
  formatPercent,
  getKolkataTodayParts,
  getSalaryDisplayName,
} from './format';
import { computeLoanStats, getBillStatus, getEmiStatus, getStatusLabelGu, type computeAnnualSummary } from './calculations';

export type ReportType = 'daily' | 'monthly' | 'salary' | 'loans' | 'bills' | 'annual';

export const REPORT_OPTIONS: { id: ReportType; title: string; desc: string }[] = [
  { id: 'monthly', title: 'માસિક હિસાબ', desc: 'પસંદ કરેલ મહિનાનો સંપૂર્ણ સારાંશ' },
  { id: 'salary', title: 'પગાર પ્રમાણે હિસાબ', desc: 'ચારેય પગાર સ્ત્રોતની વિગતવાર ગણતરી' },
  { id: 'daily', title: 'રોજિંદો ખર્ચ રિપોર્ટ', desc: 'બધા રોજિંદા ખર્ચની યાદી અને કુલ' },
  { id: 'loans', title: 'લોન અને EMI રિપોર્ટ', desc: 'લોન, બાકી હપ્તા અને EMI સ્થિતિ' },
  { id: 'bills', title: 'માસિક બિલ રિપોર્ટ', desc: 'ચૂકવેલ અને બાકી બિલની વિગત' },
  { id: 'annual', title: 'સંપૂર્ણ 12 માસનો રિપોર્ટ', desc: 'જાન્યુઆરીથી ડિસેમ્બર વાર્ષિક પત્રક' },
];

export interface ReportContext {
  reportType: ReportType;
  month: number;
  year: number;
  settings: AppSettings;
  monthlySummary: MonthlySummary;
  annualSummary: ReturnType<typeof computeAnnualSummary>;
  expenses: DailyExpense[];
  loans: LoanRecord[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
}

interface ReportTableData {
  title: string;
  subtitle: string;
  fileSlug: string;
  kpis: { label: string; value: string; color?: string }[];
  headers: string[];
  rows: (string | number)[][];
  totalsRow?: (string | number)[];
  notes?: string[];
  shareText: string;
}

function escapeHtml(raw: string | number): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReportData(ctx: ReportContext): ReportTableData {
  const { reportType, month, year, settings, monthlySummary, annualSummary } = ctx;
  const monthName = GUJARATI_MONTHS[month - 1];
  const familyLabel = settings.familyName.trim() || 'કુટુંબ બજેટ';

  if (reportType === 'daily') {
    const items = ctx.expenses
      .filter((e) => e.month === month && e.year === year)
      .sort((a, b) => a.date.localeCompare(b.date));
    const total = items.reduce((s, e) => s + e.amount, 0);
    return {
      title: `રોજિંદો ખર્ચ રિપોર્ટ — ${monthName} ${year}`,
      subtitle: `${familyLabel} • કુલ ${items.length} એન્ટ્રી`,
      fileSlug: `rojindo-kharch-${year}-${String(month).padStart(2, '0')}`,
      kpis: [
        { label: 'કુલ રોજિંદો ખર્ચ', value: formatINR(total), color: '#D65D72' },
        { label: 'કુલ એન્ટ્રી', value: `${items.length}` },
        { label: 'મળેલ આવક', value: formatINR(monthlySummary.receivedIncome), color: '#159C79' },
      ],
      headers: ['તારીખ', 'કેટેગરી', 'વિગત', 'પગાર સ્ત્રોત', 'પદ્ધતિ', 'રકમ (₹)'],
      rows: items.map((e) => [
        formatDateIN(e.date),
        e.category,
        e.description || e.notes || '—',
        e.allocations
          .filter((a) => a.amount > 0)
          .map((a) =>
            e.allocations.filter((x) => x.amount > 0).length > 1
              ? `${getSalaryDisplayName(settings.salarySources, a.sourceId)} (${formatINR(a.amount)})`
              : getSalaryDisplayName(settings.salarySources, a.sourceId)
          )
          .join(', '),
        e.paymentMethod,
        formatINR(e.amount),
      ]),
      totalsRow: ['કુલ સરવાળો', '', '', '', '', formatINR(total)],
      shareText: `${familyLabel} — ${monthName} ${year}\nરોજિંદો ખર્ચ: ${formatINR(total)} (${items.length} એન્ટ્રી)`,
    };
  }

  if (reportType === 'salary') {
    return {
      title: `પગાર પ્રમાણે હિસાબ — ${monthName} ${year}`,
      subtitle: `${familyLabel} • ચારેય પગાર સ્ત્રોતની આવક, ખર્ચ અને બચત`,
      fileSlug: `pagar-hisab-${year}-${String(month).padStart(2, '0')}`,
      kpis: [
        { label: 'કુલ મળેલ આવક', value: formatINR(monthlySummary.receivedIncome), color: '#159C79' },
        { label: 'કુલ ખર્ચ', value: formatINR(monthlySummary.totalExpense), color: '#D65D72' },
        { label: 'કુલ બચત', value: formatINR(monthlySummary.savings), color: '#C9A66B' },
      ],
      headers: ['પગાર સ્ત્રોત', 'મળેલ પગાર', 'રોજિંદો ખર્ચ', 'ચૂકવેલ EMI', 'ચૂકવેલ બિલ', 'કુલ ખર્ચ', 'બાકી બચત'],
      rows: monthlySummary.bySalary.map((s) => [
        s.label,
        formatINR(s.receivedSalary),
        formatINR(s.dailyExpense),
        formatINR(s.paidEmi),
        formatINR(s.paidBills),
        formatINR(s.totalExpense),
        formatINR(s.remainingBalance),
      ]),
      totalsRow: [
        'કુલ પરિવાર',
        formatINR(monthlySummary.receivedIncome),
        formatINR(monthlySummary.dailyExpense),
        formatINR(monthlySummary.paidEmi),
        formatINR(monthlySummary.paidBills),
        formatINR(monthlySummary.totalExpense),
        formatINR(monthlySummary.savings),
      ],
      notes: [
        'કુલ ખર્ચ = રોજિંદો ખર્ચ + ચૂકવેલ EMI + ચૂકવેલ માસિક બિલ',
        'બાકી બચત = મળેલ પગાર − કુલ ખર્ચ (અપેક્ષિત પગાર કન્ફર્મ થાય ત્યાં સુધી ગણાતો નથી)',
      ],
      shareText:
        `${familyLabel} — પગાર પ્રમાણે હિસાબ (${monthName} ${year})\n` +
        monthlySummary.bySalary
          .map((s) => `• ${s.label}: આવક ${formatINR(s.receivedSalary)}, ખર્ચ ${formatINR(s.totalExpense)}, બચત ${formatINR(s.remainingBalance)}`)
          .join('\n') +
        `\nકુલ બચત: ${formatINR(monthlySummary.savings)}`,
    };
  }

  if (reportType === 'loans') {
    const monthEmis = ctx.emiPayments.filter((e) => e.month === month && e.year === year);
    const rows = ctx.loans.map((loan) => {
      const stats = computeLoanStats(loan, ctx.emiPayments);
      const emi = monthEmis.find((e) => e.loanId === loan.id);
      const status = emi ? getStatusLabelGu(getEmiStatus(emi)) : '—';
      return [
        loan.name,
        `${getSalaryDisplayName(settings.salarySources, loan.sourceId)}`,
        loan.lender || '—',
        loan.monthlyEmi ? formatINR(loan.monthlyEmi) : '—',
        emi ? formatINR(emi.confirmed ? emi.paidAmount : 0) : formatINR(0),
        `${stats.paidInstallments}/${stats.totalInstallments || '—'}`,
        loan.principalBalanceManual !== null ? formatINR(loan.principalBalanceManual) : '—',
        status,
      ];
    });
    return {
      title: `લોન અને EMI રિપોર્ટ — ${monthName} ${year}`,
      subtitle: `${familyLabel} • કુલ ${ctx.loans.length} લોન ખાતા`,
      fileSlug: `loan-emi-${year}-${String(month).padStart(2, '0')}`,
      kpis: [
        { label: 'ચૂકવેલ EMI', value: formatINR(monthlySummary.paidEmi), color: '#159C79' },
        { label: 'બાકી EMI', value: formatINR(monthlySummary.pendingEmi), color: '#D65D72' },
        { label: 'સક્રિય લોન', value: `${ctx.loans.filter((l) => l.active).length}` },
      ],
      headers: ['લોનનું નામ', 'પગાર', 'બેંક/સંસ્થા', 'માસિક EMI', 'આ માસે ચૂકવેલ', 'હપ્તા', 'બાકી મૂળ રકમ', 'સ્થિતિ'],
      rows,
      totalsRow: [
        'કુલ સરવાળો',
        '',
        '',
        '',
        formatINR(monthlySummary.paidEmi),
        '',
        '',
        `બાકી: ${formatINR(monthlySummary.pendingEmi)}`,
      ],
      notes: ['માત્ર કન્ફર્મ થયેલ EMI ચુકવણી જ પગાર બેલેન્સમાંથી બાદ થાય છે. બાકી મૂળ રકમ મેન્યુઅલ લેન્ડર-કન્ફર્મ મૂલ્ય છે.'],
      shareText: `${familyLabel} — લોન અને EMI (${monthName} ${year})\nચૂકવેલ EMI: ${formatINR(monthlySummary.paidEmi)}\nબાકી EMI: ${formatINR(monthlySummary.pendingEmi)}`,
    };
  }

  if (reportType === 'bills') {
    const items = ctx.bills
      .filter((b) => b.month === month && b.year === year)
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
    const totalBilled = items.reduce((s, b) => s + (b.billAmount ?? 0), 0);
    const totalPaid = items.reduce((s, b) => s + (b.paidAmount ?? 0), 0);
    const totalPending = Math.max(0, totalBilled - totalPaid);
    return {
      title: `માસિક બિલ રિપોર્ટ — ${monthName} ${year}`,
      subtitle: `${familyLabel} • કુલ ${items.length} બિલ`,
      fileSlug: `masik-bill-${year}-${String(month).padStart(2, '0')}`,
      kpis: [
        { label: 'કુલ બિલ રકમ', value: formatINR(totalBilled) },
        { label: 'ચૂકવેલ બિલ', value: formatINR(totalPaid), color: '#159C79' },
        { label: 'બાકી બિલ', value: formatINR(totalPending), color: '#D65D72' },
      ],
      headers: ['બિલનું નામ', 'કેટેગરી', 'નિયત તારીખ', 'પગાર', 'બિલ રકમ', 'ચૂકવેલ', 'બાકી', 'સ્થિતિ'],
      rows: items.map((b) => {
        const billAmt = b.billAmount ?? 0;
        const pend = Math.max(0, billAmt - (b.paidAmount ?? 0));
        return [
          b.name,
          b.category,
          formatDateIN(b.dueDate),
          getSalaryDisplayName(settings.salarySources, b.sourceId),
          formatINR(billAmt),
          formatINR(b.paidAmount),
          formatINR(pend),
          getStatusLabelGu(getBillStatus(b)),
        ];
      }),
      totalsRow: ['કુલ સરવાળો', '', '', '', formatINR(totalBilled), formatINR(totalPaid), formatINR(totalPending), ''],
      notes: ['અચૂકવેલ (બાકી) બિલને ખર્ચમાં ગણવામાં આવતું નથી; માત્ર ચૂકવેલ રકમ જ ખર્ચ તરીકે બાદ થાય છે.'],
      shareText: `${familyLabel} — માસિક બિલ (${monthName} ${year})\nચૂકવેલ: ${formatINR(totalPaid)}\nબાકી: ${formatINR(totalPending)}`,
    };
  }

  if (reportType === 'annual') {
    const s = annualSummary;
    return {
      title: `સંપૂર્ણ 12 માસનો રિપોર્ટ — ${year}`,
      subtitle: `${familyLabel} • જાન્યુઆરીથી ડિસેમ્બર વાર્ષિક હિસાબ`,
      fileSlug: `varshik-report-${year}`,
      kpis: [
        { label: 'વાર્ષિક કુલ આવક', value: formatINR(s.totalIncome), color: '#159C79' },
        { label: 'વાર્ષિક કુલ ખર્ચ', value: formatINR(s.totalExpense), color: '#D65D72' },
        { label: 'વાર્ષિક બચત', value: `${formatINR(s.totalSavings)} (${formatPercent(s.savingsRate)})`, color: '#C9A66B' },
      ],
      headers: [
        'મહિનો',
        getSalaryDisplayName(settings.salarySources, 1),
        getSalaryDisplayName(settings.salarySources, 2),
        getSalaryDisplayName(settings.salarySources, 3),
        getSalaryDisplayName(settings.salarySources, 4),
        'કુલ આવક',
        'રોજિંદો ખર્ચ',
        'EMI',
        'માસિક બિલ',
        'કુલ ખર્ચ',
        'બચત',
      ],
      rows: s.months.map((m) => [
        GUJARATI_MONTHS[m.month - 1],
        formatINR(m.bySalary[0].receivedSalary),
        formatINR(m.bySalary[1].receivedSalary),
        formatINR(m.bySalary[2].receivedSalary),
        formatINR(m.bySalary[3].receivedSalary),
        formatINR(m.receivedIncome),
        formatINR(m.dailyExpense),
        formatINR(m.paidEmi),
        formatINR(m.paidBills),
        formatINR(m.totalExpense),
        formatINR(m.savings),
      ]),
      totalsRow: [
        'વાર્ષિક કુલ',
        formatINR(s.salaryTotals[0].receivedSalary),
        formatINR(s.salaryTotals[1].receivedSalary),
        formatINR(s.salaryTotals[2].receivedSalary),
        formatINR(s.salaryTotals[3].receivedSalary),
        formatINR(s.totalIncome),
        formatINR(s.totalDailyExpense),
        formatINR(s.totalEmi),
        formatINR(s.totalBills),
        formatINR(s.totalExpense),
        formatINR(s.totalSavings),
      ],
      notes: s.highestExpenseCategory
        ? [`સૌથી મોટી ખર્ચ કેટેગરી: ${s.highestExpenseCategory.category} (${formatINR(s.highestExpenseCategory.amount)})`]
        : [],
      shareText:
        `${familyLabel} — વાર્ષિક રિપોર્ટ ${year}\n` +
        `કુલ આવક: ${formatINR(s.totalIncome)}\n` +
        `કુલ ખર્ચ: ${formatINR(s.totalExpense)}\n` +
        `કુલ બચત: ${formatINR(s.totalSavings)} (${formatPercent(s.savingsRate)})`,
    };
  }

  // Default: monthly summary report
  const m = monthlySummary;
  return {
    title: `માસિક હિસાબ — ${monthName} ${year}`,
    subtitle: `${familyLabel} • સંપૂર્ણ આવક, ખર્ચ, EMI અને બચતનો સારાંશ`,
    fileSlug: `masik-hisab-${year}-${String(month).padStart(2, '0')}`,
    kpis: [
      { label: 'મળેલ આવક', value: formatINR(m.receivedIncome), color: '#159C79' },
      { label: 'કુલ ખર્ચ', value: formatINR(m.totalExpense), color: '#D65D72' },
      { label: 'કુલ બચત', value: `${formatINR(m.savings)} (${formatPercent(m.savingsRate)})`, color: '#C9A66B' },
    ],
    headers: ['વિગત', 'રકમ (₹)'],
    rows: [
      ['આગળનું બાકી બેલેન્સ (ઓપનિંગ)', formatINR(m.openingBalance)],
      ['આ મહિનાની મળેલ કુલ આવક', formatINR(m.receivedIncome)],
      ['કુલ રોજિંદો ખર્ચ', formatINR(m.dailyExpense)],
      ['કુલ ચૂકવેલ લોન EMI', formatINR(m.paidEmi)],
      ['કુલ ચૂકવેલ માસિક બિલ', formatINR(m.paidBills)],
      ['કુલ ખર્ચ (રોજિંદો + EMI + બિલ)', formatINR(m.totalExpense)],
      ['કુલ બચત (આવક − ખર્ચ)', formatINR(m.savings)],
      ['બચત ટકાવારી', formatPercent(m.savingsRate)],
      ['બાકી EMI (હજુ ચૂકવવાના)', formatINR(m.pendingEmi)],
      ['બાકી માસિક બિલ (હજુ ચૂકવવાના)', formatINR(m.pendingBills)],
      ['--- પગાર મુજબ વિગત ---', '---'],
      ...m.bySalary.map((s) => [
        `${s.label} — આવક: ${formatINR(s.receivedSalary)} | ખર્ચ: ${formatINR(s.totalExpense)}`,
        `બચત: ${formatINR(s.remainingBalance)}`,
      ]),
    ],
    notes: [
      'ઓપનિંગ બેલેન્સ નવી આવકમાં ગણવામાં આવતું નથી.',
      'બાકી EMI અને બાકી બિલને ચૂકવેલ ખર્ચથી અલગ દર્શાવવામાં આવે છે.',
    ],
    shareText:
      `${familyLabel} — માસિક હિસાબ (${monthName} ${year})\n` +
      `આવક: ${formatINR(m.receivedIncome)}\n` +
      `રોજિંદો ખર્ચ: ${formatINR(m.dailyExpense)}\n` +
      `EMI: ${formatINR(m.paidEmi)} (બાકી: ${formatINR(m.pendingEmi)})\n` +
      `માસિક બિલ: ${formatINR(m.paidBills)} (બાકી: ${formatINR(m.pendingBills)})\n` +
      `કુલ ખર્ચ: ${formatINR(m.totalExpense)}\n` +
      `કુલ બચત: ${formatINR(m.savings)} (${formatPercent(m.savingsRate)})`,
  };
}

function buildA4PageHtml(params: {
  data: ReportTableData;
  rowsSlice: (string | number)[][];
  isFirstPage: boolean;
  isLastPage: boolean;
  pageNumber: number;
  totalPages: number;
  generatedDate: string;
  logoUrl: string;
  isWide: boolean;
}): string {
  const { data, rowsSlice, isFirstPage, isLastPage, pageNumber, totalPages, generatedDate, logoUrl, isWide } = params;
  const pageWidth = isWide ? 1123 : 794;
  const pageHeight = isWide ? 794 : 1123;

  const kpiHtml = isFirstPage
    ? `<div style="display:grid;grid-template-columns:repeat(${data.kpis.length},1fr);gap:10px;margin:14px 0 16px;">
        ${data.kpis
          .map(
            (k) => `<div style="background:#F6F5F1;border:1px solid #E2DDD1;border-top:3px solid ${k.color ?? '#C9A66B'};border-radius:10px;padding:10px 12px;">
              <div style="font-size:10.5px;color:#52647F;font-weight:600;margin-bottom:4px;">${escapeHtml(k.label)}</div>
              <div style="font-size:14.5px;color:${k.color ?? '#101C30'};font-weight:700;font-family:'Plus Jakarta Sans','Noto Sans Gujarati',sans-serif;word-spacing:2px;">${escapeHtml(k.value).replace('(', '&nbsp;(')}</div>
            </div>`
          )
          .join('')}
       </div>`
    : '';

  const thFontSize = data.headers.length > 8 ? '9.5px' : '11px';
  const tdFontSize = data.headers.length > 8 ? '9.5px' : '10.8px';
  const padCell = data.headers.length > 8 ? '6px 5px' : '7px 8px';

  const headerCells = data.headers
    .map(
      (h, idx) =>
        `<th style="background:#101C30;color:#F6F5F1;padding:${padCell};font-size:${thFontSize};font-weight:700;text-align:${idx === 0 ? 'left' : 'right'};border-bottom:2px solid #C9A66B;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyRows =
    rowsSlice.length > 0
      ? rowsSlice
          .map((row, rIdx) => {
            const bg = rIdx % 2 === 1 ? '#FAF9F5' : '#FFFFFF';
            return `<tr style="background:${bg};">
              ${row
                .map(
                  (cell, cIdx) =>
                    `<td style="padding:${padCell};font-size:${tdFontSize};color:#101C30;border-bottom:1px solid #E7E3D8;text-align:${cIdx === 0 ? 'left' : 'right'};font-weight:${cIdx === 0 ? '600' : '500'};word-break:break-word;">${escapeHtml(cell)}</td>`
                )
                .join('')}
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="${data.headers.length}" style="padding:24px;text-align:center;color:#64748B;font-size:12px;">આ સમયગાળા માટે કોઈ રેકોર્ડ નોંધાયેલ નથી.</td></tr>`;

  const totalsHtml =
    isLastPage && data.totalsRow
      ? `<tfoot><tr style="background:#EFECE3;">
          ${data.totalsRow
            .map(
              (cell, cIdx) =>
                `<td style="padding:${padCell};font-size:${tdFontSize};color:#101C30;font-weight:700;border-top:2px solid #C9A66B;border-bottom:2px solid #101C30;text-align:${cIdx === 0 ? 'left' : 'right'};">${escapeHtml(cell)}</td>`
            )
            .join('')}
        </tr></tfoot>`
      : '';

  const notesHtml =
    isLastPage && data.notes && data.notes.length > 0
      ? `<div style="margin-top:14px;padding:10px 12px;background:#F6F5F1;border-left:3px solid #C9A66B;border-radius:6px;font-size:10px;color:#475569;line-height:1.6;">
          ${data.notes.map((n) => `<div>• ${escapeHtml(n)}</div>`).join('')}
        </div>`
      : '';

  return `<div style="width:${pageWidth}px;height:${pageHeight}px;padding:30px 32px 26px;background:#FFFFFF;color:#101C30;font-family:'Noto Sans Gujarati','Plus Jakarta Sans',sans-serif;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;">
    <div>
      <div style="background:#101C30;color:#F6F5F1;border-radius:12px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #C9A66B;">
        <div style="display:flex;align-items:center;gap:12px;">
          ${logoUrl ? `<img src="${logoUrl}" alt="" style="width:42px;height:42px;border-radius:10px;border:1px solid #C9A66B;object-fit:cover;display:block;" />` : ''}
          <div>
            <div style="font-size:18px;font-weight:700;line-height:1.25;color:#F6F5F1;">કુટુંબ બજેટ <span style="color:#C9A66B;font-size:13px;">Family Budget 365</span></div>
            <div style="font-size:11px;color:#CBD5E1;margin-top:2px;">12 માસની આવક, ખર્ચ અને બચતનો સંપૂર્ણ હિસાબ</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;color:#C9A66B;font-weight:600;">રિપોર્ટ તારીખ</div>
          <div style="font-size:12px;font-weight:700;color:#F6F5F1;">${escapeHtml(generatedDate)}</div>
        </div>
      </div>

      <div style="margin-top:16px;">
        <div style="font-size:17px;font-weight:700;color:#101C30;">${escapeHtml(data.title)}</div>
        <div style="font-size:11px;color:#52647F;margin-top:2px;">${escapeHtml(data.subtitle)}</div>
      </div>

      ${kpiHtml}

      <table style="width:100%;border-collapse:collapse;margin-top:10px;border:1px solid #E2DDD1;">
        <thead><tr>${headerCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
        ${totalsHtml}
      </table>

      ${notesHtml}
    </div>

    <div style="border-top:1px solid #E2DDD1;padding-top:8px;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#64748B;">
      <span>કુટુંબ બજેટ (Family Budget 365) • ઑફલાઇન સુરક્ષિત રિપોર્ટ</span>
      <span style="font-weight:700;color:#101C30;">પાનું ${pageNumber} / ${totalPages}</span>
    </div>
  </div>`;
}

/**
 * Generate a real, valid, downloadable A4 PDF file completely offline.
 * Uses the browser's HarfBuzz engine via bundled Noto Sans Gujarati + html2canvas + jsPDF
 * so Gujarati vowel signs (matras), conjuncts, and ₹ symbols render flawlessly.
 */
export async function downloadReportPdf(ctx: ReportContext): Promise<string> {
  const data = buildReportData(ctx);
  const isWide = ctx.reportType === 'annual';
  const rowsFirstPage = isWide ? 14 : 20;
  const rowsNextPage = isWide ? 18 : 26;

  // Slice rows across pages cleanly
  const chunks: (string | number)[][][] = [];
  if (data.rows.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(data.rows.slice(0, rowsFirstPage));
    let idx = rowsFirstPage;
    while (idx < data.rows.length) {
      chunks.push(data.rows.slice(idx, idx + rowsNextPage));
      idx += rowsNextPage;
    }
  }

  // Ensure local Noto Sans Gujarati fonts are completely loaded
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  let stage = document.getElementById('pdf-render-stage');
  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'pdf-render-stage';
    document.body.appendChild(stage);
  }
  stage.style.width = isWide ? '1123px' : '794px';

  const generatedDate = formatDateIN(getKolkataTodayParts().iso);
  let logoUrl = '';
  try {
    const headerImg = document.querySelector('.brand-logo-img') as HTMLImageElement | null;
    if (headerImg && headerImg.complete && headerImg.naturalWidth > 0) {
      const c = document.createElement('canvas');
      c.width = headerImg.naturalWidth;
      c.height = headerImg.naturalHeight;
      const g = c.getContext('2d');
      if (g) {
        g.drawImage(headerImg, 0, 0);
        logoUrl = c.toDataURL('image/png');
      }
    }
    if (!logoUrl) {
      const res = await fetch(new URL('./icons/logo-header.png', window.location.href).href);
      if (res.ok) {
        const blob = await res.blob();
        logoUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(blob);
        });
      }
    }
  } catch {
    logoUrl = '';
  }

  const pdf = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  try {
    for (let i = 0; i < chunks.length; i++) {
      stage.innerHTML = buildA4PageHtml({
        data,
        rowsSlice: chunks[i],
        isFirstPage: i === 0,
        isLastPage: i === chunks.length - 1,
        pageNumber: i + 1,
        totalPages: chunks.length,
        generatedDate,
        logoUrl,
        isWide,
      });

      const pageEl = stage.firstElementChild as HTMLElement;
      // Wait for logo image inside stage if still loading
      const imgs = Array.from(pageEl.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.onload = res;
                img.onerror = res;
              })
        )
      );

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        backgroundColor: '#FFFFFF',
        logging: false,
        useCORS: true,
        width: isWide ? 1123 : 794,
        height: isWide ? 794 : 1123,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (i > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
    }

    const fileName = `family-budget-365-${data.fileSlug}.pdf`;
    pdf.save(fileName);
    return fileName;
  } finally {
    stage.innerHTML = '';
  }
}

export function downloadReportExcel(ctx: ReportContext): string {
  const data = buildReportData(ctx);
  const aoa: (string | number)[][] = [
    ['કુટુંબ બજેટ — Family Budget 365'],
    [data.title],
    [data.subtitle],
    [`તારીખ: ${formatDateIN(getKolkataTodayParts().iso)}`],
    [],
    data.headers,
    ...data.rows,
  ];
  if (data.totalsRow) aoa.push(data.totalsRow);
  if (data.notes && data.notes.length > 0) {
    aoa.push([]);
    for (const n of data.notes) aoa.push([n]);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = data.headers.map((h) => ({ wch: Math.max(14, h.length + 6) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'રિપોર્ટ');
  const fileName = `family-budget-365-${data.fileSlug}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function downloadReportCsv(ctx: ReportContext): string {
  const data = buildReportData(ctx);
  const lines: string[] = [
    [escapeCsvCell(data.title)].join(','),
    data.headers.map(escapeCsvCell).join(','),
    ...data.rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  if (data.totalsRow) {
    lines.push(data.totalsRow.map(escapeCsvCell).join(','));
  }
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const fileName = `family-budget-365-${data.fileSlug}.csv`;
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

export async function shareReportSummary(ctx: ReportContext): Promise<'shared' | 'copied'> {
  const data = buildReportData(ctx);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: data.title,
        text: data.shareText,
      });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'shared';
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(data.shareText);
    return 'copied';
  }
  return 'copied';
}
