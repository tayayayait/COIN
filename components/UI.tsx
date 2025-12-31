import React from 'react';
import { Loader2 } from 'lucide-react';

// --- Utils ---
export const clsx = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

// --- Button ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'S' | 'M' | 'L';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  className,
  variant = 'primary',
  size = 'M',
  isLoading,
  children,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-50 disabled:pointer-events-none';

  const variants = {
    primary: 'bg-primary text-white hover:bg-primaryHover focus:ring-primary shadow-sm',
    secondary: 'bg-surface2 text-textPrimary hover:bg-outline focus:ring-outline',
    ghost: 'bg-transparent text-textPrimary hover:bg-surface2 focus:ring-surface2',
    danger: 'bg-danger text-white hover:bg-red-600 focus:ring-danger shadow-sm',
    success: 'bg-success text-white hover:bg-green-600 focus:ring-success shadow-sm',
  };

  const sizes = {
    S: 'h-9 px-3 text-xs rounded-[10px]',
    M: 'h-11 px-4 text-sm rounded-[10px]',
    L: 'h-12 px-5 text-base rounded-xl',
  };

  return (
    <button
      className={clsx(baseStyles, variants[variant], sizes[size], className)}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
};

// --- Input ---
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ className, label, error, ...props }) => {
  return (
    <div className="w-full">
      {label && <label className="block text-xs font-medium text-textSecondary mb-1.5">{label}</label>}
      <input
        className={clsx(
          'flex h-11 w-full rounded-[10px] border bg-background px-3 py-2 text-sm text-textPrimary placeholder:text-textSecondary/50 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all',
          error ? 'border-danger focus:ring-danger' : 'border-outline',
          className,
        )}
        {...props}
      />
      {error && <span className="text-xs text-danger mt-1">{error}</span>}
    </div>
  );
};

// --- Card ---
interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'S' | 'M' | 'L';
}

export const Card: React.FC<CardProps> = ({ children, className, padding = 'M' }) => {
  const paddings = {
    none: '',
    S: 'p-3',
    M: 'p-4',
    L: 'p-6',
  };

  return (
    <div className={clsx('bg-surface1 border border-outline rounded-[10px] shadow-sm', paddings[padding], className)}>
      {children}
    </div>
  );
};

// --- Badge ---
interface BadgeProps {
  children: React.ReactNode;
  variant?: 'neutral' | 'success' | 'danger' | 'warning' | 'info';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', className }) => {
  const variants = {
    neutral: 'bg-surface2 text-textSecondary',
    success: 'bg-success/15 text-success',
    danger: 'bg-danger/15 text-danger',
    warning: 'bg-warning/15 text-warning',
    info: 'bg-info/15 text-info',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
};

// --- Tabs ---
interface TabItem {
  key: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  activeTab: string;
  onChange: (key: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ items, activeTab, onChange, className }) => {
  return (
    <div className={clsx('flex border-b border-outline', className)}>
      {items.map((item) => (
        <button
          key={item.key}
          onClick={() => onChange(item.key)}
          className={clsx(
            'relative px-4 py-2.5 text-sm font-medium transition-colors focus:outline-none',
            activeTab === item.key ? 'text-primary' : 'text-textSecondary hover:text-textPrimary',
          )}
        >
          {item.label}
          {activeTab === item.key && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />}
        </button>
      ))}
    </div>
  );
};

// --- Modal ---
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-surface1 rounded-[14px] shadow-xl border border-outline animate-in fade-in zoom-in-95 duration-200">
        {title && (
          <div className="flex items-center justify-between p-4 border-b border-outline">
            <h3 className="text-lg font-semibold text-textPrimary">{title}</h3>
            <button onClick={onClose} className="text-textSecondary hover:text-textPrimary" aria-label="닫기">
              ×
            </button>
          </div>
        )}
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};
