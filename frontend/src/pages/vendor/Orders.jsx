import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ShoppingBag, RefreshCw, Clock, CreditCard, Banknote, Filter, ChevronDown, ChevronUp, StickyNote, Check, MessageCircle } from 'lucide-react';
import api from '../../api/axios';
import { buildReceiptMessage, buildWhatsAppUrl } from '../../utils/whatsapp';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Completed' },
];

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toFixed(0)}`;
}

function PaymentBadge({ method }) {
  if (method === 'online') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-info-soft text-info border border-info/25">
        <CreditCard className="w-3 h-3" /> Online
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-elevated text-text-secondary border border-border">
      <Banknote className="w-3 h-3" /> {method === 'cash' ? 'Cash' : 'Counter'}
    </span>
  );
}

function PaymentStatusBadge({ status }) {
  const styles = {
    paid: 'bg-success/10 text-success border-success/20',
    pending: 'bg-primary/10 text-primary border-primary/20',
    counter_requested: 'bg-amber-50 text-amber-700 border-amber-200',
    failed: 'bg-danger-soft text-danger border-danger/20',
  };
  const label =
    status === 'paid'
      ? 'Paid'
      : status === 'failed'
      ? 'Failed'
      : status === 'counter_requested'
      ? 'Cash Payment Requested'
      : 'Pending';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styles[status] || styles.pending}`}>
      {label}
    </span>
  );
}

