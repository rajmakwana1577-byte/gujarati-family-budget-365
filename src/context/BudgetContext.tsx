import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BILL_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_LOAN_CATEGORIES,
  createDefaultSettings,
  type AppSettings,
  type BackupPayload,
  type BillTemplate,
  type CarryForwardEntry,
  type DailyExpense,
  type EmiPayment,
  type ExpenseSubTab,
  type LoanRecord,
  type MonthlyBill,
  type NavTab,
  type SalaryRecord,
  type SalaryTemplate,
} from '../types/budget';
import {
  dbApi,
  deleteLoanWithEmis,
  loadAllData,
  restoreBackupPayload,
} from '../db/database';
import { buildDateISO, generateId, getKolkataTodayParts } from '../utils/format';
import { computeAnnualSummary, computeMonthlySummary, resolveOpeningBalance } from '../utils/calculations';

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface BudgetContextValue {
  ready: boolean;
  settings: AppSettings;
  salaries: SalaryRecord[];
  salaryTemplates: SalaryTemplate[];
  expenses: DailyExpense[];
  loans: LoanRecord[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
  billTemplates: BillTemplate[];
  carryForwards: CarryForwardEntry[];

  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  expenseSubTab: ExpenseSubTab;
  setExpenseSubTab: (sub: ExpenseSubTab) => void;
  selectedMonth: number;
  selectedYear: number;
  setSelectedMonthYear: (month: number, year: number) => void;

  quickExpenseOpen: boolean;
  setQuickExpenseOpen: (open: boolean) => void;

  allExpenseCategories: string[];
  allBillCategories: string[];
  allLoanCategories: string[];

  currentMonthlySummary: ReturnType<typeof computeMonthlySummary>;
  annualSummary: ReturnType<typeof computeAnnualSummary>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleHideBalance: () => Promise<void>;

  saveSalary: (record: SalaryRecord) => Promise<void>;
  deleteSalary: (id: string) => Promise<void>;
  saveSalaryTemplate: (tpl: SalaryTemplate) => Promise<void>;
  deleteSalaryTemplate: (id: string) => Promise<void>;
  applySalaryTemplatesToMonth: (month: number, year: number) => Promise<number>;

  saveExpense: (exp: DailyExpense) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  saveLoan: (loan: LoanRecord) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  saveEmiPayment: (emi: EmiPayment) => Promise<void>;
  deleteEmiPayment: (id: string) => Promise<void>;
  generateMonthEmisFromLoans: (month: number, year: number) => Promise<number>;

  saveBill: (bill: MonthlyBill) => Promise<void>;
  deleteBill: (id: string) => Promise<void>;
  saveBillTemplate: (tpl: BillTemplate) => Promise<void>;
  deleteBillTemplate: (id: string) => Promise<void>;
  applyBillTemplatesToMonth: (month: number, year: number) => Promise<number>;

  saveCarryForward: (entry: CarryForwardEntry) => Promise<void>;
  deleteCarryForward: (id: string) => Promise<void>;

  restoreBackup: (payload: BackupPayload, mode: 'merge' | 'replace') => Promise<void>;

  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error') => void;

  canInstallPwa: boolean;
  isStandalone: boolean;
  installPwa: () => Promise<void>;
  updateAvailable: boolean;
  applySwUpdate: () => void;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export const BudgetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const today = useMemo(() => getKolkataTodayParts(), []);
  const [ready, setReady] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings(today.year));
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [salaryTemplates, setSalaryTemplates] = useState<SalaryTemplate[]>([]);
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [emiPayments, setEmiPayments] = useState<EmiPayment[]>([]);
  const [bills, setBills] = useState<MonthlyBill[]>([]);
  const [billTemplates, setBillTemplates] = useState<BillTemplate[]>([]);
  const [carryForwards, setCarryForwards] = useState<CarryForwardEntry[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [expenseSubTab, setExpenseSubTab] = useState<ExpenseSubTab>('daily');
  const [selectedMonth, setSelectedMonth] = useState<number>(today.month);
  const [selectedYear, setSelectedYear] = useState<number>(today.year);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const reloadFromDb = useCallback(async () => {
    const snapshot = await loadAllData();
    setSettings(snapshot.settings);
    setSalaries(snapshot.salaries);
    setSalaryTemplates(snapshot.salaryTemplates);
    setExpenses(snapshot.expenses);
    setLoans(snapshot.loans);
    setEmiPayments(snapshot.emiPayments);
    setBills(snapshot.bills);
    setBillTemplates(snapshot.billTemplates);
    setCarryForwards(snapshot.carryForwards);
    setReady(true);
  }, []);

  useEffect(() => {
    reloadFromDb().catch((err) => {
      console.error('Failed to initialize IndexedDB:', err);
      setReady(true);
    });
  }, [reloadFromDb]);

  // Apply theme to root html element and theme-color meta tag
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#101C30' : '#F6F5F1');
    }
  }, [settings.theme]);

  // PWA install event listener
  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      showToast('એપ સફળતાપૂર્વક ઇન્સ્ટોલ થઈ ગઈ છે!');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Safe service worker update detection
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        if (reg.waiting) setUpdateAvailable(true);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
            }
          });
        });
      });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [showToast]);

  const installPwa = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    showToast(
      isStandalone
        ? 'એપ પહેલેથી જ તમારા ફોનમાં ઇન્સ્ટોલ છે.'
        : 'Chrome મેનૂ (⋮) ખોલી "Add to Home screen / Install app" પસંદ કરો.'
    );
  }, [deferredPrompt, isStandalone, showToast]);

  const applySwUpdate = useCallback(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        window.location.reload();
      });
    }
  }, []);

  const setSelectedMonthYear = useCallback((month: number, year: number) => {
    setSelectedMonth(month);
    setSelectedYear(year);
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next: AppSettings = {
        ...settings,
        ...patch,
        id: 'app-settings',
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      await dbApi.saveSettings(next);
    },
    [settings]
  );

  const toggleTheme = useCallback(async () => {
    await updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  }, [settings.theme, updateSettings]);

  const toggleHideBalance = useCallback(async () => {
    await updateSettings({ hideBalance: !settings.hideBalance });
  }, [settings.hideBalance, updateSettings]);

  // Salaries
  const saveSalary = useCallback(async (record: SalaryRecord) => {
    await dbApi.saveSalary(record);
    setSalaries((prev) => {
      const exists = prev.some((x) => x.id === record.id);
      return exists ? prev.map((x) => (x.id === record.id ? record : x)) : [...prev, record];
    });
  }, []);

  const deleteSalary = useCallback(async (id: string) => {
    await dbApi.deleteSalary(id);
    setSalaries((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const saveSalaryTemplate = useCallback(async (tpl: SalaryTemplate) => {
    await dbApi.saveSalaryTemplate(tpl);
    setSalaryTemplates((prev) => {
      const exists = prev.some((x) => x.id === tpl.id);
      return exists ? prev.map((x) => (x.id === tpl.id ? tpl : x)) : [...prev, tpl];
    });
  }, []);

  const deleteSalaryTemplate = useCallback(async (id: string) => {
    await dbApi.deleteSalaryTemplate(id);
    setSalaryTemplates((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const applySalaryTemplatesToMonth = useCallback(
    async (month: number, year: number): Promise<number> => {
      let created = 0;
      const now = new Date().toISOString();
      const added: SalaryRecord[] = [];
      for (const tpl of salaryTemplates) {
        if (!tpl.active) continue;
        const already = salaries.some(
          (s) => s.month === month && s.year === year && (s.templateId === tpl.id || s.sourceId === tpl.sourceId)
        );
        if (already) continue;
        const rec: SalaryRecord = {
          id: generateId('sal'),
          sourceId: tpl.sourceId,
          memberName: tpl.memberName || settings.salarySources.find((x) => x.id === tpl.sourceId)?.name || '',
          expectedAmount: tpl.expectedAmount,
          receivedAmount: null, // Never counted as received until confirmed!
          payDate: tpl.payDay ? buildDateISO(year, month, tpl.payDay) : '',
          confirmed: false,
          month,
          year,
          notes: tpl.notes,
          templateId: tpl.id,
          createdAt: now,
          updatedAt: now,
        };
        await dbApi.saveSalary(rec);
        added.push(rec);
        created++;
      }
      if (added.length > 0) {
        setSalaries((prev) => [...prev, ...added]);
      }
      return created;
    },
    [salaryTemplates, salaries, settings.salarySources]
  );

  // Daily Expenses
  const saveExpense = useCallback(async (exp: DailyExpense) => {
    await dbApi.saveExpense(exp);
    setExpenses((prev) => {
      const exists = prev.some((x) => x.id === exp.id);
      return exists ? prev.map((x) => (x.id === exp.id ? exp : x)) : [...prev, exp];
    });
  }, []);

  const deleteExpense = useCallback(async (id: string) => {
    await dbApi.deleteExpense(id);
    setExpenses((prev) => prev.filter((x) => x.id !== id));
  }, []);

  // Loans & EMIs
  const saveLoan = useCallback(async (loan: LoanRecord) => {
    await dbApi.saveLoan(loan);
    setLoans((prev) => {
      const exists = prev.some((x) => x.id === loan.id);
      return exists ? prev.map((x) => (x.id === loan.id ? loan : x)) : [...prev, loan];
    });
  }, []);

  const deleteLoan = useCallback(
    async (id: string) => {
      const relatedIds = emiPayments.filter((e) => e.loanId === id).map((e) => e.id);
      await deleteLoanWithEmis(id, relatedIds);
      setLoans((prev) => prev.filter((x) => x.id !== id));
      setEmiPayments((prev) => prev.filter((x) => x.loanId !== id));
    },
    [emiPayments]
  );

  const saveEmiPayment = useCallback(async (emi: EmiPayment) => {
    await dbApi.saveEmiPayment(emi);
    setEmiPayments((prev) => {
      const exists = prev.some((x) => x.id === emi.id);
      return exists ? prev.map((x) => (x.id === emi.id ? emi : x)) : [...prev, emi];
    });
  }, []);

  const deleteEmiPayment = useCallback(async (id: string) => {
    await dbApi.deleteEmiPayment(id);
    setEmiPayments((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const generateMonthEmisFromLoans = useCallback(
    async (month: number, year: number): Promise<number> => {
      let count = 0;
      const now = new Date().toISOString();
      const added: EmiPayment[] = [];
      for (const loan of loans) {
        if (!loan.active || !loan.monthlyEmi || loan.monthlyEmi <= 0) continue;
        // Skip months before loan start
        if (year < loan.startYear || (year === loan.startYear && month < loan.startMonth)) continue;
        const exists = emiPayments.some(
          (e) => e.loanId === loan.id && e.month === month && e.year === year
        );
        if (exists) continue;
        const emi: EmiPayment = {
          id: generateId('emi'),
          loanId: loan.id,
          sourceId: loan.sourceId,
          month,
          year,
          dueDate: loan.dueDay ? buildDateISO(year, month, loan.dueDay) : buildDateISO(year, month, 1),
          expectedAmount: loan.monthlyEmi,
          paidAmount: 0,
          paymentDate: '',
          paymentMethod: 'ઓટો-ડેબિટ',
          confirmed: false,
          notes: '',
          createdAt: now,
          updatedAt: now,
        };
        await dbApi.saveEmiPayment(emi);
        added.push(emi);
        count++;
      }
      if (added.length > 0) {
        setEmiPayments((prev) => [...prev, ...added]);
      }
      return count;
    },
    [loans, emiPayments]
  );

  // Bills
  const saveBill = useCallback(async (bill: MonthlyBill) => {
    await dbApi.saveBill(bill);
    setBills((prev) => {
      const exists = prev.some((x) => x.id === bill.id);
      return exists ? prev.map((x) => (x.id === bill.id ? bill : x)) : [...prev, bill];
    });
  }, []);

  const deleteBill = useCallback(async (id: string) => {
    await dbApi.deleteBill(id);
    setBills((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const saveBillTemplate = useCallback(async (tpl: BillTemplate) => {
    await dbApi.saveBillTemplate(tpl);
    setBillTemplates((prev) => {
      const exists = prev.some((x) => x.id === tpl.id);
      return exists ? prev.map((x) => (x.id === tpl.id ? tpl : x)) : [...prev, tpl];
    });
  }, []);

  const deleteBillTemplate = useCallback(async (id: string) => {
    await dbApi.deleteBillTemplate(id);
    setBillTemplates((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const applyBillTemplatesToMonth = useCallback(
    async (month: number, year: number): Promise<number> => {
      let count = 0;
      const now = new Date().toISOString();
      const added: MonthlyBill[] = [];
      for (const tpl of billTemplates) {
        if (!tpl.active) continue;
        const exists = bills.some(
          (b) => b.month === month && b.year === year && b.templateId === tpl.id
        );
        if (exists) continue;
        const rec: MonthlyBill = {
          id: generateId('bill'),
          name: tpl.name,
          category: tpl.category,
          month,
          year,
          billDate: buildDateISO(year, month, 1),
          dueDate: tpl.dueDay ? buildDateISO(year, month, tpl.dueDay) : '',
          billAmount: tpl.billAmount,
          paidAmount: 0,
          sourceId: tpl.sourceId,
          paymentDate: '',
          paymentMethod: tpl.paymentMethod,
          notes: tpl.notes,
          templateId: tpl.id,
          createdAt: now,
          updatedAt: now,
        };
        await dbApi.saveBill(rec);
        added.push(rec);
        count++;
      }
      if (added.length > 0) {
        setBills((prev) => [...prev, ...added]);
      }
      return count;
    },
    [billTemplates, bills]
  );

  // Carry-forward
  const saveCarryForward = useCallback(async (entry: CarryForwardEntry) => {
    await dbApi.saveCarryForward(entry);
    setCarryForwards((prev) => {
      const exists = prev.some((x) => x.id === entry.id);
      return exists ? prev.map((x) => (x.id === entry.id ? entry : x)) : [...prev, entry];
    });
  }, []);

  const deleteCarryForward = useCallback(async (id: string) => {
    await dbApi.deleteCarryForward(id);
    setCarryForwards((prev) => prev.filter((x) => x.id !== id));
  }, []);

  // Backup restore
  const restoreBackup = useCallback(
    async (payload: BackupPayload, mode: 'merge' | 'replace') => {
      await restoreBackupPayload(payload, mode);
      await reloadFromDb();
    },
    [reloadFromDb]
  );

  const allExpenseCategories = useMemo(
    () => Array.from(new Set([...DEFAULT_EXPENSE_CATEGORIES, ...settings.customExpenseCategories])),
    [settings.customExpenseCategories]
  );
  const allBillCategories = useMemo(
    () => Array.from(new Set([...DEFAULT_BILL_CATEGORIES, ...settings.customBillCategories])),
    [settings.customBillCategories]
  );
  const allLoanCategories = useMemo(
    () => Array.from(new Set([...DEFAULT_LOAN_CATEGORIES, ...settings.customLoanCategories])),
    [settings.customLoanCategories]
  );

  const currentMonthlySummary = useMemo(() => {
    const opening = resolveOpeningBalance({
      month: selectedMonth,
      year: selectedYear,
      settings,
      carryForwards,
      salaries,
      expenses,
      emiPayments,
      bills,
    });
    return computeMonthlySummary({
      month: selectedMonth,
      year: selectedYear,
      settings,
      salaries,
      expenses,
      emiPayments,
      bills,
      openingBalance: opening,
    });
  }, [selectedMonth, selectedYear, settings, carryForwards, salaries, expenses, emiPayments, bills]);

  const annualSummary = useMemo(
    () =>
      computeAnnualSummary({
        year: selectedYear,
        settings,
        salaries,
        expenses,
        emiPayments,
        bills,
        carryForwards,
      }),
    [selectedYear, settings, salaries, expenses, emiPayments, bills, carryForwards]
  );

  const value: BudgetContextValue = {
    ready,
    settings,
    salaries,
    salaryTemplates,
    expenses,
    loans,
    emiPayments,
    bills,
    billTemplates,
    carryForwards,
    activeTab,
    setActiveTab,
    expenseSubTab,
    setExpenseSubTab,
    selectedMonth,
    selectedYear,
    setSelectedMonthYear,
    quickExpenseOpen,
    setQuickExpenseOpen,
    allExpenseCategories,
    allBillCategories,
    allLoanCategories,
    currentMonthlySummary,
    annualSummary,
    updateSettings,
    toggleTheme,
    toggleHideBalance,
    saveSalary,
    deleteSalary,
    saveSalaryTemplate,
    deleteSalaryTemplate,
    applySalaryTemplatesToMonth,
    saveExpense,
    deleteExpense,
    saveLoan,
    deleteLoan,
    saveEmiPayment,
    deleteEmiPayment,
    generateMonthEmisFromLoans,
    saveBill,
    deleteBill,
    saveBillTemplate,
    deleteBillTemplate,
    applyBillTemplatesToMonth,
    saveCarryForward,
    deleteCarryForward,
    restoreBackup,
    toasts,
    showToast,
    canInstallPwa: Boolean(deferredPrompt),
    isStandalone,
    installPwa,
    updateAvailable,
    applySwUpdate,
  };

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
};

export function useBudget() {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error('useBudget must be used inside BudgetProvider');
  return ctx;
}
