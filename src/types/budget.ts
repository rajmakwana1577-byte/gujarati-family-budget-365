export type SalarySourceId = 1 | 2 | 3 | 4;

export type ThemeMode = 'dark' | 'light';

export type NavTab = 'home' | 'income' | 'expenses' | 'calendar' | 'settings';

export type ExpenseSubTab = 'daily' | 'loans' | 'bills';

export type PaymentMethod =
  | 'રોકડ'
  | 'UPI'
  | 'બેંક ટ્રાન્સફર'
  | 'ડેબિટ કાર્ડ'
  | 'ક્રેડિટ કાર્ડ'
  | 'ચેક'
  | 'ઓટો-ડેબિટ';

export type PaymentStatus = 'paid' | 'partial' | 'pending' | 'overdue';

export interface SalarySourceConfig {
  id: SalarySourceId;
  defaultLabel: string;
  name: string; // Blank initially; falls back to defaultLabel in UI when empty
}

export interface AppSettings {
  id: 'app-settings';
  familyName: string;
  profilePhoto?: string;
  theme: ThemeMode;
  hideBalance: boolean;
  defaultYear: number;
  salarySources: SalarySourceConfig[];
  customExpenseCategories: string[];
  customBillCategories: string[];
  customLoanCategories: string[];
  autoCarryForward: boolean;
  updatedAt: string;
}

