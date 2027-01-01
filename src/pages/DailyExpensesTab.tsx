import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Plus,
  Search,
  SplitSquareHorizontal,
  Trash2,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  PAYMENT_METHODS,
  SALARY_ACCENTS,
  type DailyExpense,
  type PaymentMethod,
  type SalarySourceId,
  type SourceAllocation,
} from '../types/budget';
import {
  formatDateIN,
  formatINR,
  generateId,
  getKolkataTodayParts,
  getSalaryDisplayName,
  getWeekBounds,
  parseMonthYearFromISO,
  roundMoney,
  sumMoney,
} from '../utils/format';
import { validateExpenseAllocations } from '../utils/calculations';
import { ConfirmDialog, Modal } from '../components/Modal';
import { CurrencyInput } from '../components/CurrencyInput';
import { PhotoPicker } from '../components/PhotoPicker';
import { ReportActionsBar } from '../components/ReportActionsBar';

interface DailyExpenseModalProps {
  open: boolean;
  editingExpense: DailyExpense | null;
  defaultMonth: number;
  defaultYear: number;
  onClose: () => void;
}

export const DailyExpenseModal: React.FC<DailyExpenseModalProps> = ({
  open,
  editingExpense,
  defaultMonth,
  defaultYear,
  onClose,
}) => {
  const { settings, allExpenseCategories, saveExpense, updateSettings, showToast } = useBudget();
  const today = useMemo(() => getKolkataTodayParts(), []);

  const [date, setDate] = useState(today.iso);
  const [category, setCategory] = useState(allExpenseCategories[0] ?? 'દૂધ');
  const [customCatText, setCustomCatText] = useState('');
  const [showCustomCat, setShowCustomCat] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [singleSource, setSingleSource] = useState<SalarySourceId>(1);
  const [isSplit, setIsSplit] = useState(false);
  const [splitValues, setSplitValues] = useState<Record<SalarySourceId, string>>({
    1: '',
    2: '',
    3: '',
    4: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setDate(editingExpense.date);
      setCategory(editingExpense.category);
      setDescription(editingExpense.description);
      setAmount(String(editingExpense.amount));
      setPaymentMethod(editingExpense.paymentMethod);
      setNotes(editingExpense.notes);
      setPhotoDataUrl(editingExpense.photoDataUrl);
      const activeAllocs = editingExpense.allocations.filter((a) => a.amount > 0);
      if (activeAllocs.length > 1) {
        setIsSplit(true);
        const map: Record<SalarySourceId, string> = { 1: '', 2: '', 3: '', 4: '' };
        for (const a of activeAllocs) map[a.sourceId] = String(a.amount);
        setSplitValues(map);
        setSingleSource(activeAllocs[0].sourceId);
      } else {
        setIsSplit(false);
        setSingleSource(activeAllocs[0]?.sourceId ?? 1);
        setSplitValues({ 1: '', 2: '', 3: '', 4: '' });
      }
    } else {
      const defDate =
        defaultYear === today.year && defaultMonth === today.month
          ? today.iso
          : `${defaultYear}-${String(defaultMonth).padStart(2, '0')}-01`;
      setDate(defDate);
      setCategory(allExpenseCategories[0] ?? 'દૂધ');
      setDescription('');
      setAmount('');
      setSingleSource(1);
      setIsSplit(false);
      setSplitValues({ 1: '', 2: '', 3: '', 4: '' });
      setPaymentMethod('UPI');
      setNotes('');
      setPhotoDataUrl(undefined);
    }
    setShowCustomCat(false);
    setCustomCatText('');
    setError('');
  }, [open, editingExpense, defaultMonth, defaultYear, today, allExpenseCategories]);

  const numericAmount = roundMoney(Number(amount) || 0);
  const splitSum = sumMoney(
    ([1, 2, 3, 4] as SalarySourceId[]).map((id) => roundMoney(Number(splitValues[id]) || 0))
  );

  const handleEqualSplit = () => {
    if (numericAmount <= 0) return;
    const each = Math.floor((numericAmount * 100) / 2) / 100;
    const rem = roundMoney(numericAmount - each);
    setSplitValues({ 1: String(each), 2: String(rem), 3: '', 4: '' });
  };

  const handleAddCustomCategory = async () => {
    const trimmed = customCatText.trim();
    if (!trimmed) return;
    if (!allExpenseCategories.includes(trimmed)) {
      await updateSettings({
        customExpenseCategories: [...settings.customExpenseCategories, trimmed],
      });
    }
    setCategory(trimmed);
    setCustomCatText('');
    setShowCustomCat(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      setError('કૃપા કરીને માન્ય ખર્ચ રકમ દાખલ કરો.');
      return;
    }

    const allocations: SourceAllocation[] = isSplit
      ? ([1, 2, 3, 4] as SalarySourceId[])
          .map((id) => ({ sourceId: id, amount: roundMoney(Number(splitValues[id]) || 0) }))
          .filter((a) => a.amount > 0)
      : [{ sourceId: singleSource, amount: numericAmount }];

    const check = validateExpenseAllocations(numericAmount, allocations);
    if (!check.valid) {
      setError(check.error ?? 'વહેંચણી રકમ કુલ ખર્ચ જેટલી હોવી જોઈએ.');
      return;
    }

    const { year, month } = parseMonthYearFromISO(date);
    const now = new Date().toISOString();
    const record: DailyExpense = {
      id: editingExpense?.id ?? generateId('exp'),
      date,
      month,
      year,
      category,
      description: description.trim(),
      amount: numericAmount,
      allocations,
      paymentMethod,
      notes: notes.trim(),
      photoDataUrl,
      createdAt: editingExpense?.createdAt ?? now,
      updatedAt: now,
    };

    await saveExpense(record);
    showToast(editingExpense ? 'ખર્ચ અપડેટ થયો!' : 'ખર્ચ સફળતાપૂર્વક નોંધાયો!');
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingExpense ? 'રોજિંદો ખર્ચ સુધારો' : 'ઝડપી ખર્ચ ઉમેરો'}
      onClose={onClose}
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="form-row-2">
          <div className="form-group">
            <label className="form-label" htmlFor="exp-amount">રકમ (₹) *</label>
            <CurrencyInput
              id="exp-amount"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              required
              autoFocus={!editingExpense}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="exp-date">તારીખ *</label>
            <input
              id="exp-date"
              type="date"
              className="form-input"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="form-label" htmlFor="exp-cat">ખર્ચ કેટેગરી</label>
            <button
              type="button"
              className="text-gold"
              style={{ fontSize: 11.5, fontWeight: 600 }}
              onClick={() => setShowCustomCat(!showCustomCat)}
            >
              + નવી કેટેગરી
            </button>
          </div>
          <select
            id="exp-cat"
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {allExpenseCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {showCustomCat && (
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <input
                type="text"
                className="form-input"
                placeholder="નવી કેટેગરીનું નામ"
                value={customCatText}
                onChange={(e) => setCustomCatText(e.target.value)}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleAddCustomCategory}>
                ઉમેરો
              </button>
            </div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="exp-desc">ખર્ચની વિગત</label>
          <input
            id="exp-desc"
            type="text"
            className="form-input"
            placeholder="દા.ત. સવારનું દૂધ / શાકમાર્કેટ"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Salary Source or Split */}
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="form-label">કયા પગારમાંથી ખર્ચ થયો?</span>
            <button
              type="button"
              className={`chip${isSplit ? ' active' : ''}`}
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => setIsSplit(!isSplit)}
            >
              <SplitSquareHorizontal size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {isSplit ? 'એક જ પગાર' : 'પગારમાં વહેંચો'}
            </button>
          </div>

          {!isSplit ? (
            <div className="chip-row">
              {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`chip${singleSource === id ? ' active' : ''}`}
                  onClick={() => setSingleSource(id)}
                >
                  {getSalaryDisplayName(settings.salarySources, id)}
                </button>
              ))}
            </div>
          ) : (
            <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
                <span className="text-muted">વહેંચણીનો સરવાળો: <strong className="num">{formatINR(splitSum)}</strong> / {formatINR(numericAmount)}</span>
                <button type="button" className="text-gold" style={{ fontWeight: 600 }} onClick={handleEqualSplit}>
                  50-50 વહેંચો
                </button>
              </div>
              <div className="form-row-2">
                {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                  <div key={id} className="form-group">
                    <label className="form-label" htmlFor={`split-${id}`} style={{ fontSize: 11 }}>
                      {getSalaryDisplayName(settings.salarySources, id)}
                    </label>
                    <CurrencyInput
                      id={`split-${id}`}
                      value={splitValues[id]}
                      onChange={(val) => setSplitValues((prev) => ({ ...prev, [id]: val }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="exp-method">ચુકવણી પદ્ધતિ</label>
          <select
            id="exp-method"
            className="form-select"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="exp-notes">નોંધ</label>
          <textarea
            id="exp-notes"
            className="form-textarea"
            placeholder="વૈકલ્પિક નોંધ..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <PhotoPicker value={photoDataUrl} onChange={setPhotoDataUrl} />

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="btn btn-primary btn-block">
          {editingExpense ? 'ફેરફાર સાચવો' : 'ખર્ચ સાચવો'}
        </button>
      </form>
    </Modal>
  );
};

export const DailyExpensesTab: React.FC = () => {
  const {
    settings,
    expenses,
    selectedMonth,
    selectedYear,
    allExpenseCategories,
    deleteExpense,
    showToast,
  } = useBudget();

  const hide = settings.hideBalance;
  const todayIso = useMemo(() => getKolkataTodayParts().iso, []);
  const weekBounds = useMemo(() => getWeekBounds(todayIso), [todayIso]);

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('ALL');
  const [filterSource, setFilterSource] = useState<'ALL' | SalarySourceId>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyExpense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DailyExpense | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const monthExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.month === selectedMonth && e.year === selectedYear)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [expenses, selectedMonth, selectedYear]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthExpenses.filter((e) => {
      if (filterCat !== 'ALL' && e.category !== filterCat) return false;
      if (filterSource !== 'ALL' && !e.allocations.some((a) => a.sourceId === filterSource && a.amount > 0)) {
        return false;
      }
      if (q) {
        const hay = `${e.category} ${e.description} ${e.notes} ${e.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthExpenses, search, filterCat, filterSource]);

  const dailyTotal = useMemo(
    () => sumMoney(expenses.filter((e) => e.date === todayIso).map((e) => e.amount)),
    [expenses, todayIso]
  );
  const weeklyTotal = useMemo(
    () =>
      sumMoney(
        expenses
          .filter((e) => e.date >= weekBounds.start && e.date <= weekBounds.end)
          .map((e) => e.amount)
      ),
    [expenses, weekBounds]
  );
  const monthlyTotal = useMemo(
    () => sumMoney(monthExpenses.map((e) => e.amount)),
    [monthExpenses]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="kpi-grid-3">
        <div className="kpi-tile">
          <span className="kpi-label">આજનો ખર્ચ</span>
          <span className="kpi-value num text-rose">{formatINR(dailyTotal, hide)}</span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">આ અઠવાડિયું</span>
          <span className="kpi-value num text-gold">{formatINR(weeklyTotal, hide)}</span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">આ મહિનો</span>
          <span className="kpi-value num text-rose">{formatINR(monthlyTotal, hide)}</span>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-block"
        onClick={() => {
          setEditing(null);
          setModalOpen(true);
        }}
      >
        <Plus size={18} />
        <span>નવો રોજિંદો ખર્ચ ઉમેરો</span>
      </button>

      {/* Search & Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="search"
            className="form-input"
            placeholder="ખર્ચ, કેટેગરી અથવા નોંધ શોધો..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="form-row-2">
          <select
            className="form-select"
            aria-label="કેટેગરી ફિલ્ટર"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
          >
            <option value="ALL">બધી કેટેગરી</option>
            {allExpenseCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="form-select"
            aria-label="પગાર સ્ત્રોત ફિલ્ટર"
            value={String(filterSource)}
            onChange={(e) =>
              setFilterSource(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as SalarySourceId))
            }
          >
            <option value="ALL">બધા પગાર સ્ત્રોત</option>
            {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
              <option key={id} value={String(id)}>
                {getSalaryDisplayName(settings.salarySources, id)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Expense List */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-title">કોઈ રોજિંદો ખર્ચ મળ્યો નથી</div>
          <div style={{ fontSize: 12 }}>ઉપરના બટનથી દૂધ, શાકભાજી, પેટ્રોલ કે અન્ય ખર્ચ ઉમેરો.</div>
        </div>
      ) : (
        <div className="list-stack">
          {filtered.map((exp) => {
            const activeAllocs = exp.allocations.filter((a) => a.amount > 0);
            return (
              <div key={exp.id} className="item-card">
                <div className="item-main-row">
                  <div style={{ display: 'flex', gap: 10, minWidth: 0 }}>
                    {exp.photoDataUrl && (
                      <img
                        src={exp.photoDataUrl}
                        alt="બિલ"
                        className="photo-thumb"
                        onClick={() => setPreviewPhoto(exp.photoDataUrl ?? null)}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="item-title">
                        {exp.description || exp.category}
                      </div>
                      <div className="item-meta">
                        <span className="badge badge-gold">{exp.category}</span>
                        <span>{formatDateIN(exp.date)}</span>
                        <span>• {exp.paymentMethod}</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                        {activeAllocs.map((a) => (
                          <span
                            key={a.sourceId}
                            className="badge"
                            style={{
                              backgroundColor: 'var(--bg-surface-soft)',
                              color: SALARY_ACCENTS[a.sourceId],
                              border: `1px solid ${SALARY_ACCENTS[a.sourceId]}40`,
                            }}
                          >
                            {getSalaryDisplayName(settings.salarySources, a.sourceId)}
                            {activeAllocs.length > 1 ? `: ${formatINR(a.amount, hide)}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="item-amount num text-rose">−{formatINR(exp.amount, hide)}</div>
                </div>

                {exp.notes && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{exp.notes}</div>
                )}

                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEditing(exp);
                      setModalOpen(true);
                    }}
                  >
                    <Edit3 size={14} />
                    <span>ફેરફાર</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setDeleteTarget(exp)}
                  >
                    <Trash2 size={14} />
                    <span>ડિલીટ</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReportActionsBar reportType="daily" />

      <DailyExpenseModal
        open={modalOpen}
        editingExpense={editing}
        defaultMonth={selectedMonth}
        defaultYear={selectedYear}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />

      <Modal open={Boolean(previewPhoto)} title="બિલનો ફોટો" onClose={() => setPreviewPhoto(null)}>
        {previewPhoto && <img src={previewPhoto} alt="બિલનો મોટો ફોટો" style={{ width: '100%', borderRadius: 12 }} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ખર્ચ ડિલીટ કરો"
        message={`શું તમે ખરેખર "${deleteTarget?.description || deleteTarget?.category}" (${deleteTarget ? formatINR(deleteTarget.amount) : ''}) ડિલીટ કરવા માંગો છો?`}
        confirmLabel="ડિલીટ કરો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteExpense(deleteTarget.id);
          setDeleteTarget(null);
          showToast('ખર્ચ ડિલીટ થયો.');
        }}
      />
    </div>
  );
};
