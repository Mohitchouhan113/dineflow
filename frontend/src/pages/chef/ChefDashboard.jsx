import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ChefHat, Check, ArrowRight, User, Zap } from 'lucide-react';
import { getChefOrders, updateOrderStatus, getChefMenu, updateChefMenuAvailability } from '../../api/chefApi';
import NewOrderAlert from '../../components/orders/NewOrderAlert';
import SoundAlertsToggle from '../../components/ui/SoundAlertsToggle';

// A local status change wins over background polling for this long.
const IN_FLIGHT_WINDOW_MS = 3000;
const QUICK_PREP_MAX_MINUTES = 5;

const getMaxItemPrep = (order) => {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (items.length === 0) return Number(order?.estimatedPrepMinutes) || 10;

  return Math.max(
    ...items.map((item) => Number(item.prepTimeMinutes) || 10)
  );
};

const getEstimate = (order) =>
  Number(order?.estimatedPrepMinutes) || getMaxItemPrep(order) || 10;

const isQuickPrepOrder = (order) =>
  getMaxItemPrep(order) <= QUICK_PREP_MAX_MINUTES;

const getElapsedMinutes = (createdAt, now = Date.now()) => {
  if (!createdAt) return 0;
  const diff = now - new Date(createdAt).getTime();
  return Number.isFinite(diff) ? Math.max(0, Math.floor(diff / 60000)) : 0;
};

// green → amber (approaching) → red (over the quoted prep time)
const getSlaTone = (order, now) => {
  const neutral = {
    badge: 'bg-background text-text-secondary border-border',
    accent: '',
  };

  // Food is already out of the kitchen — no SLA pressure on ready tickets.
  if (order.orderStatus === 'ready') return neutral;

  const elapsed = getElapsedMinutes(order.createdAt, now);
  const estimate = getEstimate(order);

  if (elapsed >= estimate) {
    return {
      badge: 'bg-danger-soft text-danger border-danger/30',
      accent: 'ring-2 ring-danger/40',
    };
  }

  if (elapsed >= Math.max(1, Math.floor(estimate * 0.7))) {
    return {
      badge: 'bg-warning-soft text-warning border-warning/30',
      accent: 'ring-2 ring-warning/30',
    };
  }

  return neutral;
};

