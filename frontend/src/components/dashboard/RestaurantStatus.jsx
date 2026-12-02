import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

export function RestaurantStatus({ data }) {
  const menuValue = data?.availableItems != null && data?.totalActiveItems != null
    ? `${data.availableItems} / ${data.totalActiveItems}`
    : '—';

  const statuses = [
    { label: 'Kitchen', value: 'Online', positive: true },
    { label: 'QR Ordering', value: 'Active', positive: true },
    { label: 'Online Payments', value: 'Active', positive: true },
    { label: 'Menu Items', value: menuValue, positive: data?.availableItems === data?.totalActiveItems, warning: data?.availableItems != data?.totalActiveItems },
  ];

  return (
    <Card className="h-full">
      <CardHeader className="border-b border-border pb-4">
        <CardTitle>System health</CardTitle>
        <p className="mt-0.5 text-xs text-text-secondary">Live status of connected services</p>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="divide-y divide-[#F3F4F6]">
          {statuses.map((status, i) => (
            <div key={i} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div className="flex items-center gap-2.5">
                {status.positive ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-warning" />
                )}
                <span className="text-[13px] font-medium text-text-secondary">{status.label}</span>
              </div>
              <span className={cn("pill", status.positive ? "pill-success" : "pill-warning")}>
                {status.value}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
