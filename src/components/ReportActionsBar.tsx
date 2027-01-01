import React, { useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, Printer, Share2 } from 'lucide-react';
import { useBudget } from '../context/BudgetContext';
import {
  downloadReportCsv,
  downloadReportExcel,
  downloadReportPdf,
  shareReportSummary,
  type ReportType,
} from '../utils/reports';

interface ReportActionsBarProps {
  reportType: ReportType;
}

export const ReportActionsBar: React.FC<ReportActionsBarProps> = ({ reportType }) => {
  const {
    selectedMonth,
    selectedYear,
    settings,
    currentMonthlySummary,
    annualSummary,
    expenses,
    loans,
    emiPayments,
    bills,
    showToast,
  } = useBudget();
  const [pdfBusy, setPdfBusy] = useState(false);

  const ctx = {
    reportType,
    month: selectedMonth,
    year: selectedYear,
    settings,
    monthlySummary: currentMonthlySummary,
    annualSummary,
    expenses,
    loans,
    emiPayments,
    bills,
  };

  const handlePdf = async () => {
    setPdfBusy(true);
    try {
      const name = await downloadReportPdf(ctx);
      showToast(`PDF ડાઉનલોડ થયું: ${name}`);
    } catch (err) {
      console.error(err);
      showToast('PDF બનાવવામાં ભૂલ આવી. ફરી પ્રયાસ કરો.', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExcel = () => {
    try {
      const name = downloadReportExcel(ctx);
      showToast(`Excel ડાઉનલોડ થયું: ${name}`);
    } catch {
      showToast('Excel બનાવવામાં ભૂલ આવી.', 'error');
    }
  };

  const handleCsv = () => {
    try {
      const name = downloadReportCsv(ctx);
      showToast(`CSV ડાઉનલોડ થયું: ${name}`);
    } catch {
      showToast('CSV બનાવવામાં ભૂલ આવી.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    try {
      const res = await shareReportSummary(ctx);
      showToast(res === 'copied' ? 'રિપોર્ટ સારાંશ કોપી થઈ ગયો!' : 'રિપોર્ટ શેર થયો!');
    } catch {
      showToast('શેર કરવામાં ભૂલ આવી.', 'error');
    }
  };

  return (
    <div className="report-actions-grid no-print">
      <button type="button" className="report-btn primary-pdf" disabled={pdfBusy} onClick={handlePdf}>
        <FileDown size={18} />
        <span>{pdfBusy ? 'બની રહ્યું છે...' : 'PDF ડાઉનલોડ'}</span>
      </button>
      <button type="button" className="report-btn" onClick={handlePrint}>
        <Printer size={18} />
        <span>પ્રિન્ટ</span>
      </button>
      <button type="button" className="report-btn" onClick={handleExcel}>
        <FileSpreadsheet size={18} />
        <span>Excel</span>
      </button>
      <button type="button" className="report-btn" onClick={handleCsv}>
        <FileText size={18} />
        <span>CSV</span>
      </button>
      <button type="button" className="report-btn" onClick={handleShare}>
        <Share2 size={18} />
        <span>શેર કરો</span>
      </button>
    </div>
  );
};
