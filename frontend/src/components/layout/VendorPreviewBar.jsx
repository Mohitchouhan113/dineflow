import React from "react";
import { ArrowLeft, QrCode, Utensils, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";

const VENDOR_ROLES = ["vendorAdmin", "superAdmin"];

import { readAuth } from "../../utils/authStorage";

function getSession() {
  // Customer routes have no path scope, so look in the vendor slot first and
  // fall back to a signed-in super admin previewing a store.
  const candidates = [readAuth("vendor"), readAuth("admin")];
  for (const auth of candidates) {
    if (!auth.token || !auth.user) continue;
    if (!VENDOR_ROLES.includes(auth.user.role)) continue;
    return auth.user;
  }
  return null;
}

/**
 * Sticky bar shown on customer-facing routes (QR menu, checkout, receipt)
 * only when a vendor/owner is signed in. Never rendered for guests.
 */
export default function VendorPreviewBar() {
  const navigate = useNavigate();
  const user = getSession();

  if (!user) return null;

  return (
    <div className="sticky top-0 z-50 border-b border-[#E8ECF4] bg-[#111827] text-white">
      <div className="mx-auto flex h-11 max-w-5xl items-center gap-2 px-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white/90">
          <Eye className="h-3 w-3" />
          Vendor preview
        </span>

        <span className="hidden truncate text-[12px] font-medium text-white/60 sm:block">
          {user.vendorRestaurantName || "Customer view"}
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate("/vendor/tables")}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Tables</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/vendor/menu")}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Utensils className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Menu Manager</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/vendor/dashboard")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[12.5px] font-bold text-[#111827] transition-colors hover:bg-white/90"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
