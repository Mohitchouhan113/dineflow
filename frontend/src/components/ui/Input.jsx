import React from 'react';
import { cn } from '../../utils/cn';

export const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-text-primary placeholder:text-text-muted",
        "outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20",
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-secondary",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});

Input.displayName = "Input";

export const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted",
        "outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 resize-none",
        "disabled:cursor-not-allowed disabled:bg-surface-muted",
        className
      )}
      {...props}
    />
  );
});

Textarea.displayName = "Textarea";
