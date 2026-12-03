import mongoose from "mongoose";

const tableCartItemSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MenuItem",
      required: true,
    },
    name: { type: String, default: "" },
    price: { type: Number, default: 0 },
    quantity: { type: Number, default: 1, min: 1 },
    guestId: { type: String, default: "", trim: true },
    guestName: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const tableCartSchema = new mongoose.Schema(
  {
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Table",
      required: true,
      index: true,
    },
    items: { type: [tableCartItemSchema], default: [] },
  },
  { timestamps: true }
);

tableCartSchema.index({ vendorId: 1, tableId: 1 }, { unique: true });

const TableCart = mongoose.model("TableCart", tableCartSchema);

export default TableCart;
