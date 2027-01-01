import React from 'react';
import { Eye, EyeOff, Moon, Plus, RefreshCw, Sun } from 'lucide-react';
import { BudgetProvider, useBudget } from './context/BudgetContext';
import { BottomNav } from './components/BottomNav';
import { ToastContainer } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { IncomePage } from './pages/IncomePage';
import { ExpensesHubPage } from './pages/ExpensesHubPage';
import { CalendarReportsPage } from './pages/CalendarReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { DailyExpenseModal } from './pages/DailyExpensesTab';

const AppShell: React.FC = () => {
  const {
    ready,
    settings,
    activeTab,
    setActiveTab,
    selectedMonth,
    selectedYear,
    quickExpenseOpen,
    setQuickExpenseOpen,
    toggleTheme,
    toggleHideBalance,
    updateAvailable,
    applySwUpdate,
  } = useBudget();

  if (!ready) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}
      >
        <img
          src="./icons/logo-header.png"
          alt="કુટુંબ બજેટ"
          style={{ width: 72, height: 72, borderRadius: 20, border: '1px solid #C9A66B' }}
        />
        <div style={{ fontSize: 18, fontWeight: 700, color: '#F6F5F1' }}>કુટુંબ બજેટ</div>
        <div style={{ fontSize: 12.5, color: '#C9A66B' }}>લોડ થઈ રહ્યું છે...</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <img
            src="./icons/logo-header.png"
            alt="કુટુંબ બજેટ લોગો"
            className="brand-logo-img"
          />
          <div className="brand-titles">
            <h1 className="brand-title">કુટુંબ બજેટ</h1>
            <div className="brand-subtitle">
              12 માસની આવક, ખર્ચ અને બચતનો સંપૂર્ણ હિસાબ
            </div>
          </div>
        </div>

        <div className="header-actions no-print">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleHideBalance}
            aria-label={settings.hideBalance ? 'બેલેન્સ બતાવો' : 'બેલેન્સ છુપાવો'}
            title={settings.hideBalance ? 'બેલેન્સ બતાવો' : 'બેલેન્સ છુપાવો'}
          >
            {settings.hideBalance ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="થીમ બદલો"
            title="લાઇટ / ડાર્ક થીમ"
          >
            {settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {updateAvailable && (
        <div
          className="no-print"
          style={{
            margin: '10px 14px 0',
            padding: '10px 12px',
            borderRadius: 12,
            backgroundColor: 'var(--emerald-bg)',
            border: '1px solid var(--emerald-green)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12.5,
          }}
        >
          <span>નવું અપડેટ ઉપલબ્ધ છે!</span>
          <button type="button" className="btn btn-emerald btn-sm" onClick={applySwUpdate}>
            <RefreshCw size={13} />
            <span>અપડેટ</span>
          </button>
        </div>
      )}

      <main className="app-main">
        {activeTab === 'home' && <HomePage />}
        {activeTab === 'income' && <IncomePage />}
        {activeTab === 'expenses' && <ExpensesHubPage />}
        {activeTab === 'calendar' && <CalendarReportsPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </main>

      {(activeTab === 'home' || activeTab === 'income') && (
        <button
          id="fab-quick-expense"
          type="button"
          className="fab no-print"
          onClick={() => setQuickExpenseOpen(true)}
          aria-label="ઝડપી ખર્ચ ઉમેરો"
        >
          <Plus size={20} strokeWidth={2.5} />
          <span>ખર્ચ</span>
        </button>
      )}

      <BottomNav activeTab={activeTab} onSelect={setActiveTab} />

      <DailyExpenseModal
        open={quickExpenseOpen}
        editingExpense={null}
        defaultMonth={selectedMonth}
        defaultYear={selectedYear}
        onClose={() => setQuickExpenseOpen(false)}
      />

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <BudgetProvider>
      <AppShell />
    </BudgetProvider>
  );
}