function OrderCard({ order, onPaymentUpdate, onStatusUpdate, vendorInfo }) {
  const [expanded, setExpanded] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const tableNumber = order.tableId?.tableNumber || order.tableId || '—';
  const isPendingCounter =
    order.orderStatus === 'pending' &&
    ['cash', 'counter'].includes(order.paymentMethod);

  // 1-click digital bill to the guest's WhatsApp (if captured at checkout)
  const whatsappHref = buildWhatsAppUrl(
    order.customerPhone,
    buildReceiptMessage({
      restaurantName: vendorInfo?.restaurantName || 'DineFlow Restaurant',
      order,
      tableNumber,
      googleReviewUrl: vendorInfo?.googleReviewUrl,
      customerName: order.customerName,
    })
  );

  const handleRejectFakeOrder = async () => {
    if (!window.confirm('Reject this order as fake and free the table?')) return;
    try {
      setRejecting(true);
      await api.patch(`/api/vendor/orders/${order._id}/status`, {
        status: 'cancelled',
      });
      onStatusUpdate?.();
    } catch (err) {
      console.error('Failed to reject order:', err);
      alert(err.response?.data?.message || 'Failed to reject order');
    } finally {
      setRejecting(false);
    }
  };

  const handleMarkAsPaid = async () => {
    if (!window.confirm('Confirm cash payment received?')) return;
    try {
      setMarkingPaid(true);
      await api.patch(`/api/vendor/orders/${order._id}/payment-status`, {
        paymentStatus: 'paid',
      });
      onPaymentUpdate?.(order._id, 'paid');
    } catch (err) {
      console.error('Failed to update payment status:', err);
      alert(err.response?.data?.message || 'Failed to update payment status');
    } finally {
      setMarkingPaid(false);
    }
  };

  return (
    <Card className="border-border/50 hover:border-primary/20 transition-colors">
      <CardContent className="p-0">
        {/* Header row */}
        <div
          className="flex items-center justify-between p-4 cursor-pointer select-none"
          onClick={() => setExpanded(!expanded)}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-surface-elevated flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-text-primary truncate">
                  Table {tableNumber}
                </span>
                <StatusBadge status={capitalize(order.orderStatus)} />
                {(order.batchCount || 1) > 1 && (
                  <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">
                    Running tab · {order.batchCount} rounds
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-text-muted flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatTime(order.createdAt)}
                </span>
                <span className="text-xs text-text-muted">
                  {order.items?.length || 0} item{(order.items?.length || 0) !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-sm font-bold text-primary">{formatCurrency(order.totalAmount)}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <PaymentBadge method={order.paymentMethod} />
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>
            {expanded ? (
              <ChevronUp className="w-4 h-4 text-text-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-text-muted" />
            )}
          </div>
        </div>

        {/* Expanded details */}
        {expanded && (
          <div className="px-4 pb-4 border-t border-border/50">
            {/* Items */}
            <div className="mt-3 space-y-2">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm">
                  <span className="text-text-secondary">
                    <span className="font-medium text-text-primary">{item.quantity}×</span>{' '}
                    {item.name}
                    {(order.batchCount || 1) > 1 && (
                      <span className="ml-2 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                        R{item.batchNumber || 1}
                      </span>
                    )}
                  </span>
                  <span className="text-text-primary font-medium">{formatCurrency(item.total)}</span>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-3 pt-3 border-t border-border/50 space-y-1">
              <div className="flex justify-between text-xs text-text-muted">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-text-muted">
                <span>Tax</span>
                <span>{formatCurrency(order.tax)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-text-primary pt-1">
                <span>Total</span>
                <span>{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>

            {/* Customer note */}
            {order.customerNote && (
              <div className="mt-3 p-2.5 rounded-lg bg-surface-elevated border border-border/50 flex items-start gap-2">
                <StickyNote className="w-3.5 h-3.5 text-text-muted mt-0.5 shrink-0" />
                <span className="text-xs text-text-secondary">{order.customerNote}</span>
              </div>
            )}

            {/* Digital bill via WhatsApp */}
            <div className="mt-3 pt-3 border-t border-border/50">
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#25D366] text-white hover:opacity-90 transition-opacity"
                >
                  <MessageCircle className="w-4 h-4" />
                  📲 Send Bill on WhatsApp
                </a>
              ) : (
                <p className="text-center text-[11px] text-text-muted">
                  No WhatsApp number captured for this order.
                </p>
              )}
            </div>

            {/* Reject a prank counter order — frees the table immediately */}
            {isPendingCounter && (
              <div className="mt-3 pt-3 border-t border-border/50 space-y-2">
                <button
                  onClick={handleRejectFakeOrder}
                  disabled={rejecting}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-danger-soft text-danger border border-danger/20 hover:bg-danger/10 transition-colors disabled:opacity-50"
                >
                  {rejecting ? 'Rejecting…' : '❌ Reject Fake Order'}
                </button>
                {order.autoAcceptAt && (
                  <p className="text-center text-[11px] text-text-muted">
                    Auto-accepts in the kitchen shortly if you do nothing · {order.autoAccepted ? 'auto-accepted' : '10s safety window'}
                  </p>
                )}
              </div>
            )}

            {/* Mark as Paid for cash pending (one-click settlement) */}
            {['cash', 'counter'].includes(order.paymentMethod) && ['pending', 'counter_requested'].includes(order.paymentStatus) && (
              <div className="mt-3 pt-3 border-t border-border/50">
                <button
                  onClick={handleMarkAsPaid}
                  disabled={markingPaid}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-success/10 text-success border border-success/20 hover:bg-success/20 transition-colors disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {markingPaid ? 'Updating...' : 'Mark as Paid'}
                </button>
              </div>
            )}

            {/* Order ID for reference */}
            <div className="mt-3 text-[10px] text-text-muted font-mono">
              Order #{order._id?.slice(-8).toUpperCase()}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function capitalize(str) {
  if (!str) return 'Pending';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export default function Orders() {
  const [searchParams] = useSearchParams();
  const globalSearch = searchParams.get('search') || '';

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [vendorInfo, setVendorInfo] = useState(null);

  const fetchOrders = useCallback(async (isManualRefresh = false) => {
    try {
      setError(null);
      if (isManualRefresh) setRefreshing(true);
      const res = await api.get('/api/vendor/orders');

      const orderList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.orders)
        ? res.data.orders
        : [];

      setOrders(orderList);
    } catch (err) {
      console.error('Failed to fetch orders:', err);
      setError(err.response?.data?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Restaurant name + review link for the WhatsApp bill text
  useEffect(() => {
    api
      .get('/api/vendor/info')
      .then((res) => setVendorInfo(res.data))
      .catch(() => {});
  }, []);

  // 4s polling fallback (keeps orders live even without a socket)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => fetchOrders(false), 4000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchOrders]);

  // Listen for socket events and refetch immediately
  useEffect(() => {
    const handleNewOrder = () => fetchOrders();
    const handleStatusUpdate = () => fetchOrders();
    const handlePaymentUpdate = () => fetchOrders();

    window.addEventListener("socket:new-order", handleNewOrder);
    window.addEventListener("socket:order-created", handleNewOrder);
    window.addEventListener("socket:order-updated", handleStatusUpdate);
    window.addEventListener("socket:order-status-updated", handleStatusUpdate);
    window.addEventListener("socket:payment-status-updated", handlePaymentUpdate);
    // Also listen for subscription plan updates
    window.addEventListener("socket:subscription-plan-updated", handlePaymentUpdate);

    return () => {
      window.removeEventListener("socket:new-order", handleNewOrder);
      window.removeEventListener("socket:order-created", handleNewOrder);
      window.removeEventListener("socket:order-updated", handleStatusUpdate);
      window.removeEventListener("socket:order-status-updated", handleStatusUpdate);
      window.removeEventListener("socket:payment-status-updated", handlePaymentUpdate);
      window.removeEventListener("socket:subscription-plan-updated", handlePaymentUpdate);
    };
  }, [fetchOrders]);

  // Pre-filter by search for tab counts
  const searchFilteredOrders = globalSearch.trim()
    ? orders.filter((o) => {
        const q = globalSearch.trim().toLowerCase();
        const tableNum = String(o.tableId?.tableNumber || o.tableId || '').toLowerCase();
        const orderNum = String(o.orderNumber || o._id || '').toLowerCase();
        const itemNames = (o.items || []).map(i => (i.name || '').toLowerCase()).join(' ');
        const note = String(o.customerNote || '').toLowerCase();
        return tableNum.includes(q) || orderNum.includes(q) || itemNames.includes(q) || note.includes(q);
      })
    : orders;

  const filteredOrders = searchFilteredOrders
    .filter((o) => activeTab === 'all' || o.orderStatus === activeTab)
    .filter((o) => paymentFilter === 'all' || o.paymentStatus === paymentFilter);

  const tabCounts = {};
  for (const tab of STATUS_TABS) {
    if (tab.key === 'all') {
      tabCounts[tab.key] = searchFilteredOrders.length;
    } else {
      tabCounts[tab.key] = searchFilteredOrders.filter((o) => o.orderStatus === tab.key).length;
    }
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Orders</h1>
          <p className="text-text-secondary text-sm">
            Real-time orders from QR menu.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              autoRefresh
                ? 'bg-success/10 text-success border-success/20'
                : 'bg-surface-elevated text-text-muted border-border'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? 'bg-success animate-pulse' : 'bg-text-muted'}`} />
            {autoRefresh ? 'Live' : 'Paused'}
          </button>
          <button
            onClick={() => fetchOrders(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-elevated text-text-secondary border border-border hover:bg-surface-higher transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="space-y-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 -mx-1 px-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.key
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'bg-surface-elevated text-text-secondary hover:bg-surface-higher border border-border/50'
              }`}
            >
              {tab.label}
              <span className={`ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                activeTab === tab.key
                  ? 'bg-white/20 text-white'
                  : 'bg-surface text-text-muted'
              }`}>
                {tabCounts[tab.key]}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mr-1">Payment:</span>
          {['all', 'paid', 'pending'].map((pf) => (
            <button
              key={pf}
              onClick={() => setPaymentFilter(pf)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                paymentFilter === pf
                  ? 'bg-primary-soft text-primary border border-primary/20'
                  : 'bg-surface-elevated text-text-muted border border-border/50 hover:text-text-secondary'
              }`}
            >
              {pf === 'all' ? 'All' : pf === 'paid' ? 'Paid' : 'Unpaid'}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft p-4 text-danger text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchOrders} className="text-danger hover:text-danger text-xs font-medium underline">
            Retry
          </button>
        </div>
      )}

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-text-muted">
          <div className="w-10 h-10 rounded-full border-3 border-primary/20 border-t-primary animate-spin mb-4" />
          <p className="text-sm font-medium">Loading orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-text-muted">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-surface-muted">
            <ShoppingBag className="w-8 h-8 opacity-40" />
          </div>
          <p className="text-sm font-medium">
            {globalSearch.trim()
              ? 'No orders match your search'
              : activeTab === 'all' && paymentFilter === 'all' ? 'No orders yet' : `No matching orders`}
          </p>
          <p className="text-xs text-text-muted mt-1">
            {globalSearch.trim()
              ? 'Try a different search term.'
              : activeTab === 'all'
              ? 'Orders from QR menu will appear here.'
              : 'Try selecting a different filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">            {filteredOrders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                vendorInfo={vendorInfo}
                onPaymentUpdate={(orderId, newStatus) => {
                  setOrders((prev) =>
                    prev.map((o) =>
                      o._id === orderId
                        ? {
                            ...o,
                            paymentStatus: newStatus,
                            // Auto-complete cash orders when payment is confirmed
                            ...(newStatus === 'paid' && ['cash', 'counter'].includes(o.paymentMethod)
                              ? { orderStatus: 'completed' }
                              : {}),
                          }
                        : o
                    )
                  );
                }}
                onStatusUpdate={fetchOrders}
              />
            ))}
        </div>
      )}
    </div>
  );
}
