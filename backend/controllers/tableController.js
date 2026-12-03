import QRCode from "qrcode";
import mongoose from "mongoose";
import Table from "../models/Table.js";
import Order from "../models/Order.js";
import {
  ACTIVE_ORDER_STATUSES,
  emitTableUpdate,
  freeTable,
  hasUnpaidOrders,
} from "../utils/tableOccupancy.js";
import { emitOrderUpdated } from "../utils/orderEvents.js";

// CREATE TABLE
export const createTable = async (req, res) => {
  try {
    const { tableNumber } = req.body;

    if (!tableNumber?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Table number is required",
      });
    }

    const existingTable = await Table.findOne({
      vendorId: req.user.vendorId,
      tableNumber: tableNumber.trim(),
    });

    if (existingTable) {
      return res.status(400).json({
        success: false,
        message: "Table already exists",
      });
    }

    const table = await Table.create({
      vendorId: req.user.vendorId,
      tableNumber: tableNumber.trim(),
    });

    // Frontend URL — CLIENT_URL, FRONTEND_URL, fallback to Vercel domain
    const frontendUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://dineflow-rho-fawn.vercel.app';
    const qrUrl = `${frontendUrl}/menu/${req.user.vendorId}/${table._id}`;

    // QR image as base64 data URL
    const qrCode = await QRCode.toDataURL(qrUrl, { width: 900, margin: 1, errorCorrectionLevel: 'H' });

    table.qrUrl = qrUrl;
    table.qrCode = qrCode;

    await table.save();

    res.status(201).json({
      success: true,
      message: "Table created successfully",
      table,
    });
  } catch (error) {
    console.error("Create Table Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// GET ALL TABLES (with live occupancy + active order totals)
export const getAllTables = async (req, res) => {
  try {
    const vendorId = req.user.vendorId;

    const tables = await Table.find({ vendorId }).sort({ tableNumber: 1 });

    const tableIds = tables.map((t) => t._id);

    // Orders that keep a table occupied: still in progress, or still unpaid.
    const openOrders = tableIds.length
      ? await Order.find({
          vendorId,
          tableId: { $in: tableIds },
          orderStatus: { $ne: "cancelled" },
          $or: [
            { orderStatus: { $in: ACTIVE_ORDER_STATUSES } },
            { paymentStatus: { $ne: "paid" } },
          ],
        }).sort({ createdAt: 1 })
      : [];

    const byTable = new Map();
    for (const order of openOrders) {
      const key = String(order.tableId);
      const entry =
        byTable.get(key) || { orders: [], total: 0, unpaidTotal: 0, since: order.createdAt };

      entry.orders.push(order);
      entry.total += order.totalAmount;
      if (order.paymentStatus !== "paid") entry.unpaidTotal += order.totalAmount;
      if (new Date(order.createdAt) < new Date(entry.since)) entry.since = order.createdAt;
      byTable.set(key, entry);
    }

    const payload = [];

    for (const table of tables) {
      const entry = byTable.get(String(table._id));
      const latestOrder = entry?.orders[entry.orders.length - 1] || null;

      // Keep the stored status in sync with reality (handles older rows).
      if (entry && table.status !== "occupied") {
        table.status = "occupied";
        table.occupiedSince = entry.since;
        table.currentOrderId = latestOrder._id;
        table.activeSessionId = latestOrder._id;
        await table.save();
      }

      payload.push({
        ...table.toObject(),
        hasActiveOrder: !!entry,
        activeOrder: latestOrder,
        activeOrderCount: entry?.orders.length || 0,
        activeTotal: entry ? Math.round(entry.total * 100) / 100 : 0,
        unpaidTotal: entry ? Math.round(entry.unpaidTotal * 100) / 100 : 0,
        occupiedSince: entry ? table.occupiedSince || entry.since : table.occupiedSince,
      });
    }

    res.status(200).json({
      success: true,
      count: payload.length,
      tables: payload,
    });
  } catch (error) {
    console.error("Get Tables Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// GET SINGLE TABLE
export const getTableById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid table ID",
      });
    }

    const table = await Table.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "Table not found",
      });
    }

    res.status(200).json({
      success: true,
      table,
    });
  } catch (error) {
    console.error("Get Table Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// UPDATE TABLE
export const updateTable = async (req, res) => {
  try {
    const { tableNumber } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid table ID",
      });
    }

    const table = await Table.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "Table not found",
      });
    }

    if (tableNumber?.trim()) {
      const duplicate = await Table.findOne({
        vendorId: req.user.vendorId,
        tableNumber: tableNumber.trim(),
        _id: { $ne: table._id },
      });

      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: "Table number already exists",
        });
      }

      table.tableNumber = tableNumber.trim();
    }

    await table.save();

    res.status(200).json({
      success: true,
      message: "Table updated successfully",
      table,
    });
  } catch (error) {
    console.error("Update Table Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// FREE TABLE (vendor closes the table once nothing is owed)
export const releaseTable = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid table ID" });
    }

    const table = await Table.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!table) {
      return res.status(404).json({ success: false, message: "Table not found" });
    }

    if (await hasUnpaidOrders(table._id)) {
      return res.status(400).json({
        success: false,
        message: "This table still has unpaid orders. Confirm payment before freeing it.",
      });
    }

    const freed = await freeTable(table._id);
    emitTableUpdate(req.app.get("io"), req.user.vendorId, freed);

    res.status(200).json({
      success: true,
      message: `Table ${freed.tableNumber} is now available`,
      table: freed,
    });
  } catch (error) {
    console.error("Release Table Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// CLEAR TABLE — guest has left (fully paid). Marks open orders completed and
// releases the table back to available.
export const clearTable = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid table ID" });
    }

    const table = await Table.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!table) {
      return res.status(404).json({ success: false, message: "Table not found" });
    }

    const openOrders = await Order.find({
      vendorId: req.user.vendorId,
      tableId: table._id,
      orderStatus: { $ne: "cancelled" },
      $or: [
        { orderStatus: { $in: ACTIVE_ORDER_STATUSES } },
        { paymentStatus: { $ne: "paid" } },
      ],
    });

    const unpaid = openOrders.filter((order) => order.paymentStatus !== "paid");
    if (unpaid.length > 0) {
      return res.status(400).json({
        success: false,
        message:
          "This table still has an unpaid order. Settle the payment before clearing it.",
      });
    }

    const freed = await freeTable(table._id);

    for (const order of openOrders) {
      order.orderStatus = "completed";
      await order.save();
    }

    const io = req.app.get("io");
    for (const order of openOrders) {
      emitOrderUpdated(io, { order, table: freed });
    }
    emitTableUpdate(io, req.user.vendorId, freed);

    res.status(200).json({
      success: true,
      message: `Table ${freed.tableNumber} cleared — guest left`,
      table: freed,
      completedOrders: openOrders.map((order) => order._id),
    });
  } catch (error) {
    console.error("Clear Table Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// REGENERATE QR CODE FOR EXISTING TABLE
export const regenerateQR = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid table ID' });
    }

    const table = await Table.findOne({ _id: id, vendorId: req.user.vendorId });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }

    const frontendUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://dineflow-rho-fawn.vercel.app';
    const qrUrl = `${frontendUrl}/menu/${req.user.vendorId}/${table._id}`;
    const qrCode = await QRCode.toDataURL(qrUrl, { width: 900, margin: 1, errorCorrectionLevel: 'H' });

    table.qrUrl = qrUrl;
    table.qrCode = qrCode;
    await table.save();

    res.json({ success: true, message: 'QR code regenerated', table });
  } catch (error) {
    console.error('Regenerate QR Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// REGENERATE ALL QR CODES FOR VENDOR (bulk)
export const regenerateAllQR = async (req, res) => {
  try {
    const tables = await Table.find({ vendorId: req.user.vendorId });
    const frontendUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://dineflow-rho-fawn.vercel.app';

    let updated = 0;
    for (const table of tables) {
      const qrUrl = `${frontendUrl}/menu/${req.user.vendorId}/${table._id}`;
      const qrCode = await QRCode.toDataURL(qrUrl, { width: 900, margin: 1, errorCorrectionLevel: 'H' });
      table.qrUrl = qrUrl;
      table.qrCode = qrCode;
      await table.save();
      updated++;
    }

    res.json({ success: true, message: `Regenerated ${updated} QR codes`, frontendUrl, count: updated });
  } catch (error) {
    console.error('Regenerate All QR Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// TABLE ACTIVE / INACTIVE
export const updateTableStatus = async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid table ID",
      });
    }

    const table = await Table.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "Table not found",
      });
    }

    table.isActive = isActive;
    await table.save();

    res.status(200).json({
      success: true,
      message: isActive
        ? "Table activated successfully"
        : "Table deactivated successfully",
      table,
    });
  } catch (error) {
    console.error("Table Status Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};