import Order from "../models/Order.js";
import Table from "../models/Table.js";

// An order blocks a table from being freed while it is still being served or
// still owes money (counter / pay-later orders).
export const ACTIVE_ORDER_STATUSES = ["pending", "accepted", "preparing", "ready"];

const blockingOrderFilter = (tableId) => ({
  tableId,
  orderStatus: { $ne: "cancelled" },
  $or: [
    { orderStatus: { $in: ACTIVE_ORDER_STATUSES } },
    { paymentStatus: { $ne: "paid" } },
  ],
});

export const emitTableUpdate = (io, vendorId, table) => {
  if (!io || !table) return;

  const payload = {
    type: "table:updated",
    vendorId: String(vendorId),
    table: {
      _id: table._id,
      tableNumber: table.tableNumber,
      status: table.status,
      occupiedSince: table.occupiedSince,
      currentOrderId: table.currentOrderId,
    },
    updatedAt: new Date().toISOString(),
  };

  // Both the current `store:` room and the legacy `vendor:` room listen.
  for (const room of [`store:${String(vendorId)}`, `vendor:${String(vendorId)}`]) {
    io.to(room).emit("table:updated", payload);
    io.to(room).emit("table-updated", payload);
  }
};

/** Mark a table occupied, keeping the original seating time for later orders. */
export const markTableOccupied = async (tableId, orderId) => {
  const table = await Table.findById(tableId);
  if (!table) return null;

  table.status = "occupied";
  if (!table.occupiedSince) table.occupiedSince = new Date();
  if (orderId) {
    table.currentOrderId = orderId;
    table.activeSessionId = orderId;
  }
  await table.save();

  return table;
};

/**
 * Recompute a table's occupancy from its orders:
 * occupied while any order is in progress or unpaid, available otherwise.
 */
export const syncTableStatus = async (tableId) => {
  const table = await Table.findById(tableId);
  if (!table) return null;

  const blocking = await Order.findOne(blockingOrderFilter(tableId)).sort({
    createdAt: -1,
  });

  if (blocking) {
    table.status = "occupied";
    if (!table.occupiedSince) table.occupiedSince = new Date();
    table.currentOrderId = blocking._id;
    table.activeSessionId = blocking._id;
  } else {
    table.status = "available";
    table.occupiedSince = null;
    table.currentOrderId = null;
    table.activeSessionId = null;
  }

  await table.save();
  return table;
};

/** Force a table back to available (vendor closes the table). */
export const freeTable = async (tableId) => {
  const table = await Table.findById(tableId);
  if (!table) return null;

  table.status = "available";
  table.occupiedSince = null;
  table.currentOrderId = null;
  table.activeSessionId = null;
  await table.save();

  return table;
};

/** True when every non-cancelled order on the table has been paid. */
export const hasUnpaidOrders = async (tableId) => {
  const unpaid = await Order.countDocuments({
    tableId,
    orderStatus: { $ne: "cancelled" },
    paymentStatus: { $ne: "paid" },
  });
  return unpaid > 0;
};
