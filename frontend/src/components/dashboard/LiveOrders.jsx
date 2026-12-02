import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { ArrowRight } from 'lucide-react';

export function LiveOrders({ orders, onViewAll }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <CardTitle>Live orders</CardTitle>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
        </div>
        <button
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary transition-colors hover:text-primary-hover"
        >
          View all <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </CardHeader>
      <CardContent className="flex-1 pt-3">
        {orders.length === 0 ? (
          <div className="py-10 text-center text-sm text-text-secondary">No live orders right now.</div>
        ) : (
          <motion.div
            className="divide-y divide-[#F3F4F6]"
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
          >
            {orders.map((order) => (
              <motion.div
                key={order.id}
                variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
                className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-surface-muted/60"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-text-primary">{order.id}</span>
                    <span className="pill pill-neutral !px-1.5 !py-0.5 !text-[10px]">Table {order.table}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11.5px] font-medium text-text-secondary">
                    <span className="text-text-primary">₹{order.amount.toLocaleString('en-IN')}</span>
                    <span className="h-1 w-1 rounded-full bg-[#D1D5DB]" />
                    <span>{order.time}</span>
                  </div>
                </div>
                <StatusBadge status={order.status} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
