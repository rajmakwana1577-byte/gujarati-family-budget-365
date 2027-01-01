import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useBudget } from '../context/BudgetContext';

export const ToastContainer: React.FC = () => {
  const { toasts } = useBudget();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.type === 'error' ? ' error' : ''}`}>
          {t.type === 'error' ? (
            <AlertCircle size={18} color="#D65D72" />
          ) : (
            <CheckCircle2 size={18} color="#159C79" />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
};
