import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Download,
  Landmark,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import { GUJARATI_MONTHS_SHORT, SALARY_ACCENTS } from '../types/budget';
import { formatINR, formatPercent } from '../utils/format';
import { MonthYearPicker } from '../components/MonthYearPicker';
import {
  CategoryDonutChart,
  IncomeExpenseBarChart,
  SavingsTrendChart,
} from '../components/Charts';

export const HomePage: React.FC = () => {
  const {
    settings,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
    currentMonthlySummary: m,
    annualSummary,
    setActiveTab,
    setExpenseSubTab,
    setQuickExpenseOpen,
    canInstallPwa,
    isStandalone,
    installPwa,
  } = useBudget();

  const [barMode, setBarMode] = useState<'salary' | 'months'>('salary');
  const hide = settings.hideBalance;

  const salaryBarData = m.bySalary.map((s) => ({
    label: s.label.length > 8 ? `${s.label.slice(0, 7)}…` : s.label,
    income: s.receivedSalary,
    expense: s.totalExpense,
  }));

  const monthBarData = annualSummary.months.map((mm) => ({
    label: GUJARATI_MONTHS_SHORT[mm.month - 1],
    income: mm.receivedIncome,
    expense: mm.totalExpense,
  }));

  const trendData = annualSummary.months.map((mm) => ({
    label: GUJARATI_MONTHS_SHORT[mm.month - 1],
    savings: mm.savings,
  }));

  const isEmptyMonth =
    m.receivedIncome === 0 &&
    m.expectedIncome === 0 &&
    m.totalExpense === 0 &&
    m.pendingEmi === 0 &&
    m.pendingBills === 0;

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <MonthYearPicker
        month={selectedMonth}
        year={selectedYear}
        onChange={setSelectedMonthYear}
      />

      {!isStandalone && canInstallPwa && (
        <div className="install-banner no-print">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              📲 એપ ફોનમાં ઇન્સ્ટોલ કરો
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              ઇન્ટરનેટ વગર ઝડપથી વાપરવા હોમ સ્ક્રીન પર ઉમેરો.
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={installPwa}>
            <Download size={15} />
            <span>ઇન્સ્ટોલ</span>
          </button>
        </div>
      )}

      {/* Hero Luxury Summary Card */}
      <section className="hero-card" aria-label="માસિક મુખ્ય સારાંશ">
        <div className="hero-top-row">
          <div style={{ minWidth: 0 }}>
            <div className="hero-label">
              {settings.familyName.trim() ? `${settings.familyName.trim()} • ` : ''}કુલ બચત
            </div>
            <div
              className="hero-amount num"
              style={{ color: m.savings < 0 ? '#FF9EB0' : '#F6F5F1' }}
            >
              {formatINR(m.savings, hide)}
            </div>
          </div>
          <span className="hero-sub-pill num">
            <TrendingUp size={13} />
            બચત {formatPercent(m.savingsRate, hide)}
          </span>
        </div>

        {m.openingBalance !== 0 && (
          <div style={{ marginTop: 8, fontSize: 11.5, color: 'rgba(246, 245, 241, 0.78)' }}>
            આગળનું બાકી બેલેન્સ (ઓપનિંગ):{' '}
            <strong className="num" style={{ color: '#DFC391' }}>
              {formatINR(m.openingBalance, hide)}
            </strong>{' '}
            • કુલ ઉપલબ્ધ:{' '}
            <strong className="num" style={{ color: '#F6F5F1' }}>
              {formatINR(m.closingBalanceWithOpening, hide)}
            </strong>
          </div>
        )}

        <div className="hero-divider" />

        <div className="hero-stats-grid">
          <div className="hero-mini-stat">
            <div className="hero-mini-label">આ મહિનાની કુલ આવક</div>
            <div className="hero-mini-val num" style={{ color: '#58E0B8' }}>
              {formatINR(m.receivedIncome, hide)}
            </div>
          </div>
          <div className="hero-mini-stat">
            <div className="hero-mini-label">કુલ ખર્ચ</div>
            <div className="hero-mini-val num" style={{ color: '#FF9EB0' }}>
              {formatINR(m.totalExpense, hide)}
            </div>
          </div>
          <div className="hero-mini-stat">
            <div className="hero-mini-label">બચત ટકાવારી</div>
            <div className="hero-mini-val num" style={{ color: '#DFC391' }}>
              {formatPercent(m.savingsRate, hide)}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions on Fresh Month */}
      {isEmptyMonth && (
        <section className="card-compact no-print" style={{ borderColor: 'var(--border-strong)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Sparkles size={17} color="var(--champagne-gold)" />
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>શરૂઆત કરવા તૈયાર!</div>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
            બધી રકમ ખાલી રાખેલ છે. તમારી આવક અને પહેલો ખર્ચ ઉમેરીને હિસાબ શરૂ કરો.
          </div>
          <div className="form-row-2">
            <button type="button" className="btn btn-emerald btn-sm" onClick={() => setActiveTab('income')}>
              <ArrowDownLeft size={15} />
              <span>પગાર ઉમેરો</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setQuickExpenseOpen(true)}>
              <Plus size={15} />
              <span>ખર્ચ ઉમેરો</span>
            </button>
          </div>
        </section>
      )}

      {/* Breakdown KPIs */}
      <section className="kpi-grid-2" aria-label="ખર્ચ અને બાકી વિગતો">
        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => {
            setExpenseSubTab('daily');
            setActiveTab('expenses');
          }}
        >
          <span className="kpi-label">
            <ShoppingBag size={13} color="var(--expense-rose)" />
            કુલ રોજિંદો ખર્ચ
          </span>
          <span className="kpi-value num text-rose">{formatINR(m.dailyExpense, hide)}</span>
        </button>

        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => {
            setExpenseSubTab('loans');
            setActiveTab('expenses');
          }}
        >
          <span className="kpi-label">
            <Landmark size={13} color="var(--champagne-gold)" />
            કુલ લોન EMI
          </span>
          <span className="kpi-value num text-gold">{formatINR(m.paidEmi, hide)}</span>
        </button>

        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => {
            setExpenseSubTab('bills');
            setActiveTab('expenses');
          }}
        >
          <span className="kpi-label">
            <Receipt size={13} color="var(--soft-blue)" />
            કુલ માસિક બિલ
          </span>
          <span className="kpi-value num text-blue">{formatINR(m.paidBills, hide)}</span>
        </button>

        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => setActiveTab('income')}
        >
          <span className="kpi-label">
            <ArrowUpRight size={13} color="var(--emerald-green)" />
            આ મહિનાની કુલ આવક
          </span>
          <span className="kpi-value num text-emerald">{formatINR(m.receivedIncome, hide)}</span>
          {m.expectedIncome > m.receivedIncome && (
            <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }} className="num">
              અપેક્ષિત: {formatINR(m.expectedIncome, hide)}
            </span>
          )}
        </button>

        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => {
            setExpenseSubTab('loans');
            setActiveTab('expenses');
          }}
        >
          <span className="kpi-label">
            <CalendarClock size={13} color="var(--amber-warn)" />
            બાકી EMI
          </span>
          <span className="kpi-value num text-amber">{formatINR(m.pendingEmi, hide)}</span>
        </button>

        <button
          type="button"
          className="kpi-tile"
          style={{ textAlign: 'left' }}
          onClick={() => {
            setExpenseSubTab('bills');
            setActiveTab('expenses');
          }}
        >
          <span className="kpi-label">
            <CalendarClock size={13} color="var(--expense-rose)" />
            બાકી માસિક બિલ
          </span>
          <span className="kpi-value num text-rose">{formatINR(m.pendingBills, hide)}</span>
        </button>
      </section>

      {/* Four Separate Salary Cards */}
      <section>
        <div className="section-header">
          <h2 className="section-title">ચાર પગાર સ્ત્રોત</h2>
          <button
            type="button"
            className="section-sub text-gold"
            style={{ fontWeight: 600 }}
            onClick={() => setActiveTab('income')}
          >
            બધા જુઓ →
          </button>
        </div>

        <div className="salary-grid">
          {m.bySalary.map((s) => (
            <button
              key={s.sourceId}
              type="button"
              className="salary-card"
              style={{ textAlign: 'left' }}
              onClick={() => setActiveTab('income')}
            >
              <div className="salary-card-head">
                <span className="salary-badge">
                  <span
                    className="salary-dot"
                    style={{ backgroundColor: SALARY_ACCENTS[s.sourceId] }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.label}
                  </span>
                </span>
              </div>
              <div
                className={`salary-balance num ${
                  s.remainingBalance < 0 ? 'text-rose' : s.remainingBalance > 0 ? 'text-emerald' : ''
                }`}
              >
                {formatINR(s.remainingBalance, hide)}
              </div>
              <div className="salary-meta-row">
                <span>આવક</span>
                <span className="num text-emerald" style={{ fontWeight: 600 }}>
                  {formatINR(s.receivedSalary, hide)}
                </span>
              </div>
              <div className="salary-meta-row">
                <span>ખર્ચ</span>
                <span className="num text-rose" style={{ fontWeight: 600 }}>
                  {formatINR(s.totalExpense, hide)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Expense Category Donut Chart */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">ખર્ચ કેટેગરી વિશ્લેષણ</h2>
          <span className="section-sub num">{formatINR(m.totalExpense, hide)}</span>
        </div>
        <CategoryDonutChart
          data={m.categoryTotals}
          total={m.totalExpense}
          hideBalance={hide}
        />
      </section>

      {/* Income vs Expense Chart */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">આવક વિરુદ્ધ ખર્ચ</h2>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className={`chip${barMode === 'salary' ? ' active' : ''}`}
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => setBarMode('salary')}
            >
              પગાર મુજબ
            </button>
            <button
              type="button"
              className={`chip${barMode === 'months' ? ' active' : ''}`}
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => setBarMode('months')}
            >
              12 માસ
            </button>
          </div>
        </div>
        <IncomeExpenseBarChart
          data={barMode === 'salary' ? salaryBarData : monthBarData}
          hideBalance={hide}
        />
      </section>

      {/* Annual Savings Trend */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">વાર્ષિક બચત ટ્રેન્ડ ({selectedYear})</h2>
          <span
            className={`section-sub num ${annualSummary.totalSavings >= 0 ? 'text-emerald' : 'text-rose'}`}
            style={{ fontWeight: 700 }}
          >
            {formatINR(annualSummary.totalSavings, hide)}
          </span>
        </div>
        <SavingsTrendChart data={trendData} hideBalance={hide} />
      </section>
    </div>
  );
};
