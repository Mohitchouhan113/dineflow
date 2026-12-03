import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BellRing,
  CreditCard,
  Banknote,
  Utensils,
  X,
  ArrowRight,
  PlusCircle,
} from "lucide-react";
import { updateOrderStatus, getChefOrders } from "../../api/chefApi";
import api from "../../api/axios";
import { announceAddOn, announceNewOrder } from "../../utils/alerts";

const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const orderIdOf = (order) =>
  String(order?.orderId || order?._id || order?.id || "");

const batchOf = (order) =>
  Number(order?.batchCount || order?.batchNumber || 1) || 1;

const tableOf = (order) =>
  order?.tableNumber || order?.table || order?.tableId?.tableNumber || "—";

const isOpenOrder = (order) => {
  const status = String(order?.orderStatus || order?.status || "pending").toLowerCase();
  return !["completed", "cancelled"].includes(status);
};

/**
 * Centered pop-up shown whenever a QR order (or an add-on round) arrives.
 *
 * It is mounted once per layout so every tab alerts. New orders are detected
 * from the socket, the `order:updated` broadcast and a 3-second polling
 * fallback, so a blocked websocket never hides an order. Each order id is
 * remembered with the highest round it has shown, which keeps socket + poll
 * duplicates from opening the same alert twice.
 *
 * `mode="chef"` accepts the order inline; `mode="vendor"` opens the orders list.
 */
