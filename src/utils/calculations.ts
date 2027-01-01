import {
  CHART_PALETTE,
  type AppSettings,
  type CarryForwardEntry,
  type DailyExpense,
  type EmiPayment,
  type LoanRecord,
  type MonthlyBill,
  type MonthlySummary,
  type PaymentStatus,
  type SalaryMonthlySummary,
  type SalaryRecord,
  type SalarySourceId,
  type SourceAllocation,
} from '../types/budget';
import {
  getKolkataTodayParts,
  getSalaryDisplayName,
  isDatePast,
  roundMoney,
  subtractMoney,
  sumMoney,
} from './format';

const ALL_SOURCES: SalarySourceId[] = [1, 2, 3, 4];

/** Ensure allocations sum strictly equals total expense amount (paise accurate). */
export function validateExpenseAllocations(amount: number, allocations: SourceAllocation[]): {
  valid: boolean;
  sum: number;
  difference: number;
  error?: string;
} {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, sum: 0, difference: 0, error: 'કૃપા કરીને માન્ય ખર્ચ રકમ દાખલ કરો.' };
  }
  const active = allocations.filter((a) => a.amount > 0);
  if (active.length === 0) {
    return { valid: false, sum: 0, difference: roundMoney(amount), error: 'ઓછામાં ઓછો એક પગાર સ્ત્રોત પસંદ કરો.' };
  }
  const sum = sumMoney(active.map((a) => a.amount));
  const diff = subtractMoney(amount, sum);
  if (Math.abs(diff) > 0.009) {
    return {
      valid: false,
      sum,
      difference: diff,
      error: `વહેંચણીનો સરવાળો (₹${sum.toLocaleString('en-IN')}) કુલ ખર્ચ (₹${roundMoney(amount).toLocaleString('en-IN')}) જેટલો હોવો જોઈએ.`,
    };
  }
  return { valid: true, sum, difference: 0 };
}

/** Determine status of an EMI entry. */
export function getEmiStatus(emi: EmiPayment, todayIso?: string): PaymentStatus {
  const today = todayIso ?? getKolkataTodayParts().iso;
  const expected = roundMoney(emi.expectedAmount);
  const paid = roundMoney(emi.paidAmount);
  if (emi.confirmed && paid >= expected && expected > 0) return 'paid';
  if (paid > 0 && paid < expected) return 'partial';
  if (paid === 0 && emi.dueDate && isDatePast(emi.dueDate, today)) return 'overdue';
  return 'pending';
}

/** Determine status of a Monthly Bill entry. */
export function getBillStatus(bill: MonthlyBill, todayIso?: string): PaymentStatus {
  const today = todayIso ?? getKolkataTodayParts().iso;
  const total = roundMoney(bill.billAmount ?? 0);
  const paid = roundMoney(bill.paidAmount ?? 0);
  if (total > 0 && paid >= total) return 'paid';
  if (paid > 0 && paid < total) return 'partial';
  if (total > 0 && paid === 0 && bill.dueDate && isDatePast(bill.dueDate, today)) return 'overdue';
  return 'pending';
}

export function getStatusLabelGu(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'ચૂકવેલ';
    case 'partial':
      return 'આંશિક ચૂકવેલ';
    case 'overdue':
      return 'મુદત વીતી ગઈ';
    case 'pending':
    default:
      return 'બાકી';
  }
}

export interface LoanStats {
  totalInstallments: number;
  paidInstallments: number;
  remainingInstallments: number;
  totalConfirmedPaidAmount: number;
  nextDueDate: string;
}

