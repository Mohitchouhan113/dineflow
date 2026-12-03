import mongoose from "mongoose";

const privateFeedbackSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },

    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    isResolved: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const PrivateFeedback = mongoose.model("PrivateFeedback", privateFeedbackSchema);

export default PrivateFeedback;
