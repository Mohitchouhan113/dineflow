import mongoose from "mongoose";
import Vendor from "../models/Vendor.js";
import Table from "../models/Table.js";
import MenuItem from "../models/MenuItem.js";
import TableCart from "../models/TableCart.js";
import { getHappyHourInfo, applyHappyHourPrice } from "../utils/happyHour.js";

export const cartRoom = (vendorId, tableId) => `tablecart:${vendorId}:${tableId}`;

const cleanGuestId = (value) => String(value || "").trim().slice(0, 64);

const serializeCart = (cart) => ({
  vendorId: String(cart.vendorId),
  tableId: String(cart.tableId),
  items: (cart.items || []).map((line) => ({
    menuItemId: String(line.menuItemId),
    name: line.name,
    price: line.price,
    quantity: line.quantity,
    guestId: line.guestId,
    guestName: line.guestName,
  })),
  guests: Array.from(new Set((cart.items || []).map((l) => l.guestName).filter(Boolean))),
  updatedAt: cart.updatedAt,
});

const loadCartContext = async (vendorId, tableId) => {
  if (!mongoose.Types.ObjectId.isValid(vendorId) || !mongoose.Types.ObjectId.isValid(tableId)) {
    return { error: { status: 400, message: "Invalid store or table id" } };
  }

  const vendor = await Vendor.findOne({ _id: vendorId, isActive: true }).select("_id happyHour");
  if (!vendor) return { error: { status: 404, message: "Restaurant not found" } };

  const table = await Table.findOne({ _id: tableId, vendorId, isActive: true }).select("_id");
  if (!table) return { error: { status: 404, message: "Table not found" } };

  return { vendor };
};

// ==============================
// GET /api/public/tables/:vendorId/:tableId/cart
// ==============================
export const getTableCart = async (req, res) => {
  try {
    const { vendorId, tableId } = req.params;
    const context = await loadCartContext(vendorId, tableId);
    if (context.error) {
      return res.status(context.error.status).json({ success: false, message: context.error.message });
    }

    const cart = await TableCart.findOne({ vendorId, tableId });
    if (!cart) {
      return res.status(200).json({
        success: true,
        cart: { vendorId, tableId, items: [], guests: [], updatedAt: null },
        happyHour: getHappyHourInfo(context.vendor.happyHour),
      });
    }

    return res.status(200).json({
      success: true,
      cart: serializeCart(cart),
      happyHour: getHappyHourInfo(context.vendor.happyHour),
    });
  } catch (error) {
    console.error("Get Table Cart Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ==============================
// PUT /api/public/tables/:vendorId/:tableId/cart
// Body: { guestId, guestName, lines: [{ menuItemId, quantity }] }
// Each guest syncs only their own lines; the server merges all guests.
// ==============================
export const syncTableCart = async (req, res) => {
  try {
    const { vendorId, tableId } = req.params;
    const { guestId, guestName, lines } = req.body || {};

    const context = await loadCartContext(vendorId, tableId);
    if (context.error) {
      return res.status(context.error.status).json({ success: false, message: context.error.message });
    }

    const cleanId = cleanGuestId(guestId);
    if (!cleanId) {
      return res.status(400).json({ success: false, message: "A guest id is required" });
    }

    if (!Array.isArray(lines)) {
      return res.status(400).json({ success: false, message: "lines must be an array" });
    }

    const requested = new Map();
    for (const line of lines) {
      const id = String(line?.menuItemId || "");
      const quantity = Number(line?.quantity);
      if (!mongoose.Types.ObjectId.isValid(id)) continue;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) continue;
      requested.set(id, Math.min(50, (requested.get(id) || 0) + quantity));
    }

    const menuItems = requested.size
      ? await MenuItem.find({
          _id: { $in: Array.from(requested.keys()) },
          vendorId,
          isActive: true,
        }).select("_id name price isAvailable")
      : [];

    const happyHour = getHappyHourInfo(context.vendor.happyHour);

    let cart = await TableCart.findOne({ vendorId, tableId });
    if (!cart) cart = new TableCart({ vendorId, tableId, items: [] });

    // Upsert the guest's display name across their existing lines.
    const desiredName = String(guestName || "").trim().slice(0, 40);
    if (desiredName) {
      cart.items.forEach((line) => {
        if (line.guestId === cleanId) line.guestName = desiredName;
      });
    }

    // Drop this guest's old lines, then append the new ones.
    const otherGuests = cart.items.filter((line) => line.guestId !== cleanId);

    const existingNames = new Map();
    otherGuests.forEach((line) => {
      if (line.guestId && line.guestName) existingNames.set(line.guestId, line.guestName);
    });

    let assignedName = desiredName || existingNames.get(cleanId) || "";
    if (!assignedName) {
      assignedName = `Guest ${existingNames.size + 1}`;
    }

    const newLines = [];
    for (const menuItem of menuItems) {
      if (!menuItem.isAvailable) continue;
      const quantity = requested.get(String(menuItem._id));
      if (!quantity) continue;
      newLines.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: applyHappyHourPrice(menuItem.price, happyHour),
        quantity,
        guestId: cleanId,
        guestName: assignedName,
      });
    }

    cart.items = [...otherGuests, ...newLines];
    cart.updatedAt = new Date();
    await cart.save();

    const payload = serializeCart(cart);
    try {
      const io = req.app.get("io");
      if (io) io.to(cartRoom(vendorId, tableId)).emit("cart:updated", payload);
    } catch (socketError) {
      console.error("Cart socket emit error:", socketError);
    }

    return res.status(200).json({ success: true, cart: payload, happyHour });
  } catch (error) {
    console.error("Sync Table Cart Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ==============================
// DELETE /api/public/tables/:vendorId/:tableId/cart
// ==============================
export const clearTableCart = async (req, res) => {
  try {
    const { vendorId, tableId } = req.params;
    await TableCart.deleteOne({ vendorId, tableId });

    try {
      const io = req.app.get("io");
      if (io) {
        io.to(cartRoom(vendorId, tableId)).emit("cart:cleared", { vendorId, tableId });
      }
    } catch (socketError) {
      console.error("Cart clear socket error:", socketError);
    }

    res.status(200).json({ success: true, message: "Cart cleared" });
  } catch (error) {
    console.error("Clear Table Cart Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/** Called after a successful order: wipe the shared cart for that table. */
export const resetCartForTable = async (io, vendorId, tableId) => {
  try {
    await TableCart.deleteOne({ vendorId, tableId });
    if (io) {
      io.to(cartRoom(vendorId, tableId)).emit("cart:cleared", {
        vendorId: String(vendorId),
        tableId: String(tableId),
      });
    }
  } catch (error) {
    console.error("Reset table cart error:", error);
  }
};
