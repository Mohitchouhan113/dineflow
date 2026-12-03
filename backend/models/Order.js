import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MenuItem",
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },

    // Round of the running tab this item belongs to (1 = first order)
    batchNumber: {
      type: Number,
      default: 1,
      min: 1,
    },

    // Kitchen prep estimate snapshotted from the menu item at order time
    prepTimeMinutes: {
      type: Number,
      default: 10,
      min: 1,
    },
  },
  {
    _id: false,
  }
);

const orderSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Table",
      required: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    tax: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Amount already collected on this running tab (0 for a fresh bill)
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },

    // How many add-on rounds have been appended to this bill
    batchCount: {
      type: Number,
      default: 1,
      min: 1,
    },

    // Longest item prep time + a small buffer for multi-item batches
    estimatedPrepMinutes: {
      type: Number,
      default: 10,
      min: 1,
    },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "counter_requested"],
      default: "pending",
    },

    // "counter" = pay at the desk after dining ("cash" kept for older orders)
    paymentMethod: {
      type: String,
      enum: ["cash", "counter", "online"],
      default: "counter",
    },

    razorpayOrderId: {
  type: String,
  default: null,
},

razorpayPaymentId: {
  type: String,
  default: null,
},

    customerNote: {
      type: String,
      default: "",
      trim: true,
    },

    // Guest contact captured at checkout for the WhatsApp receipt + CRM
    customerPhone: {
      type: String,
      default: "",
      trim: true,
    },

    customerName: {
      type: String,
      default: "",
      trim: true,
    },

    // Anonymous per-browser id used for anti-spam rate-limiting
    deviceId: {
      type: String,
      default: "",
      index: true,
    },

    // Pay-at-counter orders auto-accept when this moment passes (anti-fake window)
    autoAcceptAt: {
      type: Date,
      default: null,
    },

    autoAccepted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Order = mongoose.model("Order", orderSchema);

export default Order;