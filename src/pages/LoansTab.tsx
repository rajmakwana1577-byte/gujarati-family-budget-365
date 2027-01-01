import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Landmark,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  GUJARATI_MONTHS,
  PAYMENT_METHODS,
  SALARY_ACCENTS,
  type EmiPayment,
  type LoanRecord,
  type PaymentMethod,
  type SalarySourceId,
} from '../types/budget';
import {
  formatDateIN,
  formatINR,
  generateId,
  getKolkataTodayParts,
  getSalaryDisplayName,
  parseOptionalAmount,
  roundMoney,
} from '../utils/format';
import { computeLoanStats, getEmiStatus, getStatusLabelGu } from '../utils/calculations';
import { ConfirmDialog, Modal } from '../components/Modal';
import { CurrencyInput } from '../components/CurrencyInput';
import { ReportActionsBar } from '../components/ReportActionsBar';

export const LoansTab: React.FC = () => {
  const {
    settings,
    loans,
    emiPayments,
    selectedMonth,
    selectedYear,
    allLoanCategories,
    currentMonthlySummary: m,
    saveLoan,
    deleteLoan,
    saveEmiPayment,
    generateMonthEmisFromLoans,
    showToast,
  } = useBudget();

  const hide = settings.hideBalance;
  const [filterSource, setFilterSource] = useState<'ALL' | SalarySourceId>('ALL');

  // Loan Modal
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [name, setName] = useState('');
  const [sourceId, setSourceId] = useState<SalarySourceId>(1);
  const [category, setCategory] = useState(allLoanCategories[0] ?? 'હોમ લોન');
  const [lender, setLender] = useState('');
  const [totalLoanAmount, setTotalLoanAmount] = useState('');
  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('');
  const [initialPaidInstallments, setInitialPaidInstallments] = useState('');
  const [principalBalanceManual, setPrincipalBalanceManual] = useState('');
  const [notes, setNotes] = useState('');
  const [loanErr, setLoanErr] = useState('');

  // EMI Pay Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [activeEmi, setActiveEmi] = useState<EmiPayment | null>(null);
  const [activeLoanName, setActiveLoanName] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('ઓટો-ડેબિટ');
  const [emiConfirmed, setEmiConfirmed] = useState(true);
  const [emiNotes, setEmiNotes] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<LoanRecord | null>(null);

  const visibleLoans = useMemo(
    () => (filterSource === 'ALL' ? loans : loans.filter((l) => l.sourceId === filterSource)),
    [loans, filterSource]
  );

  const monthEmis = useMemo(
    () => emiPayments.filter((e) => e.month === selectedMonth && e.year === selectedYear),
    [emiPayments, selectedMonth, selectedYear]
  );

  const openLoanModal = (loan?: LoanRecord) => {
    if (loan) {
      setEditingLoan(loan);
      setName(loan.name);
      setSourceId(loan.sourceId);
      setCategory(loan.category);
      setLender(loan.lender);
      setTotalLoanAmount(loan.totalLoanAmount !== null ? String(loan.totalLoanAmount) : '');
      setMonthlyEmi(loan.monthlyEmi !== null ? String(loan.monthlyEmi) : '');
      setDueDay(loan.dueDay !== null ? String(loan.dueDay) : '');
      setTotalInstallments(loan.totalInstallments !== null ? String(loan.totalInstallments) : '');
      setInitialPaidInstallments(loan.initialPaidInstallments !== null ? String(loan.initialPaidInstallments) : '');
      setPrincipalBalanceManual(loan.principalBalanceManual !== null ? String(loan.principalBalanceManual) : '');
      setNotes(loan.notes);
    } else {
      setEditingLoan(null);
      setName('');
      setSourceId(1);
      setCategory(allLoanCategories[0] ?? 'હોમ લોન');
      setLender('');
      setTotalLoanAmount('');
      setMonthlyEmi('');
      setDueDay('');
      setTotalInstallments('');
      setInitialPaidInstallments('');
      setPrincipalBalanceManual('');
      setNotes('');
    }
    setLoanErr('');
    setLoanModalOpen(true);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setLoanErr('કૃપા કરીને લોનનું નામ દાખલ કરો.');
      return;
    }
    const now = new Date().toISOString();
    const record: LoanRecord = {
      id: editingLoan?.id ?? generateId('loan'),
      name: name.trim(),
      sourceId,
      category,
      lender: lender.trim(),
      totalLoanAmount: parseOptionalAmount(totalLoanAmount),
      monthlyEmi: parseOptionalAmount(monthlyEmi),
      dueDay: dueDay.trim() ? Math.max(1, Math.min(31, Number(dueDay))) : null,
      totalInstallments: totalInstallments.trim() ? Math.max(0, Number(totalInstallments)) : null,
      initialPaidInstallments: initialPaidInstallments.trim() ? Math.max(0, Number(initialPaidInstallments)) : null,
      principalBalanceManual: parseOptionalAmount(principalBalanceManual),
      startMonth: editingLoan?.startMonth ?? selectedMonth,
      startYear: editingLoan?.startYear ?? selectedYear,
      active: editingLoan?.active ?? true,
      notes: notes.trim(),
      createdAt: editingLoan?.createdAt ?? now,
      updatedAt: now,
    };
    await saveLoan(record);
    setLoanModalOpen(false);
    showToast(editingLoan ? 'લોન વિગત અપડેટ થઈ!' : 'નવી લોન ઉમેરાઈ!');
  };

  const openEmiPayModal = (loan: LoanRecord) => {
    const existing = monthEmis.find((e) => e.loanId === loan.id);
    const today = getKolkataTodayParts().iso;
    const dueStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(
      Math.max(1, Math.min(loan.dueDay ?? 5, new Date(selectedYear, selectedMonth, 0).getDate()))
    ).padStart(2, '0')}`;

    const emiObj: EmiPayment = existing ?? {
      id: generateId('emi'),
      loanId: loan.id,
      sourceId: loan.sourceId,
      month: selectedMonth,
      year: selectedYear,
      dueDate: dueStr,
      expectedAmount: loan.monthlyEmi ?? 0,
      paidAmount: 0,
      paymentDate: '',
      paymentMethod: 'ઓટો-ડેબિટ',
      confirmed: false,
      notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setActiveEmi(emiObj);
    setActiveLoanName(loan.name);
    setPaidAmount(
      emiObj.paidAmount > 0
        ? String(emiObj.paidAmount)
        : emiObj.expectedAmount > 0
        ? String(emiObj.expectedAmount)
        : ''
    );
    setPaymentDate(emiObj.paymentDate || today);
    setPaymentMethod(emiObj.paymentMethod);
    setEmiConfirmed(true);
    setEmiNotes(emiObj.notes);
    setPayModalOpen(true);
  };

  const handleSaveEmiPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmi) return;
    const amt = roundMoney(Number(paidAmount) || 0);
    await saveEmiPayment({
      ...activeEmi,
      paidAmount: emiConfirmed ? amt : 0,
      paymentDate: emiConfirmed ? paymentDate : '',
      paymentMethod,
      confirmed: emiConfirmed && amt > 0,
      notes: emiNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setPayModalOpen(false);
    showToast(emiConfirmed && amt > 0 ? 'EMI ચુકવણી કન્ફર્મ થઈ!' : 'EMI સ્થિતિ અપડેટ થઈ.');
  };

  const handleGenerateSchedule = async () => {
    const count = await generateMonthEmisFromLoans(selectedMonth, selectedYear);
    showToast(
      count > 0
        ? `${GUJARATI_MONTHS[selectedMonth - 1]} માટે ${count} EMI શેડ્યૂલ બન્યા.`
        : 'બધી સક્રિય લોનના EMI આ મહિને પહેલેથી ઉપલબ્ધ છે.'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="kpi-grid-2">
        <div className="kpi-tile">
          <span className="kpi-label">ચૂકવેલ EMI ({GUJARATI_MONTHS[selectedMonth - 1]})</span>
          <span className="kpi-value num text-emerald">{formatINR(m.paidEmi, hide)}</span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">બાકી EMI</span>
          <span className="kpi-value num text-amber">{formatINR(m.pendingEmi, hide)}</span>
        </div>
      </div>

      <div className="form-row-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => openLoanModal()}>
          <Plus size={15} />
          <span>નવી લોન ઉમેરો</span>
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loans.length === 0}
          onClick={handleGenerateSchedule}
        >
          <Repeat size={15} />
          <span>EMI શેડ્યૂલ બનાવો</span>
        </button>
      </div>

      {/* Filter by salary source */}
      <div className="chip-row">
        <button type="button" className={`chip${filterSource === 'ALL' ? ' active' : ''}`} onClick={() => setFilterSource('ALL')}>
          બધા પગાર
        </button>
        {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={`chip${filterSource === id ? ' active' : ''}`}
            onClick={() => setFilterSource(id)}
          >
            {getSalaryDisplayName(settings.salarySources, id)}
          </button>
        ))}
      </div>

      {visibleLoans.length === 0 ? (
        <div className="empty-state">
          <Landmark size={30} color="var(--champagne-gold)" />
          <div className="empty-state-title">કોઈ લોન રેકોર્ડ નથી</div>
          <div style={{ fontSize: 12 }}>હોમ, પર્સનલ, બાઈક, કાર અથવા અન્ય લોન ઉમેરો. બધી રકમ શરૂઆતમાં ખાલી રાખેલ છે.</div>
        </div>
      ) : (
        <div className="list-stack">
          {visibleLoans.map((loan) => {
            const stats = computeLoanStats(loan, emiPayments);
            const emi = monthEmis.find((e) => e.loanId === loan.id);
            const status = emi ? getEmiStatus(emi) : 'pending';
            const badgeCls =
              status === 'paid'
                ? 'badge-paid'
                : status === 'partial'
                ? 'badge-partial'
                : status === 'overdue'
                ? 'badge-overdue'
                : 'badge-pending';

            return (
              <div key={loan.id} className="item-card" style={{ borderLeft: `4px solid ${SALARY_ACCENTS[loan.sourceId]}` }}>
                <div className="item-main-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="item-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{loan.name}</span>
                      <span className={`badge ${badgeCls}`}>{getStatusLabelGu(status)}</span>
                    </div>
                    <div className="item-meta">
                      <span className="badge badge-gold">{loan.category}</span>
                      <span>{getSalaryDisplayName(settings.salarySources, loan.sourceId)}</span>
                      {loan.lender && <span>• {loan.lender}</span>}
                    </div>
                  </div>
                  <div className="item-amount">
                    <div className="num text-gold">
                      {loan.monthlyEmi !== null ? formatINR(loan.monthlyEmi, hide) : '—'}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>માસિક EMI</div>
                  </div>
                </div>

                <div className="kpi-grid-3" style={{ gap: 6 }}>
                  <div style={{ background: 'var(--bg-surface-soft)', padding: '6px 8px', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>હપ્તા (ચૂકવેલ/કુલ)</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }} className="num">
                      {stats.paidInstallments} / {stats.totalInstallments || '—'}
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-surface-soft)', padding: '6px 8px', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>બાકી હપ્તા</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }} className="num text-amber">
                      {stats.totalInstallments ? stats.remainingInstallments : '—'}
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-surface-soft)', padding: '6px 8px', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>બાકી મૂળ રકમ</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }} className="num">
                      {loan.principalBalanceManual !== null ? formatINR(loan.principalBalanceManual, hide) : '—'}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                  <span>
                    આ માસે ચૂકવેલ: <strong className="num text-emerald">{formatINR(emi?.confirmed ? emi.paidAmount : 0, hide)}</strong>
                  </span>
                  <span>
                    {emi?.paymentDate ? `ચુકવણી: ${formatDateIN(emi.paymentDate)}` : `નિયત તારીખ: દર માસની ${loan.dueDay ?? '—'}`}
                  </span>
                </div>

                <div className="item-actions">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-emerald btn-sm" onClick={() => openEmiPayModal(loan)}>
                      <CheckCircle2 size={14} />
                      <span>EMI ચૂકવો</span>
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openLoanModal(loan)}>
                      <Edit3 size={14} />
                      <span>ફેરફાર</span>
                    </button>
                  </div>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(loan)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '0 4px' }}>
        * માત્ર કન્ફર્મ થયેલ EMI ચુકવણી જ સંબંધિત પગાર બેલેન્સમાંથી બાદ થાય છે અને સામાન્ય માસિક બિલમાં ફરી ગણાતી નથી.
      </div>

      <ReportActionsBar reportType="loans" />

      {/* Add/Edit Loan Modal */}
      <Modal
        open={loanModalOpen}
        title={editingLoan ? 'લોન વિગત સુધારો' : 'નવી લોન ઉમેરો'}
        onClose={() => setLoanModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveLoan}>
          <div className="form-group">
            <label className="form-label" htmlFor="loan-name">લોનનું નામ *</label>
            <input id="loan-name" type="text" className="form-input" required placeholder="દા.ત. SBI હોમ લોન" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="loan-cat">લોન કેટેગરી</label>
              <select id="loan-cat" className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {allLoanCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="loan-src">સંબંધિત પગાર સ્ત્રોત</label>
              <select id="loan-src" className="form-select" value={sourceId} onChange={(e) => setSourceId(Number(e.target.value) as SalarySourceId)}>
                {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                  <option key={id} value={id}>{getSalaryDisplayName(settings.salarySources, id)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="loan-lender">બેંક / ફાઇનાન્સ કંપની</label>
            <input id="loan-lender" type="text" className="form-input" placeholder="દા.ત. HDFC / SBI / બજાજ" value={lender} onChange={(e) => setLender(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="loan-total">કુલ લોન રકમ</label>
              <CurrencyInput id="loan-total" value={totalLoanAmount} onChange={setTotalLoanAmount} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="loan-emi">માસિક EMI</label>
              <CurrencyInput id="loan-emi" value={monthlyEmi} onChange={setMonthlyEmi} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="loan-day">EMI નિયત તારીખ (1-31)</label>
              <input id="loan-day" type="number" min="1" max="31" className="form-input" placeholder="દા.ત. 5" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="loan-inst">કુલ હપ્તા</label>
              <input id="loan-inst" type="number" min="0" className="form-input" placeholder="દા.ત. 60" value={totalInstallments} onChange={(e) => setTotalInstallments(e.target.value)} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="loan-paid-inst">અગાઉ ચૂકવેલ હપ્તા</label>
              <input id="loan-paid-inst" type="number" min="0" className="form-input" placeholder="0" value={initialPaidInstallments} onChange={(e) => setInitialPaidInstallments(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="loan-prin">બાકી મૂળ લોન રકમ</label>
              <CurrencyInput id="loan-prin" value={principalBalanceManual} onChange={setPrincipalBalanceManual} />
            </div>
          </div>
          <div className="form-hint">બાકી મૂળ લોન રકમ બેંક દ્વારા કન્ફર્મ કરેલ મેન્યુઅલ મૂલ્ય છે.</div>
          <div className="form-group">
            <label className="form-label" htmlFor="loan-notes">નોંધ</label>
            <textarea id="loan-notes" className="form-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {loanErr && <div className="form-error">{loanErr}</div>}
          <button type="submit" className="btn btn-primary btn-block">લોન સાચવો</button>
        </form>
      </Modal>

      {/* EMI Payment Modal */}
      <Modal
        open={payModalOpen}
        title={`EMI ચુકવણી — ${activeLoanName}`}
        onClose={() => setPayModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveEmiPayment}>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="emi-paid-amt">ચૂકવેલ રકમ (₹)</label>
              <CurrencyInput id="emi-paid-amt" value={paidAmount} onChange={setPaidAmount} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="emi-pay-date">ચુકવણી તારીખ</label>
              <input id="emi-pay-date" type="date" className="form-input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="emi-method">ચુકવણી પદ્ધતિ</label>
            <select id="emi-method" className="form-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
          <div className="toggle-row" style={{ background: 'var(--bg-surface-soft)', padding: '10px 12px', borderRadius: 12 }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>EMI ચુકવણી કન્ફર્મ કરો</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>કન્ફર્મ કરતાં જ પગાર બેલેન્સમાંથી બાદ થશે.</div>
            </div>
            <button type="button" className={`switch${emiConfirmed ? ' on' : ''}`} onClick={() => setEmiConfirmed(!emiConfirmed)}>
              <span className="switch-knob" />
            </button>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="emi-notes">નોંધ</label>
            <textarea id="emi-notes" className="form-textarea" value={emiNotes} onChange={(e) => setEmiNotes(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-block">EMI સાચવો</button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="લોન ડિલીટ કરો"
        message={`શું તમે ખરેખર "${deleteTarget?.name}" અને તેના EMI રેકોર્ડ ડિલીટ કરવા માંગો છો?`}
        confirmLabel="ડિલીટ કરો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteLoan(deleteTarget.id);
          setDeleteTarget(null);
          showToast('લોન ડિલીટ થઈ.');
        }}
      />
    </div>
  );
};
