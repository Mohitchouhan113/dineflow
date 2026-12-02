import React from 'react';
import { cn } from '../../utils/cn';

const statusStyles = {
  Pending: "bg-warning-soft text-warning",
  pending: "bg-warning-soft text-warning",
  Accepted: "bg-info-soft text-info",
  accepted: "bg-info-soft text-info",
  Preparing: "bg-warning-soft text-warning",
  preparing: "bg-warning-soft text-warning",
  Ready: "bg-success-soft text-success",
  ready: "bg-success-soft text-success",
  Completed: "bg-success-soft text-success",
  completed: "bg-success-soft text-success",
  Cancelled: "bg-danger-soft text-danger",
  cancelled: "bg-danger-soft text-danger",
  Paid: "bg-success-soft text-success",
  paid: "bg-success-soft text-success",
  Unpaid: "bg-danger-soft text-danger",
};

export function StatusBadge({ status, className }) {
  const label = status ? String(status).charAt(0).toUpperCase() + String(status).slice(1) : 'Pending';
  return (
    <span className={cn("pill", statusStyles[status] || statusStyles.Pending, className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}
