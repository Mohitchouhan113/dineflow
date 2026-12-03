import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  Edit2,
  QrCode,
  Copy,
  Power,
  ExternalLink,
  Clock,
  CreditCard,
  Banknote,
  CheckCircle2,
  Loader2,
  ReceiptText,
  Printer,
} from "lucide-react";

import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { showToast } from "../../components/ui/Toast";
import api from "../../api/axios";
import useSubscriptionLimits from '../../hooks/useSubscriptionLimits';

// =========================================
// HELPERS
// =========================================
const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDuration = (since) => {
  if (!since) return "—";

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(since).getTime()) / 60000)
  );

  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
};

const formatTime = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

export default function Tables() {
  const { isAtLimit, getUsage, isRestricted } = useSubscriptionLimits();
  const [searchParams] = useSearchParams();
  const globalSearch = searchParams.get('search') || '';

  const [tables, setTables] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [vendorInfo, setVendorInfo] = useState({ restaurantName: "", logo: "", wifiPassword: "" });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);

  const [qrModalTable, setQrModalTable] = useState(null);

  // Restaurant branding + Wi-Fi for the printable standees
  useEffect(() => {
    api
      .get("/api/vendor/info")
      .then((res) => setVendorInfo((prev) => ({ ...prev, ...res.data })))
      .catch(() => {});
  }, []);

  const [formData, setFormData] = useState({
    tableNumber: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Occupied table drawer
  const [activeTable, setActiveTable] = useState(null);
  const [activeOrder, setActiveOrder] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [isSettling, setIsSettling] = useState(false);

  // Re-render every 30s so dining durations stay fresh
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  // =========================================
  // GET ALL TABLES
  // =========================================
  const fetchTables = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);

      const res = await api.get("/api/vendor/tables");

      const tableList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.tables)
        ? res.data.tables
        : [];

      setTables(tableList);
    } catch (err) {
      console.error(
        "Failed to fetch tables:",
        err.response?.data || err.message
      );

      if (!silent) {
        setTables([]);
        showToast(
          err.response?.data?.message || "Failed to load tables",
          "error"
        );
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  // =========================================
  // REAL-TIME TABLE / ORDER SYNC
  // =========================================
  useEffect(() => {
    const refresh = () => fetchTables(true);

    const events = [
      "socket:new-order",
      "socket:order-created",
      "socket:order-updated",
      "socket:table-updated",
      "socket:payment-status-updated",
      "socket:order-status-updated",
    ];

    events.forEach((event) => window.addEventListener(event, refresh));

    // 4s polling fallback so occupancy stays fresh if the socket drops
    const interval = setInterval(refresh, 4000);

    return () => {
      events.forEach((event) => window.removeEventListener(event, refresh));
      clearInterval(interval);
    };
  }, [fetchTables]);

  // =========================================
  // CREATE / UPDATE TABLE
  // =========================================
  const handleSubmit = async (e) => {
    e.preventDefault();

    const tableNumber = String(
      formData.tableNumber || ""
    ).trim();

    if (!tableNumber) {
      setError("Table number is required");
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");

      const payload = {
        tableNumber,
      };

      if (editingTable) {
        await api.put(
          `/api/vendor/tables/${editingTable._id}`,
          payload
        );

        showToast("Table updated successfully", "success");
      } else {
        await api.post("/api/vendor/tables", payload);

        showToast("Table created successfully", "success");
      }

      setIsModalOpen(false);
      setEditingTable(null);

      setFormData({
        tableNumber: "",
      });

      await fetchTables();
    } catch (err) {
      console.error(
        "Backend error saving table:",
        err.response?.data || err.message
      );

      setError(
        err.response?.data?.message ||
          "Failed to save table."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================
  // ACTIVE / INACTIVE
  // =========================================
  const toggleStatus = async (table) => {
    const nextStatus = table.isActive === false;

    if (!nextStatus) {
      const confirm = window.confirm(
        `Deactivate Table ${table.tableNumber}?`
      );

      if (!confirm) return;
    }

    try {
      await api.patch(
        `/api/vendor/tables/${table._id}/status`,
        {
          isActive: nextStatus,
        }
      );

      showToast(
        nextStatus
          ? "Table activated successfully"
          : "Table deactivated successfully",
        "success"
      );

      await fetchTables();
    } catch (err) {
      console.error(
        "Table status error:",
        err.response?.data || err.message
      );

      showToast(
        err.response?.data?.message ||
          "Failed to update table status",
        "error"
      );
    }
  };

  // =========================================
  // OPEN CREATE / EDIT MODAL
  // =========================================
  const openModal = (table = null) => {
    setError("");

    if (table) {
      setEditingTable(table);

      setFormData({
        tableNumber: table.tableNumber || "",
      });
    } else {
      setEditingTable(null);

      setFormData({
        tableNumber: "",
      });
    }

    setIsModalOpen(true);
  };

  // =========================================
  // TABLE ORDER DRAWER
  // =========================================
  const openTableOrder = async (table) => {
    setActiveTable(table);
    setActiveOrder(null);
    setDrawerLoading(true);

    try {
      const res = await api.get(`/api/vendor/tables/${table._id}/active-order`);
      setActiveOrder(res.data?.order || null);
    } catch (err) {
      console.error("Failed to load table order:", err);
      showToast(
        err.response?.data?.message || "Failed to load the table order",
        "error"
      );
    } finally {
      setDrawerLoading(false);
    }
  };

  const closeDrawer = () => {
    if (isSettling) return;
    setActiveTable(null);
    setActiveOrder(null);
  };

  const handleSettleTable = async () => {
    const orderId = activeOrder?._id || activeTable?.activeOrder?._id;

    if (!orderId) {
      showToast("No open order found for this table", "error");
      return;
    }

    try {
      setIsSettling(true);

      const res = await api.patch(
        `/api/vendor/orders/${orderId}/payment-status`,
        { paymentStatus: "paid" }
      );

      showToast(
        res.data?.message || "Payment confirmed — table is now available",
        "success"
      );

      // Instant card reset: green occupied → white available, ₹0.
      const settledTable = res.data?.table;
      setTables((prev) =>
        prev.map((table) => {
          if (table._id !== (settledTable?._id || activeTable?._id)) return table;
          return {
            ...table,
            ...(settledTable || {}),
            status: "available",
            hasActiveOrder: false,
            activeOrder: null,
            activeOrderCount: 0,
            activeTotal: 0,
            unpaidTotal: 0,
            occupiedSince: null,
          };
        })
      );

      setActiveTable(null);
      setActiveOrder(null);
      await fetchTables(true);
    } catch (err) {
      console.error("Settle table error:", err);
      showToast(
        err.response?.data?.message || "Failed to confirm payment",
        "error"
      );
    } finally {
      setIsSettling(false);
    }
  };

  // Guest finished dining on a fully paid table (e.g. paid online): complete
  // the orders and free the table.
  const handleClearTable = async () => {
    if (!activeTable) return;

    try {
      setIsSettling(true);

      const res = await api.patch(`/api/vendor/tables/${activeTable._id}/clear`);

      showToast(res.data?.message || "Table cleared — guest left", "success");

      setActiveTable(null);
      setActiveOrder(null);
      await fetchTables(true);
    } catch (err) {
      console.error("Clear table error:", err);
      showToast(
        err.response?.data?.message || "Failed to clear the table",
        "error"
      );
    } finally {
      setIsSettling(false);
    }
  };

  // Free an occupied card directly (front-desk quick action).
  const releaseTableCard = async (table, event) => {
    event?.stopPropagation?.();
    if (!table) return;

    try {
      setIsSettling(true);
      const res = await api.patch(`/api/vendor/tables/${table._id}/clear`);
      showToast(res.data?.message || "Table cleared — now available", "success");

      setTables((prev) =>
        prev.map((item) =>
          item._id === table._id
            ? {
                ...item,
                status: "available",
                hasActiveOrder: false,
                activeOrder: null,
                activeOrderCount: 0,
                activeTotal: 0,
                unpaidTotal: 0,
                occupiedSince: null,
              }
            : item
        )
      );

      await fetchTables(true);
    } catch (err) {
      console.error("Release table error:", err);
      showToast(
        err.response?.data?.message || "Failed to clear the table",
        "error"
      );
    } finally {
      setIsSettling(false);
    }
  };

  const handleFreeTable = async () => {
    if (!activeTable) return;

    try {
      setIsSettling(true);

      const res = await api.patch(`/api/vendor/tables/${activeTable._id}/free`);

      showToast(res.data?.message || "Table is now available", "success");

      setActiveTable(null);
      setActiveOrder(null);
      await fetchTables(true);
    } catch (err) {
      console.error("Free table error:", err);
      showToast(
        err.response?.data?.message || "Failed to free the table",
        "error"
      );
    } finally {
      setIsSettling(false);
    }
  };

  // =========================================
  // GET CORRECT CUSTOMER MENU URL
  // =========================================
  const getMenuUrl = (table) => {
    if (!table) return "";

    // Backend-generated QR URL gets first priority
    if (table.qrUrl) {
      return table.qrUrl;
    }

    const vendorId =
      typeof table.vendorId === "object"
        ? table.vendorId?._id
        : table.vendorId;

    if (!vendorId || !table._id) {
      return "";
    }

    return `${window.location.origin}/menu/${vendorId}/${table._id}`;
  };

  // =========================================
  // COPY CUSTOMER MENU URL
  // =========================================
  const handleCopyQR = async (table) => {
    try {
      const url = getMenuUrl(table);

      if (!url) {
        showToast("Menu URL not available", "error");
        return;
      }

      await navigator.clipboard.writeText(url);

      showToast("Menu URL copied successfully", "success");
    } catch (err) {
      console.error("Copy URL error:", err);

      showToast("Failed to copy menu URL", "error");
    }
  };

  // =========================================
  // OPEN CUSTOMER MENU
  // =========================================
  const navigate = useNavigate();

  const handleOpenMenu = (table) => {
    const url = getMenuUrl(table);

    if (!url) return;

    const parsedUrl = new URL(url);
    navigate(parsedUrl.pathname, { state: { fromVendor: true } });
  };

  // =========================================
  // PRINT-READY A6 TABLE TENT / STANDEE
  // =========================================
  const tableLabel = (table) => {
    const raw = String(table?.tableNumber || "").trim();
    if (!raw) return "T—";
    return /^t/i.test(raw) ? raw.toUpperCase() : `T${raw}`;
  };

  const standeeHtml = (table) => {
    const name = vendorInfo.restaurantName || "DineFlow";
    const wifi = vendorInfo.wifiPassword;

    return `
      <div class="tent">
        <div class="head">
          ${vendorInfo.logo ? `<img class="logo" src="${vendorInfo.logo}" alt="" />` : ""}
          <h1 class="brand">${name}</h1>
          <p class="tagline">Scan to View Menu</p>
        </div>

        <div class="mid">
          <div class="qr-wrap">
            ${
              table.qrCode
                ? `<img class="qr" src="${table.qrCode}" alt="QR Code" />`
                : `<div class="qr noqr">No QR</div>`
            }
          </div>
          <p class="table-label">Table</p>
          <p class="table">${tableLabel(table)}</p>
        </div>

        <div class="foot">
          <p class="scan">Scan to View Menu • Order • Pay</p>
          <p class="sub">No App Needed</p>
          ${wifi ? `<p class="wifi">Wi-Fi Password: <strong>${wifi}</strong></p>` : ""}
        </div>
      </div>
    `;
  };

  const standeeDocument = (body, title) => `
    <!doctype html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          @page { size: A6 portrait; margin: 0; }
          * { box-sizing: border-box; }
          html, body { margin: 0; padding: 0; background: #fff; }
          body { font-family: 'Segoe UI', Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .tent {
            width: 105mm;
            height: 148mm;
            padding: 7mm 6mm;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            text-align: center;
            page-break-after: always;
            break-after: page;
          }
          .tent:last-child { page-break-after: auto; break-after: auto; }
          .logo { width: 15mm; height: 15mm; border-radius: 50%; object-fit: cover; border: 1px solid #E8ECF4; margin-bottom: 2.5mm; }
          .brand { font-size: 19px; font-weight: 800; margin: 0; color: #111827; letter-spacing: -0.3px; }
          .tagline { font-size: 8.5px; letter-spacing: 2.5px; text-transform: uppercase; color: #6B7280; margin: 1.5mm 0 0; }
          .mid { display: flex; flex-direction: column; align-items: center; }
          .qr-wrap { border: 2.5px solid #111827; border-radius: 5mm; padding: 3.5mm; }
          .qr { width: 54mm; height: 54mm; object-fit: contain; display: block; }
          .noqr { display: flex; align-items: center; justify-content: center; font-size: 10px; color: #9CA3AF; }
          .table-label { font-size: 8px; letter-spacing: 3px; text-transform: uppercase; color: #6B7280; margin: 4mm 0 0; }
          .table { font-size: 34px; font-weight: 900; color: #111827; margin: 0.5mm 0 0; line-height: 1; }
          .foot { width: 100%; }
          .scan { font-size: 10.5px; font-weight: 800; color: #5B4CE6; margin: 0; }
          .sub { font-size: 9px; font-weight: 600; color: #6B7280; margin: 1mm 0 0; }
          .wifi { font-size: 9px; color: #374151; border-top: 1px solid #E8ECF4; margin: 3mm 0 0; padding-top: 2.5mm; }
        </style>
      </head>
      <body>${body}</body>
    </html>
  `;

  const openPrintWindow = (html) => {
    const printWindow = window.open("", "", "width=760,height=900");
    if (!printWindow) {
      showToast("Popup blocked. Please allow popups.", "error");
      return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => setTimeout(() => printWindow.print(), 400);
  };

  const handlePrintQR = (table) => {
    if (!table) return;
    openPrintWindow(
      standeeDocument(standeeHtml(table), `${vendorInfo.restaurantName || "DineFlow"} - ${tableLabel(table)}`)
    );
  };

  const handlePrintAllStandees = () => {
    const activeTables = tables.filter((t) => t.isActive !== false);
    if (activeTables.length === 0) {
      showToast("Add at least one table first", "error");
      return;
    }
    openPrintWindow(
      standeeDocument(
        activeTables.map((table) => standeeHtml(table)).join(""),
        `${vendorInfo.restaurantName || "DineFlow"} - All Table Standees`
      )
    );
  };

  // =========================================
  // CARD ACTIONS (shared by both states)
  // =========================================
  const renderActions = (table, dark = false) => (
    <div className="absolute right-3 top-3 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
      <button
        type="button"
        title="Print standee"
        onClick={(e) => {
          e.stopPropagation();
          handlePrintQR(table);
        }}
        className={`rounded-md p-1.5 transition-colors ${
          dark
            ? "bg-white/70 text-emerald-900 hover:bg-white"
            : "bg-surface-muted text-text-secondary hover:text-primary"
        }`}
      >
        <Printer className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title="Edit table"
        onClick={(e) => {
          e.stopPropagation();
          openModal(table);
        }}
        className={`rounded-md p-1.5 transition-colors ${
          dark
            ? "bg-white/70 text-emerald-900 hover:bg-white"
            : "bg-surface-muted text-text-secondary hover:text-primary"
        }`}
      >
        <Edit2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title={table.isActive !== false ? "Deactivate table" : "Activate table"}
        onClick={(e) => {
          e.stopPropagation();
          toggleStatus(table);
        }}
        className={`rounded-md p-1.5 transition-colors ${
          dark
            ? "bg-white/70 text-emerald-900 hover:bg-white"
            : "bg-surface-muted text-text-secondary hover:text-primary"
        }`}
      >
        <Power className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  const filteredTables = globalSearch.trim()
    ? tables.filter((t) =>
        String(t.tableNumber || "")
          .toLowerCase()
          .includes(globalSearch.trim().toLowerCase())
      )
    : tables;

  const drawerTable = activeTable;
  const drawerOrder = activeOrder || drawerTable?.activeOrder || null;
  const drawerIsUnpaid = drawerOrder
    ? drawerOrder.paymentStatus !== "paid"
    : (drawerTable?.unpaidTotal || 0) > 0;
  const drawerAmount = drawerOrder?.totalAmount ?? drawerTable?.activeTotal ?? 0;

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            Tables & QR Codes
          </h1>

          <p className="text-text-secondary text-sm">
            Tables turn green the moment a guest orders and stay green while they dine — clear the table when the guest leaves.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrintAllStandees}
              variant="secondary"
              className="gap-2"
            >
              <Printer className="w-4 h-4" />
              Download All Standees
            </Button>
            <Button
              onClick={() => { if (!isAtLimit('tables') && !isRestricted) openModal(); }}
              variant="primary"
              className="gap-2"
              disabled={isAtLimit('tables') || isRestricted}
            >
              <Plus className="w-4 h-4" />
              Add Table
            </Button>
          </div>
          {isAtLimit('tables') && <span className="text-[10px] text-danger font-medium">Table limit reached ({getUsage('tables').current}/{getUsage('tables').limit})</span>}
        </div>
      </div>

      {/* TABLE GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
        {isLoading ? (
          <div className="col-span-full py-16 text-center text-text-muted">
            Loading tables...
          </div>
        ) : filteredTables.length === 0 ? (
          <div className="col-span-full py-16 text-center text-text-muted">
            {globalSearch.trim() ? 'No tables match your search.' : 'No tables found.'}
          </div>
        ) : (
          filteredTables.map((table, i) => {
            const menuUrl = getMenuUrl(table);
            const isOccupied = table.status === "occupied" || !!table.hasActiveOrder;
            const hasUnpaid =
              (table.unpaidTotal || 0) > 0 ||
              (table.activeOrder && table.activeOrder.paymentStatus !== "paid");
            const amount = table.activeTotal || table.activeOrder?.totalAmount || 0;
            const since = table.occupiedSince || table.activeOrder?.createdAt;
            const counterRequested =
              table.activeOrder?.paymentStatus === "counter_requested";

            return (
              <motion.div
                key={table._id}
                initial={{ opacity: 0, y: 15, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
                className="h-full"
              >
                {isOccupied ? (
                  /* ============ OCCUPIED — GREEN CARD ============ */
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openTableOrder(table)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openTableOrder(table);
                      }
                    }}
                    className="group relative flex h-full cursor-pointer flex-col rounded-xl border-2 border-emerald-500 bg-emerald-50 p-5 text-left shadow-card transition-all hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                  >
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                        Occupied
                      </span>

                      {(table.activeOrder?.batchCount || 1) > 1 && (
                        <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-1 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                          {table.activeOrder.batchCount} rounds
                        </span>
                      )}
                    </div>

                    {renderActions(table, true)}

                    <div className="mt-4 flex items-start justify-between">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-emerald-700/70">
                          Table
                        </p>
                        <p className="text-[26px] font-black leading-none text-emerald-950">
                          {table.tableNumber}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-emerald-700/70">
                          Active order
                        </p>
                        <p className="text-[22px] font-extrabold leading-none text-emerald-900">
                          {formatCurrency(amount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        <Clock className="h-3 w-3" />
                        {formatDuration(since)}
                      </span>

                      {hasUnpaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2 py-1 text-[11px] font-bold text-[#D97706] ring-1 ring-[#FDE68A]">
                          <Banknote className="h-3 w-3" />
                          {counterRequested
                            ? "Cash Payment Requested"
                            : "Pay at Counter"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          {table.activeOrder?.paymentMethod === "online"
                            ? "Paid Online"
                            : "Paid"}
                        </span>
                      )}
                    </div>

                    {!hasUnpaid && (
                      <button
                        type="button"
                        onClick={(event) => releaseTableCard(table, event)}
                        disabled={isSettling}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[12px] font-bold text-emerald-800 transition-colors hover:bg-emerald-50 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isSettling ? "Clearing…" : "Clear / Free Table"}
                      </button>
                    )}

                    <div className="mt-auto flex items-center justify-between border-t border-emerald-200/70 pt-3 text-[12px] font-bold text-emerald-800">
                      <span className="inline-flex items-center gap-1.5">
                        <ReceiptText className="h-3.5 w-3.5" />
                        {table.activeOrderCount > 1
                          ? `${table.activeOrderCount} open orders`
                          : "View order"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {hasUnpaid ? "Settle table" : "Manage table"}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                ) : (
                  /* ============ AVAILABLE — WHITE CARD ============ */
                  <div className="group relative flex h-full flex-col items-center rounded-xl border border-[#E8ECF4] bg-white p-5 text-center shadow-card transition-shadow hover:border-primary/40 hover:shadow-card-hover">
                    <div className="absolute left-3 top-3">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          table.isActive !== false
                            ? "bg-success-soft text-success"
                            : "bg-surface-subtle text-text-muted"
                        }`}
                      >
                        {table.isActive !== false ? "Available" : "Inactive"}
                      </span>
                    </div>

                    {renderActions(table)}

                    <button
                      type="button"
                      onClick={() => setQrModalTable(table)}
                      className="mb-4 mt-7 h-28 w-28 cursor-pointer rounded-xl bg-white p-2.5 shadow-sm transition-transform hover:scale-105"
                      title="View QR Code"
                    >
                      {table.qrCode ? (
                        <img
                          src={table.qrCode}
                          alt={`QR for Table ${table.tableNumber}`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <QrCode className="h-12 w-12 text-black/80" />
                        </div>
                      )}
                    </button>

                    <h3 className="mb-4 text-xl font-bold text-text-primary">
                      Table {table.tableNumber}
                    </h3>

                    <div className="mt-auto grid w-full grid-cols-2 gap-2 border-t border-border pt-4">
                      <Button
                        type="button"
                        variant="secondary"
                        className="h-9 gap-1.5 text-xs"
                        onClick={() => handleCopyQR(table)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        className="h-9 gap-1.5 text-xs"
                        onClick={() => handlePrintQR(table)}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print Standee
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        className="h-9 gap-1.5 text-xs text-primary"
                        disabled={!menuUrl}
                        onClick={() => handleOpenMenu(table)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Menu
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })
        )}
      </div>

      {/* CREATE / EDIT TABLE MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isSubmitting) {
            setIsModalOpen(false);
            setError("");
          }
        }}
        title={editingTable ? "Edit Table" : "Add Table"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-danger-soft border border-danger/20 rounded-lg text-danger text-sm font-medium">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-primary">
              Table Number / Name
            </label>

            <Input
              required
              type="text"
              value={formData.tableNumber}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  tableNumber: e.target.value,
                })
              }
              placeholder="e.g. T1"
              disabled={isSubmitting}
            />
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmitting}
              onClick={() => {
                setIsModalOpen(false);
                setError("");
              }}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              isLoading={isSubmitting}
            >
              {editingTable ? "Update Table" : "Save Table"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* QR MODAL */}
      <Modal
        isOpen={!!qrModalTable}
        onClose={() => setQrModalTable(null)}
        title="Table QR Code"
      >
        {qrModalTable && (
          <div className="flex flex-col items-center">
            <div className="mb-6 flex w-72 flex-col items-center rounded-2xl border-4 border-black bg-white p-6 shadow-xl">
              <h2 className="mb-1 text-xl font-bold text-black">DineFlow</h2>

              <p className="mb-6 text-xs font-medium uppercase tracking-wider text-gray-500">
                Scan to Order
              </p>

              <div className="mb-6 h-48 w-48">
                {qrModalTable.qrCode ? (
                  <img
                    src={qrModalTable.qrCode}
                    alt={`QR Code for Table ${qrModalTable.tableNumber}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-lg border-4 border-black">
                    <QrCode className="h-24 w-24 text-black" />
                  </div>
                )}
              </div>

              <div className="text-3xl font-black text-black">
                Table {qrModalTable.tableNumber}
              </div>

              <p className="mt-2 text-sm text-gray-500">
                Scan to view the restaurant menu
              </p>
            </div>

            <div className="flex w-full flex-wrap justify-center gap-3">
              <Button
                type="button"
                variant="secondary"
                className="gap-2"
                onClick={() => handleCopyQR(qrModalTable)}
              >
                <Copy className="h-4 w-4" />
                Copy URL
              </Button>

              <Button
                type="button"
                variant="secondary"
                className="gap-2"
                onClick={() => handleOpenMenu(qrModalTable)}
              >
                <ExternalLink className="h-4 w-4" />
                Open Menu
              </Button>

              <Button
                type="button"
                variant="primary"
                className="gap-2"
                onClick={() => handlePrintQR(qrModalTable)}
              >
                Print QR
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* OCCUPIED TABLE — ORDER SUMMARY DRAWER */}
      <Modal
        isOpen={!!drawerTable}
        onClose={closeDrawer}
        title={drawerTable ? `Table ${drawerTable.tableNumber}` : "Table"}
        description={
          drawerTable
            ? `Occupied • ${formatDuration(
                drawerTable.occupiedSince || drawerOrder?.createdAt
              )} dining`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeDrawer} disabled={isSettling}>
              Close
            </Button>

            {drawerIsUnpaid ? (
              <Button
                variant="primary"
                className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                onClick={handleSettleTable}
                isLoading={isSettling}
                disabled={!drawerOrder || isSettling}
              >
                <CheckCircle2 className="h-4 w-4" />
                Settle Payment &amp; Free Table
              </Button>
            ) : (
              <Button
                variant="primary"
                className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                onClick={handleClearTable}
                isLoading={isSettling}
                disabled={isSettling}
              >
                <CheckCircle2 className="h-4 w-4" />
                Clear Table (Guest Left)
              </Button>
            )}
          </>
        }
      >
        {drawerLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading order…
          </div>
        ) : (
          <div className="space-y-4">
            {/* Amount + duration strip */}
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-text-muted">
                  Amount due
                </p>
                <p className="text-2xl font-extrabold text-text-primary">
                  {formatCurrency(drawerAmount)}
                </p>
              </div>

              <div className="text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-text-muted">
                  Payment
                </p>

                <div className="mt-1 flex flex-col items-end gap-1">
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-text-secondary">
                    {drawerOrder?.paymentMethod === "online" ? (
                      <><CreditCard className="h-3.5 w-3.5" /> Online</>
                    ) : (
                      <><Banknote className="h-3.5 w-3.5" /> Counter</>
                    )}
                  </span>

                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      drawerIsUnpaid
                        ? "bg-warning-soft text-warning"
                        : "bg-success-soft text-success"
                    }`}
                  >
                    {drawerIsUnpaid
                      ? "Pay at Counter"
                      : drawerOrder?.paymentMethod === "online"
                      ? "Paid Online"
                      : "Paid"}
                  </span>
                </div>
              </div>
            </div>

            {drawerOrder ? (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="flex items-center justify-between border-b border-border bg-surface-muted px-4 py-2.5 text-[11px] font-semibold text-text-secondary">
                  <span className="font-mono">
                    #{String(drawerOrder._id || "").slice(-8).toUpperCase()}
                  </span>
                  <span>
                    {formatTime(drawerOrder.createdAt)}
                    {(drawerOrder.batchCount || 1) > 1 &&
                      ` · ${drawerOrder.batchCount} rounds`}
                  </span>
                </div>

                <ul className="divide-y divide-border/60">
                  {(drawerOrder.items || []).map((item, index) => (
                    <li
                      key={`${item.menuItemId || index}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <span className="min-w-0 text-text-primary">
                        <span className="font-semibold text-text-primary">
                          {item.quantity}×
                        </span>{" "}
                        <span className="text-text-body">{item.name}</span>
                        {(drawerOrder.batchCount || 1) > 1 && (
                          <span className="ml-2 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                            R{item.batchNumber || 1}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-semibold text-text-primary">
                        {formatCurrency(item.total)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1 border-t border-border px-4 py-3 text-[12px] text-text-secondary">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCurrency(drawerOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span>{formatCurrency(drawerOrder.tax)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-[13px] font-bold text-text-primary">
                    <span>Total</span>
                    <span>{formatCurrency(drawerOrder.totalAmount)}</span>
                  </div>
                  {(drawerOrder.amountPaid || 0) > 0 &&
                    (drawerOrder.totalAmount || 0) - drawerOrder.amountPaid > 0 && (
                      <div className="flex justify-between pt-1 text-[12.5px] font-bold text-warning">
                        <span>Still due</span>
                        <span>
                          {formatCurrency(
                            drawerOrder.totalAmount - drawerOrder.amountPaid
                          )}
                        </span>
                      </div>
                    )}
                </div>

                {drawerOrder.customerNote && (
                  <p className="border-t border-border bg-surface-muted px-4 py-2.5 text-[12px] text-text-secondary">
                    Note: {drawerOrder.customerNote}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-surface-muted p-4 text-sm text-text-secondary">
                No open order found for this table. You can free it to make it
                available again.
              </p>
            )}

            {drawerIsUnpaid && (
              <p className="text-[12px] leading-relaxed text-text-muted">
                Confirming payment marks the order as paid and immediately resets
                the table to available.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
