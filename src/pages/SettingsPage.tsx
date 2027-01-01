import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  Eye,
  EyeOff,
  Info,
  Moon,
  Plus,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import { createBackupPayload, validateBackupJson, type BackupValidationResult } from '../db/database';
import { formatDateIN, getKolkataTodayParts } from '../utils/format';
import { PhotoPicker } from '../components/PhotoPicker';
import { Modal } from '../components/Modal';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
    updateSettings,
    toggleTheme,
    toggleHideBalance,
    restoreBackup,
    installPwa,
    isStandalone,
    showToast,
  } = useBudget();

  const [familyName, setFamilyName] = useState(settings.familyName);
  const [sourceNames, setSourceNames] = useState<string[]>(
    settings.salarySources.map((s) => s.name)
  );
  const [newCategory, setNewCategory] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupValidationResult | null>(null);

  const currentYear = getKolkataTodayParts().year;
  const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSources = settings.salarySources.map((s, idx) => ({
      ...s,
      name: (sourceNames[idx] ?? '').trim(),
    }));
    await updateSettings({
      familyName: familyName.trim(),
      salarySources: updatedSources,
    });
    showToast('પરિવારની વિગત અને પગાર સ્ત્રોતના નામ સાચવાયા!');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    if (settings.customExpenseCategories.includes(trimmed)) {
      showToast('આ કેટેગરી પહેલેથી ઉમેરાયેલી છે.', 'error');
      return;
    }
    await updateSettings({
      customExpenseCategories: [...settings.customExpenseCategories, trimmed],
    });
    setNewCategory('');
    showToast('નવી ખર્ચ કેટેગરી ઉમેરાઈ!');
  };

  const handleRemoveCategory = async (cat: string) => {
    await updateSettings({
      customExpenseCategories: settings.customExpenseCategories.filter((c) => c !== cat),
    });
    showToast('કેટેગરી દૂર થઈ.');
  };

  const handleDownloadBackup = async () => {
    setBackupBusy(true);
    try {
      const payload = await createBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = getKolkataTodayParts().iso;
      a.href = url;
      a.download = `family-budget-365-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('સંપૂર્ણ JSON બેકઅપ (ફોટા સહિત) ડાઉનલોડ થયો!');
    } catch {
      showToast('બેકઅપ બનાવવામાં ભૂલ આવી.', 'error');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreFile = async (file?: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const result = validateBackupJson(text);
      if (!result.valid) {
        showToast(result.error ?? 'અમાન્ય બેકઅપ ફાઇલ.', 'error');
        return;
      }
      setPendingRestore(result);
    } catch {
      showToast('બેકઅપ ફાઇલ વાંચવામાં ભૂલ આવી.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const executeRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingRestore?.payload) return;
    try {
      await restoreBackup(pendingRestore.payload, mode);
      setFamilyName(pendingRestore.payload.data.settings.familyName);
      setSourceNames(pendingRestore.payload.data.settings.salarySources.map((s) => s.name));
      setPendingRestore(null);
      showToast(
        mode === 'merge'
          ? 'ડેટા સુરક્ષિત રીતે મર્જ કરી રિસ્ટોર થયો!'
          : 'બેકઅપમાંથી સંપૂર્ણ ડેટા રિસ્ટોર થયો!'
      );
    } catch {
      showToast('ડેટા રિસ્ટોર કરવામાં ભૂલ આવી.', 'error');
    }
  };

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Family Profile & 4 Salary Source Names */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">પરિવાર અને પગાર સ્ત્રોત</h2>
        </div>

        <form className="form-stack" onSubmit={handleSaveProfile}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="avatar-circle">
              {settings.profilePhoto ? (
                <img src={settings.profilePhoto} alt="પ્રોફાઇલ ફોટો" />
              ) : (
                <User size={26} />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <PhotoPicker
                label="પ્રોફાઇલ ફોટો"
                value={settings.profilePhoto}
                maxDimension={420}
                onChange={(url) => updateSettings({ profilePhoto: url })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="set-family">પરિવારનું નામ</label>
            <input
              id="set-family"
              type="text"
              className="form-input"
              placeholder="દા.ત. પટેલ પરિવાર"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
            />
          </div>

          <div className="form-row-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="form-group">
                <label className="form-label" htmlFor={`set-src-${idx}`}>
                  પગાર {idx + 1} નું નામ
                </label>
                <input
                  id={`set-src-${idx}`}
                  type="text"
                  className="form-input"
                  placeholder={`પગાર ${idx + 1}`}
                  value={sourceNames[idx] ?? ''}
                  onChange={(e) =>
                    setSourceNames((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                />
              </div>
            ))}
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            નામ અને પ્રોફાઇલ સાચવો
          </button>
        </form>
      </section>

      {/* Preferences */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">એપ પસંદગી</h2>
        </div>

        <div className="form-group" style={{ marginBottom: 10 }}>
          <label className="form-label" htmlFor="set-year">ડિફોલ્ટ વર્ષ પસંદગી</label>
          <select
            id="set-year"
            className="form-select num"
            value={selectedYear}
            onChange={(e) => {
              const y = Number(e.target.value);
              setSelectedMonthYear(selectedMonth, y);
              updateSettings({ defaultYear: y });
            }}
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        <div className="toggle-row" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {settings.theme === 'dark' ? <Moon size={18} color="var(--champagne-gold)" /> : <Sun size={18} color="var(--champagne-gold)" />}
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>લાઇટ / ડાર્ક થીમ</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                હાલ: {settings.theme === 'dark' ? 'ડાર્ક મોડ' : 'લાઇટ મોડ'}
              </div>
            </div>
          </div>
          <button type="button" className={`switch${settings.theme === 'dark' ? ' on' : ''}`} onClick={toggleTheme} aria-label="થીમ બદલો">
            <span className="switch-knob" />
          </button>
        </div>

        <div className="toggle-row" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {settings.hideBalance ? <EyeOff size={18} color="var(--champagne-gold)" /> : <Eye size={18} color="var(--champagne-gold)" />}
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>બેલેન્સ છુપાવવું</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>રકમ ગુપ્ત રાખવા ચાલુ કરો</div>
            </div>
          </div>
          <button type="button" className={`switch${settings.hideBalance ? ' on' : ''}`} onClick={toggleHideBalance} aria-label="બેલેન્સ છુપાવો">
            <span className="switch-knob" />
          </button>
        </div>

        <div className="toggle-row" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>ઓટો કેરી-ફોરવર્ડ બેલેન્સ</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>પાછલા માસની બચત અલગ ઓપનિંગ તરીકે લાવો</div>
          </div>
          <button
            type="button"
            className={`switch${settings.autoCarryForward ? ' on' : ''}`}
            onClick={() => updateSettings({ autoCarryForward: !settings.autoCarryForward })}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </section>

      {/* Custom Expense Categories */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">નવી ખર્ચ કેટેગરી ઉમેરો</h2>
        </div>
        <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <input
            type="text"
            className="form-input"
            placeholder="દા.ત. પૂજા સામગ્રી, ગિફ્ટ"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: 44 }}>
            <Plus size={16} />
            <span>ઉમેરો</span>
          </button>
        </form>
        {settings.customExpenseCategories.length > 0 ? (
          <div className="chip-row">
            {settings.customExpenseCategories.map((cat) => (
              <span key={cat} className="chip active" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{cat}</span>
                <button type="button" onClick={() => handleRemoveCategory(cat)} aria-label={`${cat} દૂર કરો`}>
                  <Trash2 size={12} color="var(--expense-rose)" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>16 મૂળભૂત ગુજરાતી કેટેગરી પહેલેથી ઉમેરાયેલી છે.</div>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">
            <Database size={17} color="var(--champagne-gold)" />
            <span>ડેટા બેકઅપ અને રિસ્ટોર</span>
          </h2>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => handleRestoreFile(e.target.files?.[0])}
        />
        <div className="form-row-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={backupBusy} onClick={handleDownloadBackup}>
            <Download size={15} />
            <span>{backupBusy ? 'બની રહ્યું છે...' : 'ડેટા બેકઅપ'}</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} />
            <span>ડેટા રિસ્ટોર</span>
          </button>
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 8 }}>
          JSON બેકઅપમાં તમારા બધા બિલના ફોટા અને પ્રોફાઇલ ફોટો પણ સુરક્ષિત રીતે સંગ્રહાય છે.
        </div>
      </section>

      {/* Install PWA Button */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">
            <Smartphone size={17} color="var(--champagne-gold)" />
            <span>એપ ઇન્સ્ટોલેશન</span>
          </h2>
        </div>
        <button type="button" className="btn btn-emerald btn-block" onClick={installPwa}>
          📲 {isStandalone ? 'એપ પહેલેથી ઇન્સ્ટોલ થયેલ છે' : 'એપ ઇન્સ્ટોલ કરો'}
        </button>
      </section>

      {/* Local Storage Privacy Notice */}
      <section className="card-compact" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-soft)' }}>
        <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
          <Info size={18} color="var(--champagne-gold)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--text-primary)' }}>મહત્વની માહિતી:</strong> તમારો બધો નાણાકીય ડેટા ફક્ત આ જ ફોન/બ્રાઉઝરમાં સ્થાનિક (IndexedDB) રીતે સુરક્ષિત સંગ્રહાય છે.{' '}
            <strong>આ ડેટા આપોઆપ અલગ-અલગ ફોનમાં સિંક થતો નથી.</strong> નવા ફોનમાં ડેટા લેવા માટે નિયમિત "ડેટા બેકઅપ" ફાઇલ સાચવી રાખો.
          </div>
        </div>
      </section>

      <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--text-muted)', paddingBottom: 8 }}>
        <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4, color: 'var(--emerald-green)' }} />
        કુટુંબ બજેટ (Family Budget 365) • v1.0.0 • ઑફલાઇન સુરક્ષિત
      </div>

      {/* Restore Validation Preview Modal */}
      <Modal
        open={Boolean(pendingRestore?.valid)}
        title="બેકઅપ રિસ્ટોરની ખાતરી"
        onClose={() => setPendingRestore(null)}
      >
        {pendingRestore?.summary && (
          <div className="form-stack">
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              ફાઇલ માન્ય છે! રિસ્ટોર કરતા પહેલા વિગત તપાસો:
            </div>
            <div className="card-compact" style={{ fontSize: 12.5, lineHeight: 1.8 }}>
              <div>બેકઅપ તારીખ: <strong className="num">{pendingRestore.summary.exportedAt ? formatDateIN(pendingRestore.summary.exportedAt) : '—'}</strong></div>
              <div>પગાર રેકોર્ડ: <strong className="num">{pendingRestore.summary.salaries}</strong></div>
              <div>રોજિંદા ખર્ચ: <strong className="num">{pendingRestore.summary.expenses}</strong></div>
              <div>લોન / EMI: <strong className="num">{pendingRestore.summary.loans} / {pendingRestore.summary.emiPayments}</strong></div>
              <div>માસિક બિલ: <strong className="num">{pendingRestore.summary.bills}</strong></div>
              <div>ફોટા / એટેચમેન્ટ: <strong className="num">{pendingRestore.summary.attachments}</strong></div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--amber-warn)' }}>
              "મર્જ કરો" પસંદ કરશો તો હાલનો કોઈ પણ રેકોર્ડ ડિલીટ નહીં થાય.
            </div>
            <button type="button" className="btn btn-emerald btn-block" onClick={() => executeRestore('merge')}>
              સુરક્ષિત રીતે મર્જ કરો (ભલામણ કરેલ)
            </button>
            <button type="button" className="btn btn-danger btn-block" onClick={() => executeRestore('replace')}>
              હાલનો ડેટા બદલીને રિસ્ટોર કરો
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
