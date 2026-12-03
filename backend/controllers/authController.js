import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Vendor from "../models/Vendor.js";
import generateToken from "../utils/generateToken.js";
import { ensureDefaultCategories } from "../utils/defaultCategories.js";



const DUPLICATE_EMAIL_MESSAGE =
  "An account with this email already exists. Try signing in.";

/**
 * Turn a driver/validation error into a status + JSON body that names the
 * exact cause (stage, field errors, driver message) instead of "Server Error".
 */
const errorPayload = (error, stage) => {
  const base = { success: false, stage };

  if (error?.name === "ValidationError") {
    const details = Object.entries(error.errors || {}).map(
      ([field, fieldError]) => `${field}: ${fieldError.message}`
    );
    return {
      status: 400,
      body: {
        ...base,
        message: `Validation failed — ${details.join("; ")}`,
        details,
      },
    };
  }

  if (error?.code === 11000) {
    const field =
      Object.keys(error.keyPattern || error.keyValue || { email: 1 })[0] || "email";
    return {
      status: 409,
      body: {
        ...base,
        message:
          field === "email"
            ? DUPLICATE_EMAIL_MESSAGE
            : `A record with this ${field} already exists.`,
        details: [error.message],
      },
    };
  }

  if (error?.name === "CastError") {
    return {
      status: 400,
      body: {
        ...base,
        message: `Invalid ${error.path}: ${error.value}`,
        details: [error.message],
      },
    };
  }

  if (
    [
      "MongooseServerSelectionError",
      "MongoNetworkError",
      "MongoTimeoutError",
      "MongoServerError",
    ].includes(error?.name)
  ) {
    return {
      status: 503,
      body: {
        ...base,
        message: `Database error: ${error.message}`,
        details: [error.name, error.code].filter(Boolean),
      },
    };
  }

  return {
    status: 500,
    body: {
      ...base,
      message: error?.message || "Unknown server error",
      details: [error?.name, error?.code].filter(Boolean),
    },
  };
};

const logRegisterFailure = (stage, error, context = {}) => {
  console.error(`[auth/register] ${stage} failed`, {
    ...context,
    name: error?.name,
    code: error?.code,
    message: error?.message,
  });
  if (error?.stack) console.error(error.stack);
};

/** Undo a half-written signup so the email is free to retry. */
const rollbackSignup = async ({ userId, vendorId, reason }) => {
  try {
    if (vendorId) await Vendor.deleteOne({ _id: vendorId });
    if (userId) await User.deleteOne({ _id: userId });
    console.warn(`[auth/register] rollback complete (${reason})`, {
      userId: userId ? String(userId) : null,
      vendorId: vendorId ? String(vendorId) : null,
    });
  } catch (rollbackError) {
    console.error(
      "[auth/register] rollback FAILED — rows left behind, clean up manually",
      {
        userId: userId ? String(userId) : null,
        vendorId: vendorId ? String(vendorId) : null,
        name: rollbackError?.name,
        message: rollbackError?.message,
      }
    );
  }
};

// REGISTER (public self-serve vendor signup — 14-day trial)
export const register = async (req, res) => {
  const { restaurantName, ownerName, email, password } = req.body || {};
  const normalizedEmail = email ? String(email).trim().toLowerCase() : "";
  const logContext = { email: normalizedEmail, restaurantName };

  if (!restaurantName || !ownerName || !email || !password) {
    return res.status(400).json({
      success: false,
      stage: "validation",
      message: "Restaurant name, owner name, email and password are required",
      details: Object.entries({ restaurantName, ownerName, email, password })
        .filter(([, value]) => !value)
        .map(([field]) => `${field} is missing`),
    });
  }

  if (String(password).length < 6) {
    return res.status(400).json({
      success: false,
      stage: "validation",
      message: "Password must be at least 6 characters",
      details: [`received ${String(password).length} characters`],
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      stage: "validation",
      message: `Enter a valid email address (received "${normalizedEmail}")`,
    });
  }

  let owner = null;
  let vendor = null;

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      console.warn(
        `[auth/register] duplicate email rejected: ${normalizedEmail} (existing user ${existingUser._id})`
      );
      return res.status(409).json({
        success: false,
        stage: "duplicate-email",
        message: DUPLICATE_EMAIL_MESSAGE,
        details: [`${normalizedEmail} is already registered`],
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    try {
      owner = await User.create({
        name: String(ownerName).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: "vendorAdmin",
        vendorId: null,
        isActive: true,
      });
    } catch (userError) {
      logRegisterFailure("user insert", userError, logContext);
      const { status, body } = errorPayload(userError, "user-insert");
      return res.status(status).json(body);
    }

    console.log(`[auth/register] user created: ${owner._id} (${normalizedEmail})`);

    // 14-day free trial
    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + 14);

    try {
      vendor = await Vendor.create({
        restaurantName: String(restaurantName).trim(),
        ownerId: owner._id,
        subscriptionPlan: "free",
        billingCycle: "monthly",
        subscriptionAmount: 0,
        subscriptionStatus: "trial",
        subscriptionPaymentStatus: "pending",
        subscriptionStartDate: now,
        subscriptionEndDate: trialEnd,
        nextDueDate: trialEnd,
        subscription: {
          planName: "Free Trial",
          status: "trial",
          startDate: now,
          expiresAt: trialEnd,
          maxTables: 5,
        },
      });
    } catch (vendorError) {
      logRegisterFailure("vendor insert", vendorError, {
        ...logContext,
        userId: String(owner._id),
      });
      await rollbackSignup({
        userId: owner._id,
        reason: "vendor insert failed",
      });
      const { status, body } = errorPayload(vendorError, "vendor-insert");
      return res.status(status).json(body);
    }

    try {
      owner.vendorId = vendor._id;
      await owner.save();
    } catch (linkError) {
      logRegisterFailure("vendor link", linkError, {
        ...logContext,
        userId: String(owner._id),
        vendorId: String(vendor._id),
      });
      await rollbackSignup({
        userId: owner._id,
        vendorId: vendor._id,
        reason: "vendor link failed",
      });
      const { status, body } = errorPayload(linkError, "vendor-link");
      return res.status(status).json(body);
    }

    // Give the new restaurant a usable menu structure out of the box.
    let seededCategories = 0;
    try {
      const created = await ensureDefaultCategories(vendor._id);
      seededCategories = created.length;
      console.log(
        `[auth/register] seeded ${seededCategories} default categories for vendor ${vendor._id}`
      );
    } catch (seedError) {
      // Never fail signup because of starter data — the vendor can load them
      // from the Menu page instead.
      console.error("[auth/register] default category seeding failed", {
        vendorId: String(vendor._id),
        name: seedError?.name,
        message: seedError?.message,
      });
      if (seedError?.stack) console.error(seedError.stack);
    }

    const token = generateToken(owner._id, owner.role);

    res.status(201).json({
      success: true,
      message: "Account created. Your 14-day free trial has started.",
      seededCategories,
      token,
      user: {
        _id: owner._id,
        name: owner.name,
        email: owner.email,
        role: owner.role,
        vendorId: owner.vendorId,
      },
    });
  } catch (error) {
    logRegisterFailure("unexpected", error, logContext);
    const { status, body } = errorPayload(error, "register");
    res.status(status).json(body);
  }
};

// LOGIN
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({
      email: email.toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check active status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is disabled",
      });
    }

    // Compare password
    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate JWT
    const token = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: "Login successful",

      token,

      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        vendorId: user.vendorId,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);

    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};