import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { cn } from '../../utils/cn';

// Minimal toast context could be built, but for simplicity we will just export a toast utility event system
export const toastEvent = new EventTarget();

export const showToast = (message, type = 'success') => {
  const event = new CustomEvent('showToast', { detail: { message, type } });
  toastEvent.dispatchEvent(event);
};

export function ToastContainer() {
  const [toasts, setToasts] = React.useState([]);

  React.useEffect(() => {
    const handleToast = (e) => {
      const id = Date.now();
      setToasts((prev) => [...prev, { id, ...e.detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    };

    toastEvent.addEventListener('showToast', handleToast);
    return () => toastEvent.removeEventListener('showToast', handleToast);
  }, []);

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className={cn(
              "flex min-w-[280px] items-center gap-3 rounded-xl border bg-surface px-4 py-3 shadow-popover",
              toast.type === 'success' ? "border-success/20" :
              toast.type === 'error' ? "border-danger/20" :
              "border-border"
            )}
          >
            {toast.type === 'success' && <CheckCircle2 className="h-5 w-5 text-success" />}
            {toast.type === 'error' && <AlertCircle className="h-5 w-5 text-danger" />}
            {toast.type === 'info' && <Info className="h-5 w-5 text-info" />}
            <span className="text-sm font-medium text-text-primary">{toast.message}</span>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="ml-auto text-text-muted transition-colors hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
