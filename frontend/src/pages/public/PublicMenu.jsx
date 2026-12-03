import React, {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import {
  Search,
  ShoppingBag,
  X,
  Plus,
  Minus,
  CreditCard,
  Banknote,
  ChevronRight,
  Check,
  UtensilsCrossed,
  ArrowLeft,
  Sparkles,
  Users,
} from "lucide-react";
import VendorPreviewBar from "../../components/layout/VendorPreviewBar";
import socket from "../../socket/socket";
import api from "../../api/axios";

import {
  getPublicMenu,
  getPublicOrder,
  placeOrder,
  createPayment,
  verifyPayment,
} from "../../api/publicApi";

import { getFoodImage } from "../../utils/getFoodImage";
import { getCurrentCoordinates, getDeviceId } from "../../utils/device";

const cartLineKey = (itemId, guestId) => `${itemId}::${guestId || "guest"}`;

export default function PublicMenu() {
  const { vendorId, tableId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState(null);

  const [restaurant, setRestaurant] =
    useState(null);

  const [table, setTable] =
    useState(null);

  const [categories, setCategories] =
    useState([]);

  const [menuItems, setMenuItems] =
    useState([]);

  const [searchQuery, setSearchQuery] =
    useState("");

  const [activeCategory, setActiveCategory] =
    useState("all");

  // ==============================
  // CART
  // ==============================
  const [cart, setCart] =
    useState({});

  const [isCartOpen, setIsCartOpen] =
    useState(false);

  // ==============================
  // SHARED TABLE CART (multiplayer)
  // ==============================
  const guestIdRef = useRef(getDeviceId());
  const menuItemsRef = useRef([]);
  const cartLoadedRef = useRef(false);
  const skipSyncRef = useRef(false);
  const [sharedGuests, setSharedGuests] = useState([]);
  const [guestName, setGuestName] = useState(() => {
    try {
      return localStorage.getItem(`df_guest_name_${vendorId}_${tableId}`) || "";
    } catch {
      return "";
    }
  });

  const myGuestName = guestName.trim() || "Guest";

  const [customerNote, setCustomerNote] =
    useState("");

  // Optional WhatsApp number for the digital bill + CRM
  const [customerPhone, setCustomerPhone] =
    useState("");

  const [paymentMethod, setPaymentMethod] =
    useState("online");

  const [isCheckingOut, setIsCheckingOut] =
    useState(false);

  const [checkoutError, setCheckoutError] =
    useState("");

  // Running table tab this menu is adding to (from the order-status page)
  const tabOrderId =
    location.state?.tabOrderId ||
    new URLSearchParams(location.search).get("tab") ||
    null;

  const [runningTab, setRunningTab] = useState(null);

  useEffect(() => {
    if (!tabOrderId) return;

    let cancelled = false;

    const loadTab = async () => {
      try {
        const res = await getPublicOrder(tabOrderId);
        if (!cancelled) setRunningTab(res.data?.order || null);
      } catch (err) {
        if (!cancelled) console.error("Running tab load failed:", err?.message);
      }
    };

    loadTab();
    return () => {
      cancelled = true;
    };
  }, [tabOrderId]);

  const categoryRefs = useRef({});

  // ==============================
  // LOAD PUBLIC MENU
  // ==============================
  useEffect(() => {
    const fetchMenu = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const res = await getPublicMenu(
          vendorId,
          tableId
        );

        console.log(
          "PUBLIC MENU RESPONSE:",
          res.data
        );

        const data = res.data;

        // Restaurant
        setRestaurant(
          data.restaurant ||
            data.vendor || {
              name: "Restaurant",
            }
        );

        // Table
        setTable(
          data.table || {
            tableNumber: "Unknown",
          }
        );

        // =================================
        // FORMAT 1:
        // categories + menuItems
        // =================================
        if (Array.isArray(data.categories)) {
          const fetchedCategories =
            data.categories;

          setCategories(
            fetchedCategories
          );

          setMenuItems(
            Array.isArray(data.menuItems)
              ? data.menuItems
              : []
          );

          setActiveCategory("all");

          return;
        }

        // =================================
        // FORMAT 2:
        // grouped menu
        // =================================
        if (Array.isArray(data.menu)) {
          const groupedCategories =
            data.menu.map((category) => ({
              _id: category._id,
              name: category.name,
              description:
                category.description,
            }));

          const groupedItems =
            data.menu.flatMap(
              (category) =>
                (
                  category.items || []
                ).map((item) => ({
                  ...item,

                  categoryId:
                    item.categoryId ||
                    category._id,
                }))
            );

          setCategories(
            groupedCategories
          );

          setMenuItems(
            groupedItems
          );

          setActiveCategory("all");

          return;
        }

        setCategories([]);
        setMenuItems([]);
      } catch (err) {
        console.error(
          "Public Menu Error:",
          err.response?.data ||
            err.message
        );

        setError(
          err.response?.data
            ?.message ||
            "Failed to load menu. Invalid QR code or inactive table."
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchMenu();
  }, [vendorId, tableId]);

  // ==============================
  // CART QUANTITY
  // ==============================
  const updateQuantity = (
    item,
    delta,
    lineGuestId = guestIdRef.current,
    lineGuestName = myGuestName
  ) => {
    setCart((prev) => {
      const key = cartLineKey(item._id, lineGuestId);
      const current = prev[key]?.quantity || 0;
      const next = Math.max(0, current + delta);

      const newCart = { ...prev };

      if (next === 0) {
        delete newCart[key];
      } else {
        newCart[key] = {
          item,
          quantity: next,
          guestId: lineGuestId,
          guestName: lineGuestName,
        };
      }

      return newCart;
    });
  };

  // Total quantity across every guest at this table
  const itemQty = (item) =>
    Object.values(cart)
      .filter((line) => String(line.item?._id) === String(item._id))
      .reduce((sum, line) => sum + line.quantity, 0);

  // ==============================
  // CART TOTAL
  // ==============================
  const cartTotal =
    Object.values(cart).reduce(
      (
        sum,
        { item, quantity }
      ) =>
        sum +
        Number(item.price || 0) *
          quantity,
      0
    );

  const cartCount =
    Object.values(cart).reduce(
      (sum, { quantity }) =>
        sum + quantity,
      0
    );

  // ==============================
  // LIVE SHARED CART SYNC
  // ==============================
  const applyServerCart = (payload) => {
    if (!payload) return;
    skipSyncRef.current = true;

    const next = {};
    (payload.items || []).forEach((line) => {
      const menuItem =
        menuItemsRef.current.find(
          (m) => String(m._id) === String(line.menuItemId)
        ) || {
          _id: line.menuItemId,
          name: line.name,
          price: line.price,
          isAvailable: true,
        };

      next[cartLineKey(line.menuItemId, line.guestId)] = {
        item: menuItem,
        quantity: line.quantity,
        guestId: line.guestId,
        guestName: line.guestName,
      };
    });

    setCart(next);
    setSharedGuests(payload.guests || []);
  };

  const pushCart = async (currentCart, overrideName) => {
    if (!vendorId || !tableId) return;
    const myId = guestIdRef.current;

    const lines = Object.values(currentCart)
      .filter((line) => line.guestId === myId)
      .map((line) => ({
        menuItemId: line.item._id,
        quantity: line.quantity,
      }));

    try {
      const res = await api.put(
        `/api/public/tables/${vendorId}/${tableId}/cart`,
        {
          guestId: myId,
          guestName: overrideName ?? myGuestName,
          lines,
        }
      );
      if (res.data?.cart) applyServerCart(res.data.cart);
    } catch (err) {
      console.error("Shared cart sync failed:", err?.message);
    }
  };

  useEffect(() => {
    menuItemsRef.current = menuItems;
  }, [menuItems]);

  // Join the table room + load the guests' cart once
  useEffect(() => {
    if (!vendorId || !tableId) return;
    let cancelled = false;

    const loadSharedCart = async () => {
      try {
        const res = await api.get(
          `/api/public/tables/${vendorId}/${tableId}/cart`
        );
        if (!cancelled && res.data?.cart) applyServerCart(res.data.cart);
      } catch (err) {
        console.error("Shared cart load failed:", err?.message);
      } finally {
        if (!cancelled) cartLoadedRef.current = true;
      }
    };

    loadSharedCart();

    const joinRoom = () =>
      socket.emit("join-table-cart", { vendorId, tableId });

    if (socket.connected) joinRoom();
    else socket.connect();

    const onCartUpdated = (payload) => applyServerCart(payload);
    const onCartCleared = () => {
      skipSyncRef.current = true;
      setCart({});
      setSharedGuests([]);
    };
    const onMenuUpdated = (payload) => {
      if (!payload?.menuItemId) return;
      setMenuItems((prev) =>
        prev.map((m) =>
          String(m._id) === String(payload.menuItemId)
            ? { ...m, isAvailable: payload.isAvailable }
            : m
        )
      );
    };

    socket.on("connect", joinRoom);
    socket.on("cart:updated", onCartUpdated);
    socket.on("cart:cleared", onCartCleared);
    socket.on("menu:updated", onMenuUpdated);

    return () => {
      cancelled = true;
      socket.off("connect", joinRoom);
      socket.off("cart:updated", onCartUpdated);
      socket.off("cart:cleared", onCartCleared);
      socket.off("menu:updated", onMenuUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorId, tableId]);

  // Debounced push of this guest's lines whenever the cart changes
  useEffect(() => {
    if (!cartLoadedRef.current) return;

    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }

    const timer = setTimeout(() => pushCart(cart), 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);

  // ==============================
  // SMART UPSELL — "Complete Your Meal"
  // ==============================
  const categoryName = (id) =>
    categories.find((c) => String(c._id) === String(id))?.name || "";

  const addonItems = (() => {
    const inCart = new Set(
      Object.values(cart).map((line) => String(line.item?._id))
    );

    const pool = menuItems.filter(
      (m) =>
        m.isAvailable !== false &&
        !inCart.has(String(m._id)) &&
        Number(m.price) < 120
    );

    const keyword =
      /(drink|beverage|cold|soda|juice|shake|lassi|dessert|ice cream|gulab|raita|side|bread|naan|fries)/i;

    const recommended = pool.filter((m) => m.isRecommendedAddon);
    const fallback = pool.filter(
      (m) =>
        !m.isRecommendedAddon &&
        (keyword.test(m.name || "") ||
          keyword.test(m.pairedCategory || "") ||
          keyword.test(categoryName(m.categoryId)))
    );

    return [...recommended, ...fallback].slice(0, 4);
  })();

  // ==============================
  // CATEGORY SCROLL
  // ==============================
  const scrollToCategory = (
    categoryId
  ) => {
    setActiveCategory(
      categoryId
    );

    categoryRefs.current[
      categoryId
    ]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  // ==============================
  // RAZORPAY SCRIPT
  // ==============================
  const loadRazorpayScript =
    () => {
      return new Promise(
        (resolve) => {
          if (
            window.Razorpay
          ) {
            resolve(true);
            return;
          }

          const script =
            document.createElement(
              "script"
            );

          script.src =
            "https://checkout.razorpay.com/v1/checkout.js";

          script.onload =
            () =>
              resolve(true);

          script.onerror =
            () =>
              resolve(false);

          document.body.appendChild(
            script
          );
        }
      );
    };

  // ==============================
  // CHECKOUT
  // ==============================
  const handleCheckout =
    async () => {
      if (
        cartCount === 0 ||
        isCheckingOut
      ) {
        return;
      }

      try {
        setIsCheckingOut(true);
        setCheckoutError("");

        const items =
          Object.values(
            cart
          ).map(
            ({
              item,
              quantity,
            }) => ({
              menuItemId:
                item._id,

              quantity,
            })
          );

        // Only real database ids can be ordered. A stale cart (or placeholder
        // item) would otherwise fail server-side with "Invalid menu item ID".
        const isValidItemId = (id) =>
          /^[a-f\d]{24}$/i.test(String(id || ""));

        if (items.some((line) => !isValidItemId(line.menuItemId))) {
          setCart({});
          setCheckoutError(
            "Your cart is out of date. Please add the items again."
          );
          setIsCheckingOut(false);
          return;
        }

        // ========================
        // GEOFENCE (Pay at Counter)
        // Counter orders must be placed from inside the restaurant; online
        // orders are already paid and skip this entirely.
        // ========================
        let locationPayload = {};

        if (
          paymentMethod === "counter" &&
          restaurant?.geofencingEnabled
        ) {
          try {
            locationPayload = await getCurrentCoordinates();
          } catch (geoError) {
            setCheckoutError(geoError.message);
            setIsCheckingOut(false);
            return;
          }
        }

        // ========================
        // CREATE INTERNAL ORDER
        // ========================
        const orderRes =
          await placeOrder({
            vendorId,
            tableId,
            items,
            paymentMethod:
              paymentMethod === "counter"
                ? "counter"
                : "online",
            customerNote:
              customerNote.trim(),
            customerPhone: customerPhone.trim(),
            deviceId: getDeviceId(),
            ...locationPayload,
          });

        const order =
          orderRes.data.order ||
          orderRes.data;

        // ========================
        // RUNNING TABLE TAB
        // Items were appended to the table's open bill — no separate payment.
        // ========================
        if (orderRes.data.runningTab) {
          setCart({});

          navigate(`/order/${order._id}`, {
            state: {
              order,
              table,
              restaurant,
              status: order.orderStatus || "pending",
              method: "Running tab",
              justAdded: true,
            },
          });

          return;
        }

        // ========================
        // CASH PAYMENT
        // ========================
        if (
          paymentMethod ===
          "counter"
        ) {
          setCart({});

          navigate(
            `/order/${order._id}`,
            {
              state: {
                order,
                table,
                restaurant,
                status:
                  order.orderStatus ||
                  "pending",

                method:
                  "Pay at Counter",
              },
            }
          );

          return;
        }

        // ========================
        // ONLINE PAYMENT
        // ========================
        const scriptLoaded =
          await loadRazorpayScript();

        if (!scriptLoaded) {
          alert(
            "Unable to load Razorpay. Please check your internet connection."
          );

          setIsCheckingOut(
            false
          );

          return;
        }

        const paymentRes =
          await createPayment({
            orderId:
              order._id,
          });

        const {
          key,
          razorpayOrderId,
          amount,
          currency,
        } =
          paymentRes.data
            .payment;

        const options = {
          key,

          amount,

          currency,

          name:
            restaurant?.name ||
            "DineFlow",

          description: `Order at Table ${
            table?.tableNumber ||
            ""
          }`,

          order_id:
            razorpayOrderId,

          theme: {
            color:
              "#5B4CE6",
          },

          handler:
            async (
              response
            ) => {
              try {
                setIsCheckingOut(
                  true
                );

                await verifyPayment({
                  orderId:
                    order._id,

                  razorpay_order_id:
                    response.razorpay_order_id,

                  razorpay_payment_id:
                    response.razorpay_payment_id,

                  razorpay_signature:
                    response.razorpay_signature,
                });

                setCart({});

                navigate(
                  `/order/${order._id}`,
                  {
                    state: {
                      order: {
                        ...order,
                        paymentStatus:
                          "paid",
                      },

                      table,
                      restaurant,

                      status:
                        order.orderStatus ||
                        "pending",

                      method:
                        "Online",
                    },
                  }
                );
              } catch (
                err
              ) {
                console.error(
                  "Payment verification error:",
                  err
                );

                alert(
                  err.response
                    ?.data
                    ?.message ||
                    "Payment verification failed. Please contact staff."
                );

                setIsCheckingOut(
                  false
                );
              }
            },

          modal: {
            ondismiss:
              function () {
                setIsCheckingOut(
                  false
                );
              },
          },
        };

        const razorpay =
          new window.Razorpay(
            options
          );

        razorpay.open();
      } catch (err) {
        console.error(
          "Checkout Error:",
          err.response?.data ||
            err.message
        );

        setCheckoutError(
          err.response?.data
            ?.message ||
            "Failed to place order. Please try again."
        );

        setIsCheckingOut(
          false
        );
      }
    };

  // ==============================
  // THEME
  // ==============================
  const theme =
    "bg-[#FFFFFF] text-[#374151] font-sans selection:bg-[#E7E3FF] selection:text-primary";

  // ==============================
  // LOADING
  // ==============================
  if (isLoading) {
    return (
      <div
        className={`min-h-screen ${theme} flex flex-col items-center justify-center`}
      >
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mb-4" />

        <p className="text-[#374151] font-medium">
          Preparing your
          menu...
        </p>
      </div>
    );
  }

  // ==============================
  // ERROR
  // ==============================
  if (error) {
    return (
      <div
        className={`min-h-screen ${theme} flex flex-col items-center justify-center p-6 text-center`}
      >
        <div className="w-16 h-16 bg-red-100 text-danger rounded-full flex items-center justify-center mb-4">
          <X className="w-8 h-8" />
        </div>

        <h2 className="text-xl font-bold mb-2">
          Oops!
        </h2>

        <p className="text-[#374151] max-w-md">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen ${theme} pb-32`}
    >
      <VendorPreviewBar />

      <div className="sticky top-0 z-40">
      {/* ============================= */}
      {/* HEADER */}
      {/* ============================= */}
      <header className="bg-white/90 backdrop-blur-md border-b border-[#E8ECF4] shadow-sm">
        <div className="px-5 sm:px-6 pt-6 pb-4 max-w-5xl mx-auto">
          <div className="flex justify-between items-start mb-4 gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
                {restaurant?.name ||
                  "Restaurant"}
              </h1>

              <p className="text-sm font-medium text-primary flex items-center gap-1.5 mt-1">
                Table{" "}
                {
                  table?.tableNumber
                }

                <span className="w-1 h-1 rounded-full bg-primary/50" />

                <span className="text-[#6B7280]">
                  Scan. Order.
                  Enjoy.
                </span>
              </p>
            </div>

            {restaurant?.logo && (
              <img
                src={
                  restaurant.logo
                }
                alt={
                  restaurant.name ||
                  "Restaurant logo"
                }
                className="w-12 h-12 rounded-full border border-[#E8ECF4] object-cover shadow-sm"
              />
            )}
          </div>

          {/* Restaurant Closed Banner */}
          {restaurant?.isOpen === false && (
            <div className="mx-4 mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-center">
              <p className="text-danger font-semibold text-sm">🔴 Restaurant is currently closed — not accepting orders right now</p>
              <p className="text-danger text-xs mt-1">Please try again when the restaurant reopens.</p>
            </div>
          )}

          {/* Subscription paused banner */}
          {restaurant?.isOpen !== false && restaurant?.subscriptionExpired && (
            <div className="mx-4 mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-center">
              <p className="text-danger font-semibold text-sm">🔴 Online ordering is temporarily paused</p>
              <p className="text-danger text-xs mt-1">The restaurant is renewing its subscription. Please try again later.</p>
            </div>
          )}

          {/* HAPPY HOUR BANNER */}
          {restaurant?.happyHour?.active && (
            <div className="mx-4 mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center">
              <p className="text-sm font-bold text-amber-800">
                ⏰ {restaurant.happyHour.title} — {restaurant.happyHour.discountPercent}% OFF
              </p>
              <p className="text-[11px] font-medium text-amber-700">
                Live now on every dish · {restaurant.happyHour.startTime}–{restaurant.happyHour.endTime}
              </p>
            </div>
          )}

          {/* RUNNING TAB BANNER */}
          {tabOrderId && (
            <div className="mb-3 rounded-xl border border-primary/25 bg-primary-soft px-4 py-3">
              <p className="text-[13px] font-bold text-primary">
                Adding to Table {runningTab?.tableNumber || table?.tableNumber || "—"} Running Bill
                {" "}(Current Total: ₹
                {Number(
                  runningTab?.totalAmount ?? runningTab?.amountDue ?? 0
                ).toFixed(2)})
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-primary/75">
                One combined bill at the end · every new order is a new round
              </p>
            </div>
          )}

          {/* SEARCH */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280]" />

            <input
              type="text"
              placeholder="Search dishes..."
              value={
                searchQuery
              }
              onChange={(e) =>
                setSearchQuery(
                  e.target.value
                )
              }
              className="w-full bg-[#F7F8FA] border border-[#E8ECF4] rounded-2xl py-3 pl-11 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-shadow placeholder:text-[#6B7280]"
            />
          </div>
        </div>

        {/* CATEGORY NAV — hidden while the restaurant has no live dishes */}
        {menuItems.length > 0 && categories.length > 0 && (
        <div className="max-w-5xl mx-auto px-5 sm:px-6 pb-4 overflow-x-auto no-scrollbar flex gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={`whitespace-nowrap px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeCategory === "all"
                ? "bg-primary text-white shadow-primary-soft"
                : "bg-[#F7F8FA] text-[#374151] hover:bg-[#E8ECF4]"
            }`}
          >
            All
          </button>
          {categories.map(
            (category) => (
              <button
                key={
                  category._id
                }
                type="button"
                onClick={() =>
                  setActiveCategory(
                    category._id
                  )
                }
                className={`whitespace-nowrap px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeCategory ===
                  category._id
                    ? "bg-[#374151] text-white shadow-md"
                    : "bg-[#F7F8FA] text-[#374151] hover:bg-[#E8ECF4]"
                }`}
              >
                {category.name}
              </button>
            )
          )}
        </div>
        )}
      </header>
      </div>

      {/* ============================= */}
      {/* MENU */}
      {/* ============================= */}
      <main className="max-w-5xl mx-auto px-5 sm:px-6 pt-7 space-y-10">
        {categories.length === 0 || menuItems.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft">
              <UtensilsCrossed className="h-6 w-6 text-primary" />
            </div>

            {restaurant?.subscriptionStatus === 'restricted' ? (
              <p className="text-[#6B7280] font-medium">
                Online ordering is temporarily unavailable.
              </p>
            ) : (
              <>
                <h3 className="text-lg font-bold text-[#111827]">
                  Menu is being updated by the restaurant
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#6B7280]">
                  No dishes are live for this table right now. Please check back in a
                  moment or ask your server.
                </p>
              </>
            )}
          </div>
        ) : (
          restaurant?.subscriptionStatus === 'restricted' ? (
            <div className="py-20 text-center">
              <p className="text-[#6B7280] font-medium">
                Online ordering is temporarily unavailable.
              </p>
            </div>
          ) : (
            categories.map(
            (category) => {
              // Filter categories by active selection
              if (
                activeCategory !== "all" &&
                category._id !== activeCategory
              ) {
                return null;
              }

              // ==============================
              // IMPORTANT FIX:
              // backend uses categoryId
              // ==============================
              const items =
                menuItems.filter(
                  (item) => {
                    const itemCategoryId =
                      typeof item.categoryId ===
                      "object"
                        ? item
                            .categoryId
                            ?._id
                        : item.categoryId;

                    const sameCategory =
                      String(
                        itemCategoryId ||
                          ""
                      ) ===
                      String(
                        category._id
                      );

                    const matchesSearch =
                      item.name
                        ?.toLowerCase()
                        .includes(
                          searchQuery
                            .trim()
                            .toLowerCase()
                        );

                    return (
                      sameCategory &&
                      matchesSearch
                    );
                  }
                );

              if (
                items.length ===
                0
              ) {
                return null;
              }

              return (
                <section
                  key={
                    category._id
                  }
                  ref={(element) =>
                    (categoryRefs.current[
                      category._id
                    ] = element)
                  }
                  className="scroll-mt-52"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-xl sm:text-2xl font-bold">
                      {
                        category.name
                      }
                    </h2>

                    <span className="text-sm font-normal text-[#6B7280] bg-[#F7F8FA] px-2 py-0.5 rounded-full">
                      {
                        items.length
                      }
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.map(
                      (
                        item,
                        index
                      ) => {
                        const qty = itemQty(item);

                        const isVeg =
                          item.foodType ===
                          "veg";

                        return (
                          <motion.article
                            key={
                              item._id
                            }
                            initial={{
                              opacity: 0,
                              y: 12,
                            }}
                            animate={{
                              opacity: 1,
                              y: 0,
                            }}
                            transition={{
                              duration: 0.3,
                              delay:
                                index *
                                0.04,
                            }}
                            className={`bg-white rounded-2xl p-4 shadow-sm border border-[#E8ECF4] flex gap-4 ${
                              item.isAvailable === false ? "opacity-60" : ""
                            }`}
                          >
                            {/* CONTENT */}
                            <div className="flex-1 flex flex-col min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                {/* VEG / NON-VEG */}
                                <div
                                  className={`w-4 h-4 rounded-sm border ${
                                    isVeg
                                      ? "border-green-600 bg-green-50"
                                      : "border-red-600 bg-red-50"
                                  } flex items-center justify-center shrink-0`}
                                >
                                  <div
                                    className={`w-2 h-2 rounded-full ${
                                      isVeg
                                        ? "bg-green-600"
                                        : "bg-red-600"
                                    }`}
                                  />
                                </div>

                                <h3 className="font-bold text-[#111827] truncate">
                                  {
                                    item.name
                                  }
                                </h3>
                              </div>

                              <p className="text-sm text-[#374151] mb-3 line-clamp-2 leading-snug">
                                {item.description ||
                                  "Freshly prepared for you."}
                              </p>

                              <div className="mt-auto flex items-center justify-between gap-3">
                                <span className="flex items-baseline gap-2">
                                  <span className="font-bold text-primary text-lg">
                                    ₹{item.price}
                                  </span>
                                  {item.originalPrice ? (
                                    <span className="text-xs font-medium text-[#9CA3AF] line-through">
                                      ₹{item.originalPrice}
                                    </span>
                                  ) : null}
                                </span>

                                {item.isAvailable ===
                                false ? (
                                  <span className="text-xs font-bold bg-red-50 text-danger px-3 py-2 rounded-lg">
                                    Sold Out
                                  </span>
                                ) : qty >
                                  0 ? (
                                  <div className="flex items-center bg-[#F7F8FA] rounded-xl p-1 border border-[#E8ECF4]">
                                    <button
                                      type="button"
                                      aria-label={`Remove one ${item.name}`}
                                      onClick={() =>
                                        updateQuantity(
                                          item,
                                          -1
                                        )
                                      }
                                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-white text-[#374151] shadow-sm hover:text-[#111827] transition-colors"
                                    >
                                      <Minus className="w-4 h-4" />
                                    </button>

                                    <span className="w-8 text-center font-bold text-[#111827]">
                                      {
                                        qty
                                      }
                                    </span>

                                    <button
                                      type="button"
                                      aria-label={`Add one ${item.name}`}
                                      onClick={() =>
                                        updateQuantity(
                                          item,
                                          1
                                        )
                                      }
                                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-primary text-white shadow-sm hover:bg-primary-hover transition-colors"
                                    >
                                      <Plus className="w-4 h-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        item,
                                        1
                                      )
                                    }
                                    className="px-5 py-2 bg-primary-soft hover:bg-[#E7E3FF] text-primary font-bold text-sm rounded-xl transition-colors shadow-sm"
                                  >
                                    Add
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* IMAGE */}
                            <div className="w-28 h-28 rounded-xl overflow-hidden shrink-0 shadow-sm bg-[#F7F8FA]">
                              <img
                                src={getFoodImage(item)}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "/food-images/default-food.jpg";
                                }}
                              />
                            </div>

                          </motion.article>
                        );
                      }
                    )}
                  </div>
                </section>
              );
            }
          )
          )
        )}

      </main>

      {/* ============================= */}
      {/* STICKY CART */}
      {/* ============================= */}
      <AnimatePresence>
        {cartCount > 0 &&
          !isCartOpen && (
            <motion.div
              initial={{
                y: 100,
                opacity: 0,
              }}
              animate={{
                y: 0,
                opacity: 1,
              }}
              exit={{
                y: 100,
                opacity: 0,
              }}
              className="fixed bottom-5 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[500px] z-40"
            >
              <button
                type="button"
                onClick={() =>
                  setIsCartOpen(
                    true
                  )
                }
                className="w-full bg-primary text-white p-4 rounded-xl shadow-primary-soft flex items-center justify-between hover:bg-primary-hover transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/15 rounded-lg flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>

                  <div className="text-left">
                    <div className="text-xs text-white/60 font-medium uppercase tracking-wider">
                      {
                        cartCount
                      }{" "}
                      items
                    </div>

                    <div className="font-bold">
                      View Cart
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-lg">
                    ₹
                    {cartTotal.toFixed(
                      2
                    )}
                  </span>

                  <ChevronRight className="w-5 h-5 text-white/40" />
                </div>
              </button>
            </motion.div>
          )}
      </AnimatePresence>

      {/* ============================= */}
      {/* CART DRAWER */}
      {/* ============================= */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div
              initial={{
                opacity: 0,
              }}
              animate={{
                opacity: 1,
              }}
              exit={{
                opacity: 0,
              }}
              className="fixed inset-0 bg-gray-900/30 backdrop-blur-sm z-50"
              onClick={() =>
                !isCheckingOut &&
                setIsCartOpen(
                  false
                )
              }
            />

            <motion.div
              initial={{
                y: "100%",
              }}
              animate={{
                y: 0,
              }}
              exit={{
                y: "100%",
              }}
              transition={{
                type: "spring",
                bounce: 0,
                duration: 0.4,
              }}
              className="fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl z-50 flex flex-col max-h-[90vh] shadow-2xl max-w-2xl mx-auto"
            >
              {/* HANDLE */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-12 h-1.5 bg-[#E8ECF4] rounded-full" />
              </div>

              {/* TITLE */}
              <div className="px-6 pb-4 flex justify-between items-center gap-3 border-b border-[#E8ECF4]">
                <button
                  type="button"
                  disabled={isCheckingOut}
                  onClick={() => setIsCartOpen(false)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#374151] transition-colors hover:text-primary"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Menu
                </button>

                <h2 className="hidden text-2xl font-bold text-[#111827] sm:block">
                  Your Cart
                </h2>

                <button
                  type="button"
                  disabled={
                    isCheckingOut
                  }
                  onClick={() =>
                    setIsCartOpen(
                      false
                    )
                  }
                  className="p-2 bg-[#F7F8FA] rounded-full text-[#374151] disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* CONTENT */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* GUEST IDENTITY — shared cart */}
                <div className="rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] p-3.5">
                  <label className="flex items-center gap-1.5 text-[12px] font-bold text-[#374151]">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    Your Name (optional)
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setGuestName(next);
                      try {
                        localStorage.setItem(
                          `df_guest_name_${vendorId}_${tableId}`,
                          next
                        );
                      } catch {
                        /* ignore */
                      }
                      pushCart(cart, next.trim() || "Guest");
                    }}
                    placeholder={`Guest (e.g. Rahul)`}
                    className="mt-1.5 w-full rounded-lg border border-[#E8ECF4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    maxLength={40}
                  />
                  <p className="mt-1.5 text-[11px] text-[#6B7280]">
                    {sharedGuests.length > 1
                      ? `Sharing this table with ${sharedGuests.join(", ")} — the cart is live for everyone.`
                      : "Everyone scanning this table shares one live cart."}
                  </p>
                </div>

                {Object.values(
                  cart
                ).length ===
                0 ? (
                  <div className="text-center py-10 text-[#6B7280]">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-20" />

                    <p className="font-medium">
                      Your cart is
                      empty.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* ITEMS */}
                    <div className="space-y-4">
                      {Object.values(
                        cart
                      ).map(
                        ({
                          item,
                          quantity,
                          guestId: lineGuestId,
                          guestName: lineGuestName,
                        }) => (
                          <div
                            key={cartLineKey(item._id, lineGuestId)}
                            className="flex gap-4"
                          >
                            <div className="w-16 h-16 rounded-xl bg-[#F7F8FA] overflow-hidden shrink-0 flex items-center justify-center border border-[#E8ECF4]">
                              <img
                                src={getFoodImage(item)}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "/food-images/default-food.jpg";
                                }}
                              />
                            </div>

                            <div className="flex-1">
                              <h4 className="flex flex-wrap items-center gap-1.5 font-bold text-[#111827] mb-1">
                                {item.name}
                                <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-primary">
                                  {lineGuestName || "Guest"}
                                </span>
                              </h4>

                              <div className="font-medium text-primary text-sm mb-2">
                                ₹
                                {
                                  item.price
                                }
                              </div>

                              <div className="flex items-center bg-[#F7F8FA] rounded-lg p-1 w-max border border-[#E8ECF4]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuantity(
                                      item,
                                      -1,
                                      lineGuestId,
                                      lineGuestName
                                    )
                                  }
                                  className="w-7 h-7 rounded flex items-center justify-center bg-white text-[#374151] shadow-sm"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>

                                <span className="w-8 text-center font-bold text-[#111827] text-sm">
                                  {
                                    quantity
                                  }
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuantity(
                                      item,
                                      1,
                                      lineGuestId,
                                      lineGuestName
                                    )
                                  }
                                  className="w-7 h-7 rounded flex items-center justify-center bg-primary text-white shadow-sm"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="font-bold text-[#111827]">
                              ₹
                              {(
                                Number(
                                  item.price ||
                                    0
                                ) *
                                quantity
                              ).toFixed(
                                2
                              )}
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    {/* SMART UPSELL — COMPLETE YOUR MEAL */}
                    {addonItems.length > 0 && (
                      <div className="border-t border-[#E8ECF4] pt-5">
                        <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#111827]">
                          <Sparkles className="h-4 w-4 text-primary" />
                          Complete Your Meal
                        </p>

                        <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                          {addonItems.map((addon) => (
                            <div
                              key={addon._id}
                              className="w-[132px] shrink-0 rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] p-2.5 text-center"
                            >
                              <div className="mx-auto mb-2 h-14 w-14 overflow-hidden rounded-lg bg-white">
                                <img
                                  src={getFoodImage(addon)}
                                  alt={addon.name}
                                  className="h-full w-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = "/food-images/default-food.jpg";
                                  }}
                                />
                              </div>
                              <p className="truncate text-[12px] font-bold text-[#111827]">
                                {addon.name}
                              </p>
                              <p className="mt-0.5 text-[11px] font-semibold text-primary">
                                ₹{addon.price}
                              </p>
                              <button
                                type="button"
                                onClick={() => updateQuantity(addon, 1)}
                                className="mt-2 w-full rounded-lg bg-white px-2 py-1.5 text-[11.5px] font-bold text-primary shadow-sm ring-1 ring-primary/15 transition-colors hover:bg-primary-soft"
                              >
                                + Add
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* NOTE / PAYMENT */}
                    <div className="border-t border-[#E8ECF4] pt-6 space-y-5">
                      <div>
                        <label className="text-sm font-bold text-[#111827] mb-2 block">
                          Add a note
                          for the
                          kitchen
                        </label>

                        <textarea
                          value={
                            customerNote
                          }
                          onChange={(
                            e
                          ) =>
                            setCustomerNote(
                              e.target
                                .value
                            )
                          }
                          placeholder="E.g. Less spicy, extra sauce..."
                          className="w-full bg-[#F7F8FA] border border-[#E8ECF4] rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none h-20"
                        />
                      </div>

                      <div>
                        <label className="text-sm font-bold text-[#111827] mb-2 block">
                          WhatsApp Number <span className="font-normal text-[#6B7280]">(for Digital Bill &amp; Offers)</span>
                        </label>
                        <input
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full bg-[#F7F8FA] border border-[#E8ECF4] rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                        <p className="mt-1.5 text-[11px] text-[#6B7280]">
                          Optional — we&apos;ll send your bill and offers here.
                        </p>
                      </div>

                      <div>
                        <label className="text-sm font-bold text-[#111827] mb-3 block">
                          Payment
                          Method
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {[
                            {
                              id: "online",
                              icon: CreditCard,
                              title: "Pay Online",
                              subtitle: "UPI / Card / NetBanking",
                              note: "Instant payment via secure gateway",
                            },
                            {
                              id: "counter",
                              icon: Banknote,
                              title: "Pay at Counter",
                              subtitle: "Cash / Pay Later",
                              note: "Place order now, pay after dining",
                            },
                          ].map((option) => {
                            const OptionIcon = option.icon;
                            const selected = paymentMethod === option.id;

                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => setPaymentMethod(option.id)}
                                aria-pressed={selected}
                                className={`relative text-left p-4 rounded-xl border-2 transition-all ${
                                  selected
                                    ? "border-primary bg-primary-soft"
                                    : "border-[#E8ECF4] bg-white hover:border-primary/40"
                                }`}
                              >
                                <span
                                  className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border ${
                                    selected
                                      ? "border-primary bg-primary text-white"
                                      : "border-[#D1D5DB] bg-white"
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </span>

                                <span
                                  className={`flex h-9 w-9 items-center justify-center rounded-lg mb-2.5 ${
                                    selected
                                      ? "bg-white text-primary"
                                      : "bg-[#F7F8FA] text-[#6B7280]"
                                  }`}
                                >
                                  <OptionIcon className="h-4.5 w-4.5" />
                                </span>

                                <span className="block text-sm font-bold text-[#111827]">
                                  {option.title}
                                </span>
                                <span className="mt-0.5 block text-[11px] font-semibold text-[#5B4CE6]">
                                  {option.subtitle}
                                </span>
                                <span className="mt-1 block text-[11px] leading-snug text-[#6B7280]">
                                  {option.note}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* CHECKOUT */}
              {cartCount > 0 && (
                <div className="p-6 bg-white border-t border-[#E8ECF4] shadow-[0_-10px_20px_rgba(0,0,0,0.03)]">
                  {checkoutError && (
                    <div className="mb-4 rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium text-danger">
                      {checkoutError}
                    </div>
                  )}

                  <div className="flex justify-between items-center mb-4">
                    <span className="text-[#374151] font-medium">
                      Estimated
                      Total
                    </span>

                    <span className="text-2xl font-black text-[#111827]">
                      ₹
                      {cartTotal.toFixed(
                        2
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={
                      handleCheckout
                    }
                    disabled={
                      isCheckingOut || restaurant?.isOpen === false || !!restaurant?.subscriptionExpired
                    }
                    className="w-full bg-primary hover:bg-primary-hover disabled:opacity-70 text-white font-bold text-lg py-4 rounded-2xl flex justify-center items-center gap-2 shadow-lg shadow-primary/25 transition-all active:scale-[0.98]"
                  >
                    {isCheckingOut ? (
                      <>
                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />

                        Processing...
                      </>
                    ) : (
                      <>
                        {tabOrderId ? "Add to Running Bill" : "Place Order"}

                        <ChevronRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}