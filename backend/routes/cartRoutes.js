import express from "express";
import {
  getTableCart,
  syncTableCart,
  clearTableCart,
} from "../controllers/tableCartController.js";

const router = express.Router();

// Live group cart per QR table (public, no auth)
router.get("/tables/:vendorId/:tableId/cart", getTableCart);
router.put("/tables/:vendorId/:tableId/cart", syncTableCart);
router.delete("/tables/:vendorId/:tableId/cart", clearTableCart);

export default router;
