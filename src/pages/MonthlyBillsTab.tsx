import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Receipt,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  GUJARATI_MONTHS,
  PAYMENT_METHODS,
  SALARY_ACCENTS,
  type BillTemplate,
  type MonthlyBill,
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
  subtractMoney,
} from '../utils/format';
import { getBillStatus, getStatusLabelGu } from '../utils/calculations';
import { ConfirmDialog, Modal } from '../components/Modal';
import { CurrencyInput } from '../components/CurrencyInput';
import { PhotoPicker } from '../components/PhotoPicker';
import { ReportActionsBar } from '../components/ReportActionsBar';

export const MonthlyBillsTab: React.FC = () => {
  const {
    settings,
    bills,
    billTemplates,
    selectedMonth,
    selectedYear,
    allBillCategories,
    currentMonthlySummary: m,
    saveBill,
    deleteBill,
    saveBillTemplate,
    deleteBillTemplate,
    applyBillTemplatesToMonth,
    showToast,
  } = useBudget();

  const hide = settings.hideBalance;
  const [subMode, setSubMode] = useState<'list' | 'templates'>('list');

  // Bill modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MonthlyBill | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(allBillCategories[0] ?? 'વીજળી બિલ');
  const [billDate, setBillDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [sourceId, setSourceId] = useState<SalarySourceId>(1);
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState('');
  const [saveAsRecurring, setSaveAsRecurring] = useState(false);

  // Template modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplEditing, setTplEditing] = useState<BillTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState(allBillCategories[0] ?? 'વીજળી બિલ');
  const [tplAmt, setTplAmt] = useState('');
  const [tplDueDay, setTplDueDay] = useState('');
  const [tplSource, setTplSource] = useState<SalarySourceId>(1);
  const [tplMethod, setTplMethod] = useState<PaymentMethod>('UPI');

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'bill' | 'tpl'; id: string; label: string } | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const monthBills = useMemo(
    () =>
      bills
        .filter((b) => b.month === selectedMonth && b.year === selectedYear)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')),
    [bills, selectedMonth, selectedYear]
  );

  const openBillModal = (bill?: MonthlyBill) => {
    const today = getKolkataTodayParts().iso;
    if (bill) {
      setEditing(bill);
      setName(bill.name);
      setCategory(bill.category);
      setBillDate(bill.billDate);
      setDueDate(bill.dueDate);
      setBillAmount(bill.billAmount !== null ? String(bill.billAmount) : '');
      setPaidAmount(bill.paidAmount > 0 ? String(bill.paidAmount) : '');
      setSourceId(bill.sourceId);
      setPaymentDate(bill.paymentDate);
      setPaymentMethod(bill.paymentMethod);
      setPhotoDataUrl(bill.photoDataUrl);
      setNotes(bill.notes);
      setSaveAsRecurring(false);
    } else {
      setEditing(null);
      setName('');
      setCategory(allBillCategories[0] ?? 'વીજળી બિલ');
      setBillDate(today);
      setDueDate('');
      setBillAmount('');
      setPaidAmount('');
      setSourceId(1);
      setPaymentDate('');
      setPaymentMethod('UPI');
      setPhotoDataUrl(undefined);
      setNotes('');
      setSaveAsRecurring(false);
    }
    setModalOpen(true);
  };

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const bAmt = parseOptionalAmount(billAmount);
    const pAmt = roundMoney(Number(paidAmount) || 0);
    const now = new Date().toISOString();

    let templateId = editing?.templateId;
    if (!editing && saveAsRecurring) {
      const tplId = generateId('billtpl');
      templateId = tplId;
      const dueDayNum = dueDate ? Number(dueDate.split('-')[2]) : null;
      await saveBillTemplate({
        id: tplId,
        name: name.trim() || category,
        category,
        billAmount: bAmt,
        dueDay: dueDayNum,
        sourceId,
        paymentMethod,
        notes: notes.trim(),
        active: true,
        updatedAt: now,
      });
    }

    const record: MonthlyBill = {
      id: editing?.id ?? generateId('bill'),
      name: name.trim() || category,
      category,
      month: selectedMonth,
      year: selectedYear,
      billDate,
      dueDate,
      billAmount: bAmt,
      paidAmount: pAmt,
      sourceId,
      paymentDate: pAmt > 0 ? paymentDate || getKolkataTodayParts().iso : '',
      paymentMethod,
      photoDataUrl,
      notes: notes.trim(),
      templateId,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };

    await saveBill(record);
    setModalOpen(false);
    showToast(editing ? 'બિલ અપડેટ થયું!' : 'માસિક બિલ ઉમેરાયું!');
  };

  const markFullyPaid = async (bill: MonthlyBill) => {
    if (!bill.billAmount || bill.billAmount <= 0) {
      openBillModal(bill);
      return;
    }
    await saveBill({
      ...bill,
      paidAmount: bill.billAmount,
      paymentDate: getKolkataTodayParts().iso,
      updatedAt: new Date().toISOString(),
    });
    showToast('બિલ પૂર્ણ ચૂકવેલ તરીકે નોંધાયું!');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl: BillTemplate = {
      id: tplEditing?.id ?? generateId('billtpl'),
      name: tplName.trim() || tplCat,
      category: tplCat,
      billAmount: parseOptionalAmount(tplAmt),
      dueDay: tplDueDay.trim() ? Math.max(1, Math.min(31, Number(tplDueDay))) : null,
      sourceId: tplSource,
      paymentMethod: tplMethod,
      notes: '',
      active: true,
      updatedAt: new Date().toISOString(),
    };
    await saveBillTemplate(tpl);
    setTplModalOpen(false);
    showToast('બિલ ટેમ્પલેટ સાચવાયું!');
  };

  const handleApplyTemplates = async () => {
    const count = await applyBillTemplatesToMonth(selectedMonth, selectedYear);
    showToast(
      count > 0
        ? `${GUJARATI_MONTHS[selectedMonth - 1]} માં ${count} બિલ ઉમેરાયા.`
        : 'બધા બિલ ટેમ્પલેટ આ મહિને પહેલેથી ઉમેરાયેલા છે.'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="kpi-grid-2">
        <div className="kpi-tile">
          <span className="kpi-label">ચૂકવેલ માસિક બિલ</span>
          <span className="kpi-value num text-blue">{formatINR(m.paidBills, hide)}</span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">બાકી માસિક બિલ</span>
          <span className="kpi-value num text-rose">{formatINR(m.pendingBills, hide)}</span>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>ખર્ચમાં અલગ રખાયેલ</span>
        </div>
      </div>

      <div className="segmented segmented-2">
        <button type="button" className={`seg-btn${subMode === 'list' ? ' active' : ''}`} onClick={() => setSubMode('list')}>
          આ મહિનાના બિલ
        </button>
        <button type="button" className={`seg-btn${subMode === 'templates' ? ' active' : ''}`} onClick={() => setSubMode('templates')}>
          નિયમિત બિલ ({billTemplates.length})
        </button>
      </div>

      {subMode === 'list' ? (
        <>
          <div className="form-row-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openBillModal()}>
              <Plus size={15} />
              <span>નવું બિલ ઉમેરો</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={billTemplates.length === 0}
              onClick={handleApplyTemplates}
            >
              <Repeat size={15} />
              <span>નિયમિત બિલ લાવો</span>
            </button>
          </div>

          {monthBills.length === 0 ? (
            <div className="empty-state">
              <Receipt size={30} color="var(--soft-blue)" />
              <div className="empty-state-title">આ મહિને કોઈ માસિક બિલ નથી</div>
              <div style={{ fontSize: 12 }}>વીજળી, પાણી, મોબાઇલ, ભાડું, સ્કૂલ ફી જેવા બિલ ઉમેરો.</div>
            </div>
          ) : (
            <div className="list-stack">
              {monthBills.map((b) => {
                const status = getBillStatus(b);
                const total = b.billAmount ?? 0;
                const remaining = Math.max(0, subtractMoney(total, b.paidAmount ?? 0));
                const badgeCls =
                  status === 'paid'
                    ? 'badge-paid'
                    : status === 'partial'
                    ? 'badge-partial'
                    : status === 'overdue'
                    ? 'badge-overdue'
                    : 'badge-pending';

                return (
                  <div key={b.id} className="item-card" style={{ borderLeft: `4px solid ${SALARY_ACCENTS[b.sourceId]}` }}>
                    <div className="item-main-row">
                      <div style={{ display: 'flex', gap: 10, minWidth: 0 }}>
                        {b.photoDataUrl && (
                          <img
                            src={b.photoDataUrl}
                            alt="બિલ"
                            className="photo-thumb"
                            onClick={() => setPreviewPhoto(b.photoDataUrl ?? null)}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="item-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{b.name}</span>
                            <span className={`badge ${badgeCls}`}>{getStatusLabelGu(status)}</span>
                          </div>
                          <div className="item-meta">
                            <span className="badge badge-gold">{b.category}</span>
                            <span>{getSalaryDisplayName(settings.salarySources, b.sourceId)}</span>
                            {b.dueDate && <span>• નિયત: {formatDateIN(b.dueDate)}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="item-amount">
                        <div className="num">{formatINR(total, hide)}</div>
                        <div style={{ fontSize: 10.5 }} className="num">
                          <span className="text-emerald">ચૂકવેલ: {formatINR(b.paidAmount, hide)}</span>
                        </div>
                        {remaining > 0 && (
                          <div style={{ fontSize: 10.5 }} className="num text-rose">
                            બાકી: {formatINR(remaining, hide)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="item-actions">
                      <div style={{ display: 'flex', gap: 6 }}>
                        {status !== 'paid' && (
                          <button type="button" className="btn btn-emerald btn-sm" onClick={() => markFullyPaid(b)}>
                            <CheckCircle2 size={14} />
                            <span>પૂર્ણ ચૂકવો</span>
                          </button>
                        )}
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openBillModal(b)}>
                          <Edit3 size={14} />
                          <span>ફેરફાર</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeleteTarget({ type: 'bill', id: b.id, label: b.name })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <ReportActionsBar reportType="bills" />
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setTplEditing(null);
              setTplName('');
              setTplCat(allBillCategories[0] ?? 'વીજળી બિલ');
              setTplAmt('');
              setTplDueDay('');
              setTplSource(1);
              setTplMethod('UPI');
              setTplModalOpen(true);
            }}
          >
            <Plus size={15} />
            <span>નવું નિયમિત બિલ ટેમ્પલેટ</span>
          </button>

          {billTemplates.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">કોઈ નિયમિત બિલ ટેમ્પલેટ નથી</div>
              <div style={{ fontSize: 12 }}>ભાડું, ઇન્ટરનેટ, મેન્ટેનન્સ જેવા દર મહિનાના બિલ અહીં સાચવો.</div>
            </div>
          ) : (
            <div className="list-stack">
              {billTemplates.map((tpl) => (
                <div key={tpl.id} className="item-card">
                  <div className="item-main-row">
                    <div>
                      <div className="item-title">{tpl.name}</div>
                      <div className="item-meta">
                        <span className="badge badge-gold">{tpl.category}</span>
                        <span>{getSalaryDisplayName(settings.salarySources, tpl.sourceId)}</span>
                        <span>• દર માસની {tpl.dueDay ?? '—'}</span>
                      </div>
                    </div>
                    <div className="item-amount num">{tpl.billAmount !== null ? formatINR(tpl.billAmount, hide) : '—'}</div>
                  </div>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setTplEditing(tpl);
                        setTplName(tpl.name);
                        setTplCat(tpl.category);
                        setTplAmt(tpl.billAmount !== null ? String(tpl.billAmount) : '');
                        setTplDueDay(tpl.dueDay !== null ? String(tpl.dueDay) : '');
                        setTplSource(tpl.sourceId);
                        setTplMethod(tpl.paymentMethod);
                        setTplModalOpen(true);
                      }}
                    >
                      <Edit3 size={14} />
                      <span>ફેરફાર</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget({ type: 'tpl', id: tpl.id, label: tpl.name })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bill Modal */}
      <Modal open={modalOpen} title={editing ? 'માસિક બિલ સુધારો' : 'નવું માસિક બિલ'} onClose={() => setModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSaveBill}>
          <div className="form-group">
            <label className="form-label" htmlFor="bill-cat">બિલ કેટેગરી</label>
            <select id="bill-cat" className="form-select" value={category} onChange={(e) => {
              setCategory(e.target.value);
              if (!name.trim()) setName(e.target.value);
            }}>
              {allBillCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="bill-name">બિલનું નામ</label>
            <input id="bill-name" type="text" className="form-input" placeholder="દા.ત. MGVCL વીજળી બિલ" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="bill-date">બિલની તારીખ</label>
              <input id="bill-date" type="date" className="form-input" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bill-due">નિયત તારીખ</label>
              <input id="bill-due" type="date" className="form-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="bill-amt">બિલની રકમ (₹)</label>
              <CurrencyInput id="bill-amt" value={billAmount} onChange={setBillAmount} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bill-paid">ચૂકવેલ રકમ (₹)</label>
              <CurrencyInput id="bill-paid" value={paidAmount} onChange={setPaidAmount} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="bill-src">કયા પગારમાંથી ચૂકવ્યું?</label>
              <select id="bill-src" className="form-select" value={sourceId} onChange={(e) => setSourceId(Number(e.target.value) as SalarySourceId)}>
                {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                  <option key={id} value={id}>{getSalaryDisplayName(settings.salarySources, id)}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bill-method">ચુકવણી પદ્ધતિ</label>
              <select id="bill-method" className="form-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="bill-pdate">ચુકવણી તારીખ</label>
            <input id="bill-pdate" type="date" className="form-input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          {!editing && (
            <div className="toggle-row" style={{ background: 'var(--bg-surface-soft)', padding: '8px 12px', borderRadius: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>નિયમિત માસિક બિલ તરીકે સાચવો</span>
              <button type="button" className={`switch${saveAsRecurring ? ' on' : ''}`} onClick={() => setSaveAsRecurring(!saveAsRecurring)}>
                <span className="switch-knob" />
              </button>
            </div>
          )}
          <PhotoPicker value={photoDataUrl} onChange={setPhotoDataUrl} />
          <div className="form-group">
            <label className="form-label" htmlFor="bill-notes">નોંધ</label>
            <textarea id="bill-notes" className="form-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-block">બિલ સાચવો</button>
        </form>
      </Modal>

      {/* Template Modal */}
      <Modal open={tplModalOpen} title={tplEditing ? 'બિલ ટેમ્પલેટ ફેરફાર' : 'નવું નિયમિત બિલ'} onClose={() => setTplModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSaveTemplate}>
          <div className="form-group">
            <label className="form-label" htmlFor="btpl-cat">કેટેગરી</label>
            <select id="btpl-cat" className="form-select" value={tplCat} onChange={(e) => setTplCat(e.target.value)}>
              {allBillCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="btpl-name">નામ</label>
            <input id="btpl-name" type="text" className="form-input" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="બિલનું નામ" />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="btpl-amt">અંદાજિત રકમ</label>
              <CurrencyInput id="btpl-amt" value={tplAmt} onChange={setTplAmt} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="btpl-day">નિયત તારીખ (1-31)</label>
              <input id="btpl-day" type="number" min="1" max="31" className="form-input" value={tplDueDay} onChange={(e) => setTplDueDay(e.target.value)} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="btpl-src">પગાર સ્ત્રોત</label>
              <select id="btpl-src" className="form-select" value={tplSource} onChange={(e) => setTplSource(Number(e.target.value) as SalarySourceId)}>
                {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                  <option key={id} value={id}>{getSalaryDisplayName(settings.salarySources, id)}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="btpl-pm">પદ્ધતિ</label>
              <select id="btpl-pm" className="form-select" value={tplMethod} onChange={(e) => setTplMethod(e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-block">ટેમ્પલેટ સાચવો</button>
        </form>
      </Modal>

      <Modal open={Boolean(previewPhoto)} title="બિલનો ફોટો" onClose={() => setPreviewPhoto(null)}>
        {previewPhoto && <img src={previewPhoto} alt="બિલ ફોટો" style={{ width: '100%', borderRadius: 12 }} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ડિલીટ કરો"
        message={`શું તમે ખરેખર "${deleteTarget?.label}" ડિલીટ કરવા માંગો છો?`}
        confirmLabel="ડિલીટ કરો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'bill') await deleteBill(deleteTarget.id);
          else await deleteBillTemplate(deleteTarget.id);
          setDeleteTarget(null);
          showToast('રેકોર્ડ ડિલીટ થયો.');
        }}
      />
    </div>
  );
};
