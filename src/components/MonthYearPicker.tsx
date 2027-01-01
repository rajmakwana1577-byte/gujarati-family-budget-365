import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GUJARATI_MONTHS } from '../types/budget';
import { getKolkataTodayParts } from '../utils/format';

interface MonthYearPickerProps {
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
  yearOnly?: boolean;
}

export const MonthYearPicker: React.FC<MonthYearPickerProps> = ({
  month,
  year,
  onChange,
  yearOnly = false,
}) => {
  const currentYear = getKolkataTodayParts().year;
  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 5; y++) {
    years.push(y);
  }
  if (!years.includes(year)) {
    years.push(year);
    years.sort((a, b) => a - b);
  }

  const goPrev = () => {
    if (yearOnly) {
      onChange(month, year - 1);
      return;
    }
    if (month === 1) onChange(12, year - 1);
    else onChange(month - 1, year);
  };

  const goNext = () => {
    if (yearOnly) {
      onChange(month, year + 1);
      return;
    }
    if (month === 12) onChange(1, year + 1);
    else onChange(month + 1, year);
  };

  return (
    <div className="picker-bar">
      <button
        type="button"
        className="picker-nav-btn"
        onClick={goPrev}
        aria-label={yearOnly ? 'પાછલું વર્ષ' : 'પાછલો મહિનો'}
      >
        <ChevronLeft size={18} />
      </button>

      <div className="picker-center">
        {!yearOnly && (
          <select
            className="picker-select"
            aria-label="મહિનો પસંદ કરો"
            value={month}
            onChange={(e) => onChange(Number(e.target.value), year)}
          >
            {GUJARATI_MONTHS.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
        )}
        <select
          className="picker-select num"
          aria-label="વર્ષ પસંદ કરો"
          value={year}
          onChange={(e) => onChange(month, Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="picker-nav-btn"
        onClick={goNext}
        aria-label={yearOnly ? 'આગળનું વર્ષ' : 'આગળનો મહિનો'}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
};
