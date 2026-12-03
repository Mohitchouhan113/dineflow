import express from "express";

import {
  getChefOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";

import {
  getChefMenu,
  updateChefMenuAvailability,
} from "../controllers/menuController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

import {
  authorizeRoles,
} from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(protect);

router.use(authorizeRoles("chef"));

router.get("/orders", getChefOrders);

router.patch(
  "/orders/:id/status",
  updateOrderStatus
);

// Kitchen menu: 1-tap Sold Out / In Stock
router.get("/menu", getChefMenu);

router.patch(
  "/menu/:id/availability",
  updateChefMenuAvailability
);

export default router;