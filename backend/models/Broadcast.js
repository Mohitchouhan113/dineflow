import mongoose from "mongoose";

const broadcastSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
    },

    targetAudience: {
      type: String,
      enum: ["all", "expiring_soon", "expired"],
      default: "all",
    },

    targetStoreIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vendor",
      },
    ],

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const Broadcast = mongoose.model("Broadcast", broadcastSchema);

export default Broadcast;