export default function NewOrderAlert({ mode = "vendor" }) {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [accepting, setAccepting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);

  // orderId -> highest batchCount already surfaced
  const seenRef = useRef(new Map());

  const enqueue = useCallback((order, isAddOn) => {
    const id = orderIdOf(order);
    if (!id) return;
    const batch = batchOf(order);

    setQueue((prev) => {
      if (prev.some((item) => item.uid === `${id}:${batch}`)) return prev;
      return [...prev, { ...order, uid: `${id}:${batch}`, isAddOn, batch }];
    });

    const label = tableOf(order);
    if (isAddOn) announceAddOn(label);
    else announceNewOrder(label);
  }, []);

  /**
   * Single funnel for socket events and polling. `silent` is used for the
   * first poll so orders that already existed stay quiet.
   */
  const consider = useCallback(
    (order, silent = false) => {
      if (!order || !isOpenOrder(order)) return;

      const id = orderIdOf(order);
      if (!id) return;

      const batch = batchOf(order);
      const seen = seenRef.current;
      const previous = seen.get(id);

      if (previous === undefined) {
        seen.set(id, batch);
        if (silent) return;
        enqueue(order, batch > 1);
        return;
      }

      if (batch > previous) {
        seen.set(id, batch);
        if (!silent) enqueue(order, true);
      }
    },
    [enqueue]
  );

  // ---- Socket events (all tabs) -------------------------------------------
  useEffect(() => {
    const handleOrder = (event) => consider(event.detail, false);

    const events = [
      "socket:new-order",
      "socket:order-created",
      "socket:order-addon",
      "socket:order-updated",
    ];

    events.forEach((name) => window.addEventListener(name, handleOrder));
    return () => {
      events.forEach((name) => window.removeEventListener(name, handleOrder));
    };
  }, [consider]);

  // ---- 3-second polling fallback ------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let firstLoad = true;
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const res =
          mode === "chef"
            ? await getChefOrders()
            : await api.get("/api/vendor/orders", { timeout: 8000 });

        if (cancelled) return;

        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.orders)
          ? res.data.orders
          : [];

        list.forEach((order) => consider(order, firstLoad));
        firstLoad = false;
      } catch (error) {
        // Offline or cold server — the next tick retries.
        firstLoad = false;
      } finally {
        inFlight = false;
      }
    };

    poll();
    const interval = setInterval(poll, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mode, consider]);

  const alert = queue[0] || null;

  // ---- 10s auto-accept countdown for pay-at-counter orders ----------------
  const isCounterOrder =
    !!alert &&
    !alert.isAddOn &&
    ["counter", "cash"].includes(
      String(alert.paymentMethod || "").toLowerCase()
    );

  useEffect(() => {
    if (!alert || !isCounterOrder || !alert.autoAcceptAt) {
      setSecondsLeft(null);
      return undefined;
    }

    const target = new Date(alert.autoAcceptAt).getTime();
    if (Number.isNaN(target)) {
      setSecondsLeft(null);
      return undefined;
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        // The server already pushed it to the kitchen; drop the card.
        setQueue((prev) => prev.filter((item) => item.uid !== alert.uid));
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [alert, isCounterOrder]);

  const dismiss = () => setQueue((prev) => prev.slice(1));

  const handleReject = async () => {
    if (!alert) return;
    const id = orderIdOf(alert);

    try {
      setRejecting(true);

      if (mode === "chef") {
        await updateOrderStatus(id, "cancelled");
      } else {
        await api.patch(`/api/vendor/orders/${id}/status`, {
          status: "cancelled",
        });
      }

      window.dispatchEvent(
        new CustomEvent("socket:order-status-updated", {
          detail: { ...alert, orderStatus: "cancelled" },
        })
      );
      // Do not re-alert this order from the next poll.
      seenRef.current.set(id, 9999);
    } catch (error) {
      console.error("Failed to reject order:", error);
      window.alert(
        error.response?.data?.message || "Could not reject this order"
      );
    } finally {
      setRejecting(false);
      dismiss();
    }
  };

  const handleAccept = async () => {
    if (!alert) return;

    if (mode === "chef") {
      try {
        setAccepting(true);
        await updateOrderStatus(orderIdOf(alert), "accepted");
        window.dispatchEvent(
          new CustomEvent("socket:order-status-updated", { detail: alert })
        );
      } catch (error) {
        console.error("Failed to accept order:", error);
      } finally {
        setAccepting(false);
      }
    } else {
      navigate("/vendor/orders");
    }

    dismiss();
  };

  const tableLabel = tableOf(alert);
  const isPaidOnline =
    alert?.paymentStatus === "paid" || alert?.paymentMethod === "online";
  const paymentLabel = isPaidOnline ? "Paid Online" : "Pay at Counter";

  const isAddOn = !!alert?.isAddOn;
  const displayItems = isAddOn ? alert?.newItems || [] : alert?.items || [];
  const roundTotal = displayItems.reduce(
    (sum, item) => sum + (item.total ?? item.price * item.quantity ?? 0),
    0
  );

  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key="new-order-alert"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="alertdialog"
          aria-modal="true"
          aria-label={isAddOn ? "Additional items ordered" : "New order received"}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-surface shadow-[0_24px_70px_-20px_rgba(17,24,39,0.45)]"
          >
            <div className="flex items-center gap-2.5 bg-primary px-5 py-4 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                {isAddOn ? (
                  <PlusCircle className="h-5 w-5" />
                ) : (
                  <BellRing className="h-5 w-5 animate-pulse" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-tight">
                  {isAddOn ? "Additional items ordered" : "New order received"}
                </p>
                <p className="text-[11.5px] text-white/70">
                  Table {tableLabel}
                  {isAddOn ? ` · round ${alert.batch}` : " · just now"}
                  {queue.length > 1 ? ` · ${queue.length - 1} more waiting` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss order alert"
                className="rounded-lg p-1 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-5">
              <div className="flex items-center justify-between rounded-xl bg-primary-soft px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-primary/70">
                    Table
                  </p>
                  <p className="text-2xl font-black leading-none text-primary">
                    {tableLabel}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-primary/70">
                    {isAddOn ? "Bill total" : "Total"}
                  </p>
                  <p className="text-2xl font-black leading-none text-text-primary">
                    {formatCurrency(alert.totalAmount ?? alert.total)}
                  </p>
                </div>
              </div>

              {isAddOn && (
                <div className="rounded-lg border border-primary/15 bg-primary-soft/60 px-3 py-2 text-[12px] font-semibold text-primary">
                  New this round: {formatCurrency(roundTotal)} · Round {alert.batch}
                </div>
              )}

              {isCounterOrder && secondsLeft !== null && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                  <div className="flex items-center justify-between text-[12px] font-bold text-amber-800">
                    <span>Auto-accepting for the kitchen</span>
                    <span>{secondsLeft}s</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-amber-200/70">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-[width] duration-500 ease-linear"
                      style={{ width: `${Math.min(100, (secondsLeft / 10) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-amber-700">
                    Do nothing and it reaches the kitchen automatically.
                  </p>
                </div>
              )}

              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {displayItems.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className="flex items-center justify-between gap-3 text-[13px]"
                  >
                    <span className="min-w-0 truncate text-text-secondary">
                      <span className="font-bold text-text-primary">
                        {item.quantity}×
                      </span>{" "}
                      {item.name}
                    </span>
                    <span className="shrink-0 font-medium text-text-primary">
                      {formatCurrency(item.total ?? item.price * item.quantity)}
                    </span>
                  </div>
                ))}
                {displayItems.length === 0 && (
                  <p className="text-[12.5px] text-text-muted">
                    No item details were included.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                    isPaidOnline
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {isPaidOnline ? (
                    <CreditCard className="h-3 w-3" />
                  ) : (
                    <Banknote className="h-3 w-3" />
                  )}
                  {paymentLabel}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
                  <Utensils className="h-3 w-3" />
                  {displayItems.reduce((sum, item) => sum + (item.quantity || 0), 0)}{" "}
                  items
                </span>
              </div>

              {isCounterOrder && (
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={rejecting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/25 bg-danger-soft px-4 py-2.5 text-[13px] font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
                >
                  {rejecting ? "Rejecting…" : "❌ Reject Fake Order"}
                </button>
              )}

              <button
                type="button"
                onClick={handleAccept}
                disabled={accepting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {accepting
                  ? "Accepting…"
                  : isAddOn
                  ? "Open Running Order"
                  : "View / Accept Order"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
