import mongoose from "mongoose";
import SubscriptionPlan from "../models/SubscriptionPlan.js";
import PromoOffer from "../models/PromoOffer.js";
import Broadcast from "../models/Broadcast.js";
import Vendor from "../models/Vendor.js";
import { DAY_MS, getSubscriptionWindow } from "../utils/subscriptionWindow.js";

const LEGACY_PLANS = ["free", "basic", "pro", "premium"];

const toLegacyPlan = (name) => {
  const value = String(name || "").toLowerCase().trim();
  return LEGACY_PLANS.includes(value) ? value : undefined;
};

const broadcastPayload = (broadcast) => ({
  _id: broadcast._id,
  title: broadcast.title,
  message: broadcast.message,
  targetAudience: broadcast.targetAudience,
  createdAt: broadcast.createdAt,
});

const vendorFilterFor = (user) => {
  const filters = [{ ownerId: user._id }];
  if (user.vendorId && mongoose.Types.ObjectId.isValid(user.vendorId)) {
    filters.push({ _id: user.vendorId });
  }
  return { $or: filters };
};

const emitBroadcast = (io, broadcast) => {
  if (!io) return;
  const payload = broadcastPayload(broadcast);
  (broadcast.targetStoreIds || []).forEach((storeId) => {
    io.to(`store:${String(storeId)}`).emit("broadcast:received", payload);
  });
};

const resolveAudienceStoreIds = async (audience) => {
  const vendors = await Vendor.find({ isActive: true }).select(
    "restaurantName subscription subscriptionStatus subscriptionEndDate nextDueDate"
  );

  const windows = vendors.map((vendor) => ({
    vendor,
    window: getSubscriptionWindow(vendor),
  }));

  if (audience === "all") return windows.map(({ vendor }) => vendor._id);

  if (audience === "expiring_soon") {
    return windows
      .filter(({ window }) => window.expiringSoon)
      .map(({ vendor }) => vendor._id);
  }

  if (audience === "expired") {
    return windows.filter(({ window }) => window.expired).map(({ vendor }) => vendor._id);
  }

  return [];
};

