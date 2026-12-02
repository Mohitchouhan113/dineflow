import React from 'react';
import { cn } from '../../utils/cn';

export const Button = React.forwardRef(({ className, variant = 'primary', size = 'default', children, isLoading, ...props }, ref) => {
  const baseStyles = "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";

  const variants = {
    primary: "bg-primary text-white hover:bg-primary-hover shadow-[0_1px_2px_rgba(17,24,39,0.08)] active:translate-y-px",
    secondary: "bg-white text-text-primary border border-border hover:bg-surface-muted hover:border-border-strong shadow-[0_1px_2px_rgba(17,24,39,0.04)]",
    ghost: "text-text-secondary hover:bg-surface-subtle hover:text-text-primary",
    soft: "bg-primary-soft text-primary hover:bg-[#E7E3FF]",
    danger: "bg-danger text-white hover:bg-[#B91C1C] shadow-[0_1px_2px_rgba(17,24,39,0.08)]",
    outline: "border border-border text-text-primary bg-white hover:bg-surface-muted",
  };

  const sizes = {
    default: "h-10 px-4 text-sm",
    sm: "h-8 px-3 text-xs",
    lg: "h-11 px-6 text-sm",
    xl: "h-12 px-6 text-[15px]",
    icon: "h-9 w-9 p-0",
  };

  return (
    <button
      ref={ref}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : null}
      {children}
    </button>
  );
});

Button.displayName = "Button";