export interface SalaryRecord {
  id: string;
  sourceId: SalarySourceId;
  memberName: string;
  expectedAmount: number | null;
  receivedAmount: number | null;
  payDate: string; // YYYY-MM-DD (blank allowed)
  confirmed: boolean;
  month: number; // 1-12
  year: number;
  notes: string;
  templateId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalaryTemplate {
  id: string;
  sourceId: SalarySourceId;
  memberName: string;
  expectedAmount: number | null;
  payDay: number | null; // 1-31
  notes: string;
  active: boolean;
  updatedAt: string;
}

export interface SourceAllocation {
  sourceId: SalarySourceId;
  amount: number;
}

export interface DailyExpense {
  id: string;
  date: string; // YYYY-MM-DD
  month: number; // 1-12
  year: number;
  category: string;
  description: string;
  amount: number;
  allocations: SourceAllocation[]; // Sum MUST equal amount
  paymentMethod: PaymentMethod;
  notes: string;
  photoDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanRecord {
  id: string;
  name: string;
  sourceId: SalarySourceId;
  category: string;
  lender: string;
  totalLoanAmount: number | null;
  monthlyEmi: number | null;
  dueDay: number | null; // 1-31
  totalInstallments: number | null;
  initialPaidInstallments: number | null;
  principalBalanceManual: number | null; // Manual lender-confirmed value
  startMonth: number; // 1-12
  startYear: number;
  active: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmiPayment {
  id: string;
  loanId: string;
  sourceId: SalarySourceId;
  month: number; // 1-12
  year: number;
  dueDate: string; // YYYY-MM-DD
  expectedAmount: number;
  paidAmount: number;
  paymentDate: string; // YYYY-MM-DD or ''
  paymentMethod: PaymentMethod;
  confirmed: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBill {
  id: string;
  name: string;
  category: string;
  month: number; // 1-12
  year: number;
  billDate: string; // YYYY-MM-DD or ''
  dueDate: string; // YYYY-MM-DD or ''
  billAmount: number | null;
  paidAmount: number;
  sourceId: SalarySourceId;
  paymentDate: string; // YYYY-MM-DD or ''
  paymentMethod: PaymentMethod;
  photoDataUrl?: string;
  notes: string;
  templateId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillTemplate {
  id: string;
  name: string;
  category: string;
  billAmount: number | null;
  dueDay: number | null;
  sourceId: SalarySourceId;
  paymentMethod: PaymentMethod;
  notes: string;
  active: boolean;
  updatedAt: string;
}

export interface CarryForwardEntry {
  id: string; // `${year}-${month}`
  year: number;
  month: number;
  amount: number;
  isManual: boolean;
  notes: string;
  updatedAt: string;
}

export interface BackupPayload {
  app: 'FamilyBudget365';
  schemaVersion: 1;
  exportedAt: string;
  data: {
    settings: AppSettings;
    salaries: SalaryRecord[];
    salaryTemplates: SalaryTemplate[];
    expenses: DailyExpense[];
    loans: LoanRecord[];
    emiPayments: EmiPayment[];
    bills: MonthlyBill[];
    billTemplates: BillTemplate[];
    carryForwards: CarryForwardEntry[];
  };
}

export interface SalaryMonthlySummary {
  sourceId: SalarySourceId;
  label: string;
  memberName: string;
  expectedSalary: number;
  receivedSalary: number;
  dailyExpense: number;
  paidEmi: number;
  pendingEmi: number;
  paidBills: number;
  pendingBills: number;
  totalExpense: number;
  remainingBalance: number;
  savingsRate: number;
}

export interface MonthlySummary {
  month: number;
  year: number;
  openingBalance: number; // Carry-forward from previous month (never added to receivedIncome)
  expectedIncome: number;
  receivedIncome: number;
  dailyExpense: number;
  paidEmi: number;
  pendingEmi: number;
  paidBills: number;
  pendingBills: number;
  totalExpense: number;
  savings: number; // receivedIncome - totalExpense
  closingBalanceWithOpening: number; // openingBalance + savings
  savingsRate: number;
  bySalary: SalaryMonthlySummary[];
  categoryTotals: { category: string; amount: number; color: string; percent: number }[];
}

export const GUJARATI_MONTHS = [
  'જાન્યુઆરી',
  'ફેબ્રુઆરી',
  'માર્ચ',
  'એપ્રિલ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટેમ્બર',
  'ઓક્ટોબર',
  'નવેમ્બર',
  'ડિસેમ્બર',
] as const;

export const GUJARATI_MONTHS_SHORT = [
  'જાન્યુ',
  'ફેબ્રુ',
  'માર્ચ',
  'એપ્રિલ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટે',
  'ઓક્ટો',
  'નવે',
  'ડિસે',
] as const;

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'દૂધ',
  'છાશ',
  'શાકભાજી',
  'ફળફળાદિ',
  'પેટ્રોલ',
  'ડીઝલ',
  'ઘરનું કરિયાણું',
  'બેકરી',
  'ચા અને નાસ્તો',
  'દવા',
  'મુસાફરી',
  'બહારનું જમવાનું',
  'બાળકોનો ખર્ચ',
  'ઘરવપરાશની વસ્તુઓ',
  'વ્યક્તિગત ખર્ચ',
  'અન્ય પરચૂરણ ખર્ચ',
];

export const DEFAULT_LOAN_CATEGORIES: string[] = [
  'હોમ લોન',
  'પર્સનલ લોન',
  'બાઈક લોન',
  'કાર લોન',
  'ગોલ્ડ લોન',
  'અન્ય લોન',
  'ઉછીના લીધેલા પૈસા',
];

export const DEFAULT_BILL_CATEGORIES: string[] = [
  'વીજળી બિલ',
  'પાણી બિલ',
  'મોબાઇલ બિલ',
  'ઇન્ટરનેટ બિલ',
  'ઘરનું ભાડું',
  'ગેસ સિલિન્ડર',
  'ટીવી રિચાર્જ',
  'સ્કૂલ ફી',
  'સોસાયટી મેન્ટેનન્સ',
  'ઘરકામની મજૂરી',
  'સબ્સ્ક્રિપ્શન',
  'અન્ય પરચૂરણ બિલ',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'રોકડ',
  'બેંક ટ્રાન્સફર',
  'ડેબિટ કાર્ડ',
  'ક્રેડિટ કાર્ડ',
  'ઓટો-ડેબિટ',
  'ચેક',
];

export const CHART_PALETTE = [
  '#C9A66B', // Champagne Gold
  '#159C79', // Emerald Green
  '#92B9F2', // Soft Blue
  '#D65D72', // Expense Rose
  '#5A9E9C', // Teal Slate
  '#E0B87A', // Warm Sand
  '#7B9FD3', // Steel Sky
  '#B87A96', // Dusty Plum
  '#6BB892', // Sage Mint
  '#D48E6A', // Terracotta
  '#8C99B8', // Muted Indigo
  '#A6916B', // Antique Brass
];

export const SALARY_ACCENTS: Record<SalarySourceId, string> = {
  1: '#C9A66B',
  2: '#159C79',
  3: '#92B9F2',
  4: '#D65D72',
};

export const DEFAULT_SALARY_SOURCES: SalarySourceConfig[] = [
  { id: 1, defaultLabel: 'પગાર 1', name: '' },
  { id: 2, defaultLabel: 'પગાર 2', name: '' },
  { id: 3, defaultLabel: 'પગાર 3', name: '' },
  { id: 4, defaultLabel: 'પગાર 4', name: '' },
];

export function createDefaultSettings(currentYear: number): AppSettings {
  return {
    id: 'app-settings',
    familyName: '',
    profilePhoto: undefined,
    theme: 'dark',
    hideBalance: false,
    defaultYear: currentYear,
    salarySources: DEFAULT_SALARY_SOURCES.map((s) => ({ ...s })),
    customExpenseCategories: [],
    customBillCategories: [],
    customLoanCategories: [],
    autoCarryForward: false,
    updatedAt: new Date().toISOString(),
  };
}