// ===================================================
// ADMIN — SUBSCRIPTION PLANS
// ===================================================
export const getAdminPlans = async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find().sort({ price: 1, createdAt: 1 });
    res.status(200).json({ success: true, plans });
  } catch (error) {
    console.error("Get Admin Plans Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const createPlan = async (req, res) => {
  try {
    const { name, price, durationDays, maxTables, description, features, isPopular, isActive } =
      req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Plan name is required" });
    }

    const plan = await SubscriptionPlan.create({
      name: String(name).trim(),
      price: Number(price) || 0,
      durationDays: Number(durationDays) || 30,
      maxTables: Number(maxTables) || 0,
      description: description || "",
      features: Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : String(features || "")
            .split("\n")
            .map((f) => f.trim())
            .filter(Boolean),
      isPopular: !!isPopular,
      isActive: isActive !== false,
    });

    res.status(201).json({ success: true, message: "Plan created", plan });
  } catch (error) {
    console.error("Create Plan Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updatePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }

    const { name, price, durationDays, maxTables, description, features, isPopular, isActive } =
      req.body || {};

    if (name !== undefined) plan.name = String(name).trim();
    if (price !== undefined) plan.price = Number(price) || 0;
    if (durationDays !== undefined) plan.durationDays = Number(durationDays) || 30;
    if (maxTables !== undefined) plan.maxTables = Number(maxTables) || 0;
    if (description !== undefined) plan.description = description;
    if (features !== undefined) {
      plan.features = Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : String(features)
            .split("\n")
            .map((f) => f.trim())
            .filter(Boolean);
    }
    if (isPopular !== undefined) plan.isPopular = !!isPopular;
    if (isActive !== undefined) plan.isActive = !!isActive;

    await plan.save();
    res.status(200).json({ success: true, message: "Plan updated", plan });
  } catch (error) {
    console.error("Update Plan Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const deletePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findByIdAndDelete(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }
    res.status(200).json({ success: true, message: "Plan deleted" });
  } catch (error) {
    console.error("Delete Plan Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// ADMIN — PROMO OFFERS
// ===================================================
export const getAdminOffers = async (req, res) => {
  try {
    const offers = await PromoOffer.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, offers });
  } catch (error) {
    console.error("Get Admin Offers Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const createOffer = async (req, res) => {
  try {
    const { code, discountPercent, validUntil, isActive } = req.body || {};

    if (!code || !String(code).trim()) {
      return res.status(400).json({ success: false, message: "Promo code is required" });
    }

    const discount = Number(discountPercent);
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      return res
        .status(400)
        .json({ success: false, message: "Discount must be between 0 and 100 percent" });
    }

    const upperCode = String(code).trim().toUpperCase();
    const existing = await PromoOffer.findOne({ code: upperCode });
    if (existing) {
      return res.status(409).json({ success: false, message: "This promo code already exists" });
    }

    const offer = await PromoOffer.create({
      code: upperCode,
      discountPercent: discount,
      validUntil: validUntil ? new Date(validUntil) : null,
      isActive: isActive !== false,
    });

    res.status(201).json({ success: true, message: "Promo offer created", offer });
  } catch (error) {
    console.error("Create Offer Error:", error);
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This promo code already exists" });
    }
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updateOffer = async (req, res) => {
  try {
    const offer = await PromoOffer.findById(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: "Promo offer not found" });
    }

    const { code, discountPercent, validUntil, isActive } = req.body || {};

    if (code !== undefined) offer.code = String(code).trim().toUpperCase();
    if (discountPercent !== undefined) {
      const discount = Number(discountPercent);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
        return res
          .status(400)
          .json({ success: false, message: "Discount must be between 0 and 100 percent" });
      }
      offer.discountPercent = discount;
    }
    if (validUntil !== undefined) offer.validUntil = validUntil ? new Date(validUntil) : null;
    if (isActive !== undefined) offer.isActive = !!isActive;

    await offer.save();
    res.status(200).json({ success: true, message: "Promo offer updated", offer });
  } catch (error) {
    console.error("Update Offer Error:", error);
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This promo code already exists" });
    }
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const deleteOffer = async (req, res) => {
  try {
    const offer = await PromoOffer.findByIdAndDelete(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: "Promo offer not found" });
    }
    res.status(200).json({ success: true, message: "Promo offer deleted" });
  } catch (error) {
    console.error("Delete Offer Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// ADMIN — EXPIRY WATCHLIST (<= 3 days / expired)
// ===================================================
export const getExpiringVendors = async (req, res) => {
  try {
    const vendors = await Vendor.find({ isActive: true })
      .select(
        "restaurantName city ownerId isOpen subscription subscriptionStatus subscriptionEndDate nextDueDate"
      )
      .populate("ownerId", "name email")
      .sort({ createdAt: -1 });

    const expiringSoon = [];
    const expired = [];

    vendors.forEach((vendor) => {
      const window = getSubscriptionWindow(vendor);
      if (window.daysRemaining === null) return;

      const record = {
        storeId: vendor._id,
        restaurantName: vendor.restaurantName,
        city: vendor.city || "",
        ownerName: vendor.ownerId?.name || "",
        ownerEmail: vendor.ownerId?.email || "",
        planName: window.planName,
        status: window.status,
        expiresAt: window.expiresAt,
        daysRemaining: window.daysRemaining,
      };

      if (window.expired) expired.push(record);
      else if (window.daysRemaining <= 3) expiringSoon.push(record);
    });

    expiringSoon.sort((a, b) => a.daysRemaining - b.daysRemaining);
    expired.sort((a, b) => a.daysRemaining - b.daysRemaining);

    res.status(200).json({ success: true, expiringSoon, expired });
  } catch (error) {
    console.error("Get Expiring Vendors Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// ADMIN — ASSIGN / EXTEND A PLAN MANUALLY
// ===================================================
export const assignVendorPlan = async (req, res) => {
  try {
    const { storeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(storeId)) {
      return res.status(400).json({ success: false, message: "Invalid store id" });
    }

    const vendor = await Vendor.findById(storeId);
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Store not found" });
    }

    const { planId, durationDays, extend } = req.body || {};

    let plan = null;
    if (planId) {
      if (!mongoose.Types.ObjectId.isValid(planId)) {
        return res.status(400).json({ success: false, message: "Invalid plan id" });
      }
      plan = await SubscriptionPlan.findById(planId);
      if (!plan) {
        return res.status(404).json({ success: false, message: "Plan not found" });
      }
    }

    if (!plan && !Number(durationDays)) {
      return res
        .status(400)
        .json({ success: false, message: "A plan or a duration in days is required" });
    }

    const now = new Date();
    const days = Number(durationDays) || plan?.durationDays || 30;
    const current = getSubscriptionWindow(vendor, now);

    const base =
      extend && current.expiresAt && current.expiresAt > now ? current.expiresAt : now;
    const expiresAt = new Date(base.getTime() + days * DAY_MS);

    vendor.subscription = {
      planId: plan?._id || current.planId || null,
      planName: plan?.name || current.planName || "Manual",
      status: "active",
      startDate: now,
      expiresAt,
      maxTables: plan?.maxTables ?? current.maxTables ?? null,
    };

    // Keep the legacy billing fields consistent for the existing UI.
    const legacy = toLegacyPlan(plan?.name || current.planName);
    if (legacy) vendor.subscriptionPlan = legacy;
    if (plan) vendor.subscriptionAmount = Number(plan.price) || 0;
    vendor.subscriptionStatus = "active";
    vendor.subscriptionPaymentStatus = "paid";
    vendor.subscriptionStartDate = now;
    vendor.subscriptionEndDate = expiresAt;
    vendor.nextDueDate = expiresAt;
    vendor.lastPaymentDate = now;
    vendor.gracePeriodEndsAt = null;

    await vendor.save();

    const io = req.app.get("io");
    if (io) {
      io.to(`store:${String(vendor._id)}`).emit("subscription:updated", {
        storeId: String(vendor._id),
        subscription: getSubscriptionWindow(vendor),
      });
    }

    res.status(200).json({
      success: true,
      message: `Plan activated until ${expiresAt.toDateString()}`,
      subscription: getSubscriptionWindow(vendor),
    });
  } catch (error) {
    console.error("Assign Vendor Plan Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// ADMIN — BROADCASTS
// ===================================================
export const sendBroadcast = async (req, res) => {
  try {
    const { title, message, targetAudience } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Broadcast title is required" });
    }
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: "Broadcast message is required" });
    }

    const audience = ["all", "expiring_soon", "expired"].includes(targetAudience)
      ? targetAudience
      : "all";

    const targetStoreIds = await resolveAudienceStoreIds(audience);

    const broadcast = await Broadcast.create({
      title: String(title).trim(),
      message: String(message).trim(),
      targetAudience: audience,
      targetStoreIds,
    });

    const io = req.app.get("io");
    emitBroadcast(io, broadcast);

    res.status(201).json({
      success: true,
      message: `Broadcast sent to ${targetStoreIds.length} vendor(s)`,
      recipients: targetStoreIds.length,
      broadcast: broadcastPayload(broadcast),
    });
  } catch (error) {
    console.error("Send Broadcast Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getAdminBroadcasts = async (req, res) => {
  try {
    const broadcasts = await Broadcast.find()
      .select("title message targetAudience targetStoreIds createdAt")
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      broadcasts: broadcasts.map((b) => ({
        ...broadcastPayload(b),
        recipients: (b.targetStoreIds || []).length,
      })),
    });
  } catch (error) {
    console.error("Get Admin Broadcasts Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// One-click renewal reminder for a single store, from the Expiry watchlist.
export const sendRenewalAlert = async (req, res) => {
  try {
    const { storeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(storeId)) {
      return res.status(400).json({ success: false, message: "Invalid store id" });
    }

    const vendor = await Vendor.findById(storeId);
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Store not found" });
    }

    const window = getSubscriptionWindow(vendor);
    const days = window.daysRemaining;

    const message =
      days === null
        ? "Your DineFlow subscription needs a renewal. Open Billing to keep your QR menu active."
        : days <= 0
        ? "Your DineFlow subscription has expired. Renew now to restore QR ordering for your customers."
        : `Your DineFlow subscription expires in ${days} day(s). Renew now to keep your QR menu active.`;

    const broadcast = await Broadcast.create({
      title: "Subscription renewal reminder",
      message,
      targetAudience: "expiring_soon",
      targetStoreIds: [vendor._id],
    });

    const io = req.app.get("io");
    emitBroadcast(io, broadcast);

    res.status(201).json({
      success: true,
      message: `Renewal alert sent to ${vendor.restaurantName}`,
      broadcast: broadcastPayload(broadcast),
    });
  } catch (error) {
    console.error("Send Renewal Alert Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// PUBLIC / VENDOR — ACTIVE PLANS + VALID OFFERS
// ===================================================
const loadActivePlans = async () => {
  const [plans, offers] = await Promise.all([
    SubscriptionPlan.find({ isActive: true }).sort({ price: 1, createdAt: 1 }),
    PromoOffer.find({ isActive: true }).sort({ createdAt: -1 }),
  ]);

  const now = new Date();
  const validOffers = offers.filter(
    (offer) => !offer.validUntil || new Date(offer.validUntil) >= now
  );

  return { plans, offers: validOffers };
};

export const getActivePlans = async (req, res) => {
  try {
    const { plans, offers } = await loadActivePlans();
    res.status(200).json({ success: true, plans, offers });
  } catch (error) {
    console.error("Get Active Plans Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// VENDOR — VIEW OWN SUBSCRIPTION + PLANS
// ===================================================
export const getVendorSubscription = async (req, res) => {
  try {
    const vendor = await Vendor.findOne(vendorFilterFor(req.user));
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    const { plans, offers } = await loadActivePlans();

    res.status(200).json({
      success: true,
      subscription: getSubscriptionWindow(vendor),
      restaurantName: vendor.restaurantName,
      plans,
      offers,
    });
  } catch (error) {
    console.error("Get Vendor Subscription Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// VENDOR — ACTIVATE / RENEW A PLAN (optional promo code)
// ===================================================
export const activateVendorPlan = async (req, res) => {
  try {
    const { planId, promoCode } = req.body || {};

    if (!planId || !mongoose.Types.ObjectId.isValid(planId)) {
      return res.status(400).json({ success: false, message: "Select a plan to activate" });
    }

    const plan = await SubscriptionPlan.findById(planId);
    if (!plan || !plan.isActive) {
      return res.status(404).json({ success: false, message: "This plan is not available" });
    }

    const vendor = await Vendor.findOne(vendorFilterFor(req.user));
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    let discountPercent = 0;
    let appliedOffer = null;

    if (promoCode && String(promoCode).trim()) {
      const code = String(promoCode).trim().toUpperCase();
      const offer = await PromoOffer.findOne({ code });
      const now = new Date();

      if (!offer || !offer.isActive) {
        return res.status(400).json({ success: false, message: "Invalid promo code" });
      }
      if (offer.validUntil && new Date(offer.validUntil) < now) {
        return res.status(400).json({ success: false, message: "This promo code has expired" });
      }

      discountPercent = Number(offer.discountPercent) || 0;
      appliedOffer = { code: offer.code, discountPercent };
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + Number(plan.durationDays || 30) * DAY_MS);
    const payable = Math.max(
      0,
      Math.round(Number(plan.price || 0) * (1 - discountPercent / 100))
    );

    vendor.subscription = {
      planId: plan._id,
      planName: plan.name,
      status: "active",
      startDate: now,
      expiresAt,
      maxTables: plan.maxTables ?? null,
    };

    // Keep legacy billing fields in sync so billing/payment screens stay valid.
    const legacy = toLegacyPlan(plan.name);
    if (legacy) vendor.subscriptionPlan = legacy;
    vendor.subscriptionAmount = payable;
    vendor.subscriptionStatus = "active";
    vendor.subscriptionPaymentStatus = "paid";
    vendor.subscriptionStartDate = now;
    vendor.subscriptionEndDate = expiresAt;
    vendor.nextDueDate = expiresAt;
    vendor.lastPaymentDate = now;
    vendor.gracePeriodEndsAt = null;

    await vendor.save();

    const io = req.app.get("io");
    if (io) {
      const subscription = getSubscriptionWindow(vendor);
      io.to(`store:${String(vendor._id)}`).emit("subscription:updated", {
        storeId: String(vendor._id),
        subscription,
      });
      io.emit("subscription-payment-updated", {
        vendorId: String(vendor._id),
        restaurantName: vendor.restaurantName,
        paymentStatus: "paid",
        plan: vendor.subscriptionPlan,
      });
    }

    res.status(200).json({
      success: true,
      message: `${plan.name} activated for ${plan.durationDays} day(s)`,
      appliedOffer,
      amountPaid: payable,
      subscription: getSubscriptionWindow(vendor),
    });
  } catch (error) {
    console.error("Activate Vendor Plan Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================================================
// VENDOR — RECEIVED BROADCASTS
// ===================================================
export const getVendorBroadcasts = async (req, res) => {
  try {
    const vendor = await Vendor.findOne(vendorFilterFor(req.user)).select("_id");

    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    const broadcasts = await Broadcast.find({
      $or: [{ targetAudience: "all" }, { targetStoreIds: vendor._id }],
    })
      .select("title message targetAudience createdAt")
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({
      success: true,
      broadcasts: broadcasts.map(broadcastPayload),
    });
  } catch (error) {
    console.error("Get Vendor Broadcasts Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
