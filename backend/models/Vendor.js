import mongoose from "mongoose";

const vendorSchema = new mongoose.Schema(
  {
    restaurantName: {
      type: String,
      required: true,
      trim: true,
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    address: {
      type: String,
      trim: true,
      default: "",
    },

    city: {
      type: String,
      trim: true,
      default: "",
    },

    logo: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isOpen: {
      type: Boolean,
      default: true,
    },

    // Guest-experience suite
    googleReviewUrl: {
      type: String,
      default: "",
      trim: true,
    },

    wifiPassword: {
      type: String,
      default: "",
      trim: true,
    },

    // Automatic time-window discount shown on the QR menu
    happyHour: {
      enabled: { type: Boolean, default: false },
      title: { type: String, default: "Happy Hour", trim: true },
      discountPercent: { type: Number, default: 0, min: 0, max: 90 },
      startTime: { type: String, default: "15:00" },
      endTime: { type: String, default: "18:00" },
      daysOfWeek: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    },

    openingTime: {
      type: String,
      default: "09:00",
    },

    closingTime: {
      type: String,
      default: "23:00",
    },

    gstPercentage: {
      type: Number,
      default: 5,
      min: 0,
      max: 50,
    },

    serviceChargePercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 30,
    },

    minimumOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    acceptCash: {
      type: Boolean,
      default: true,
    },

    acceptOnline: {
      type: Boolean,
      default: true,
    },

    // When true, a successful online payment releases its table automatically
    autoFreeTableOnOnlinePayment: {
      type: Boolean,
      default: false,
    },

    // Anti-fake-order geofence (set with the one-click location capture)
    latitude: {
      type: Number,
      default: null,
    },

    longitude: {
      type: Number,
      default: null,
    },

    geofenceRadiusMeters: {
      type: Number,
      default: 150,
      min: 10,
      max: 5000,
    },

    enableGeofencing: {
      type: Boolean,
      default: false,
    },

    // Plan-based subscription (Super Admin plans + vendor renewal)
    subscription: {
      planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SubscriptionPlan",
        default: null,
      },
      planName: { type: String, default: "" },
      status: {
        type: String,
        enum: ["trial", "active", "expired"],
        default: "trial",
      },
      startDate: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
      maxTables: { type: Number, default: null },
    },

    subscriptionPlan: {
      type: String,
      enum: ["free", "basic", "pro", "premium"],
      default: "free",
    },

    billingCycle: {
      type: String,
      enum: ["monthly", "yearly"],
      default: "monthly",
    },

    nextDueDate: {
      type: Date,
      default: null,
    },

    subscriptionStatus: {
      type: String,
      enum: ["active", "expired", "trial", "grace", "restricted"],
      default: "active",
    },

    subscriptionPaymentStatus: {
      type: String,
      enum: ["paid", "pending", "overdue"],
      default: "pending",
    },

    subscriptionAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    subscriptionStartDate: {
      type: Date,
      default: null,
    },

    subscriptionEndDate: {
      type: Date,
      default: null,
    },

    lastPaymentDate: {
      type: Date,
      default: null,
    },

    gracePeriodEndsAt: {
      type: Date,
      default: null,
    },

    paymentSettings: {
      razorpayKeyId: { type: String, default: "" },
      razorpayKeySecret: { type: String, default: "" },
      upiId: { type: String, default: "" },
      isGatewayActive: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

const Vendor = mongoose.model("Vendor", vendorSchema);

export default Vendor;