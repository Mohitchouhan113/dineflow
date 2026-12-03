import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Vendor from "../models/Vendor.js";
import Razorpay from "razorpay";
import { normalizeHappyHour } from "../utils/happyHour.js";

// =============================
// GET VENDOR SETTINGS
// =============================
export const getVendorSettings = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ ownerId: req.user._id });
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    const user = await User.findById(req.user._id).select("name email");

    res.status(200).json({
      success: true,
      vendor: {
        _id: vendor._id,
        restaurantName: vendor.restaurantName,
        ownerName: user.name,
        email: user.email,
        phone: vendor.phone || "",
        city: vendor.city || "",
        address: vendor.address || "",
        isOpen: vendor.isOpen,
        googleReviewUrl: vendor.googleReviewUrl || "",
        wifiPassword: vendor.wifiPassword || "",
        happyHour: normalizeHappyHour(vendor.happyHour),
        openingTime: vendor.openingTime,
        closingTime: vendor.closingTime,
        gstPercentage: vendor.gstPercentage,
        serviceChargePercentage: vendor.serviceChargePercentage,
        minimumOrderAmount: vendor.minimumOrderAmount,
        acceptCash: vendor.acceptCash,
        acceptOnline: vendor.acceptOnline,
        autoFreeTableOnOnlinePayment: vendor.autoFreeTableOnOnlinePayment || false,
        latitude: vendor.latitude ?? null,
        longitude: vendor.longitude ?? null,
        geofenceRadiusMeters: vendor.geofenceRadiusMeters ?? 150,
        enableGeofencing: !!vendor.enableGeofencing,
        subscriptionPlan: vendor.subscriptionPlan,
        subscription: vendor.subscription || null,
      },
    });
  } catch (error) {
    console.error("Get Vendor Settings Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =============================
// UPDATE VENDOR SETTINGS
// =============================
export const updateVendorSettings = async (req, res) => {
  try {
    const {
      restaurantName, ownerName, phone, city, address,
      isOpen, openingTime, closingTime,
      gstPercentage, serviceChargePercentage, minimumOrderAmount,
      acceptCash, acceptOnline, autoFreeTableOnOnlinePayment,
      latitude, longitude, geofenceRadiusMeters, enableGeofencing,
      googleReviewUrl, wifiPassword, happyHour,
    } = req.body;

    const vendor = await Vendor.findOne({ ownerId: req.user._id });
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    // Update vendor fields
    if (restaurantName !== undefined) vendor.restaurantName = restaurantName;
    if (phone !== undefined) vendor.phone = phone;
    if (city !== undefined) vendor.city = city;
    if (address !== undefined) vendor.address = address;
    // Explicit boolean check: `false` must persist and never be skipped by a
    // truthiness test.
    if (typeof isOpen === "boolean") vendor.isOpen = isOpen;

    if (googleReviewUrl !== undefined) {
      vendor.googleReviewUrl = String(googleReviewUrl || "").trim();
    }
    if (wifiPassword !== undefined) {
      vendor.wifiPassword = String(wifiPassword || "").trim();
    }
    if (happyHour !== undefined && happyHour !== null) {
      vendor.happyHour = normalizeHappyHour(happyHour);
    }
    if (openingTime !== undefined) vendor.openingTime = openingTime;
    if (closingTime !== undefined) vendor.closingTime = closingTime;
    if (gstPercentage !== undefined) vendor.gstPercentage = Number(gstPercentage);
    if (serviceChargePercentage !== undefined) vendor.serviceChargePercentage = Number(serviceChargePercentage);
    if (minimumOrderAmount !== undefined) vendor.minimumOrderAmount = Number(minimumOrderAmount);
    if (acceptCash !== undefined) vendor.acceptCash = acceptCash;
    if (acceptOnline !== undefined) vendor.acceptOnline = acceptOnline;
    if (autoFreeTableOnOnlinePayment !== undefined) {
      vendor.autoFreeTableOnOnlinePayment = !!autoFreeTableOnOnlinePayment;
    }

    // Anti-fake-order geofence
    if (latitude !== undefined && longitude !== undefined) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid restaurant coordinates",
        });
      }
      vendor.latitude = lat;
      vendor.longitude = lng;

      // Capturing the location switches protection on automatically.
      if (enableGeofencing === undefined) vendor.enableGeofencing = true;
    }

    if (geofenceRadiusMeters !== undefined) {
      const radius = Number(geofenceRadiusMeters);
      if (!Number.isFinite(radius) || radius < 10 || radius > 5000) {
        return res.status(400).json({
          success: false,
          message: "Geofence radius must be between 10 and 5000 meters",
        });
      }
      vendor.geofenceRadiusMeters = radius;
    }

    if (enableGeofencing !== undefined) {
      vendor.enableGeofencing = !!enableGeofencing;
    }

    await vendor.save();

    // Push the new open/closed state to the restaurant's live rooms so the
    // sidebar badge, dashboards and QR menu switch instantly.
    if (typeof isOpen === "boolean") {
      const io = req.app.get("io");
      if (io) {
        const payload = {
          storeId: String(vendor._id),
          isOpen: vendor.isOpen,
          restaurantName: vendor.restaurantName,
        };
        io.to(`store:${String(vendor._id)}`).emit("store:updated", payload);
        io.to(`vendor:${String(vendor._id)}`).emit("store:updated", payload);
      }
    }

    // Update owner name if changed
    if (ownerName !== undefined) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.name = ownerName;
        await user.save();
      }
    }

    res.status(200).json({
      success: true,
      message: "Settings updated successfully",
      vendor: {
        _id: vendor._id,
        restaurantName: vendor.restaurantName,
        ownerName: ownerName || (await User.findById(req.user._id).select("name")).name,
        email: (await User.findById(req.user._id).select("email")).email,
        phone: vendor.phone,
        city: vendor.city,
        address: vendor.address,
        isOpen: vendor.isOpen,
        googleReviewUrl: vendor.googleReviewUrl || "",
        wifiPassword: vendor.wifiPassword || "",
        happyHour: normalizeHappyHour(vendor.happyHour),
        openingTime: vendor.openingTime,
        closingTime: vendor.closingTime,
        gstPercentage: vendor.gstPercentage,
        serviceChargePercentage: vendor.serviceChargePercentage,
        minimumOrderAmount: vendor.minimumOrderAmount,
        acceptCash: vendor.acceptCash,
        acceptOnline: vendor.acceptOnline,
        autoFreeTableOnOnlinePayment: vendor.autoFreeTableOnOnlinePayment || false,
        latitude: vendor.latitude ?? null,
        longitude: vendor.longitude ?? null,
        geofenceRadiusMeters: vendor.geofenceRadiusMeters ?? 150,
        enableGeofencing: !!vendor.enableGeofencing,
      },
    });
  } catch (error) {
    console.error("Update Vendor Settings Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =============================
// GET VENDOR PUBLIC INFO (for sidebar/dashboard)
// =============================
export const getVendorPublicInfo = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ ownerId: req.user._id }).select(
      "restaurantName city isOpen phone logo wifiPassword googleReviewUrl"
    );
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    const user = await User.findById(req.user._id).select("name");
    res.status(200).json({
      success: true,
      restaurantName: vendor.restaurantName,
      city: vendor.city || "",
      isOpen: vendor.isOpen,
      logo: vendor.logo || "",
      wifiPassword: vendor.wifiPassword || "",
      googleReviewUrl: vendor.googleReviewUrl || "",
      ownerName: user?.name || "",
    });
  } catch (error) {
    console.error("Get Vendor Public Info Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =============================
// CHANGE PASSWORD
// =============================
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current and new password are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters" });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.status(200).json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    console.error("Change Password Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =============================
// GET VENDOR PAYMENT SETTINGS
// =============================
export const getPaymentSettings = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ ownerId: req.user._id });
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    const ps = vendor.paymentSettings || {};
    res.status(200).json({
      success: true,
      paymentSettings: {
        razorpayKeyId: ps.razorpayKeyId || "",
        razorpayKeySecret: ps.razorpayKeySecret ? "••••••" + ps.razorpayKeySecret.slice(-4) : "",
        upiId: ps.upiId || "",
        isGatewayActive: ps.isGatewayActive || false,
        hasCredentials: !!(ps.razorpayKeyId && ps.razorpayKeySecret),
      },
    });
  } catch (error) {
    console.error("Get Payment Settings Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =============================
// UPDATE VENDOR PAYMENT SETTINGS
// =============================
export const updatePaymentSettings = async (req, res) => {
  try {
    const { razorpayKeyId, razorpayKeySecret, upiId, isGatewayActive } = req.body;

    const vendor = await Vendor.findOne({ ownerId: req.user._id });
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    // Initialize paymentSettings if not present
    if (!vendor.paymentSettings) {
      vendor.paymentSettings = {};
    }

    // Update fields (only if provided)
    if (razorpayKeyId !== undefined) vendor.paymentSettings.razorpayKeyId = razorpayKeyId.trim();
    if (razorpayKeySecret !== undefined && razorpayKeySecret !== "") {
      // Only update if not a masked placeholder
      if (!razorpayKeySecret.startsWith("••••")) {
        vendor.paymentSettings.razorpayKeySecret = razorpayKeySecret.trim();
      }
    }
    if (upiId !== undefined) vendor.paymentSettings.upiId = upiId.trim();
    if (isGatewayActive !== undefined) vendor.paymentSettings.isGatewayActive = !!isGatewayActive;

    // Validate: if enabling gateway, both keyId and keySecret must be present
    if (vendor.paymentSettings.isGatewayActive) {
      if (!vendor.paymentSettings.razorpayKeyId || !vendor.paymentSettings.razorpayKeySecret) {
        return res.status(400).json({
          success: false,
          message: "Both Razorpay Key ID and Key Secret are required to enable online payments",
        });
      }

      // Validate Razorpay credentials by making a test API call
      try {
        const testInstance = new Razorpay({
          key_id: vendor.paymentSettings.razorpayKeyId,
          key_secret: vendor.paymentSettings.razorpayKeySecret,
        });
        // Fetch one order to validate credentials (Razorpay API test)
        await testInstance.orders.all({ count: 1 });
      } catch (rpError) {
        return res.status(400).json({
          success: false,
          message: "Invalid Razorpay credentials. Please verify your Key ID and Key Secret.",
        });
      }
    }

    await vendor.save();

    const ps = vendor.paymentSettings;
    res.status(200).json({
      success: true,
      message: vendor.paymentSettings.isGatewayActive
        ? "Payment gateway enabled successfully"
        : "Payment settings saved successfully",
      paymentSettings: {
        razorpayKeyId: ps.razorpayKeyId || "",
        razorpayKeySecret: ps.razorpayKeySecret ? "••••••" + ps.razorpayKeySecret.slice(-4) : "",
        upiId: ps.upiId || "",
        isGatewayActive: ps.isGatewayActive || false,
        hasCredentials: !!(ps.razorpayKeyId && ps.razorpayKeySecret),
      },
    });
  } catch (error) {
    console.error("Update Payment Settings Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