export default function ChefDashboard() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [busyIds, setBusyIds] = useState({});
  const [menuItems, setMenuItems] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuBusy, setMenuBusy] = useState({});
  const [prioritizeQuick, setPrioritizeQuick] = useState(() => {
    try {
      return localStorage.getItem('df-kds-prioritize-quick') === '1';
    } catch {
      return false;
    }
  });

  // Load the dish list for the sold-out toggles
  useEffect(() => {
    let cancelled = false;
    getChefMenu()
      .then((res) => {
        if (!cancelled) setMenuItems(res.data?.menuItems || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchingRef = React.useRef(false);
  // orderId -> { status, until } — survives renders without triggering them
  const inFlightUpdates = React.useRef(new Map());

  const applyInFlightStatuses = React.useCallback((list) => {
    const map = inFlightUpdates.current;
    const ts = Date.now();

    for (const [id, entry] of map) {
      if (entry.until <= ts) map.delete(id);
    }

    if (map.size === 0) return list;

    return list.map((order) => {
      const entry = map.get(String(order._id));
      if (!entry) return order;
      if (order.orderStatus === entry.status) return order;

      // Background poll is stale — keep the status the chef just set.
      return { ...order, orderStatus: entry.status };
    });
  }, []);

  const fetchOrders = React.useCallback(async (showError = true) => {
    // Prevent overlapping fetch chains (critical during cold-start retries)
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      if (showError) setError(null);
      const res = await getChefOrders();
      const orderList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.orders)
        ? res.data.orders
        : [];
      setOrders(applyInFlightStatuses(orderList));
      setError(null); // Clear any previous error on success
    } catch (err) {
      console.error('[ChefDashboard] Fetch error:', err?.response?.status, err?.response?.data || err.message);
      if (!err.response) {
        setError('Server is starting up. Please wait a moment...');
      } else if (err.response.status === 401) {
        setError('Session expired. Please log in again.');
      } else if (err.response.status === 403) {
        setError('Access denied. Chef account required.');
      } else {
        setError(`Server error (${err.response.status}). Please try again.`);
      }
    } finally {
      fetchingRef.current = false;
      setIsLoading(false);
    }
  }, [applyInFlightStatuses]);

  useEffect(() => {
    fetchOrders();
    // 4s polling fallback keeps the kitchen board live
    const interval = setInterval(() => fetchOrders(false), 4000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Live elapsed timers on every ticket
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('df-kds-prioritize-quick', prioritizeQuick ? '1' : '0');
    } catch {
      /* storage unavailable — the toggle still works for this session */
    }
  }, [prioritizeQuick]);

  // Listen for socket events and refetch immediately
  useEffect(() => {
    const handleNewOrder = (e) => {
      fetchOrders();
      const data = e.detail;
      if (data) {
        const msg = `New order from Table ${data.table}`;
        setToast(msg);
        setTimeout(() => setToast(null), 5000);
      }
    };
    const handleStatusUpdate = () => fetchOrders();

    window.addEventListener("socket:new-order", handleNewOrder);
    window.addEventListener("socket:order-created", handleNewOrder);
    window.addEventListener("socket:order-updated", handleStatusUpdate);
    window.addEventListener("socket:order-status-updated", handleStatusUpdate);

    return () => {
      window.removeEventListener("socket:new-order", handleNewOrder);
      window.removeEventListener("socket:order-created", handleNewOrder);
      window.removeEventListener("socket:order-updated", handleStatusUpdate);
      window.removeEventListener("socket:order-status-updated", handleStatusUpdate);
    };
  }, [fetchOrders]);

  const handleStatusUpdate = async (id, newStatus) => {
    const key = String(id);

    // Optimistic: paint the new status immediately and remember it for 3s so a
    // poll that started before the PATCH cannot bounce the card back.
    inFlightUpdates.current.set(key, {
      status: newStatus,
      until: Date.now() + IN_FLIGHT_WINDOW_MS,
    });
    setOrders((prev) =>
      prev.map((o) => (String(o._id) === key ? { ...o, orderStatus: newStatus } : o))
    );
    setBusyIds((prev) => ({ ...prev, [key]: true }));

    try {
      const res = await updateOrderStatus(id, newStatus);
      const saved = res?.data?.order;

      if (saved?.orderStatus) {
        inFlightUpdates.current.set(key, {
          status: saved.orderStatus,
          until: Date.now() + IN_FLIGHT_WINDOW_MS,
        });
        setOrders((prev) =>
          prev.map((o) =>
            String(o._id) === key ? { ...o, orderStatus: saved.orderStatus } : o
          )
        );
      }
    } catch (err) {
      console.error(err);
      // Rollback on failure — the server never accepted the change
      inFlightUpdates.current.delete(key);
      fetchOrders();
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const getActionInfo = (status) => {
    switch(status) {
      case 'pending': return { label: 'Accept Order', nextStatus: 'accepted', color: 'bg-primary hover:bg-primary-hover text-white' };
      case 'accepted': return { label: 'Start Preparing', nextStatus: 'preparing', color: 'bg-info hover:bg-[#1D4ED8] text-white' };
      case 'preparing': return { label: 'Mark Ready', nextStatus: 'ready', color: 'bg-warning hover:bg-[#B45309] text-white' };
      case 'ready': return { label: 'Complete Order', nextStatus: 'completed', color: 'bg-success hover:bg-[#047857] text-white' };
      default: return null;
    }
  };

  const columns = [
    { id: 'pending', title: 'New Orders', bgColor: 'bg-surface/50 border-primary/20' },
    { id: 'accepted', title: 'Accepted', bgColor: 'bg-surface/50 border-info/25' },
    { id: 'preparing', title: 'Preparing', bgColor: 'bg-surface/50 border-warning/25' },
    { id: 'ready', title: 'Ready', bgColor: 'bg-surface/50 border-success/20' }
  ];

  // FIFO by default; the quick-prep toggle floats short tickets to the top
  // while keeping each group first-in-first-out.
  const sortColumn = (list) =>
    [...list].sort((a, b) => {
      if (prioritizeQuick) {
        const qa = isQuickPrepOrder(a) ? 0 : 1;
        const qb = isQuickPrepOrder(b) ? 0 : 1;
        if (qa !== qb) return qa - qb;
      }

      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  if (isLoading && orders.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <ChefHat className="w-12 h-12 text-primary animate-pulse mb-4" />
        <p className="text-text-secondary font-medium">Loading Kitchen Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-hidden">
      <NewOrderAlert mode="chef" />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/30"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-6">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary tracking-tight">DineFlow Kitchen</h1>
                          <div className="flex items-center gap-1.5 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
              <span className="text-success uppercase tracking-wider">Kitchen Online</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <SoundAlertsToggle />

          <div className="text-right hidden sm:block">
            <div className="text-sm font-semibold text-text-primary">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
            <div className="text-xs text-text-secondary">{new Date().toLocaleDateString()}</div>
          </div>
          <div className="w-px h-8 bg-border/50 hidden sm:block"></div>
          <div className="flex items-center gap-3">
            <div className="text-sm font-medium text-text-secondary hidden sm:block">Chef Dashboard</div>
            <div className="w-9 h-9 rounded-full bg-surface flex items-center justify-center border border-border">
              <User className="w-4 h-4 text-text-muted" />
            </div>
          </div>
        </div>
      </header>

      {/* Main Board */}
      <main className="flex-1 overflow-x-auto p-6 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-surface via-background to-background">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-danger-soft border border-danger/20 flex items-center justify-between">
            <span className="text-danger text-sm font-medium">{error}</span>
            <button onClick={() => { setIsLoading(true); setError(null); fetchOrders(); }} className="text-xs bg-danger/15 text-danger px-3 py-1.5 rounded-lg hover:bg-danger/20 transition-colors">Retry</button>
          </div>
        )}

        {/* Kitchen menu — 1-tap Sold Out */}
        <div className="mb-5 rounded-xl border border-border bg-surface">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-text-primary">
              <ChefHat className="h-4 w-4 text-primary" />
              Kitchen Menu — instant Sold Out
            </span>
            <span className="text-xs font-semibold text-text-secondary">
              {menuItems.filter((item) => item.isAvailable === false).length} sold out ·{' '}
              {menuOpen ? 'Hide' : 'Show'}
            </span>
          </button>

          {menuOpen && (
            <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto border-t border-border/50 p-3 sm:grid-cols-2 xl:grid-cols-3">
              {menuItems.length === 0 ? (
                <p className="col-span-full py-4 text-center text-xs text-text-muted">
                  No dishes found for this kitchen.
                </p>
              ) : (
                menuItems.map((item) => (
                  <div
                    key={item._id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                      item.isAvailable === false
                        ? 'border-danger/20 bg-danger-soft/40'
                        : 'border-border/50 bg-surface-elevated'
                    }`}
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-text-primary">
                      {item.name}
                      <span className="ml-1 font-normal text-text-muted">₹{item.price}</span>
                    </span>
                    <button
                      type="button"
                      disabled={!!menuBusy[item._id]}
                      onClick={async () => {
                        const next = item.isAvailable === false;
                        setMenuBusy((prev) => ({ ...prev, [item._id]: true }));
                        try {
                          await updateChefMenuAvailability(item._id, next);
                          setMenuItems((prev) =>
                            prev.map((m) =>
                              m._id === item._id ? { ...m, isAvailable: next } : m
                            )
                          );
                        } catch (err) {
                          setToast({
                            type: 'error',
                            message: err.response?.data?.message || 'Could not update the dish',
                          });
                          setTimeout(() => setToast(null), 4000);
                        } finally {
                          setMenuBusy((prev) => ({ ...prev, [item._id]: false }));
                        }
                      }}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition-colors disabled:opacity-60 ${
                        item.isAvailable === false
                          ? 'bg-danger text-white'
                          : 'bg-success-soft text-success hover:bg-[#D9F7EC]'
                      }`}
                    >
                      {item.isAvailable === false ? 'Sold Out' : 'In Stock'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Smart queue controls */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
            <Clock className="h-4 w-4 text-text-muted" />
            Oldest orders first (FIFO)
            <span className="text-text-muted">•</span>
            <span className="inline-flex items-center gap-1 text-warning">
              amber = approaching SLA
            </span>
            <span className="text-text-muted">•</span>
            <span className="inline-flex items-center gap-1 text-danger">
              red = over prep time
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPrioritizeQuick((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
              prioritizeQuick
                ? 'border-primary bg-primary text-white shadow-sm'
                : 'border-border bg-surface-elevated text-text-secondary hover:border-primary/40 hover:text-text-primary'
            }`}
            aria-pressed={prioritizeQuick}
          >
            <Zap className="h-3.5 w-3.5" />
            Prioritize Quick Orders
            <span
              className={`ml-1 h-4 w-7 rounded-full p-0.5 transition-colors ${
                prioritizeQuick ? 'bg-white/30' : 'bg-surface-muted'
              }`}
            >
              <span
                className={`block h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                  prioritizeQuick ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        <div className="flex gap-6 h-full min-w-max">
          {columns.map(col => {
            const colOrders = sortColumn(orders.filter(o => o.orderStatus === col.id));
            return (
              <div key={col.id} className={`w-80 flex flex-col rounded-2xl border ${col.bgColor} shadow-xl overflow-hidden`}>
                <div className="px-5 py-4 border-b border-border/50 bg-surface-muted backdrop-blur flex justify-between items-center sticky top-0 z-10">
                  <h2 className="font-bold text-text-primary text-lg capitalize">{col.title}</h2>
                  <span className="bg-background text-text-secondary text-xs font-bold px-2.5 py-1 rounded-full border border-border">
                    {colOrders.length}
                  </span>
                </div>

                <div className="flex-1 p-4 overflow-y-auto custom-scrollbar space-y-4">
                  <AnimatePresence mode="popLayout">
                    {colOrders.length === 0 ? (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="h-32 flex items-center justify-center text-text-muted text-sm border-2 border-dashed border-border/50 rounded-xl"
                      >
                        No orders
                      </motion.div>
                    ) : (
                      colOrders.map(order => {
                        const action = getActionInfo(order.orderStatus);
                        const orderKey = String(order._id);
                        const isBusy = !!busyIds[orderKey];
                        const elapsed = getElapsedMinutes(order.createdAt, now);
                        const estimate = getEstimate(order);
                        const sla = getSlaTone(order, now);
                        const quick = isQuickPrepOrder(order);

                        return (
                          <motion.div
                            layout
                            key={order._id}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 350, damping: 25 }}
                            className={`bg-surface-elevated border border-border hover:border-primary/30 transition-colors rounded-xl p-4 shadow-lg relative group ${sla.accent}`}
                          >
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <span className="text-sm font-bold text-primary">#ORD-{order._id.slice(-4).toUpperCase()}</span>
                                <div className="text-lg font-black text-text-primary mt-0.5">
                                  {order.tableId?.tableNumber ? `Table ${order.tableId.tableNumber}` : 'Takeaway'}
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1.5">
                                <div className={`flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded-lg border ${sla.badge}`}>
                                  <Clock className="w-3.5 h-3.5" />
                                  {elapsed}m / {estimate}m est.
                                </div>
                                {quick && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-warning-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warning border border-warning/30">
                                    <Zap className="w-3 h-3" /> Quick Prep
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="space-y-2 mb-4 bg-surface/90 rounded-lg p-3 border border-border/50">
                              {order.items.map((item, i) => (
                                <div key={i} className="flex justify-between items-start text-sm">
                                  <div className="flex gap-2 font-medium text-text-primary">
                                    <span className="text-primary font-bold">{item.quantity}×</span>
                                    {item.name || 'Unknown Item'}
                                  </div>
                                  <span className="shrink-0 text-[10px] font-semibold text-text-muted">
                                    {Number(item.prepTimeMinutes) || 10}m
                                  </span>
                                </div>
                              ))}
                            </div>

                            {order.customerNote && (
                              <div className="mb-4 text-xs bg-warning-soft border border-warning/25 text-warning dark:text-warning p-2.5 rounded-lg font-medium italic">
                                "{order.customerNote}"
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-4">
                              <div className="text-xs text-text-muted font-medium">
                                {order.paymentMethod === 'online' ? 'Online • Paid' : 'Counter'}
                              </div>
                              {action && (
                                <button
                                  onClick={() => handleStatusUpdate(order._id, action.nextStatus)}
                                  disabled={isBusy}
                                  className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all active:scale-95 disabled:opacity-70 disabled:cursor-wait ${action.color}`}
                                >
                                  {isBusy ? 'Saving…' : action.label}
                                  {action.nextStatus === 'completed' ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                                </button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
