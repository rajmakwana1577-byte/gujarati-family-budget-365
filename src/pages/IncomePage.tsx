import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Repeat,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  GUJARATI_MONTHS,
  SALARY_ACCENTS,
  type SalaryRecord,
  type SalarySourceId,
  type SalaryTemplate,
} from '../types/budget';
import {
  formatDateIN,
  formatINR,
  formatPercent,
  generateId,
  getKolkataTodayParts,
  getSalaryDisplayName,
  parseOptionalAmount,
} from '../utils/format';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { ConfirmDialog, Modal } from '../components/Modal';
import { CurrencyInput } from '../components/CurrencyInput';
import { ReportActionsBar } from '../components/ReportActionsBar';

export const IncomePage: React.FC = () => {
  const {
    settings,
    salaries,
    salaryTemplates,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
    currentMonthlySummary: m,
    saveSalary,
    deleteSalary,
    saveSalaryTemplate,
    deleteSalaryTemplate,
    applySalaryTemplatesToMonth,
    updateSettings,
    showToast,
  } = useBudget();

  const hide = settings.hideBalance;
  const [subView, setSubView] = useState<'monthly' | 'templates' | 'summary'>('monthly');

  // Salary Entry Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<SalarySourceId>(1);
  const [memberName, setMemberName] = useState('');
  const [expectedAmt, setExpectedAmt] = useState('');
  const [receivedAmt, setReceivedAmt] = useState('');
  const [payDate, setPayDate] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Template Modal State
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplEditingId, setTplEditingId] = useState<string | null>(null);
  const [tplSourceId, setTplSourceId] = useState<SalarySourceId>(1);
  const [tplMemberName, setTplMemberName] = useState('');
  const [tplExpectedAmt, setTplExpectedAmt] = useState('');
  const [tplPayDay, setTplPayDay] = useState('');
  const [tplNotes, setTplNotes] = useState('');
  const [tplActive, setTplActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'salary' | 'template'; id: string; label: string } | null>(null);

  const monthSalaries = useMemo(
    () => salaries.filter((s) => s.month === selectedMonth && s.year === selectedYear),
    [salaries, selectedMonth, selectedYear]
  );

  const openNewSalaryModal = (srcId: SalarySourceId) => {
    const existing = monthSalaries.find((s) => s.sourceId === srcId);
    const srcCfg = settings.salarySources.find((x) => x.id === srcId);
    if (existing) {
      setEditingId(existing.id);
      setSourceId(existing.sourceId);
      setMemberName(existing.memberName || srcCfg?.name || '');
      setExpectedAmt(existing.expectedAmount !== null ? String(existing.expectedAmount) : '');
      setReceivedAmt(existing.receivedAmount !== null ? String(existing.receivedAmount) : '');
      setPayDate(existing.payDate);
      setConfirmed(existing.confirmed);
      setNotes(existing.notes);
    } else {
      setEditingId(null);
      setSourceId(srcId);
      setMemberName(srcCfg?.name || '');
      setExpectedAmt('');
      setReceivedAmt('');
      setPayDate('');
      setConfirmed(false);
      setNotes('');
    }
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const exp = parseOptionalAmount(expectedAmt);
    const rec = parseOptionalAmount(receivedAmt);

    if (confirmed && (!rec || rec <= 0)) {
      setFormError('પગાર કન્ફર્મ કરવા માટે મળેલ રકમ દાખલ કરો.');
      return;
    }

    const now = new Date().toISOString();
    const existing = editingId ? salaries.find((x) => x.id === editingId) : undefined;
    const record: SalaryRecord = {
      id: editingId ?? generateId('sal'),
      sourceId,
      memberName: memberName.trim(),
      expectedAmount: exp,
      receivedAmount: rec,
      payDate,
      confirmed,
      month: selectedMonth,
      year: selectedYear,
      notes: notes.trim(),
      templateId: existing?.templateId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await saveSalary(record);

    // Sync renamed member name to salary source config if provided
    if (memberName.trim()) {
      const updatedSources = settings.salarySources.map((s) =>
        s.id === sourceId ? { ...s, name: memberName.trim() } : s
      );
      await updateSettings({ salarySources: updatedSources });
    }

    setModalOpen(false);
    showToast(confirmed ? 'પગાર કન્ફર્મ કરી સાચવાયો!' : 'પગાર વિગત સાચવાઈ (હજુ બાકી છે).');
  };

  const quickConfirmSalary = async (rec: SalaryRecord) => {
    const amount = rec.receivedAmount && rec.receivedAmount > 0 ? rec.receivedAmount : rec.expectedAmount ?? 0;
    if (amount <= 0) {
      openNewSalaryModal(rec.sourceId);
      return;
    }
    await saveSalary({
      ...rec,
      receivedAmount: amount,
      payDate: rec.payDate || getKolkataTodayParts().iso,
      confirmed: true,
      updatedAt: new Date().toISOString(),
    });
    showToast('પગાર મળેલ તરીકે કન્ફર્મ થયો!');
  };

  const openTemplateModal = (tpl?: SalaryTemplate) => {
    if (tpl) {
      setTplEditingId(tpl.id);
      setTplSourceId(tpl.sourceId);
      setTplMemberName(tpl.memberName);
      setTplExpectedAmt(tpl.expectedAmount !== null ? String(tpl.expectedAmount) : '');
      setTplPayDay(tpl.payDay !== null ? String(tpl.payDay) : '');
      setTplNotes(tpl.notes);
      setTplActive(tpl.active);
    } else {
      setTplEditingId(null);
      setTplSourceId(1);
      setTplMemberName('');
      setTplExpectedAmt('');
      setTplPayDay('');
      setTplNotes('');
      setTplActive(true);
    }
    setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const dayNum = tplPayDay.trim() ? Math.max(1, Math.min(31, Number(tplPayDay))) : null;
    const tpl: SalaryTemplate = {
      id: tplEditingId ?? generateId('saltpl'),
      sourceId: tplSourceId,
      memberName: tplMemberName.trim(),
      expectedAmount: parseOptionalAmount(tplExpectedAmt),
      payDay: dayNum,
      notes: tplNotes.trim(),
      active: tplActive,
      updatedAt: new Date().toISOString(),
    };
    await saveSalaryTemplate(tpl);
    setTplModalOpen(false);
    showToast('માસિક પગાર ટેમ્પલેટ સાચવાયું!');
  };

  const handleApplyTemplates = async () => {
    const count = await applySalaryTemplatesToMonth(selectedMonth, selectedYear);
    if (count === 0) {
      showToast('આ મહિને બધા ટેમ્પલેટ પહેલેથી લાગુ થયેલ છે.');
    } else {
      showToast(`${count} અપેક્ષિત પગાર એન્ટ્રી ઉમેરાઈ. કન્ફર્મ થયા પછી જ આવકમાં ગણાશે.`);
    }
  };

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <MonthYearPicker
        month={selectedMonth}
        year={selectedYear}
        onChange={setSelectedMonthYear}
      />

      <div className="segmented segmented-3">
        <button type="button" className={`seg-btn${subView === 'monthly' ? ' active' : ''}`} onClick={() => setSubView('monthly')}>
          ચાર પગાર
        </button>
        <button type="button" className={`seg-btn${subView === 'summary' ? ' active' : ''}`} onClick={() => setSubView('summary')}>
          પગાર હિસાબ
        </button>
        <button type="button" className={`seg-btn${subView === 'templates' ? ' active' : ''}`} onClick={() => setSubView('templates')}>
          માસિક ટેમ્પલેટ
        </button>
      </div>

      {/* Combined Total Strip */}
      <div className="kpi-grid-2">
        <div className="kpi-tile">
          <span className="kpi-label">કન્ફર્મ મળેલ આવક</span>
          <span className="kpi-value num text-emerald">{formatINR(m.receivedIncome, hide)}</span>
        </div>
        <div className="kpi-tile">
          <span className="kpi-label">અપેક્ષિત આવક</span>
          <span className="kpi-value num text-gold">{formatINR(m.expectedIncome, hide)}</span>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>કન્ફર્મ થાય ત્યાં સુધી ગણાતી નથી</span>
        </div>
      </div>

      {subView === 'monthly' && (
        <div className="list-stack">
          {([1, 2, 3, 4] as SalarySourceId[]).map((srcId) => {
            const rec = monthSalaries.find((s) => s.sourceId === srcId);
            const sum = m.bySalary[srcId - 1];
            const displayName = getSalaryDisplayName(settings.salarySources, srcId);
            const isConfirmed = Boolean(rec?.confirmed && (rec.receivedAmount ?? 0) > 0);

            return (
              <div key={srcId} className="item-card" style={{ borderLeft: `4px solid ${SALARY_ACCENTS[srcId]}` }}>
                <div className="item-main-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="item-title" style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span>{displayName}</span>
                      <span className="badge badge-gold" style={{ fontSize: 10 }}>પગાર {srcId}</span>
                      {rec && (
                        <span className={`badge ${isConfirmed ? 'badge-paid' : 'badge-pending'}`}>
                          {isConfirmed ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {isConfirmed ? 'કન્ફર્મ મળેલ' : 'અપેક્ષિત (બાકી)'}
                        </span>
                      )}
                    </div>
                    <div className="item-meta">
                      {rec?.payDate ? (
                        <span>તારીખ: {formatDateIN(rec.payDate)}</span>
                      ) : (
                        <span>{GUJARATI_MONTHS[selectedMonth - 1]} {selectedYear}</span>
                      )}
                      {rec?.notes && <span>• {rec.notes}</span>}
                    </div>
                  </div>
                  <div className="item-amount">
                    <div className={`num ${isConfirmed ? 'text-emerald' : 'text-muted'}`}>
                      {formatINR(isConfirmed ? rec?.receivedAmount ?? 0 : 0, hide)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                      બાકી: {formatINR(sum.remainingBalance, hide)}
                    </div>
                  </div>
                </div>

                {rec && !isConfirmed && (rec.expectedAmount ?? 0) > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--champagne-gold)' }} className="num">
                    અપેક્ષિત પગાર: {formatINR(rec.expectedAmount ?? 0, hide)} (હજુ આવકમાં ઉમેરાયો નથી)
                  </div>
                )}

                <div className="item-actions">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openNewSalaryModal(srcId)}
                    >
                      <Edit3 size={14} />
                      <span>{rec ? 'ફેરફાર' : 'પગાર ઉમેરો'}</span>
                    </button>
                    {rec && !isConfirmed && (
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        onClick={() => quickConfirmSalary(rec)}
                      >
                        <CheckCircle2 size={14} />
                        <span>મળી ગયો</span>
                      </button>
                    )}
                  </div>
                  {rec && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      aria-label="ડિલીટ કરો"
                      onClick={() => setDeleteTarget({ type: 'salary', id: rec.id, label: displayName })}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subView === 'summary' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>પગાર સ્ત્રોત</th>
                  <th>મળેલ પગાર</th>
                  <th>રોજિંદો ખર્ચ</th>
                  <th>ચૂકવેલ EMI</th>
                  <th>ચૂકવેલ બિલ</th>
                  <th>કુલ ખર્ચ</th>
                  <th>બાકી બચત</th>
                  <th>બચત %</th>
                </tr>
              </thead>
              <tbody>
                {m.bySalary.map((s) => (
                  <tr key={s.sourceId}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span className="salary-dot" style={{ backgroundColor: SALARY_ACCENTS[s.sourceId] }} />
                        {s.label}
                      </span>
                    </td>
                    <td className="num text-emerald">{formatINR(s.receivedSalary, hide)}</td>
                    <td className="num">{formatINR(s.dailyExpense, hide)}</td>
                    <td className="num">{formatINR(s.paidEmi, hide)}</td>
                    <td className="num">{formatINR(s.paidBills, hide)}</td>
                    <td className="num text-rose">{formatINR(s.totalExpense, hide)}</td>
                    <td className={`num ${s.remainingBalance >= 0 ? 'text-emerald' : 'text-rose'}`} style={{ fontWeight: 700 }}>
                      {formatINR(s.remainingBalance, hide)}
                    </td>
                    <td className="num">{formatPercent(s.savingsRate, hide)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>કુલ પરિવાર</td>
                  <td className="num text-emerald">{formatINR(m.receivedIncome, hide)}</td>
                  <td className="num">{formatINR(m.dailyExpense, hide)}</td>
                  <td className="num">{formatINR(m.paidEmi, hide)}</td>
                  <td className="num">{formatINR(m.paidBills, hide)}</td>
                  <td className="num text-rose">{formatINR(m.totalExpense, hide)}</td>
                  <td className={`num ${m.savings >= 0 ? 'text-emerald' : 'text-rose'}`}>
                    {formatINR(m.savings, hide)}
                  </td>
                  <td className="num">{formatPercent(m.savingsRate, hide)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <ReportActionsBar reportType="salary" />
        </div>
      )}

      {subView === 'templates' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-row-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openTemplateModal()}>
              <Plus size={15} />
              <span>નવું ટેમ્પલેટ</span>
            </button>
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={salaryTemplates.length === 0}
              onClick={handleApplyTemplates}
            >
              <Repeat size={15} />
              <span>{GUJARATI_MONTHS[selectedMonth - 1]} માં લાગુ કરો</span>
            </button>
          </div>

          {salaryTemplates.length === 0 ? (
            <div className="empty-state">
              <Wallet size={28} color="var(--champagne-gold)" />
              <div className="empty-state-title">કોઈ માસિક પગાર ટેમ્પલેટ નથી</div>
              <div style={{ fontSize: 12 }}>દર મહિને અપેક્ષિત પગાર ઝડપથી ઉમેરવા ટેમ્પલેટ બનાવો.</div>
            </div>
          ) : (
            <div className="list-stack">
              {salaryTemplates.map((tpl) => (
                <div key={tpl.id} className="item-card">
                  <div className="item-main-row">
                    <div>
                      <div className="item-title">
                        {tpl.memberName || getSalaryDisplayName(settings.salarySources, tpl.sourceId)}
                        <span className="badge badge-gold" style={{ marginLeft: 6 }}>પગાર {tpl.sourceId}</span>
                      </div>
                      <div className="item-meta">
                        <span>દર મહિનાની {tpl.payDay ?? '—'} તારીખ</span>
                        <span>• {tpl.active ? 'સક્રિય' : 'બંધ'}</span>
                      </div>
                    </div>
                    <div className="item-amount num text-gold">
                      {tpl.expectedAmount !== null ? formatINR(tpl.expectedAmount, hide) : '—'}
                    </div>
                  </div>
                  <div className="item-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openTemplateModal(tpl)}>
                      <Edit3 size={14} />
                      <span>ફેરફાર</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget({ type: 'template', id: tpl.id, label: `પગાર ${tpl.sourceId} ટેમ્પલેટ` })}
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

      {/* Salary Entry Modal */}
      <Modal
        open={modalOpen}
        title={`${getSalaryDisplayName(settings.salarySources, sourceId)} — ${GUJARATI_MONTHS[selectedMonth - 1]} ${selectedYear}`}
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveSalary}>
          <div className="form-group">
            <label className="form-label" htmlFor="sal-member">સભ્યનું નામ</label>
            <input
              id="sal-member"
              type="text"
              className="form-input"
              placeholder={`દા.ત. પરિવારના સભ્યનું નામ (પગાર ${sourceId})`}
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="sal-expected">પગાર આવક (અપેક્ષિત)</label>
              <CurrencyInput
                id="sal-expected"
                value={expectedAmt}
                onChange={setExpectedAmt}
                placeholder="ખાલી રાખી શકાય"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sal-received">મળેલ રકમ</label>
              <CurrencyInput
                id="sal-received"
                value={receivedAmt}
                onChange={setReceivedAmt}
                placeholder="મળેલ રકમ"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sal-date">પગાર મળવાની તારીખ</label>
            <input
              id="sal-date"
              type="date"
              className="form-input"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </div>

          <div className="toggle-row" style={{ background: 'var(--bg-surface-soft)', padding: '10px 12px', borderRadius: 12 }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>પગાર મળી ગયો છે? (કન્ફર્મ)</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                જ્યાં સુધી ચાલુ ન કરો ત્યાં સુધી આવકમાં ગણાશે નહીં.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={confirmed}
              className={`switch${confirmed ? ' on' : ''}`}
              onClick={() => {
                const next = !confirmed;
                setConfirmed(next);
                if (next && !receivedAmt && expectedAmt) {
                  setReceivedAmt(expectedAmt);
                }
                if (next && !payDate) {
                  setPayDate(getKolkataTodayParts().iso);
                }
              }}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sal-notes">નોંધ</label>
            <textarea
              id="sal-notes"
              className="form-textarea"
              placeholder="વૈકલ્પિક નોંધ..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {formError && <div className="form-error">{formError}</div>}

          <button type="submit" className="btn btn-primary btn-block">
            સાચવો
          </button>
        </form>
      </Modal>

      {/* Template Modal */}
      <Modal
        open={tplModalOpen}
        title={tplEditingId ? 'પગાર ટેમ્પલેટ ફેરફાર' : 'નવું માસિક પગાર ટેમ્પલેટ'}
        onClose={() => setTplModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveTemplate}>
          <div className="form-group">
            <label className="form-label" htmlFor="tpl-src">પગાર સ્ત્રોત</label>
            <select
              id="tpl-src"
              className="form-select"
              value={tplSourceId}
              onChange={(e) => setTplSourceId(Number(e.target.value) as SalarySourceId)}
            >
              {([1, 2, 3, 4] as SalarySourceId[]).map((id) => (
                <option key={id} value={id}>
                  પગાર {id} {settings.salarySources.find((x) => x.id === id)?.name ? `— ${settings.salarySources.find((x) => x.id === id)?.name}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="tpl-name">સભ્યનું નામ</label>
            <input
              id="tpl-name"
              type="text"
              className="form-input"
              value={tplMemberName}
              onChange={(e) => setTplMemberName(e.target.value)}
              placeholder="સભ્યનું નામ"
            />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="tpl-amt">અપેક્ષિત પગાર</label>
              <CurrencyInput id="tpl-amt" value={tplExpectedAmt} onChange={setTplExpectedAmt} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="tpl-day">પગારની તારીખ (1-31)</label>
              <input
                id="tpl-day"
                type="number"
                min="1"
                max="31"
                className="form-input"
                placeholder="દા.ત. 5"
                value={tplPayDay}
                onChange={(e) => setTplPayDay(e.target.value)}
              />
            </div>
          </div>
          <div className="toggle-row">
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>ટેમ્પલેટ સક્રિય રાખો</span>
            <button
              type="button"
              className={`switch${tplActive ? ' on' : ''}`}
              onClick={() => setTplActive(!tplActive)}
            >
              <span className="switch-knob" />
            </button>
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            ટેમ્પલેટ સાચવો
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="રેકોર્ડ ડિલીટ કરો"
        message={`શું તમે ખરેખર "${deleteTarget?.label ?? ''}" ડિલીટ કરવા માંગો છો?`}
        confirmLabel="ડિલીટ કરો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'salary') await deleteSalary(deleteTarget.id);
          else await deleteSalaryTemplate(deleteTarget.id);
          setDeleteTarget(null);
          showToast('રેકોર્ડ ડિલીટ થયો.');
        }}
      />
    </div>
  );
};
