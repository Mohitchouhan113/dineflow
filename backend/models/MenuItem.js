import mongoose from "mongoose";

const menuItemSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    image: {
      type: String,
      default: "",
    },

    imagePublicId: {
      type: String,
      default: "",
    },

    // Kitchen estimate used to order / colour the KDS tickets
    prepTimeMinutes: {
      type: Number,
      default: 10,
      min: 1,
      max: 240,
    },

    foodType: {
      type: String,
      enum: ["veg", "nonVeg"],
      required: true,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    // Smart upsell: shown in the "Complete Your Meal" strip
    isRecommendedAddon: {
      type: Boolean,
      default: false,
    },

    // Optional pairing hint, e.g. "Beverages" / "Desserts"
    pairedCategory: {
      type: String,
      default: "",
      trim: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const MenuItem = mongoose.model("MenuItem", menuItemSchema);

export default MenuItem;