export function computeLoanStats(loan: LoanRecord, emiPayments: EmiPayment[]): LoanStats {
  const loanEmis = emiPayments.filter((e) => e.loanId === loan.id);
  const confirmedFullPaid = loanEmis.filter(
    (e) => e.confirmed && e.expectedAmount > 0 && e.paidAmount >= e.expectedAmount
  ).length;
  const initialPaid = Math.max(0, Math.floor(loan.initialPaidInstallments ?? 0));
  const totalInst = Math.max(0, Math.floor(loan.totalInstallments ?? 0));
  const paidInst = initialPaid + confirmedFullPaid;
  const remainingInst = totalInst > 0 ? Math.max(0, totalInst - paidInst) : 0;
  const totalConfirmedPaidAmount = sumMoney(loanEmis.map((e) => (e.confirmed ? e.paidAmount : 0)));

  const upcoming = loanEmis
    .filter((e) => getEmiStatus(e) !== 'paid' && e.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  return {
    totalInstallments: totalInst,
    paidInstallments: paidInst,
    remainingInstallments: remainingInst,
    totalConfirmedPaidAmount,
    nextDueDate: upcoming?.dueDate ?? '',
  };
}

/** Calculate exact monthly financial summary without double-counting any rupee. */
export function computeMonthlySummary(params: {
  month: number;
  year: number;
  settings: AppSettings;
  salaries: SalaryRecord[];
  expenses: DailyExpense[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
  openingBalance?: number;
}): MonthlySummary {
  const { month, year, settings, salaries, expenses, emiPayments, bills, openingBalance = 0 } = params;

  const monthSalaries = salaries.filter((s) => s.month === month && s.year === year);
  const monthExpenses = expenses.filter((e) => e.month === month && e.year === year);
  const monthEmis = emiPayments.filter((e) => e.month === month && e.year === year);
  const monthBills = bills.filter((b) => b.month === month && b.year === year);

  const bySalary: SalaryMonthlySummary[] = ALL_SOURCES.map((sourceId) => {
    const srcSalaries = monthSalaries.filter((s) => s.sourceId === sourceId);
    const expectedSalary = sumMoney(srcSalaries.map((s) => s.expectedAmount ?? 0));
    // Expected salary is NOT counted until confirmed!
    const receivedSalary = sumMoney(
      srcSalaries.filter((s) => s.confirmed && (s.receivedAmount ?? 0) > 0).map((s) => s.receivedAmount ?? 0)
    );

    // Split daily expense allocations strictly by this source's share
    const dailyExpense = sumMoney(
      monthExpenses.flatMap((exp) =>
        exp.allocations.filter((a) => a.sourceId === sourceId).map((a) => a.amount)
      )
    );

    // Only actual confirmed EMI payments are deducted from related salary balance
    const srcEmis = monthEmis.filter((e) => e.sourceId === sourceId);
    const paidEmi = sumMoney(srcEmis.filter((e) => e.confirmed).map((e) => e.paidAmount ?? 0));
    const pendingEmi = sumMoney(
      srcEmis.map((e) => Math.max(0, subtractMoney(e.expectedAmount ?? 0, e.confirmed ? e.paidAmount ?? 0 : 0)))
    );

    // Only actual confirmed bill payments are deducted; unpaid bills remain separate
    const srcBills = monthBills.filter((b) => b.sourceId === sourceId);
    const paidBills = sumMoney(srcBills.map((b) => Math.max(0, b.paidAmount ?? 0)));
    const pendingBills = sumMoney(
      srcBills.map((b) => Math.max(0, subtractMoney(b.billAmount ?? 0, b.paidAmount ?? 0)))
    );

    const totalExpense = sumMoney([dailyExpense, paidEmi, paidBills]);
    const remainingBalance = subtractMoney(receivedSalary, totalExpense);
    const savingsRate = receivedSalary > 0 ? roundMoney((remainingBalance / receivedSalary) * 100) : 0;

    const latestName = srcSalaries.find((s) => s.memberName.trim())?.memberName.trim() ?? '';
    return {
      sourceId,
      label: getSalaryDisplayName(settings.salarySources, sourceId),
      memberName: latestName || settings.salarySources.find((s) => s.id === sourceId)?.name.trim() || '',
      expectedSalary,
      receivedSalary,
      dailyExpense,
      paidEmi,
      pendingEmi,
      paidBills,
      pendingBills,
      totalExpense,
      remainingBalance,
      savingsRate,
    };
  });

  const expectedIncome = sumMoney(bySalary.map((s) => s.expectedSalary));
  const receivedIncome = sumMoney(bySalary.map((s) => s.receivedSalary));
  // Total daily expense directly from expense records (matches sum of allocations!)
  const dailyExpense = sumMoney(monthExpenses.map((e) => e.amount));
  const paidEmi = sumMoney(bySalary.map((s) => s.paidEmi));
  const pendingEmi = sumMoney(bySalary.map((s) => s.pendingEmi));
  const paidBills = sumMoney(bySalary.map((s) => s.paidBills));
  const pendingBills = sumMoney(bySalary.map((s) => s.pendingBills));
  const totalExpense = sumMoney([dailyExpense, paidEmi, paidBills]);
  const savings = subtractMoney(receivedIncome, totalExpense);
  const savingsRate = receivedIncome > 0 ? roundMoney((savings / receivedIncome) * 100) : 0;

  // Category totals for Donut Chart (Daily expenses + EMI + Paid Bills clearly broken down)
  const catMap = new Map<string, number>();
  for (const exp of monthExpenses) {
    const key = exp.category || 'અન્ય પરચૂરણ ખર્ચ';
    catMap.set(key, sumMoney([catMap.get(key) ?? 0, exp.amount]));
  }
  if (paidEmi > 0) {
    catMap.set('લોન EMI', sumMoney([catMap.get('લોન EMI') ?? 0, paidEmi]));
  }
  if (paidBills > 0) {
    catMap.set('માસિક બિલ', sumMoney([catMap.get('માસિક બિલ') ?? 0, paidBills]));
  }

  const categoryTotals = Array.from(catMap.entries())
    .filter(([, amt]) => amt > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount], idx) => ({
      category,
      amount,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      percent: totalExpense > 0 ? roundMoney((amount / totalExpense) * 100) : 0,
    }));

  return {
    month,
    year,
    openingBalance: roundMoney(openingBalance),
    expectedIncome,
    receivedIncome,
    dailyExpense,
    paidEmi,
    pendingEmi,
    paidBills,
    pendingBills,
    totalExpense,
    savings,
    closingBalanceWithOpening: sumMoney([openingBalance, savings]),
    savingsRate,
    bySalary,
    categoryTotals,
  };
}

