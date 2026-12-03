import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    name: {
      type: String,
      default: "",
      trim: true,
    },

    totalOrders: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastVisit: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// One CRM record per guest phone per restaurant
customerSchema.index({ vendorId: 1, phone: 1 }, { unique: true });

const Customer = mongoose.model("Customer", customerSchema);

export default Customer;
