import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  FileBarChart2,
  TrendingUp,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  GUJARATI_MONTHS,
  GUJARATI_MONTHS_SHORT,
  SALARY_ACCENTS,
} from '../types/budget';
import {
  formatINR,
  formatINRCompact,
  formatPercent,
  getKolkataTodayParts,
  getSalaryDisplayName,
} from '../utils/format';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { IncomeExpenseBarChart, SavingsTrendChart } from '../components/Charts';
import { REPORT_OPTIONS, type ReportType } from '../utils/reports';
import { ReportActionsBar } from '../components/ReportActionsBar';
import { Modal } from '../components/Modal';
import { CurrencyInput } from '../components/CurrencyInput';

export const CalendarReportsPage: React.FC = () => {
  const {
    settings,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
    annualSummary: a,
    carryForwards,
    saveCarryForward,
    deleteCarryForward,
    setActiveTab,
    showToast,
  } = useBudget();

  const hide = settings.hideBalance;
  const today = getKolkataTodayParts();

  const [subView, setSubView] = useState<'grid' | 'annual' | 'reports'>('grid');
  const [selectedReport, setSelectedReport] = useState<ReportType>('monthly');

  // Opening balance carry-forward modal
  const [cfModalMonth, setCfModalMonth] = useState<number | null>(null);
  const [cfAmount, setCfAmount] = useState('');
  const [cfNotes, setCfNotes] = useState('');

  const openMonthDetail = (month: number) => {
    setSelectedMonthYear(month, selectedYear);
    setActiveTab('home');
    showToast(`${GUJARATI_MONTHS[month - 1]} ${selectedYear} નો હિસાબ ખુલ્યો.`);
  };

  const openCarryForwardModal = (month: number) => {
    const existing = carryForwards.find((c) => c.year === selectedYear && c.month === month);
    const prev = month > 1 ? a.months[month - 2] : null;
    setCfModalMonth(month);
    setCfAmount(
      existing
        ? String(existing.amount)
        : prev
        ? String(Math.max(0, prev.closingBalanceWithOpening))
        : ''
    );
    setCfNotes(existing?.notes ?? '');
  };

  const handleSaveCarryForward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfModalMonth) return;
    const amt = Number(cfAmount) || 0;
    await saveCarryForward({
      id: `${selectedYear}-${cfModalMonth}`,
      year: selectedYear,
      month: cfModalMonth,
      amount: amt,
      isManual: true,
      notes: cfNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setCfModalMonth(null);
    showToast('ઓપનિંગ બેલેન્સ સાચવાયું (આ નવી આવકમાં ગણાશે નહીં).');
  };

  const barData = a.months.map((m) => ({
    label: GUJARATI_MONTHS_SHORT[m.month - 1],
    income: m.receivedIncome,
    expense: m.totalExpense,
  }));

  const trendData = a.months.map((m) => ({
    label: GUJARATI_MONTHS_SHORT[m.month - 1],
    savings: m.savings,
  }));

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <MonthYearPicker
        month={selectedMonth}
        year={selectedYear}
        onChange={setSelectedMonthYear}
        yearOnly
      />

      <div className="segmented segmented-3">
        <button type="button" className={`seg-btn${subView === 'grid' ? ' active' : ''}`} onClick={() => setSubView('grid')}>
          12 માસ કેલેન્ડર
        </button>
        <button type="button" className={`seg-btn${subView === 'annual' ? ' active' : ''}`} onClick={() => setSubView('annual')}>
          વાર્ષિક સારાંશ
        </button>
        <button type="button" className={`seg-btn${subView === 'reports' ? ' active' : ''}`} onClick={() => setSubView('reports')}>
          રિપોર્ટ / PDF
        </button>
      </div>

      {/* Annual Totals Strip */}
      <div className="kpi-grid-3">
        <div className="kpi-tile">
          <span className="kpi-label">વાર્ષિક આવક</span>
          <span className="kpi-value num text-emerald" style={{ fontSize: 14.5 }}>
            {formatINRCompact(a.totalIncome, hide)}
          </span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">વાર્ષિક ખર્ચ</span>
          <span className="kpi-value num text-rose" style={{ fontSize: 14.5 }}>
            {formatINRCompact(a.totalExpense, hide)}
          </span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">વાર્ષિક બચત</span>
          <span className={`kpi-value num ${a.totalSavings >= 0 ? 'text-gold' : 'text-rose'}`} style={{ fontSize: 14.5 }}>
            {formatINRCompact(a.totalSavings, hide)}
          </span>
        </div>
      </div>

      {subView === 'grid' && (
        <>
          <div className="months-grid">
            {a.months.map((m) => {
              const isCurrent = selectedYear === today.year && m.month === today.month;
              return (
                <div key={m.month} className={`month-card${isCurrent ? ' current' : ''}`}>
                  <button
                    type="button"
                    style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 5, width: '100%' }}
                    onClick={() => openMonthDetail(m.month)}
                  >
                    <div className="month-card-name">
                      <span>{GUJARATI_MONTHS[m.month - 1]}</span>
                      <ArrowRight size={13} color="var(--champagne-gold)" />
                    </div>
                    <div className="month-stat-line">
                      <span>કુલ આવક</span>
                      <span className="num text-emerald" style={{ fontWeight: 700 }}>
                        {formatINR(m.receivedIncome, hide)}
                      </span>
                    </div>
                    <div className="month-stat-line">
                      <span>કુલ ખર્ચ</span>
                      <span className="num text-rose" style={{ fontWeight: 600 }}>
                        {formatINR(m.totalExpense, hide)}
                      </span>
                    </div>
                    <div className="month-stat-line">
                      <span>કુલ EMI</span>
                      <span className="num text-gold" style={{ fontWeight: 600 }}>
                        {formatINR(m.paidEmi, hide)}
                      </span>
                    </div>
                    <div className="month-stat-line" style={{ borderTop: '1px dashed var(--border-subtle)', paddingTop: 4 }}>
                      <span>કુલ બચત</span>
                      <span className={`num ${m.savings >= 0 ? 'text-emerald' : 'text-rose'}`} style={{ fontWeight: 700 }}>
                        {formatINR(m.savings, hide)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    style={{ fontSize: 10.5, color: 'var(--champagne-gold)', textAlign: 'left', fontWeight: 600, marginTop: 2 }}
                    onClick={() => openCarryForwardModal(m.month)}
                  >
                    ઓપનિંગ: <span className="num">{formatINR(m.openingBalance, hide)}</span> ✎
                  </button>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '0 2px' }}>
            * કોઈ પણ મહિના પર ક્લિક કરીને તેનો સંપૂર્ણ હિસાબ જુઓ. ઓપનિંગ બેલેન્સ નવી આવકમાં ગણાતું નથી.
          </div>
        </>
      )}

      {subView === 'annual' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {a.highestExpenseCategory && (
            <div className="card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Award size={20} color="var(--champagne-gold)" />
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>સૌથી મોટી ખર્ચ કેટેગરી</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{a.highestExpenseCategory.category}</div>
                </div>
              </div>
              <div className="num text-rose" style={{ fontWeight: 700, fontSize: 15 }}>
                {formatINR(a.highestExpenseCategory.amount, hide)}
              </div>
            </div>
          )}

          {/* 12-Month Report Table */}
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: 960 }}>
              <thead>
                <tr>
                  <th>મહિનો</th>
                  <th>{getSalaryDisplayName(settings.salarySources, 1)}</th>
                  <th>{getSalaryDisplayName(settings.salarySources, 2)}</th>
                  <th>{getSalaryDisplayName(settings.salarySources, 3)}</th>
                  <th>{getSalaryDisplayName(settings.salarySources, 4)}</th>
                  <th>કુલ આવક</th>
                  <th>રોજિંદો ખર્ચ</th>
                  <th>EMI</th>
                  <th>માસિક બિલ</th>
                  <th>કુલ ખર્ચ</th>
                  <th>બચત</th>
                </tr>
              </thead>
              <tbody>
                {a.months.map((m) => (
                  <tr key={m.month} onClick={() => openMonthDetail(m.month)} style={{ cursor: 'pointer' }}>
                    <td>{GUJARATI_MONTHS[m.month - 1]}</td>
                    <td className="num">{formatINR(m.bySalary[0].receivedSalary, hide)}</td>
                    <td className="num">{formatINR(m.bySalary[1].receivedSalary, hide)}</td>
                    <td className="num">{formatINR(m.bySalary[2].receivedSalary, hide)}</td>
                    <td className="num">{formatINR(m.bySalary[3].receivedSalary, hide)}</td>
                    <td className="num text-emerald" style={{ fontWeight: 700 }}>{formatINR(m.receivedIncome, hide)}</td>
                    <td className="num">{formatINR(m.dailyExpense, hide)}</td>
                    <td className="num">{formatINR(m.paidEmi, hide)}</td>
                    <td className="num">{formatINR(m.paidBills, hide)}</td>
                    <td className="num text-rose" style={{ fontWeight: 700 }}>{formatINR(m.totalExpense, hide)}</td>
                    <td className={`num ${m.savings >= 0 ? 'text-emerald' : 'text-rose'}`} style={{ fontWeight: 700 }}>
                      {formatINR(m.savings, hide)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>વાર્ષિક કુલ</td>
                  <td className="num">{formatINR(a.salaryTotals[0].receivedSalary, hide)}</td>
                  <td className="num">{formatINR(a.salaryTotals[1].receivedSalary, hide)}</td>
                  <td className="num">{formatINR(a.salaryTotals[2].receivedSalary, hide)}</td>
                  <td className="num">{formatINR(a.salaryTotals[3].receivedSalary, hide)}</td>
                  <td className="num text-emerald">{formatINR(a.totalIncome, hide)}</td>
                  <td className="num">{formatINR(a.totalDailyExpense, hide)}</td>
                  <td className="num">{formatINR(a.totalEmi, hide)}</td>
                  <td className="num">{formatINR(a.totalBills, hide)}</td>
                  <td className="num text-rose">{formatINR(a.totalExpense, hide)}</td>
                  <td className={`num ${a.totalSavings >= 0 ? 'text-emerald' : 'text-rose'}`}>
                    {formatINR(a.totalSavings, hide)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Salary-wise Annual Savings */}
          <section className="card">
            <div className="section-header">
              <h2 className="section-title">પગાર મુજબ વાર્ષિક બચત</h2>
              <span className="section-sub num">{formatPercent(a.savingsRate, hide)}</span>
            </div>
            <div className="salary-grid">
              {a.salaryTotals.map((s) => (
                <div key={s.sourceId} className="salary-card">
                  <div className="salary-badge">
                    <span className="salary-dot" style={{ backgroundColor: SALARY_ACCENTS[s.sourceId] }} />
                    <span>{s.label}</span>
                  </div>
                  <div className={`salary-balance num ${s.savings >= 0 ? 'text-emerald' : 'text-rose'}`}>
                    {formatINR(s.savings, hide)}
                  </div>
                  <div className="salary-meta-row">
                    <span>આવક: {formatINRCompact(s.receivedSalary, hide)}</span>
                    <span>ખર્ચ: {formatINRCompact(s.totalExpense, hide)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="section-header">
              <h2 className="section-title">મહિના મુજબ આવક vs ખર્ચ</h2>
            </div>
            <IncomeExpenseBarChart data={barData} hideBalance={hide} />
          </section>

          <section className="card">
            <div className="section-header">
              <h2 className="section-title">
                <TrendingUp size={16} color="var(--champagne-gold)" />
                <span>વાર્ષિક બચત ટ્રેન્ડ</span>
              </h2>
            </div>
            <SavingsTrendChart data={trendData} hideBalance={hide} />
          </section>

          <ReportActionsBar reportType="annual" />
        </div>
      )}

      {subView === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card">
            <div className="section-header">
              <h2 className="section-title">
                <FileBarChart2 size={17} color="var(--champagne-gold)" />
                <span>રિપોર્ટ પસંદ કરો</span>
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {REPORT_OPTIONS.map((opt) => {
                const active = selectedReport === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    style={{
                      textAlign: 'left',
                      padding: '11px 13px',
                      borderRadius: 12,
                      border: `1px solid ${active ? 'var(--champagne-gold)' : 'var(--border-subtle)'}`,
                      backgroundColor: active ? 'var(--gold-bg)' : 'var(--bg-surface-soft)',
                    }}
                    onClick={() => setSelectedReport(opt.id)}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: active ? 'var(--champagne-gold)' : 'var(--text-primary)' }}>
                      {opt.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedReport !== 'annual' && (
            <MonthYearPicker
              month={selectedMonth}
              year={selectedYear}
              onChange={setSelectedMonthYear}
            />
          )}

          <div className="card">
            <div className="section-header">
              <h2 className="section-title">એક્સપોર્ટ / ડાઉનલોડ</h2>
            </div>
            <ReportActionsBar reportType={selectedReport} />
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 10 }}>
              • PDF ડાઉનલોડ બટન સીધી અસલ A4 PDF ફાઇલ (ગુજરાતી ફોન્ટ અને ₹ સાથે) ઑફલાઇન બનાવે છે.<br />
              • પ્રિન્ટ બટન અલગથી બ્રાઉઝર પ્રિન્ટ માટે છે.
            </div>
          </div>
        </div>
      )}

      {/* Carry Forward Modal */}
      <Modal
        open={cfModalMonth !== null}
        title={cfModalMonth ? `${GUJARATI_MONTHS[cfModalMonth - 1]} ${selectedYear} — ઓપનિંગ બેલેન્સ` : ''}
        onClose={() => setCfModalMonth(null)}
      >
        <form className="form-stack" onSubmit={handleSaveCarryForward}>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            પાછલા મહિનાનું બચેલું બેલેન્સ અહીં આગળ લાવી શકો છો. તે નવી પગાર આવક તરીકે ગણાતું નથી.
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cf-amt">ઓપનિંગ બેલેન્સ (₹)</label>
            <CurrencyInput id="cf-amt" value={cfAmount} onChange={setCfAmount} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cf-notes">નોંધ</label>
            <input id="cf-notes" type="text" className="form-input" value={cfNotes} onChange={(e) => setCfNotes(e.target.value)} placeholder="દા.ત. પાછલા માસની બચત" />
          </div>
          <div className="form-row-2">
            {cfModalMonth && carryForwards.some((c) => c.year === selectedYear && c.month === cfModalMonth) && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await deleteCarryForward(`${selectedYear}-${cfModalMonth}`);
                  setCfModalMonth(null);
                  showToast('ઓપનિંગ બેલેન્સ દૂર થયું.');
                }}
              >
                દૂર કરો
              </button>
            )}
            <button type="submit" className="btn btn-primary" style={{ gridColumn: cfModalMonth && carryForwards.some((c) => c.year === selectedYear && c.month === cfModalMonth) ? undefined : 'span 2' }}>
              સાચવો
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
