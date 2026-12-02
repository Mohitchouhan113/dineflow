import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '../../utils/cn';
import { ResponsiveContainer, LineChart, Line } from 'recharts';

function AnimatedNumber({ value, prefix = '', suffix = '' }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const numericValue = typeof value === 'number' ? value : parseFloat(value?.toString().replace(/[^0-9.-]+/g, ""));
    if (!isNaN(numericValue) && numericValue > 0) {
      const duration = 700;
      const steps = 24;
      const stepValue = numericValue / steps;
      let step = 0;
      const interval = setInterval(() => {
        step++;
        setCurrent(Math.min(numericValue, Math.round(step * stepValue)));
        if (step >= steps) clearInterval(interval);
      }, duration / steps);
      return () => clearInterval(interval);
    } else {
      setCurrent(numericValue || 0);
    }
  }, [value]);

  return (
    <span className="tabular-nums">
      {prefix}
      {current.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

const sparkData = [{ v: 10 }, { v: 15 }, { v: 12 }, { v: 25 }, { v: 18 }, { v: 30 }];

const toneMap = {
  brand: { tile: 'bg-primary-soft text-primary', stroke: '#5B4CE6' },
  green: { tile: 'bg-success-soft text-success', stroke: '#059669' },
  blue: { tile: 'bg-info-soft text-info', stroke: '#2563EB' },
  amber: { tile: 'bg-warning-soft text-warning', stroke: '#D97706' },
};

export function MetricCard({ type, title, value, trend, icon: Icon, available, current, total, percentage }) {
  const isPositive = !trend || trend?.startsWith('+');
  const pct = Number(percentage) || 0;
  const capacityCirc = 2 * Math.PI * 20;

  const config = {
    orders: { tone: 'brand', label: 'Orders' },
    revenue: { tone: 'green', label: 'Revenue' },
    availability: { tone: 'blue', label: 'Menu' },
    capacity: { tone: 'amber', label: 'Tables' },
  }[type] || { tone: 'brand' };

  const tone = toneMap[config.tone];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="h-full"
    >
      <div className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 shadow-card transition-all duration-200 hover:border-border-strong hover:shadow-card-hover">
        <div className="flex items-start justify-between">
          <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", tone.tile)}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
          </div>

          {type === 'orders' || type === 'revenue' ? (
            <div className="h-8 w-16 opacity-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkData}>
                  <Line type="monotone" dataKey="v" stroke={tone.stroke} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : null}
        </div>

        <p className="mt-4 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-text-secondary">{title}</p>

        {type === 'orders' && (
          <>
            <h4 className="mt-1 text-[26px] font-bold leading-tight text-text-primary">
              <AnimatedNumber value={value} />
            </h4>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <span className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                isPositive ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
              )}>
                {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {trend || '+0%'}
              </span>
              <span className="text-text-muted">vs yesterday</span>
            </div>
          </>
        )}

        {type === 'revenue' && (
          <>
            <h4 className="mt-1 text-[26px] font-bold leading-tight text-text-primary">
              <AnimatedNumber value={value} prefix="₹" />
            </h4>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <span className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                isPositive ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
              )}>
                {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {trend || '+0%'}
              </span>
              <span className="text-text-muted">vs yesterday</span>
            </div>
          </>
        )}

        {type === 'availability' && (
          <>
            <div className="mt-1 flex items-baseline gap-1.5">
              <h4 className="text-[26px] font-bold leading-tight text-text-primary">
                <AnimatedNumber value={available ?? 0} />
              </h4>
              <span className="text-sm font-medium text-text-muted">/ {value ?? 0} live</span>
            </div>
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-success transition-all duration-700"
                  style={{ width: `${value ? Math.round(((available ?? 0) / value) * 100) : 0}%` }}
                />
              </div>
              <p className="mt-2 text-[11.5px] text-text-secondary">
                <span className="font-semibold text-success">{available ?? 0} available</span>
                <span className="mx-1 text-text-muted">•</span>
                {Math.max((value ?? 0) - (available ?? 0), 0)} out of stock
              </p>
            </div>
          </>
        )}

        {type === 'capacity' && (
          <div className="mt-1 flex items-center justify-between">
            <div>
              <h4 className="text-[26px] font-bold leading-tight text-text-primary">
                <AnimatedNumber value={current ?? 0} />
                <span className="text-lg font-medium text-text-muted"> / {total ?? 0}</span>
              </h4>
              <p className="mt-2 text-[11.5px] text-text-secondary">
                <span className="font-semibold text-warning">{pct}%</span> occupied
              </p>
            </div>
            <div className="relative h-12 w-12">
              <svg className="h-full w-full -rotate-90">
                <circle cx="24" cy="24" r="20" className="stroke-surface-subtle" strokeWidth="4" fill="none" />
                <motion.circle
                  cx="24" cy="24" r="20"
                  className="stroke-warning"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={capacityCirc}
                  initial={{ strokeDashoffset: capacityCirc }}
                  animate={{ strokeDashoffset: capacityCirc - (pct / 100) * capacityCirc }}
                  transition={{ duration: 1.1, ease: "easeOut" }}
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
