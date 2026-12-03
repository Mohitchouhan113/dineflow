import mongoose from "mongoose";
import MenuItem from "../models/MenuItem.js";
import Category from "../models/Category.js";
import cloudinary, {
  uploadToCloudinary,
} from "../config/cloudinary.js";

const DEFAULT_PREP_MINUTES = 10;

// Clamp the kitchen estimate to a sane 1–240 minute window.
const normalizePrepTime = (value) => {
  const numeric = Number(value);

  if (!Number.isFinite(numeric) || numeric <= 0) return DEFAULT_PREP_MINUTES;

  return Math.min(240, Math.max(1, Math.round(numeric)));
};


// ==============================
// CREATE MENU ITEM
// ==============================
export const createMenuItem = async (req, res) => {
  try {
    const {
      categoryId,
      name,
      description,
      price,
      foodType,
      prepTimeMinutes,
      isRecommendedAddon,
      pairedCategory,
    } = req.body;

    if (
      !categoryId ||
      !name?.trim() ||
      price === undefined ||
      !foodType
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Category, name, price and food type are required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    if (!["veg", "nonVeg"].includes(foodType)) {
      return res.status(400).json({
        success: false,
        message: "foodType must be veg or nonVeg",
      });
    }

    const numericPrice = Number(price);

    if (
      Number.isNaN(numericPrice) ||
      numericPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid positive number",
      });
    }

    const category = await Category.findOne({
      _id: categoryId,
      vendorId: req.user.vendorId,
      isActive: true,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Valid category not found",
      });
    }

   let imageUrl = "";
let imagePublicId = "";

// ==============================
// CLOUDINARY IMAGE UPLOAD
// ==============================
if (req.file) {

  console.log("FILE RECEIVED:", {
    originalname: req.file.originalname,
    mimetype: req.file.mimetype,
    size: req.file.size,
  });

  console.log("Starting Cloudinary upload...");

  const uploadedImage = await uploadToCloudinary(
    req.file.buffer
  );

  console.log(
    "Cloudinary upload success:",
    uploadedImage.secure_url
  );

  imageUrl = uploadedImage.secure_url;
  imagePublicId = uploadedImage.public_id;
}
    const menuItem = await MenuItem.create({
      vendorId: req.user.vendorId,
      categoryId,
      name: name.trim(),
      description: description?.trim() || "",
      price: numericPrice,
      image: imageUrl,
      imagePublicId,
      foodType,
      prepTimeMinutes: normalizePrepTime(prepTimeMinutes),
      isRecommendedAddon:
        isRecommendedAddon === true ||
        isRecommendedAddon === "true" ||
        isRecommendedAddon === "1",
      pairedCategory: pairedCategory?.trim() || "",
    });

    res.status(201).json({
      success: true,
      message: "Menu item created successfully",
      menuItem,
    });
  } catch (error) {
    console.error("Create Menu Item Error:", error);

    res.status(500).json({
      success: false,
      message:
        error.message || "Server error",
    });
  }
};

