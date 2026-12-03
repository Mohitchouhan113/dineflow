import mongoose from "mongoose";
import Order from "../models/Order.js";
import PrivateFeedback from "../models/PrivateFeedback.js";
import { normalizePhone } from "./customerController.js";

// ==============================
// POST /api/feedback  (public)
// Private "Tell the Manager Directly" feedback for low ratings.
// ==============================
export const createFeedback = async (req, res) => {
  try {
    const { orderId, rating, comment, phone } = req.body || {};

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ success: false, message: "A valid order is required" });
    }

    const stars = Number(rating);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res
        .status(400)
        .json({ success: false, message: "Rating must be between 1 and 5" });
    }

    const order = await Order.findById(orderId).select("vendorId tableId");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const feedback = await PrivateFeedback.create({
      vendorId: order.vendorId,
      orderId: order._id,
      rating: stars,
      comment: String(comment || "").trim().slice(0, 2000),
      phone: normalizePhone(phone),
    });

    // Alert the owner privately — low ratings never go to Google.
    try {
      const io = req.app.get("io");
      if (io) {
        io.to(`store:${String(order.vendorId)}`).emit("feedback:received", {
          feedbackId: String(feedback._id),
          orderId: String(order._id),
          rating: stars,
          comment: feedback.comment,
          phone: feedback.phone,
          createdAt: feedback.createdAt,
        });
      }
    } catch (socketError) {
      console.error("Feedback socket emit error:", socketError);
    }

    res.status(201).json({
      success: true,
      message: "Thank you — your feedback went straight to the manager.",
      feedback: {
        _id: feedback._id,
        rating: feedback.rating,
        comment: feedback.comment,
      },
    });
  } catch (error) {
    console.error("Create Feedback Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ==============================
// GET /api/vendor/feedback
// ==============================
export const getVendorFeedback = async (req, res) => {
  try {
    const vendorId = req.user.vendorId;
    if (!vendorId) {
      return res.status(403).json({ success: false, message: "Vendor access required" });
    }

    const feedback = await PrivateFeedback.find({ vendorId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unresolved = feedback.filter((f) => !f.isResolved).length;

    res.status(200).json({
      success: true,
      count: feedback.length,
      unresolved,
      feedback: feedback.map((f) => ({
        _id: f._id,
        orderId: f.orderId,
        rating: f.rating,
        comment: f.comment,
        phone: f.phone,
        isResolved: !!f.isResolved,
        createdAt: f.createdAt,
      })),
    });
  } catch (error) {
    console.error("Get Vendor Feedback Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
