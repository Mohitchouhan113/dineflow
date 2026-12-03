import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  Edit2,
  Search,
  Filter,
  Upload,
  X,
  Tag,
} from "lucide-react";

import {
  Card,
  CardContent,
} from "../../components/ui/Card";

import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import ImageUploader from "../../components/ui/ImageUploader";

import api from "../../api/axios";
import { showToast } from "../../components/ui/Toast";
import { getFoodImage } from "../../utils/getFoodImage";
import useSubscriptionLimits from '../../hooks/useSubscriptionLimits';


export default function Menu() {
  const { isAtLimit, getUsage, isRestricted } = useSubscriptionLimits();
  // ========================================
  // URL SEARCH PARAMS
  // ========================================

  const [searchParams, setSearchParams] = useSearchParams();

  // ========================================
  // DATA
  // ========================================

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState("");

  // ========================================
  // MODAL
  // ========================================

  const [isModalOpen, setIsModalOpen] =
    useState(false);

  const [editingItem, setEditingItem] =
    useState(null);

  // ========================================
  // SEARCH — synced with URL ?search= param
  // ========================================

  const searchQuery = searchParams.get("search") || "";

  const setSearchQuery = (value) => {
    if (value.trim()) {
      setSearchParams({ search: value.trim() }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  // ========================================
  // FILTERS
  // ========================================

  const [filters, setFilters] = useState({
    category: "all",
    foodType: "all",
    availability: "all",
  });

  const [showFilterPanel, setShowFilterPanel] = useState(false);

  // Helper: safely extract categoryId._id
  const getCategoryId = (item) =>
    typeof item.categoryId === "object"
      ? item.categoryId?._id
      : item.categoryId;

  // Count active filters
  const activeFilterCount =
    (filters.category !== "all" ? 1 : 0) +
    (filters.foodType !== "all" ? 1 : 0) +
    (filters.availability !== "all" ? 1 : 0);

  const clearFilters = () => {
    setFilters({
      category: "all",
      foodType: "all",
      availability: "all",
    });
    setShowFilterPanel(false);
  };

  // Close filter panel when clicking outside
  const filterRef = React.useRef(null);

  React.useEffect(() => {
    if (!showFilterPanel) return;
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setShowFilterPanel(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showFilterPanel]);

  // ========================================
  // CATEGORY CREATION
  // ========================================

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryFormName, setCategoryFormName] = useState("");
  const [categoryModalError, setCategoryModalError] = useState("");
  const [isSeedingCategories, setIsSeedingCategories] = useState(false);

  const sortCategories = (list) =>
    [...list].sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""))
    );

  // Creates the category and returns it. Used by both the inline creator inside
  // the item modal and the "Add Category" modal on the category bar.
  const createCategory = async (rawName) => {
    const name = String(rawName || "").trim();

    if (!name) {
      throw new Error("Category name is required");
    }

    const res = await api.post("/api/vendor/categories", { name });
    const category = res.data?.category;

    if (category) {
      setCategories((prev) => {
        if (prev.some((c) => String(c._id) === String(category._id))) return prev;
        return sortCategories([...prev, category]);
      });
    }

    return category;
  };

  const handleInlineCreateCategory = async () => {
    if (isCreatingCategory) return;

    setCategoryError("");

    if (!newCategoryName.trim()) {
      setCategoryError("Enter a category name");
      return;
    }

    try {
      setIsCreatingCategory(true);

      const category = await createCategory(newCategoryName);

      // Auto-select the freshly created category in the item form
      if (category?._id) {
        setFormData((prev) => ({ ...prev, categoryId: category._id }));
      }

      setNewCategoryName("");
      setShowNewCategory(false);
      showToast(`Category "${category?.name || newCategoryName.trim()}" added`, "success");
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || "Failed to create category";
      setCategoryError(message);
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleCategoryModalSubmit = async (e) => {
    e.preventDefault();

    if (isCreatingCategory) return;

    setCategoryModalError("");

    if (!categoryFormName.trim()) {
      setCategoryModalError("Enter a category name");
      return;
    }

    try {
      setIsCreatingCategory(true);

      await createCategory(categoryFormName);

      showToast(`Category "${categoryFormName.trim()}" added`, "success");
      setCategoryFormName("");
      setIsCategoryModalOpen(false);
    } catch (err) {
      setCategoryModalError(
        err.response?.data?.message || err.message || "Failed to create category"
      );
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleSeedDefaultCategories = async () => {
    if (isSeedingCategories) return;

    try {
      setIsSeedingCategories(true);

      const res = await api.post("/api/vendor/categories/seed-defaults");
      const list = res.data?.categories;

      if (Array.isArray(list)) setCategories(list);

      showToast(res.data?.message || "Default categories added", "success");
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to load default categories",
        "error"
      );
    } finally {
      setIsSeedingCategories(false);
    }
  };

  // ========================================
  // IMAGE
  // ========================================

  const [imageFile, setImageFile] =
    useState(null);

  const [imagePreview, setImagePreview] =
    useState("");

  // ========================================
  // FORM
  // ========================================

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    foodType: "veg",
    prepTimeMinutes: "10",
    isRecommendedAddon: false,
    pairedCategory: "",
  });

  // ========================================
  // FETCH DATA
  // ========================================

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError("");

      const [itemsRes, categoryRes] =
        await Promise.all([
          api.get("/api/vendor/menu-items"),
          api.get("/api/vendor/categories"),
        ]);

      console.log(
        "MENU ITEMS RESPONSE:",
        itemsRes.data
      );

      console.log(
        "CATEGORY RESPONSE:",
        categoryRes.data
      );

      // Backend:
      // {
      //   success: true,
      //   count: x,
      //   menuItems: [...]
      // }

      const menuItemList =
        Array.isArray(itemsRes.data)
          ? itemsRes.data
          : Array.isArray(
              itemsRes.data?.menuItems
            )
          ? itemsRes.data.menuItems
          : [];

      // Backend:
      // {
      //   success: true,
      //   categories: [...]
      // }

      const categoryList =
        Array.isArray(categoryRes.data)
          ? categoryRes.data
          : Array.isArray(
              categoryRes.data?.categories
            )
          ? categoryRes.data.categories
          : [];

      setItems(menuItemList);
      setCategories(categoryList);
    } catch (err) {
      console.error(
        "Fetch menu data error:",
        err.response?.data || err.message
      );

      setItems([]);
      setCategories([]);

      setError(
        err.response?.data?.message ||
          "Failed to load menu data"
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ========================================
  // OPEN CREATE / EDIT MODAL
  // ========================================

  const openModal = (item = null) => {
    setError("");
    setImageFile(null);
    setShowNewCategory(false);
    setNewCategoryName("");
    setCategoryError("");

    if (item) {
      setEditingItem(item);

      const categoryId =
        typeof item.categoryId === "object"
          ? item.categoryId?._id
          : item.categoryId;

      setFormData({
        name: item.name || "",
        description: item.description || "",
        price: item.price || "",
        categoryId: categoryId || "",
        foodType: item.foodType || "veg",
        prepTimeMinutes: String(item.prepTimeMinutes ?? 10),
        isRecommendedAddon: !!item.isRecommendedAddon,
        pairedCategory: item.pairedCategory || "",
      });

      setImagePreview(item.image || "");
    } else {
      setEditingItem(null);

      setFormData({
        name: "",
        description: "",
        price: "",
        categoryId:
          categories[0]?._id || "",
        foodType: "veg",
        prepTimeMinutes: "10",
        isRecommendedAddon: false,
        pairedCategory: "",
      });

      setImagePreview("");
    }

    setIsModalOpen(true);
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const closeModal = () => {
    if (isSaving) return;

    setIsModalOpen(false);
    setEditingItem(null);
    setImageFile(null);
    setImagePreview("");
    setError("");
    setShowNewCategory(false);
    setNewCategoryName("");
    setCategoryError("");
  };

  // ========================================
  // IMAGE CHANGE
  // ========================================

  // The uploader already compressed the file and built a local preview URL.
  const handleImageSelected = (file, previewUrl) => {
    setImageFile(file);
    setImagePreview(previewUrl);
  };

  // ========================================
  // REMOVE SELECTED IMAGE
  // ========================================

  const removeSelectedImage = () => {
    setImageFile(null);

    // Editing item ho to existing image wapas
    if (editingItem?.image) {
      setImagePreview(editingItem.image);
    } else {
      setImagePreview("");
    }
  };

  // ========================================
  // CREATE / UPDATE MENU ITEM
  // ========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSaving) return;

    try {
      setIsSaving(true);
      setError("");

      if (!formData.name.trim()) {
        setError("Item name is required");
        return;
      }

      if (!formData.categoryId) {
        setError("Category is required");
        return;
      }

      if (
        formData.price === "" ||
        Number(formData.price) < 0
      ) {
        setError("Valid price is required");
        return;
      }

      const data = new FormData();

      // IMPORTANT:
      // Backend expects these exact names

      data.append(
        "name",
        formData.name.trim()
      );

      data.append(
        "description",
        formData.description.trim()
      );

      data.append(
        "price",
        String(formData.price)
      );

      data.append(
        "categoryId",
        formData.categoryId
      );

      data.append(
        "foodType",
        formData.foodType
      );

      data.append(
        "prepTimeMinutes",
        String(formData.prepTimeMinutes || 10)
      );

      data.append(
        "isRecommendedAddon",
        formData.isRecommendedAddon ? "true" : "false"
      );

      data.append(
        "pairedCategory",
        formData.pairedCategory || ""
      );

      // Actual file (already resized to 800px in the browser)
      if (imageFile) {
        data.append(
          "image",
          imageFile
        );
      }

      if (editingItem) {
        await api.put(
          `/api/vendor/menu-items/${editingItem._id}`,
          data
        );
      } else {
        await api.post(
          "/api/vendor/menu-items",
          data
        );
      }

      closeModal();

      await fetchData();
    } catch (err) {
      console.error(
        "Save Menu Item Error:",
        err.response?.data || err.message
      );

      setError(
        err.response?.data?.message ||
          "Failed to save menu item"
      );
    } finally {
      setIsSaving(false);
    }
  };

  // ========================================
  // TOGGLE AVAILABILITY
  // ========================================

  const toggleAvailability = async (
    id,
    currentStatus
  ) => {
    try {
      await api.patch(
        `/api/vendor/menu-items/${id}/availability`,
        {
          isAvailable:
            currentStatus === false,
        }
      );

      await fetchData();
    } catch (err) {
      console.error(
        "Availability Error:",
        err.response?.data || err.message
      );

      alert(
        err.response?.data?.message ||
          "Failed to update availability"
      );
    }
  };

  // ========================================
  // CATEGORY NAME
  // ========================================

  const getCategoryName = (item) => {
    if (
      typeof item.categoryId === "object" &&
      item.categoryId?.name
    ) {
      return item.categoryId.name;
    }

    const categoryId =
      typeof item.categoryId === "object"
        ? item.categoryId?._id
        : item.categoryId;

    return (
      categories.find(
        (category) =>
          String(category._id) ===
          String(categoryId)
      )?.name || "Uncategorized"
    );
  };

  // ========================================
  // SEARCH + FILTERS
  // ========================================

  const filteredItems =
    Array.isArray(items)
      ? items.filter((item) => {
          // Search filter
          const matchesSearch = !searchQuery.trim() ||
            item.name
              ?.toLowerCase()
              .includes(searchQuery.trim().toLowerCase());

          // Category filter
          const matchesCategory =
            filters.category === "all" ||
            String(getCategoryId(item)) === String(filters.category);

          // Food type filter
          const matchesFoodType =
            filters.foodType === "all" ||
            item.foodType === filters.foodType;

          // Availability filter
          const matchesAvailability =
            filters.availability === "all" ||
            (filters.availability === "available" && item.isAvailable !== false) ||
            (filters.availability === "unavailable" && item.isAvailable === false);

          return matchesSearch && matchesCategory && matchesFoodType && matchesAvailability;
        })
      : [];

  // ========================================
  // UI
  // ========================================

  return (
    <div className="space-y-6">
      {/* ================================= */}
      {/* HEADER */}
      {/* ================================= */}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            Menu Items
          </h1>

          <p className="text-text-secondary text-sm">
            Manage your restaurant offerings.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <Button
            onClick={() => { if (!isAtLimit('menuItems') && !isRestricted) openModal(); }}
            variant="primary"
            className="gap-2 shrink-0"
            disabled={isAtLimit('menuItems') || isRestricted}
          >
            <Plus className="w-4 h-4" />
            Add Item
          </Button>
          {isAtLimit('menuItems') && <span className="text-[10px] text-danger font-medium">Menu limit reached ({getUsage('menuItems').current}/{getUsage('menuItems').limit})</span>}
        </div>
      </div>

      {/* ================================= */}
      {/* ERROR */}
      {/* ================================= */}

      {error && !isModalOpen && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft p-4 text-danger text-sm">
          {error}
        </div>
      )}

      {/* ================================= */}
      {/* SEARCH */}
      {/* ================================= */}

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md group">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors" />

          <Input
            value={searchQuery}
            onChange={(e) =>
              setSearchQuery(
                e.target.value
              )
            }
            placeholder="Search menu items..."
            className="pl-10"
          />
        </div>

        <div className="relative" ref={filterRef}>
          <Button
            variant="secondary"
            className="gap-2"
            onClick={() => setShowFilterPanel(!showFilterPanel)}
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-primary text-[10px] font-bold text-white min-w-[18px] text-center">
                {activeFilterCount}
              </span>
            )}
          </Button>

          {showFilterPanel && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-surface border border-border rounded-xl shadow-xl z-50 p-4 space-y-4">
              {/* Category Filter */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Category</label>
                <select
                  value={filters.category}
                  onChange={(e) => setFilters({...filters, category: e.target.value})}
                  className="flex h-9 w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              {/* Food Type Filter */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Food Type</label>
                <div className="flex gap-2">
                  {["all", "veg", "nonVeg"].map((type) => (
                    <button
                      key={type}
                      onClick={() => setFilters({...filters, foodType: type})}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        filters.foodType === type
                          ? "bg-primary/10 border-primary/30 text-primary"
                          : "bg-surface-elevated border-border text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      {type === "all" ? "All" : type === "veg" ? "Veg" : "Non-Veg"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Availability Filter */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Availability</label>
                <div className="flex gap-2">
                  {["all", "available", "unavailable"].map((avail) => (
                    <button
                      key={avail}
                      onClick={() => setFilters({...filters, availability: avail})}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        filters.availability === avail
                          ? "bg-primary/10 border-primary/30 text-primary"
                          : "bg-surface-elevated border-border text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      {avail === "all" ? "All" : avail === "available" ? "In Stock" : "Out of Stock"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <button
                  onClick={clearFilters}
                  className="text-xs text-text-muted hover:text-primary transition-colors font-medium"
                >
                  Clear Filters
                </button>
                <button
                  onClick={() => setShowFilterPanel(false)}
                  className="text-xs text-text-muted hover:text-text-primary transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================= */}
      {/* CATEGORY BAR */}
      {/* ================================= */}

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setFilters({ ...filters, category: "all" })}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              filters.category === "all"
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-border bg-surface text-text-secondary hover:border-primary/40 hover:text-text-primary"
            }`}
          >
            All Items
            <span
              className={`rounded-full px-1.5 text-[10px] font-bold ${
                filters.category === "all"
                  ? "bg-white/20 text-white"
                  : "bg-surface-subtle text-text-muted"
              }`}
            >
              {items.length}
            </span>
          </button>

          {categories.map((category) => {
            const count = items.filter(
              (item) => String(getCategoryId(item)) === String(category._id)
            ).length;
            const selected = String(filters.category) === String(category._id);

            return (
              <button
                key={category._id}
                type="button"
                onClick={() => setFilters({ ...filters, category: category._id })}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  selected
                    ? "border-primary bg-primary text-white shadow-sm"
                    : "border-border bg-surface text-text-secondary hover:border-primary/40 hover:text-text-primary"
                }`}
              >
                <Tag className="h-3 w-3" />
                {category.name}
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-surface-subtle text-text-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setCategoryFormName("");
              setCategoryModalError("");
              setIsCategoryModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-primary/40 bg-primary-soft/50 px-3 py-1.5 text-[12px] font-semibold text-primary transition-colors hover:bg-primary-soft"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>

        {!isLoading && categories.length === 0 && (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-text-primary">
                No categories yet
              </p>
              <p className="text-[12.5px] text-text-secondary">
                Add your own, or start with our default set of six.
              </p>
            </div>

            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="secondary"
                className="h-9 gap-1.5 text-xs"
                onClick={handleSeedDefaultCategories}
                isLoading={isSeedingCategories}
                disabled={isSeedingCategories}
              >
                <Tag className="h-3.5 w-3.5" />
                Load Default Categories
              </Button>

              <Button
                type="button"
                variant="soft"
                className="h-9 gap-1.5 text-xs"
                onClick={() => {
                  setCategoryFormName("");
                  setCategoryModalError("");
                  setIsCategoryModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Category
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ================================= */}
      {/* MENU GRID */}
      {/* ================================= */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {isLoading ? (
          <div className="col-span-full py-16 text-center text-text-muted">
            Loading menu items...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="col-span-full py-16 text-center text-text-muted">
            {activeFilterCount > 0 || searchQuery.trim()
              ? "No items match your search or filters."
              : "No menu items found."
            }
          </div>
        ) : (
          filteredItems.map(
            (item, index) => (
              <motion.div
                key={item._id}
                initial={{
                  opacity: 0,
                  y: 20,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  duration: 0.3,
                  delay:
                    index * 0.05,
                }}
              >
                <Card className="group flex h-full flex-col overflow-hidden transition-all hover:border-primary/25 hover:shadow-card-hover">
                  <CardContent className="p-0 flex-1 flex flex-col">

                    {/* ===================== */}
                    {/* IMAGE */}
                    {/* ===================== */}

                    <div className="relative h-40 overflow-hidden bg-surface-muted">

                      <img
                        src={getFoodImage(item)}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/food-images/default-food.jpg";
                        }}
                      />

                      {/* FOOD TYPE */}

                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded text-[10px] font-bold tracking-wider uppercase bg-surface/90 backdrop-blur-md shadow-sm border border-border/50">
                        {item.foodType ===
                        "veg" ? (
                          <span className="text-success">
                            Veg
                          </span>
                        ) : (
                          <span className="text-danger">
                            Non-Veg
                          </span>
                        )}
                      </div>

                      {/* EDIT */}

                      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() =>
                            openModal(item)
                          }
                          className="rounded-lg border border-border bg-surface/95 p-2 text-text-secondary shadow-sm backdrop-blur-sm transition-colors hover:text-primary"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* ===================== */}
                    {/* CARD CONTENT */}
                    {/* ===================== */}

                    <div className="p-4 flex-1 flex flex-col">

                      <div className="flex justify-between items-start gap-2 mb-2">
                        <h3 className="font-semibold text-text-primary leading-tight">
                          {item.name}
                        </h3>

                        <span className="shrink-0 text-[15px] font-bold text-primary">
                          ₹{item.price}
                        </span>
                      </div>

                      <p className="text-xs text-text-muted mb-4 line-clamp-2">
                        {item.description ||
                          "No description"}
                      </p>

                      {/* CATEGORY + AVAILABILITY */}

                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50 gap-3">

                        <span className="text-xs text-text-secondary truncate">
                          {getCategoryName(
                            item
                          )}
                        </span>

                        <button
                          type="button"
                          title="1-tap toggle: Sold Out keeps it off the QR menu today"
                          onClick={() =>
                            toggleAvailability(
                              item._id,
                              item.isAvailable
                            )
                          }
                          className={`pill shrink-0 transition-colors ${
                            item.isAvailable !== false
                              ? "bg-success-soft text-success hover:bg-[#D9F7EC]"
                              : "bg-danger-soft text-danger ring-1 ring-danger/20 hover:bg-danger/10"
                          }`}
                        >
                          {item.isAvailable !==
                          false
                            ? "In Stock"
                            : "Sold Out"}
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          )
        )}
      </div>

      {/* ================================= */}
      {/* ADD / EDIT MODAL */}
      {/* ================================= */}

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={
          editingItem
            ? "Edit Menu Item"
            : "Add Menu Item"
        }
      >
        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >

          {/* MODAL ERROR */}

          {error && (
            <div className="rounded-lg border border-danger/20 bg-danger-soft p-3 text-sm text-danger">
              {error}
            </div>
          )}

          {/* ============================= */}
          {/* NAME + PRICE */}
          {/* ============================= */}

          <div className="grid grid-cols-2 gap-4">

            <div className="space-y-1.5 col-span-2 sm:col-span-1">

              <label className="text-sm font-medium text-text-primary">
                Name
              </label>

              <Input
                required
                disabled={isSaving}
                value={formData.name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    name:
                      e.target.value,
                  })
                }
                placeholder="Paneer Tikka Pizza"
              />
            </div>

            <div className="space-y-1.5 col-span-2 sm:col-span-1">

              <label className="text-sm font-medium text-text-primary">
                Price (₹)
              </label>

              <Input
                required
                type="number"
                min="0"
                step="0.01"
                disabled={isSaving}
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price:
                      e.target.value,
                  })
                }
                placeholder="299"
              />
            </div>
          </div>

          {/* ============================= */}
          {/* DESCRIPTION */}
          {/* ============================= */}

          <div className="space-y-1.5">

            <label className="text-sm font-medium text-text-primary">
              Description
            </label>

            <textarea
              disabled={isSaving}
              className="flex w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent min-h-[90px] resize-none"
              value={
                formData.description
              }
              onChange={(e) =>
                setFormData({
                  ...formData,
                  description:
                    e.target.value,
                })
              }
              placeholder="Freshly prepared delicious food..."
            />
          </div>

          {/* ============================= */}
          {/* CATEGORY + TYPE */}
          {/* ============================= */}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {/* CATEGORY */}

            <div className="space-y-1.5">

              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-text-primary">
                  Category
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setShowNewCategory((prev) => !prev);
                    setCategoryError("");
                  }}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-primary transition-colors hover:text-primary-hover"
                >
                  <Plus className="h-3 w-3" />
                  New Category
                </button>
              </div>

              <select
                required
                disabled={isSaving}
                value={
                  formData.categoryId
                }
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    categoryId:
                      e.target.value,
                  })
                }
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="">
                  {categories.length === 0 ? "No categories yet — add one" : "Select category"}
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={
                        category._id
                      }
                      value={
                        category._id
                      }
                    >
                      {
                        category.name
                      }
                    </option>
                  )
                )}
              </select>

              {showNewCategory && (
                <div className="mt-2 rounded-lg border border-border bg-surface-muted p-2.5">
                  <div className="flex items-center gap-2">
                    <Input
                      autoFocus
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleInlineCreateCategory();
                        }
                      }}
                      placeholder="New category"
                      className="h-9 bg-surface"
                      disabled={isCreatingCategory}
                    />

                    <Button
                      type="button"
                      size="sm"
                      className="h-9 shrink-0"
                      onClick={handleInlineCreateCategory}
                      isLoading={isCreatingCategory}
                      disabled={isCreatingCategory || !newCategoryName.trim()}
                    >
                      Add
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowNewCategory(false);
                        setNewCategoryName("");
                        setCategoryError("");
                      }}
                      className="shrink-0 rounded-md p-1.5 text-text-muted transition-colors hover:bg-surface hover:text-text-primary"
                      aria-label="Cancel new category"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {categoryError && (
                    <p className="mt-1.5 text-[11.5px] font-medium text-danger">
                      {categoryError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* FOOD TYPE */}

            <div className="space-y-1.5">

              <label className="text-sm font-medium text-text-primary">
                Type
              </label>

              <select
                disabled={isSaving}
                value={
                  formData.foodType
                }
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    foodType:
                      e.target.value,
                  })
                }
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="veg">
                  Vegetarian
                </option>

                <option value="nonVeg">
                  Non-Vegetarian
                </option>
              </select>
            </div>
          </div>

          {/* ============================= */}
          {/* PREP TIME */}
          {/* ============================= */}

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-primary">
              Prep Time
            </label>

            <div className="flex flex-wrap gap-2">
              {[2, 5, 10, 15, 20].map((minutes) => {
                const selected =
                  String(formData.prepTimeMinutes) === String(minutes);

                return (
                  <button
                    key={minutes}
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        prepTimeMinutes: String(minutes),
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-primary bg-primary text-white shadow-sm"
                        : "border-border bg-surface text-text-secondary hover:border-primary/40 hover:text-text-primary"
                    }`}
                  >
                    {minutes} min
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-text-muted">
              Used by the kitchen board to prioritise quick orders.
            </p>
          </div>

          {/* SMART UPSELL */}
          <div className="space-y-2 rounded-xl border border-border/60 bg-surface-muted p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-text-primary">
              <input
                type="checkbox"
                checked={!!formData.isRecommendedAddon}
                disabled={isSaving}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    isRecommendedAddon: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-border text-primary"
              />
              Recommend in &quot;Complete Your Meal&quot;
            </label>

            <Input
              value={formData.pairedCategory}
              disabled={isSaving}
              onChange={(e) =>
                setFormData({ ...formData, pairedCategory: e.target.value })
              }
              placeholder="Pairing hint, e.g. Beverages (optional)"
            />

            <p className="text-[11px] text-text-muted">
              Shown as a quick add-on in the customer&apos;s cart. If none are tagged, top
              beverages, desserts and sides under ₹120 are suggested automatically.
            </p>
          </div>

          {/* ============================= */}
          {/* IMAGE UPLOAD */}
          {/* ============================= */}

          <div className="space-y-2">

            <label className="text-sm font-medium text-text-primary">
              Food Image
            </label>

            <ImageUploader
              previewUrl={imagePreview}
              disabled={isSaving}
              onFileSelected={handleImageSelected}
              onRemove={removeSelectedImage}
            />
          </div>

          {/* ============================= */}
          {/* ACTIONS */}
          {/* ============================= */}

          <div className="pt-4 flex justify-end gap-3">

            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={closeModal}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="primary"
              disabled={isSaving}
            >
              {isSaving
                ? "Uploading..."
                : editingItem
                ? "Update Item"
                : "Save Item"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ================================= */}
      {/* NEW CATEGORY MODAL */}
      {/* ================================= */}

      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          if (!isCreatingCategory) {
            setIsCategoryModalOpen(false);
            setCategoryModalError("");
          }
        }}
        title="New Category"
        description="Group your dishes so guests can browse the menu faster."
        size="sm"
      >
        <form onSubmit={handleCategoryModalSubmit} className="space-y-4">
          {categoryModalError && (
            <div className="rounded-lg border border-danger/20 bg-danger-soft p-3 text-sm text-danger">
              {categoryModalError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-primary">
              Category name
            </label>

            <Input
              autoFocus
              value={categoryFormName}
              onChange={(e) => setCategoryFormName(e.target.value)}
              placeholder="e.g. Main Course"
              disabled={isCreatingCategory}
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="ghost"
              disabled={isCreatingCategory}
              onClick={() => {
                setIsCategoryModalOpen(false);
                setCategoryModalError("");
              }}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="primary"
              isLoading={isCreatingCategory}
              disabled={isCreatingCategory || !categoryFormName.trim()}
            >
              Add Category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}