// ==============================
// GET ALL MENU ITEMS
// ==============================
export const getAllMenuItems = async (req, res) => {
  try {
    const menuItems = await MenuItem.find({
      vendorId: req.user.vendorId,
    })
      .populate("categoryId", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: menuItems.length,
      menuItems,
    });
  } catch (error) {
    console.error("Get Menu Items Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// GET SINGLE MENU ITEM
// ==============================
export const getMenuItemById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID",
      });
    }

    const menuItem = await MenuItem.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    }).populate("categoryId", "name");

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    res.status(200).json({
      success: true,
      menuItem,
    });
  } catch (error) {
    console.error("Get Menu Item Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// UPDATE MENU ITEM
// ==============================
export const updateMenuItem = async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID",
      });
    }

    const {
      categoryId,
      name,
      description,
      price,
      foodType,
      prepTimeMinutes,
      isRecommendedAddon,
      pairedCategory,
    } = req.body;

    const menuItem = await MenuItem.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    if (categoryId) {
      if (
        !mongoose.Types.ObjectId.isValid(categoryId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      const category = await Category.findOne({
        _id: categoryId,
        vendorId: req.user.vendorId,
        isActive: true,
      });

      if (!category) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }

      menuItem.categoryId = categoryId;
    }

    if (name?.trim()) {
      menuItem.name = name.trim();
    }

    if (description !== undefined) {
      menuItem.description =
        description.trim();
    }

    if (price !== undefined) {
      const numericPrice = Number(price);

      if (
        Number.isNaN(numericPrice) ||
        numericPrice < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Price must be valid",
        });
      }

      menuItem.price = numericPrice;
    }

    if (prepTimeMinutes !== undefined && prepTimeMinutes !== "") {
      menuItem.prepTimeMinutes = normalizePrepTime(prepTimeMinutes);
    }

    if (isRecommendedAddon !== undefined) {
      menuItem.isRecommendedAddon =
        isRecommendedAddon === true ||
        isRecommendedAddon === "true" ||
        isRecommendedAddon === "1";
    }

    if (pairedCategory !== undefined) {
      menuItem.pairedCategory = String(pairedCategory || "").trim();
    }

    if (foodType !== undefined) {
      if (
        !["veg", "nonVeg"].includes(foodType)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "foodType must be veg or nonVeg",
        });
      }

      menuItem.foodType = foodType;
    }

    // NEW IMAGE UPLOAD
    if (req.file) {
      // delete previous Cloudinary image
      if (menuItem.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(
            menuItem.imagePublicId
          );
        } catch (deleteError) {
          console.error(
            "Old image delete error:",
            deleteError
          );
        }
      }

      const uploadedImage =
        await uploadToCloudinary(
          req.file.buffer
        );

      menuItem.image =
        uploadedImage.secure_url;

      menuItem.imagePublicId =
        uploadedImage.public_id;
    }

    await menuItem.save();

    res.status(200).json({
      success: true,
      message: "Menu item updated successfully",
      menuItem,
    });
  } catch (error) {
    console.error("Update Menu Item Error:", error);

    res.status(500).json({
      success: false,
      message:
        error.message || "Server error",
    });
  }
};

// ==============================
// UPDATE AVAILABILITY
// ==============================
export const updateMenuItemAvailability = async (req, res) => {
  try {
    const { isAvailable } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID",
      });
    }

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isAvailable must be true or false",
      });
    }

    const menuItem = await MenuItem.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    menuItem.isAvailable = isAvailable;

    await menuItem.save();

    // Live "Sold Out" — customers and other vendor/chef tabs react instantly.
    try {
      const io = req.app.get("io");
      if (io) {
        const payload = {
          menuItemId: String(menuItem._id),
          vendorId: String(menuItem.vendorId),
          isAvailable,
          name: menuItem.name,
        };
        io.to(`store:${String(menuItem.vendorId)}`).emit("menu:updated", payload);
        io.to(`vendor:${String(menuItem.vendorId)}`).emit("menu:updated", payload);
      }
    } catch (socketError) {
      console.error("Menu availability socket error:", socketError);
    }

    res.status(200).json({
      success: true,
      message: isAvailable
        ? "Menu item is now available"
        : "Menu item is now unavailable",
      menuItem,
    });
  } catch (error) {
    console.error("Availability Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// CHEF KDS — LIVE MENU + 1-TAP SOLD OUT
// ==============================
const emitMenuAvailability = (io, menuItem) => {
  if (!io) return;
  const payload = {
    menuItemId: String(menuItem._id),
    vendorId: String(menuItem.vendorId),
    isAvailable: menuItem.isAvailable,
    name: menuItem.name,
  };
  io.to(`store:${String(menuItem.vendorId)}`).emit("menu:updated", payload);
  io.to(`vendor:${String(menuItem.vendorId)}`).emit("menu:updated", payload);
};

export const getChefMenu = async (req, res) => {
  try {
    if (!req.user.vendorId) {
      return res.status(403).json({ success: false, message: "No store linked to this chef" });
    }

    const menuItems = await MenuItem.find({
      vendorId: req.user.vendorId,
      isActive: true,
    })
      .populate("categoryId", "name")
      .sort({ name: 1 });

    res.status(200).json({ success: true, count: menuItems.length, menuItems });
  } catch (error) {
    console.error("Chef Menu Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updateChefMenuAvailability = async (req, res) => {
  try {
    const { isAvailable } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid menu item ID" });
    }

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({ success: false, message: "isAvailable must be true or false" });
    }

    const menuItem = await MenuItem.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!menuItem) {
      return res.status(404).json({ success: false, message: "Menu item not found" });
    }

    menuItem.isAvailable = isAvailable;
    await menuItem.save();

    emitMenuAvailability(req.app.get("io"), menuItem);

    res.status(200).json({
      success: true,
      message: isAvailable ? "Marked in stock" : "Marked sold out for today",
      menuItem,
    });
  } catch (error) {
    console.error("Chef Availability Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};