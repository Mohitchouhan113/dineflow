import Category from "../models/Category.js";

// Starter categories created for every new restaurant so the menu form is
// never blocked by an empty category dropdown.
export const DEFAULT_CATEGORIES = [
  "Starters",
  "Main Course",
  "Breads",
  "Rice & Biryani",
  "Beverages",
  "Desserts",
];

/**
 * Create any missing default categories for a vendor.
 * Safe to call repeatedly — existing (case-insensitive) names are skipped.
 */
export const ensureDefaultCategories = async (vendorId) => {
  if (!vendorId) return [];

  const existing = await Category.find({ vendorId }).select("name").lean();
  const existingNames = new Set(
    existing.map((category) => String(category.name || "").trim().toLowerCase())
  );

  const missing = DEFAULT_CATEGORIES.filter(
    (name) => !existingNames.has(name.toLowerCase())
  );

  if (missing.length === 0) return [];

  const created = [];

  for (const name of missing) {
    const category = await Category.findOneAndUpdate(
      { vendorId, name },
      { $setOnInsert: { vendorId, name, description: "", isActive: true } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    created.push(category);
  }

  return created;
};

export default ensureDefaultCategories;
