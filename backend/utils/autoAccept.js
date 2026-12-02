import Order from "../models/Order.js";
import Table from "../models/Table.js";
import { emitOrderUpdated } from "./orderEvents.js";

export const AUTO_ACCEPT_MS = 10000;

const timers = new Map();

const isCounterOrder = (order) =>
  order.paymentMethod === "counter" || order.paymentMethod === "cash";

const acceptIfStillPending = async (io, orderId) => {
  const order = await Order.findById(orderId);
  if (!order) return;
  if (order.orderStatus !== "pending") return;
  if (!isCounterOrder(order)) return;
  if (!order.autoAcceptAt) return;

  order.orderStatus = "accepted";
  order.autoAccepted = true;
  await order.save();

  const table = await Table.findById(order.tableId);

  try {
    if (io) emitOrderUpdated(io, { order, table });
  } catch (error) {
    console.error("Auto-accept emit error:", error);
  }
};

/**
 * Give the kitchen a short window to reject a prank order, then accept it
 * automatically so staff never has to tap "Accept" on real orders.
 */
export const scheduleAutoAccept = (io, order, delayMs = AUTO_ACCEPT_MS) => {
  if (!order?._id) return;

  const key = String(order._id);
  if (timers.has(key)) return;

  const timer = setTimeout(async () => {
    timers.delete(key);
    try {
      await acceptIfStillPending(io, order._id);
    } catch (error) {
      console.error("Auto-accept error:", error);
    }
  }, delayMs + 250);

  if (typeof timer.unref === "function") timer.unref();

  timers.set(key, timer);
};

/**
 * Promote any overdue pay-at-counter order after a server restart. The
 * timers above live in memory, so this keeps the promise of 10s acceptance.
 */
export const sweepAutoAcceptOrders = async (io, vendorId) => {
  const query = {
    orderStatus: "pending",
    autoAcceptAt: { $ne: null, $lte: new Date() },
    paymentMethod: { $in: ["counter", "cash"] },
  };
  if (vendorId) query.vendorId = vendorId;

  const overdue = await Order.find(query).limit(50);
  if (overdue.length === 0) return;

  for (const order of overdue) {
    try {
      await acceptIfStillPending(io, order._id);
      const fresh = await Order.findById(order._id);
      if (fresh && io) {
        const table = await Table.findById(fresh.tableId);
        emitOrderUpdated(io, { order: fresh, table });
      }
    } catch (error) {
      console.error("Auto-accept sweep error:", error);
    }
  }
};
