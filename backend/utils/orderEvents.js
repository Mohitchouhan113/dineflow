import { emitTableUpdate } from "./tableOccupancy.js";

/**
 * Room naming:
 *  - store:<vendorId>  vendor dashboard + chef screen
 *  - order:<orderId>   customer order status page
 * Legacy `vendor:<id>` rooms are kept in sync by server.js and emissions.
 */
export const storeRoom = (vendorId) => `store:${String(vendorId)}`;
export const legacyStoreRoom = (vendorId) => `vendor:${String(vendorId)}`;
export const orderRoom = (orderId) => `order:${String(orderId)}`;

export const orderNumber = (order) =>
  `ORD-${String(order._id).slice(-4).toUpperCase()}`;

/** Shape sent to vendor screens and the customer phone. */
export const serializeOrder = (order, table) => {
  const tableDoc = table && table.tableNumber ? table : null;

  return {
    type: "order",
    _id: String(order._id),
    orderId: String(order._id),
    orderNumber: orderNumber(order),
    vendorId: String(order.vendorId?._id || order.vendorId),
    tableId: String(
      order.tableId?._id || order.tableId || tableDoc?._id || ""
    ),
    tableNumber:
      tableDoc?.tableNumber ||
      order.tableId?.tableNumber ||
      order.tableNumber ||
      null,
    orderStatus: order.orderStatus,
    status: order.orderStatus,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    totalAmount: order.totalAmount,
    amountPaid: order.amountPaid || 0,
    amountDue: Math.max(
      0,
      Math.round((order.totalAmount - (order.amountPaid || 0)) * 100) / 100
    ),
    batchCount: order.batchCount || 1,
    estimatedPrepMinutes: order.estimatedPrepMinutes || 10,
    subtotal: order.subtotal,
    tax: order.tax,
    items: (order.items || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      total: item.total,
      batchNumber: item.batchNumber || 1,
      prepTimeMinutes: item.prepTimeMinutes || 10,
    })),
    customerNote: order.customerNote || "",
    autoAcceptAt: order.autoAcceptAt || null,
    autoAccepted: !!order.autoAccepted,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};

const emitToStore = (io, vendorId, event, payload) => {
  io.to(storeRoom(vendorId)).emit(event, payload);
  io.to(legacyStoreRoom(vendorId)).emit(event, payload);
};

/**
 * New order placed from the QR menu.
 * Emits `order:created` to the store, plus the legacy `new-order` event, and
 * seeds the customer's order room.
 */
export const emitOrderCreated = (io, { order, table }) => {
  if (!io || !order) return;

  const vendorId = String(order.vendorId?._id || order.vendorId);
  const payload = serializeOrder(order, table);

  emitToStore(io, vendorId, "order:created", payload);
  emitToStore(io, vendorId, "new-order", payload);
  io.to(orderRoom(order._id)).emit("order:updated", payload);

  emitTableUpdate(io, vendorId, table);
};

/**
 * Order status / payment change: notify the store AND that order's customer.
 */
export const emitOrderAddon = (io, { order, table, batchNumber, newItems }) => {
  if (!io || !order) return;

  const payload = {
    ...serializeOrder(order, table),
    isAddOn: true,
    batchNumber,
    newItems: (newItems || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      total: item.total,
      batchNumber: item.batchNumber || batchNumber,
      prepTimeMinutes: item.prepTimeMinutes || 10,
    })),
  };

  emitToStore(io, payload.vendorId, "order:addon", payload);
  io.to(orderRoom(order._id)).emit("order:addon", payload);

  emitOrderUpdated(io, { order, table });
};

export const emitOrderUpdated = (io, { order, table }) => {
  if (!io || !order) return;

  const vendorId = String(order.vendorId?._id || order.vendorId);
  const payload = serializeOrder(order, table);

  emitToStore(io, vendorId, "order:updated", payload);
  emitToStore(io, vendorId, "order-status-updated", payload);

  io.to(orderRoom(order._id)).emit("order:updated", payload);
  io.to(orderRoom(order._id)).emit("order-status-updated", payload);

  emitTableUpdate(io, vendorId, table);

  // The customer's status page also receives the table state change.
  if (table) {
    io.to(orderRoom(order._id)).emit("table:updated", {
      type: "table:updated",
      vendorId,
      table: {
        _id: table._id,
        tableNumber: table.tableNumber,
        status: table.status,
        occupiedSince: table.occupiedSince,
        currentOrderId: table.currentOrderId,
      },
      updatedAt: new Date().toISOString(),
    });
  }
};
