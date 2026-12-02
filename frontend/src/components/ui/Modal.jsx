import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowLeft } from 'lucide-react';
import { cn } from '../../utils/cn';

export function Modal({ isOpen, onClose, onBack, title, description, children, footer, size = 'md' }) {
  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-gray-900/30 p-4 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={cn("w-full my-auto rounded-2xl bg-surface shadow-popover border border-border overflow-hidden", sizes[size])}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-start gap-2.5">
                <button
                  type="button"
                  onClick={onBack || onClose}
                  aria-label="Back"
                  title="Back"
                  className="-ml-1.5 mt-0.5 shrink-0 rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
                >
                  <ArrowLeft className="h-[18px] w-[18px]" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold text-text-primary">{title}</h3>
                  {description && <p className="mt-1 text-[13px] text-text-secondary">{description}</p>}
                </div>
              </div>
              <button
                onClick={onClose}
                className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
                aria-label="Close dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-6 py-5">{children}</div>
            {footer && <div className="flex justify-end gap-3 border-t border-border bg-surface-muted px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
