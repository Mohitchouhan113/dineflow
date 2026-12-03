import mongoose from "mongoose";

import Vendor from "../models/Vendor.js";
import Table from "../models/Table.js";
import Category from "../models/Category.js";
import MenuItem from "../models/MenuItem.js";
import Order from "../models/Order.js";
import { emitOrderUpdated } from "../utils/orderEvents.js";
import { isValidCoordinate } from "../utils/geo.js";
import { getSubscriptionWindow } from "../utils/subscriptionWindow.js";
import { getHappyHourInfo, applyHappyHourPrice } from "../utils/happyHour.js";

// ==============================
// GET PUBLIC MENU
// ==============================
export const getPublicMenu = async (req, res) => {
  try {
    const { vendorId, tableId } = req.params;

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(tableId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid table ID",
      });
    }

    // Check vendor
    const vendor = await Vendor.findOne({
      _id: vendorId,
      isActive: true,
    }    ).select(
      "restaurantName phone address logo subscriptionPlan isActive subscriptionStatus isOpen openingTime closingTime enableGeofencing latitude longitude geofenceRadiusMeters subscription subscriptionEndDate nextDueDate happyHour googleReviewUrl"
    );

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found or inactive",
      });
    }

    // Check table belongs to same vendor
    const table = await Table.findOne({
      _id: tableId,
      vendorId,
      isActive: true,
    }).select("tableNumber isActive");

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "Table not found or inactive",
      });
    }

    // Get active categories
    const categories = await Category.find({
      vendorId,
      isActive: true,
    })
      .select("name description")
      .sort({ createdAt: 1 });

    // Get available menu items
    // Sold-out dishes are still returned so the live QR menu can dim them with
    // a "Sold Out" badge instead of silently dropping them.
    const menuItems = await MenuItem.find({
      vendorId,
      isActive: true,
    })
      .select(
        "categoryId name description price image foodType isAvailable isRecommendedAddon pairedCategory prepTimeMinutes"
      )
      .sort({ createdAt: 1 });

    // Coordinates may be stored as strings by older documents — normalise them
    // (a null coordinate must never become 0,0 and enable the geofence).
    const vendorLat = vendor.latitude == null ? NaN : Number(vendor.latitude);
    const vendorLng = vendor.longitude == null ? NaN : Number(vendor.longitude);

    const subscriptionWindow = getSubscriptionWindow(vendor);
    const happyHour = getHappyHourInfo(vendor.happyHour);

    // Happy Hour is applied at read time so prices update automatically when
    // the window opens/closes — no cron job needed.
    const pricedMenuItems = menuItems.map((item) => {
      const plain = typeof item.toObject === "function" ? item.toObject() : { ...item };
      const originalPrice = Number(plain.price) || 0;
      if (happyHour.active && happyHour.discountPercent > 0) {
        plain.originalPrice = originalPrice;
        plain.price = applyHappyHourPrice(originalPrice, happyHour);
        plain.happyHourDiscountPercent = happyHour.discountPercent;
      }
      return plain;
    });

    res.status(200).json({
      success: true,

      restaurant: {
        _id: vendor._id,
        name: vendor.restaurantName,
        phone: vendor.phone,
        address: vendor.address,
        logo: vendor.logo,
        subscriptionStatus: vendor.subscriptionStatus || "active",
        isOpen: vendor.isOpen !== false,
        openingTime: vendor.openingTime || "09:00",
        closingTime: vendor.closingTime || "23:00",
        // Lets the QR menu request GPS only when the restaurant enabled it
        geofencingEnabled:
          !!vendor.enableGeofencing &&
          isValidCoordinate(vendorLat, vendorLng),
        geofenceRadiusMeters: Number(vendor.geofenceRadiusMeters) || 150,
        // Expired subscriptions pause new QR orders until renewed
        subscriptionExpired: subscriptionWindow.expired,
        subscriptionPlanName: subscriptionWindow.planName,
        happyHour,
      },

      table: {
        _id: table._id,
        tableNumber: table.tableNumber,
      },

      categories,

      menuItems: pricedMenuItems,
    });
  } catch (error) {
    console.error("Public Menu Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// GET PUBLIC ORDER (customer status / receipt page)
// ==============================
export const getPublicOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId).populate("tableId", "tableNumber");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const vendor = await Vendor.findById(order.vendorId).select(
      "restaurantName logo googleReviewUrl"
    );

    res.status(200).json({
      success: true,
      order: {
        _id: order._id,
        orderNumber: `ORD-${String(order._id).slice(-4).toUpperCase()}`,
        vendorId: order.vendorId,
        tableId: order.tableId?._id || order.tableId,
        tableNumber: order.tableId?.tableNumber || null,
        items: (order.items || []).map((item) => ({
          menuItemId: item.menuItemId,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          total: item.total,
          batchNumber: item.batchNumber || 1,
        })),
        subtotal: order.subtotal,
        tax: order.tax,
        totalAmount: order.totalAmount,
        amountPaid: order.amountPaid || 0,
        amountDue:
          Math.round((order.totalAmount - (order.amountPaid || 0)) * 100) / 100,
        batchCount: order.batchCount || 1,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        customerNote: order.customerNote,
        customerPhone: order.customerPhone || "",
        customerName: order.customerName || "",
        autoAcceptAt: order.autoAcceptAt || null,
        autoAccepted: !!order.autoAccepted,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
      restaurant: vendor
        ? {
            _id: vendor._id,
            name: vendor.restaurantName,
            logo: vendor.logo,
            googleReviewUrl: vendor.googleReviewUrl || "",
          }
        : null,
    });
  } catch (error) {
    console.error("Public Order Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
// ==============================
// CUSTOMER REQUESTS TO PAY CASH AT THE COUNTER
// ==============================
export const requestCounterPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order was cancelled",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This bill has already been paid",
      });
    }

    const table = await Table.findById(order.tableId);

    order.paymentMethod = "counter";
    order.paymentStatus = "counter_requested";
    await order.save();

    const amountDue =
      Math.round((order.totalAmount - (order.amountPaid || 0)) * 100) / 100;

    res.status(200).json({
      success: true,
      message: `Please pay ₹${amountDue.toFixed(2)} in cash at the counter`,
      amountDue,
      order,
      table,
    });

    // Let the vendor dashboard / orders screen highlight the request instantly.
    try {
      const io = req.app.get("io");
      if (io) emitOrderUpdated(io, { order, table });
    } catch (e) {
      console.error("Socket emit counter-payment error:", e);
    }
  } catch (error) {
    console.error("Counter Payment Request Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
