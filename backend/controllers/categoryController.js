import Category from "../models/Category.js";
import cloudinary, {
  uploadToCloudinary,
} from "../config/cloudinary.js";
import { ensureDefaultCategories } from "../utils/defaultCategories.js";

// Uploaded file wins; otherwise an image URL typed in the modal is stored as-is.
const resolveCategoryImage = async (file, imageUrl) => {
  if (file) {
    const uploaded = await uploadToCloudinary(file.buffer);
    return { image: uploaded.secure_url, imagePublicId: uploaded.public_id };
  }

  if (typeof imageUrl === "string") {
    return { image: imageUrl.trim(), imagePublicId: "" };
  }

  return null;
};

const destroyCategoryImage = async (publicId) => {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("Old category image delete error:", error);
  }
};

// ==============================
// CREATE CATEGORY
// ==============================
export const createCategory = async (req, res) => {
  try {
    const { name, description, image, imageUrl } = req.body;
    const imageValue = imageUrl !== undefined ? imageUrl : image;

    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name is required",
      });
    }

    if (!req.user.vendorId) {
      return res.status(400).json({
        success: false,
        message: "Vendor is not linked with this account",
      });
    }

    const existingCategory = await Category.findOne({
      vendorId: req.user.vendorId,
      name: name.trim(),
    });

    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: "Category already exists",
      });
    }

    const uploadedImage = await resolveCategoryImage(req.file, imageValue);

    const category = await Category.create({
      vendorId: req.user.vendorId,
      name: name.trim(),
      description: description?.trim() || "",
      ...(uploadedImage || {}),
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    console.error("Create Category Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// LOAD DEFAULT CATEGORIES (existing vendors with none)
// ==============================
export const loadDefaultCategories = async (req, res) => {
  try {
    if (!req.user.vendorId) {
      return res.status(400).json({
        success: false,
        message: "Vendor is not linked with this account",
      });
    }

    const created = await ensureDefaultCategories(req.user.vendorId);

    const categories = await Category.find({
      vendorId: req.user.vendorId,
    }).sort({ createdAt: 1 });

    res.status(created.length ? 201 : 200).json({
      success: true,
      message: created.length
        ? `${created.length} default categories added`
        : "Default categories already exist",
      createdCount: created.length,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error("Load Default Categories Error:", error);

    res.status(500).json({
      success: false,
      message: "Could not create default categories",
      details: [error?.name, error?.message].filter(Boolean),
    });
  }
};

// ==============================
// GET ALL CATEGORIES
// ==============================
export const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find({
      vendorId: req.user.vendorId,
    }).sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error("Get Categories Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// GET SINGLE CATEGORY
// ==============================
export const getCategoryById = async (req, res) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    res.status(200).json({
      success: true,
      category,
    });
  } catch (error) {
    console.error("Get Category Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// UPDATE CATEGORY
// ==============================
export const updateCategory = async (req, res) => {
  try {
    const { name, description, image, imageUrl } = req.body;
    const imageValue = imageUrl !== undefined ? imageUrl : image;

    const category = await Category.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    if (name?.trim() && name.trim() !== category.name) {
      const duplicateCategory = await Category.findOne({
        vendorId: req.user.vendorId,
        name: name.trim(),
        _id: { $ne: category._id },
      });

      if (duplicateCategory) {
        return res.status(400).json({
          success: false,
          message: "Category name already exists",
        });
      }

      category.name = name.trim();
    }

    if (description !== undefined) {
      category.description = description.trim();
    }

    if (req.file || imageValue !== undefined) {
      const uploadedImage = await resolveCategoryImage(req.file, imageValue);

      // Skip a no-op save so an unchanged Cloudinary image is never deleted.
      if (uploadedImage && uploadedImage.image !== category.image) {
        await destroyCategoryImage(category.imagePublicId);
        category.image = uploadedImage.image;
        category.imagePublicId = uploadedImage.imagePublicId;
      }
    }

    await category.save();

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    console.error("Update Category Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ==============================
// CATEGORY STATUS
// ==============================
export const updateCategoryStatus = async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const category = await Category.findOne({
      _id: req.params.id,
      vendorId: req.user.vendorId,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    category.isActive = isActive;

    await category.save();

    res.status(200).json({
      success: true,
      message: isActive
        ? "Category activated successfully"
        : "Category deactivated successfully",
      category,
    });
  } catch (error) {
    console.error("Category Status Error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};