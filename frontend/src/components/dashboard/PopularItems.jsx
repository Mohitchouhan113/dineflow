import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { TrendingUp, ArrowRight } from 'lucide-react';

export function PopularItems({ items }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
        <div>
          <CardTitle>Popular items</CardTitle>
          <p className="mt-0.5 text-xs text-text-secondary">Best sellers in the selected period</p>
        </div>
        <button className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary transition-colors hover:text-primary-hover">
          Full menu <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </CardHeader>
      <CardContent className="flex-1 pt-4">
        {items.length === 0 ? (
          <div className="py-10 text-center text-sm text-text-secondary">No sales data yet.</div>
        ) : (
          <motion.div
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
          >
            {items.map((item, index) => (
              <motion.div
                key={item.id}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition-all hover:border-primary/25 hover:shadow-card"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-sm font-bold text-primary">
                  {index + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-[13px] font-semibold text-text-primary">{item.name}</h4>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-text-secondary">
                    <span>{item.orders} orders</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-success">
                      <TrendingUp className="h-3 w-3" />
                      {item.trend || '+12%'}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
