import express from "express";
import { createVendor, getAllVendors, getVendorById, updateVendor, updateVendorStatus, getAdminDashboard, getVendorDetail, getPayments, updateSubscriptionPayment, getAdminAnalytics, updateSubscriptionStatus, changeVendorPlan, getPlanChangeHistory, regenerateVendorQR } from "../controllers/adminController.js";
import {
  getAdminPlans,
  createPlan,
  updatePlan,
  deletePlan,
  getAdminOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  getExpiringVendors,
  assignVendorPlan,
  sendBroadcast,
  getAdminBroadcasts,
  sendRenewalAlert,
} from "../controllers/subscriptionController.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireSuperAdmin } from "../middleware/requireSuperAdmin.js";

const router = express.Router();

// Hard gate: chef and vendor tokens always get 403 on /api/admin/*
router.use(protect);
router.use(requireSuperAdmin);

// Dashboard
router.get("/dashboard", getAdminDashboard);

// Vendors
router.get("/vendors", getAllVendors);
router.get("/vendors/:id", getVendorById);
router.get("/vendors/:id/detail", getVendorDetail);
router.post("/vendors", createVendor);
router.put("/vendors/:id", updateVendor);
router.patch("/vendors/:id/status", updateVendorStatus);

// Subscription Payments
router.get("/payments", getPayments);
router.patch("/vendors/:id/subscription-payment", updateSubscriptionPayment);
router.patch("/vendors/:id/subscription-status", updateSubscriptionStatus);
router.patch("/vendors/:id/plan", changeVendorPlan);
router.get("/vendors/:id/plan-history", getPlanChangeHistory);

// Analytics
router.get("/analytics", getAdminAnalytics);

// Regenerate QR codes for a vendor
router.post("/vendors/:id/regenerate-qr", regenerateVendorQR);

// ==============================
// SUBSCRIPTION PLANS
// ==============================
router.get("/plans", getAdminPlans);
router.post("/plans", createPlan);
router.put("/plans/:id", updatePlan);
router.delete("/plans/:id", deletePlan);

// ==============================
// PROMO OFFERS
// ==============================
router.get("/offers", getAdminOffers);
router.post("/offers", createOffer);
router.put("/offers/:id", updateOffer);
router.delete("/offers/:id", deleteOffer);

// ==============================
// EXPIRY WATCHLIST + MANUAL PLAN
// ==============================
router.get("/subscriptions/expiring", getExpiringVendors);
router.post("/vendors/:storeId/assign-plan", assignVendorPlan);
router.post("/vendors/:storeId/renewal-alert", sendRenewalAlert);

// ==============================
// BROADCASTS
// ==============================
router.get("/broadcasts", getAdminBroadcasts);
router.post("/broadcasts", sendBroadcast);

export default router;
