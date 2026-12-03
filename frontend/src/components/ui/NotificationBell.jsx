import React, { useState, useRef, useEffect } from "react";
import { Bell, CheckCheck, X, ShoppingBag, CreditCard, ArrowUpRight, Megaphone, MessageSquareWarning } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSocket } from "../../context/SocketContext";
import { cn } from "../../utils/cn";

function formatNotifTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function getNotifIcon(type) {
  switch (type) {
    case "new-order":
      return <ShoppingBag className="h-4 w-4" />;
    case "payment-status-updated":
      return <CreditCard className="h-4 w-4" />;
    case "broadcast":
      return <Megaphone className="h-4 w-4" />;
    case "feedback":
      return <MessageSquareWarning className="h-4 w-4" />;
    default:
      return <ArrowUpRight className="h-4 w-4" />;
  }
}

function getNotifTone(type) {
  switch (type) {
    case "new-order":
      return "bg-primary-soft text-primary";
    case "order-status-updated":
      return "bg-info-soft text-info";
    case "payment-status-updated":
      return "bg-success-soft text-success";
    case "broadcast":
      return "bg-primary-soft text-primary";
    case "feedback":
      return "bg-danger-soft text-danger";
    default:
      return "bg-surface-subtle text-text-secondary";
  }
}

export default function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification } = useSocket();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false);
    }
    if (isOpen) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
          isOpen ? "border-border bg-surface-muted text-text-primary" : "border-border bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
        )}
        aria-label="Notifications"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-danger ring-2 ring-white" />
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-xl border border-border bg-surface shadow-popover"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="pill pill-brand !px-2 !py-0.5 !text-[10px]">{unreadCount} new</span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-[11px] font-semibold text-primary transition-colors hover:text-primary-hover"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-[380px] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted">
                    <Bell className="h-5 w-5 text-text-muted" />
                  </div>
                  <p className="text-xs font-medium text-text-secondary">You're all caught up</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">New orders will appear here.</p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 border-b border-[#F3F4F6] px-4 py-3 transition-colors last:border-0 hover:bg-surface-muted",
                      !notif.read && "bg-primary-soft/40"
                    )}
                    onClick={() => markAsRead(notif.id)}
                  >
                    <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", getNotifTone(notif.type))}>
                      {getNotifIcon(notif.type)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-text-primary">{notif.title}</span>
                        {!notif.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] text-text-secondary">{notif.message}</p>
                      <span className="mt-1 block text-[10.5px] text-text-muted">{formatNotifTime(notif.createdAt)}</span>
                    </div>

                    <button
                      onClick={(e) => { e.stopPropagation(); clearNotification(notif.id); }}
                      className="shrink-0 rounded p-1 text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
                      aria-label="Dismiss notification"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
