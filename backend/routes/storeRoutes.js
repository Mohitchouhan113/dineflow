import express from "express";

import {
  getVendorSettings,
  updateVendorSettings,
} from "../controllers/settingsController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

/**
 * Store-scoped alias for the vendor settings endpoints.
 *
 * The vendor dashboard keeps using /api/vendor/settings; this mount gives the
 * documented /api/store/settings GET + PUT paths the same behaviour (one-click
 * GPS capture + geofence radius are saved through it).
 */
const router = express.Router();

router.use(protect);
router.use(authorizeRoles("vendorAdmin"));

router.get("/settings", getVendorSettings);
router.put("/settings", updateVendorSettings);

export default router;
