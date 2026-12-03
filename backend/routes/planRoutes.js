import express from "express";
import { getActivePlans } from "../controllers/subscriptionController.js";

const router = express.Router();

// Public catalogue: active plans and currently valid promo offers.
router.get("/active", getActivePlans);

export default router;
