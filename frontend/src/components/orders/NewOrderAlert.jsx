import React, { useEffect, useRef, useState } from "react";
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
import { updateOrderStatus } from "../../api/chefApi";
import api from "../../api/axios";
import { announceAddOn, announceNewOrder } from "../../utils/alerts";

const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Prominent pop-up shown when a QR order (or an add-on round) arrives.
 * `mode="chef"` accepts the order inline; `mode="vendor"` opens the orders list.
 */
export default function NewOrderAlert({ mode = "vendor" }) {
  const navigate = useNavigate();
  const [alert, setAlert] = useState(null);
  const [accepting, setAccepting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const seenRef = useRef(new Set());

  useEffect(() => {
    const show = (data, isAddOn) => {
      if (!data) return;

      const orderId = data.orderId || data._id;
      const key = `${orderId}:${isAddOn ? data.batchNumber || "addon" : "new"}`;
      if (!orderId || seenRef.current.has(key)) return;
      seenRef.current.add(key);

      setAlert({ ...data, isAddOn });

      const tableLabel =
        data.tableNumber || data.table || data.tableId?.tableNumber || "—";
      if (isAddOn) {
        announceAddOn(tableLabel);
      } else {
        announceNewOrder(tableLabel);
      }
    };

    const handleNewOrder = (event) => show(event.detail, false);
    const handleAddOn = (event) => show(event.detail, true);

    window.addEventListener("socket:new-order", handleNewOrder);
    window.addEventListener("socket:order-addon", handleAddOn);

    return () => {
      window.removeEventListener("socket:new-order", handleNewOrder);
      window.removeEventListener("socket:order-addon", handleAddOn);
    };
  }, []);

  // ==============================
  // AUTO-ACCEPT COUNTDOWN (pay at counter)
  // ==============================
  const isCounterOrder =
    !alert?.isAddOn &&
    (alert?.paymentMethod === "counter" || alert?.paymentMethod === "cash");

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
        // The server has accepted it for the kitchen.
        setAlert(null);
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [alert, isCounterOrder]);

  const dismiss = () => setAlert(null);

  const handleReject = async () => {
    if (!alert) return;

    const orderId = alert.orderId || alert._id;

    try {
      setRejecting(true);

      if (mode === "chef") {
        await updateOrderStatus(orderId, "cancelled");
      } else {
        await api.patch(`/api/vendor/orders/${orderId}/status`, {
          status: "cancelled",
        });
      }

      // Kitchen + tables should drop it immediately
      window.dispatchEvent(
        new CustomEvent("socket:order-status-updated", {
          detail: { ...alert, orderStatus: "cancelled" },
        })
      );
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
        await updateOrderStatus(alert.orderId || alert._id, "accepted");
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

  const tableLabel =
    alert?.tableNumber || alert?.table || alert?.tableId?.tableNumber || "—";
  const isPaidOnline =
    alert?.paymentStatus === "paid" || alert?.paymentMethod === "online";
  const paymentLabel = isPaidOnline ? "Paid Online" : "Pay at Counter";

  const isAddOn = !!alert?.isAddOn;
  const displayItems = isAddOn
    ? alert?.newItems || []
    : alert?.items || [];
  const roundTotal = displayItems.reduce(
    (sum, item) => sum + (item.total ?? item.price * item.quantity ?? 0),
    0
  );

  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="fixed bottom-5 right-4 z-[70] w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl border border-primary/20 bg-surface shadow-[0_24px_60px_-20px_rgba(17,24,39,0.35)]"
          role="alertdialog"
          aria-label={isAddOn ? "Additional items ordered" : "New order received"}
        >
          <div className="flex items-center gap-2.5 bg-primary px-4 py-3 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
              {isAddOn ? (
                <PlusCircle className="h-4 w-4" />
              ) : (
                <BellRing className="h-4 w-4 animate-pulse" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold leading-tight">
                {isAddOn ? "Additional items ordered" : "New order received"}
              </p>
              <p className="text-[11px] text-white/70">
                Table {tableLabel}
                {isAddOn ? ` · round ${alert.batchNumber || 2}` : " · just now"}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss order alert"
              className="rounded-lg p-1 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 px-4 py-4">
            <div className="flex items-center justify-between rounded-xl bg-primary-soft px-3 py-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary/70">
                  Table
                </p>
                <p className="text-xl font-black leading-none text-primary">
                  {tableLabel}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary/70">
                  {isAddOn ? "Bill total" : "Total"}
                </p>
                <p className="text-xl font-black leading-none text-text-primary">
                  {formatCurrency(alert.totalAmount ?? alert.total)}
                </p>
              </div>
            </div>

            {isAddOn && (
              <div className="rounded-lg border border-primary/15 bg-primary-soft/60 px-3 py-2 text-[12px] font-semibold text-primary">
                New this round: {formatCurrency(roundTotal)} · Round{" "}
                {alert.batchNumber || 2}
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

            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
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
                {displayItems.reduce(
                  (sum, item) => sum + (item.quantity || 0),
                  0
                )}{" "}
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
              {accepting ? "Accepting…" : isAddOn ? "Open Running Order" : "View / Accept Order"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
