import mongoose from "mongoose";

const tableSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    tableNumber: {
      type: String,
      required: true,
      trim: true,
    },

    qrCode: {
      type: String,
      default: "",
    },

    qrUrl: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // Occupancy — set automatically when a QR order is placed, cleared on settlement
    status: {
      type: String,
      enum: ["available", "occupied"],
      default: "available",
    },

    occupiedSince: {
      type: Date,
      default: null,
    },

    currentOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },

    // Running table tab (the open consolidated bill for this seating)
    activeSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

tableSchema.index(
  { vendorId: 1, tableNumber: 1 },
  { unique: true }
);

const Table = mongoose.model("Table", tableSchema);

export default Table;