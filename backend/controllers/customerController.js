import Customer from "../models/Customer.js";

/** Keep only digits, and drop the country code for Indian numbers. */
export const normalizePhone = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length > 10) return digits.slice(-10);
  return digits;
};

/**
 * Upsert one visit for a guest phone. Never throws into the order flow.
 */
export const recordCustomerVisit = async ({ vendorId, phone, name, amount }) => {
  const normalized = normalizePhone(phone);
  if (!normalized || normalized.length < 10) return null;

  try {
    const update = {
      $inc: {
        totalOrders: 1,
        totalSpent: Math.max(0, Number(amount) || 0),
      },
      $set: { lastVisit: new Date() },
      $setOnInsert: { vendorId },
    };

    if (name && String(name).trim()) {
      update.$set.name = String(name).trim().slice(0, 80);
    }

    return await Customer.findOneAndUpdate(
      { vendorId, phone: normalized },
      update,
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    // A duplicate race is harmless — the next visit will aggregate normally.
    if (error?.code !== 11000) {
      console.error("Record customer visit error:", error);
    }
    return null;
  }
};

// ==============================
// GET /api/vendor/customers
// ==============================
export const getVendorCustomers = async (req, res) => {
  try {
    const vendorId = req.user.vendorId;
    if (!vendorId) {
      return res.status(403).json({ success: false, message: "Vendor access required" });
    }

    const customers = await Customer.find({ vendorId })
      .sort({ lastVisit: -1, totalSpent: -1 })
      .limit(500)
      .lean();

    const repeatGuests = customers.filter((c) => (c.totalOrders || 0) > 1).length;
    const totalSpent = customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0);

    res.status(200).json({
      success: true,
      count: customers.length,
      stats: {
        customers: customers.length,
        repeatGuests,
        totalSpent: Math.round(totalSpent),
      },
      customers: customers.map((c) => ({
        _id: c._id,
        name: c.name || "",
        phone: c.phone,
        totalOrders: c.totalOrders || 0,
        totalSpent: Math.round((c.totalSpent || 0) * 100) / 100,
        lastVisit: c.lastVisit,
      })),
    });
  } catch (error) {
    console.error("Get Vendor Customers Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
