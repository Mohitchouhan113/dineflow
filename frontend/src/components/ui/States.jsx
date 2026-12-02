import React from 'react';

export function LoadingSkeleton({ className }) {
  return <div className={`skeleton ${className || ''}`} />;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft">
          <Icon className="h-6 w-6 text-primary" />
        </div>
      )}
      <h3 className="text-base font-semibold text-text-primary">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-text-secondary">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
