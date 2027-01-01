import React from 'react';
import { useBudget } from '../context/BudgetContext';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { DailyExpensesTab } from './DailyExpensesTab';
import { LoansTab } from './LoansTab';
import { MonthlyBillsTab } from './MonthlyBillsTab';

export const ExpensesHubPage: React.FC = () => {
  const {
    expenseSubTab,
    setExpenseSubTab,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
  } = useBudget();

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <MonthYearPicker
        month={selectedMonth}
        year={selectedYear}
        onChange={setSelectedMonthYear}
      />

      <div className="segmented segmented-3" role="tablist" aria-label="ખર્ચ વિભાગો">
        <button
          type="button"
          role="tab"
          aria-selected={expenseSubTab === 'daily'}
          className={`seg-btn${expenseSubTab === 'daily' ? ' active' : ''}`}
          onClick={() => setExpenseSubTab('daily')}
        >
          રોજિંદો ખર્ચ
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={expenseSubTab === 'loans'}
          className={`seg-btn${expenseSubTab === 'loans' ? ' active' : ''}`}
          onClick={() => setExpenseSubTab('loans')}
        >
          લોન / EMI
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={expenseSubTab === 'bills'}
          className={`seg-btn${expenseSubTab === 'bills' ? ' active' : ''}`}
          onClick={() => setExpenseSubTab('bills')}
        >
          માસિક બિલ
        </button>
      </div>

      {expenseSubTab === 'daily' && <DailyExpensesTab />}
      {expenseSubTab === 'loans' && <LoansTab />}
      {expenseSubTab === 'bills' && <MonthlyBillsTab />}
    </div>
  );
};
