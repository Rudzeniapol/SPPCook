import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';

export type ToastTone = 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (message?: string, tone?: ToastTone) => void;
}

export const DEFAULT_TOAST_MESSAGE = 'Не удалось сохранить, попробуйте ещё раз';
const TOAST_MS = 4000;

export const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);
  const timer = useRef<number | null>(null);

  const show = useCallback((message: string = DEFAULT_TOAST_MESSAGE, tone: ToastTone = 'error') => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    counter.current += 1;
    setToast({ id: counter.current, message, tone });
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setToast(null);
    }, TOAST_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className={`toast toast--${toast.tone}`}>
            <Icon name={toast.tone === 'info' ? 'check' : 'alert'} size={20} className="toast__icon" />
            <span className="toast__text">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