/** Resolve opening balance for a given month/year (manual entry or carried forward if enabled). */
export function resolveOpeningBalance(params: {
  month: number;
  year: number;
  settings: AppSettings;
  carryForwards: CarryForwardEntry[];
  salaries: SalaryRecord[];
  expenses: DailyExpense[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
  depth?: number;
}): number {
  const { month, year, settings, carryForwards, depth = 0 } = params;
  const entry = carryForwards.find((c) => c.year === year && c.month === month);
  if (entry && entry.isManual) {
    return roundMoney(entry.amount);
  }
  if (!settings.autoCarryForward || depth >= 12) {
    return entry ? roundMoney(entry.amount) : 0;
  }
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const hasPrevData =
    params.salaries.some((s) => s.year === prevYear && s.month === prevMonth) ||
    params.expenses.some((e) => e.year === prevYear && e.month === prevMonth) ||
    params.emiPayments.some((e) => e.year === prevYear && e.month === prevMonth) ||
    params.bills.some((b) => b.year === prevYear && b.month === prevMonth) ||
    carryForwards.some((c) => c.year === prevYear && c.month === prevMonth && c.isManual);

  if (!hasPrevData) return 0;

  const prevOpening = resolveOpeningBalance({
    ...params,
    month: prevMonth,
    year: prevYear,
    depth: depth + 1,
  });
  const prevSummary = computeMonthlySummary({
    month: prevMonth,
    year: prevYear,
    settings,
    salaries: params.salaries,
    expenses: params.expenses,
    emiPayments: params.emiPayments,
    bills: params.bills,
    openingBalance: prevOpening,
  });
  return prevSummary.closingBalanceWithOpening;
}

/** Compute 12 monthly summaries + annual totals for a given year. */
export function computeAnnualSummary(params: {
  year: number;
  settings: AppSettings;
  salaries: SalaryRecord[];
  expenses: DailyExpense[];
  emiPayments: EmiPayment[];
  bills: MonthlyBill[];
  carryForwards: CarryForwardEntry[];
}) {
  const { year, settings, salaries, expenses, emiPayments, bills, carryForwards } = params;

  const months: MonthlySummary[] = [];
  for (let m = 1; m <= 12; m++) {
    const openingBalance = resolveOpeningBalance({
      month: m,
      year,
      settings,
      carryForwards,
      salaries,
      expenses,
      emiPayments,
      bills,
    });
    months.push(
      computeMonthlySummary({
        month: m,
        year,
        settings,
        salaries,
        expenses,
        emiPayments,
        bills,
        openingBalance,
      })
    );
  }

  const salaryTotals = ALL_SOURCES.map((id, idx) => ({
    sourceId: id,
    label: getSalaryDisplayName(settings.salarySources, id),
    receivedSalary: sumMoney(months.map((m) => m.bySalary[idx].receivedSalary)),
    dailyExpense: sumMoney(months.map((m) => m.bySalary[idx].dailyExpense)),
    paidEmi: sumMoney(months.map((m) => m.bySalary[idx].paidEmi)),
    paidBills: sumMoney(months.map((m) => m.bySalary[idx].paidBills)),
    totalExpense: sumMoney(months.map((m) => m.bySalary[idx].totalExpense)),
    savings: sumMoney(months.map((m) => m.bySalary[idx].remainingBalance)),
  }));

  const yearExpenses = expenses.filter((e) => e.year === year);
  const annualCatMap = new Map<string, number>();
  for (const exp of yearExpenses) {
    annualCatMap.set(exp.category, sumMoney([annualCatMap.get(exp.category) ?? 0, exp.amount]));
  }
  const annualPaidEmi = sumMoney(months.map((m) => m.paidEmi));
  const annualPaidBills = sumMoney(months.map((m) => m.paidBills));
  if (annualPaidEmi > 0) annualCatMap.set('લોન EMI', annualPaidEmi);
  if (annualPaidBills > 0) annualCatMap.set('માસિક બિલ', annualPaidBills);

  const highestExpenseCategory =
    Array.from(annualCatMap.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;

  const totalIncome = sumMoney(months.map((m) => m.receivedIncome));
  const totalDailyExpense = sumMoney(months.map((m) => m.dailyExpense));
  const totalEmi = annualPaidEmi;
  const totalBills = annualPaidBills;
  const totalExpense = sumMoney([totalDailyExpense, totalEmi, totalBills]);
  const totalSavings = subtractMoney(totalIncome, totalExpense);
  const savingsRate = totalIncome > 0 ? roundMoney((totalSavings / totalIncome) * 100) : 0;

  return {
    year,
    months,
    salaryTotals,
    totalIncome,
    totalDailyExpense,
    totalEmi,
    totalBills,
    totalExpense,
    totalSavings,
    savingsRate,
    highestExpenseCategory: highestExpenseCategory
      ? { category: highestExpenseCategory[0], amount: highestExpenseCategory[1] }
      : null,
  };
}
