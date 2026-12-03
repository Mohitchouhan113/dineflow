import mongoose from "mongoose";

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    price: {
      type: Number,
      default: 0,
      min: 0,
    },

    // 7, 30, 90, 365 ...
    durationDays: {
      type: Number,
      default: 30,
      min: 1,
    },

    maxTables: {
      type: Number,
      default: 5,
      min: 0,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    features: [
      {
        type: String,
        trim: true,
      },
    ],

    isPopular: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const SubscriptionPlan = mongoose.model("SubscriptionPlan", subscriptionPlanSchema);

export default SubscriptionPlan;
