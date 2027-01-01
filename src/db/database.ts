import {
  createDefaultSettings,
  type AppSettings,
  type BackupPayload,
  type BillTemplate,
  type CarryForwardEntry,
  type DailyExpense,
  type EmiPayment,
  type LoanRecord,
  type MonthlyBill,
  type SalaryRecord,
  type SalaryTemplate,
} from '../types/budget';
import { getKolkataTodayParts } from '../utils/format';

/** Unique IndexedDB name isolated strictly from all other apps. */
export const DB_NAME = 'family-budget-365-db';
export const DB_VERSION = 1;

export type StoreName =
  | 'settings'
  | 'salaries'
  | 'salaryTemplates'
  | 'expenses'
  | 'loans'
  | 'emiPayments'
  | 'bills'
  | 'billTemplates'
  | 'carryForwards';

const ALL_STORES: StoreName[] = [
  'settings',
  'salaries',
  'salaryTemplates',
  'expenses',
  'loans',
  'emiPayments',
  'bills',
  'billTemplates',
  'carryForwards',
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of ALL_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('IndexedDB ખોલવામાં ભૂલ આવી.'));
    };
  });
  return dbPromise;
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putRecord<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteRecord(storeName: StoreName, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface FullDatabaseSnapshot {
  settings: AppSettings;
  salaries: SalaryRecord[];
  salaryTemplates: SalaryTemplate[];
  expenses: DailyExpense[];
  loans: LoanRecord[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
  billTemplates: BillTemplate[];
  carryForwards: CarryForwardEntry[];
}

export async function loadAllData(): Promise<FullDatabaseSnapshot> {
  const currentYear = getKolkataTodayParts().year;
  const [
    settingsList,
    salaries,
    salaryTemplates,
    expenses,
    loans,
    emiPayments,
    bills,
    billTemplates,
    carryForwards,
  ] = await Promise.all([
    getAllFromStore<AppSettings>('settings'),
    getAllFromStore<SalaryRecord>('salaries'),
    getAllFromStore<SalaryTemplate>('salaryTemplates'),
    getAllFromStore<DailyExpense>('expenses'),
    getAllFromStore<LoanRecord>('loans'),
    getAllFromStore<EmiPayment>('emiPayments'),
    getAllFromStore<MonthlyBill>('bills'),
    getAllFromStore<BillTemplate>('billTemplates'),
    getAllFromStore<CarryForwardEntry>('carryForwards'),
  ]);

  let settings = settingsList.find((s) => s.id === 'app-settings');
  if (!settings) {
    settings = createDefaultSettings(currentYear);
    await putRecord('settings', settings);
  } else {
    // Backfill any missing fields safely on upgrades
    settings = {
      ...createDefaultSettings(currentYear),
      ...settings,
      salarySources:
        Array.isArray(settings.salarySources) && settings.salarySources.length === 4
          ? settings.salarySources
          : createDefaultSettings(currentYear).salarySources,
      customExpenseCategories: settings.customExpenseCategories ?? [],
      customBillCategories: settings.customBillCategories ?? [],
      customLoanCategories: settings.customLoanCategories ?? [],
    };
  }

  return {
    settings,
    salaries,
    salaryTemplates,
    expenses,
    loans,
    emiPayments,
    bills,
    billTemplates,
    carryForwards,
  };
}

export const dbApi = {
  saveSettings: (s: AppSettings) => putRecord('settings', s),

  saveSalary: (r: SalaryRecord) => putRecord('salaries', r),
  deleteSalary: (id: string) => deleteRecord('salaries', id),

  saveSalaryTemplate: (t: SalaryTemplate) => putRecord('salaryTemplates', t),
  deleteSalaryTemplate: (id: string) => deleteRecord('salaryTemplates', id),

  saveExpense: (e: DailyExpense) => putRecord('expenses', e),
  deleteExpense: (id: string) => deleteRecord('expenses', id),

  saveLoan: (l: LoanRecord) => putRecord('loans', l),
  deleteLoan: (id: string) => deleteRecord('loans', id),

  saveEmiPayment: (p: EmiPayment) => putRecord('emiPayments', p),
  deleteEmiPayment: (id: string) => deleteRecord('emiPayments', id),

  saveBill: (b: MonthlyBill) => putRecord('bills', b),
  deleteBill: (id: string) => deleteRecord('bills', id),

  saveBillTemplate: (t: BillTemplate) => putRecord('billTemplates', t),
  deleteBillTemplate: (id: string) => deleteRecord('billTemplates', id),

  saveCarryForward: (c: CarryForwardEntry) => putRecord('carryForwards', c),
  deleteCarryForward: (id: string) => deleteRecord('carryForwards', id),
};

export async function createBackupPayload(): Promise<BackupPayload> {
  const snapshot = await loadAllData();
  return {
    app: 'FamilyBudget365',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: snapshot,
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    exportedAt: string;
    salaries: number;
    expenses: number;
    loans: number;
    emiPayments: number;
    bills: number;
    attachments: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'બેકઅપ ફાઇલ માન્ય JSON ફોર્મેટમાં નથી.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'અમાન્ય બેકઅપ ફાઇલ.' };
  }

  const obj = parsed as Partial<BackupPayload>;
  if (obj.app !== 'FamilyBudget365') {
    return { valid: false, error: 'આ ફાઇલ "કુટુંબ બજેટ (Family Budget 365)" ની બેકઅપ ફાઇલ નથી.' };
  }
  if (!obj.data || typeof obj.data !== 'object') {
    return { valid: false, error: 'બેકઅપ ફાઇલમાં ડેટા ઉપલબ્ધ નથી.' };
  }

  const d = obj.data;
  const requiredArrays: (keyof BackupPayload['data'])[] = [
    'salaries',
    'salaryTemplates',
    'expenses',
    'loans',
    'emiPayments',
    'bills',
    'billTemplates',
    'carryForwards',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(d[key])) {
      return { valid: false, error: `બેકઅપ ફાઇલમાં "${key}" વિભાગ અધૂરો અથવા અમાન્ય છે.` };
    }
  }
  if (!d.settings || typeof d.settings !== 'object' || d.settings.id !== 'app-settings') {
    return { valid: false, error: 'બેકઅપ ફાઇલમાં સેટિંગ્સ ડેટા અમાન્ય છે.' };
  }

  const expensePhotos = d.expenses.filter((e) => Boolean(e.photoDataUrl)).length;
  const billPhotos = d.bills.filter((b) => Boolean(b.photoDataUrl)).length;
  const profilePhoto = d.settings.profilePhoto ? 1 : 0;

  return {
    valid: true,
    payload: obj as BackupPayload,
    summary: {
      exportedAt: obj.exportedAt ?? '',
      salaries: d.salaries.length,
      expenses: d.expenses.length,
      loans: d.loans.length,
      emiPayments: d.emiPayments.length,
      bills: d.bills.length,
      attachments: expensePhotos + billPhotos + profilePhoto,
    },
  };
}

/**
 * Restore validated backup into IndexedDB.
 * mode === 'merge' preserves existing records and updates/adds matching IDs.
 * mode === 'replace' explicitly replaces existing records after user confirmation.
 */
export async function restoreBackupPayload(
  payload: BackupPayload,
  mode: 'merge' | 'replace'
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALL_STORES, 'readwrite');
    if (mode === 'replace') {
      for (const store of ALL_STORES) {
        tx.objectStore(store).clear();
      }
    }

    tx.objectStore('settings').put({ ...payload.data.settings, id: 'app-settings' });
    const putArray = <T extends { id: string }>(store: StoreName, items: T[]) => {
      const os = tx.objectStore(store);
      for (const item of items) {
        if (item && typeof item.id === 'string') {
          os.put(item);
        }
      }
    };

    putArray('salaries', payload.data.salaries);
    putArray('salaryTemplates', payload.data.salaryTemplates);
    putArray('expenses', payload.data.expenses);
    putArray('loans', payload.data.loans);
    putArray('emiPayments', payload.data.emiPayments);
    putArray('bills', payload.data.bills);
    putArray('billTemplates', payload.data.billTemplates);
    putArray('carryForwards', payload.data.carryForwards);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('ડેટા રિસ્ટોર કરવામાં ભૂલ આવી.'));
  });
}

/** Clear all financial records ONLY when explicitly requested by user inside Settings. */
export async function deleteLoanWithEmis(loanId: string, emiIds: string[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['loans', 'emiPayments'], 'readwrite');
    tx.objectStore('loans').delete(loanId);
    const emiStore = tx.objectStore('emiPayments');
    for (const id of emiIds) {
      emiStore.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
