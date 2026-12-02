import React from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { cn } from '../../utils/cn';

export function RevenueChart({ data, filter, onFilterChange }) {
  const internalFilter = filter || '7 Days';
  const setFilter = onFilterChange || (() => {});

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-lg border border-border bg-surface px-3.5 py-2.5 shadow-popover">
          <p className="text-[11px] font-medium text-text-secondary">{label}</p>
          <p className="mt-0.5 text-base font-bold text-text-primary">
            ₹{Number(payload[0].value).toLocaleString('en-IN')}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="col-span-full lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
        <div>
          <CardTitle>Revenue overview</CardTitle>
          <p className="mt-0.5 text-xs text-text-secondary">Gross sales across completed orders</p>
        </div>
        <div className="flex gap-0.5 rounded-lg bg-surface-subtle p-1">
          {['7 Days', '30 Days', '90 Days'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "relative rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors",
                internalFilter === f ? "text-primary" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {internalFilter === f && (
                <motion.div
                  layoutId="chart-filter"
                  className="absolute inset-0 rounded-md bg-surface shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                  transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                />
              )}
              <span className="relative z-10">{f}</span>
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={internalFilter}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="h-[300px] w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B4CE6" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#5B4CE6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5E7EB" />
                <XAxis
                  dataKey="name"
                  stroke="#9CA3AF"
                  fontSize={11.5}
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                />
                <YAxis
                  stroke="#9CA3AF"
                  fontSize={11.5}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(value) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#C9C3F7', strokeWidth: 1, strokeDasharray: '4 4' }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#5B4CE6"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                  animationDuration={900}
                  animationEasing="ease-out"
                  activeDot={{ r: 4, fill: '#5B4CE6', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
