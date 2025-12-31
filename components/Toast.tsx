import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { clsx } from './UI';

type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastContextValue {
  push: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const variantStyles: Record<ToastVariant, string> = {
  info: 'border-primary/30 bg-surface1',
  success: 'border-success/40 bg-surface1',
  warning: 'border-warning/40 bg-surface1',
  error: 'border-danger/40 bg-surface1',
};

const variantBadge: Record<ToastVariant, string> = {
  info: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-danger/10 text-danger',
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const item: ToastItem = { id, durationMs: 3200, variant: 'info', ...toast };
    setToasts((prev) => [...prev, item]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, item.durationMs);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-4 right-4 z-[60] space-y-2 w-[320px] max-w-[90vw]">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={clsx(
              'border rounded-[12px] shadow-lg p-4 backdrop-blur bg-white/90',
              variantStyles[toast.variant ?? 'info'],
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className={clsx('text-xs font-semibold px-2 py-0.5 rounded-full', variantBadge[toast.variant ?? 'info'])}>
                    {toast.variant?.toUpperCase() ?? 'INFO'}
                  </span>
                  <h4 className="text-sm font-semibold text-textPrimary">{toast.title}</h4>
                </div>
                {toast.description && <p className="text-xs text-textSecondary mt-1">{toast.description}</p>}
              </div>
              <button
                className="text-textSecondary hover:text-textPrimary"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
