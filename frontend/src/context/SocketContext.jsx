import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import socket from "../socket/socket";
import { readAuth } from "../utils/authStorage";

const SocketContext = createContext(null);

export function useSocket() {
  return useContext(SocketContext);
}

export function SocketProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const joinedVendorRef = useRef(null);

  // Get user info from this tab's role-scoped session
  const getUserInfo = useCallback(() => readAuth().user, []);

  // Connect socket when authenticated
  useEffect(() => {
    const user = getUserInfo();
    const token = readAuth().token;

    if (user && token && !socket.connected) {
      socket.connect();
    }

    return () => {
      // Don't disconnect on unmount — let it persist across route changes
    };
  }, [getUserInfo]);

  // Handle connection state
  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      // Re-join vendor room on reconnect
      const user = getUserInfo();
      if (user?.vendorId) {
        socket.emit("join-store-room", user.vendorId);
        joinedVendorRef.current = user.vendorId;
      }
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    // If already connected, set state
    if (socket.connected) {
      setIsConnected(true);
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [getUserInfo]);

  // Join vendor room when user info changes
  useEffect(() => {
    const user = getUserInfo();
    if (user?.vendorId && socket.connected) {
      socket.emit("join-store-room", user.vendorId);
      joinedVendorRef.current = user.vendorId;
    }
  }, [getUserInfo]);

  // Listen for socket events
  useEffect(() => {
    const addNotification = (notif) => {
      setNotifications((prev) => {
        // Deduplicate by orderId + type
        const exists = prev.find(
          (n) => n.orderId === notif.orderId && n.type === notif.type
        );
        if (exists) return prev;
        return [notif, ...prev].slice(0, 50); // keep max 50
      });
    };

    const handleNewOrder = (data) => {
      const notif = {
        id: `${data.orderId}-${Date.now()}`,
        type: "new-order",
        title: "New Order",
        message: `Table ${
          data.tableNumber || data.table || "—"
        } placed order #${data.orderNumber || data.orderId}`,
        orderId: data.orderId || data._id,
        createdAt: data.createdAt,
        read: false,
      };
      addNotification(notif);
      // Pages show the pop-up, play the chime and speak the announcement.
      window.dispatchEvent(new CustomEvent("socket:new-order", { detail: data }));
    };

    const handleOrderStatusUpdated = (data) => {
      if (!data) return;
      const orderId = data.orderId || data._id;
      if (!orderId) return;

      const notif = {
        id: `${orderId}-status-${Date.now()}`,
        type: "order-status-updated",
        title: "Order Updated",
        message: `Order #${data.orderNumber || orderId} is now ${
          data.orderStatus || data.status
        }`,
        orderId,
        createdAt: data.updatedAt,
        read: false,
      };
      addNotification(notif);
      // Dispatch custom events for pages to refetch
      window.dispatchEvent(new CustomEvent("socket:order-updated", { detail: data }));
      window.dispatchEvent(new CustomEvent("socket:order-status-updated", { detail: data }));
    };

    const handlePaymentStatusUpdated = (data) => {
      const notif = {
        id: `${data.orderId}-payment-${Date.now()}`,
        type: "payment-status-updated",
        title: "Payment Updated",
        message: `Payment ${data.paymentStatus} for #${data.orderNumber}`,
        orderId: data.orderId,
        createdAt: data.updatedAt,
        read: false,
      };
      addNotification(notif);
      // Dispatch custom event for pages to refetch
      window.dispatchEvent(new CustomEvent("socket:payment-status-updated", { detail: data }));
    };

    const handleOrderAddon = (data) => {
      if (!data) return;

      addNotification({
        id: `${data.orderId}-addon-${data.batchNumber || Date.now()}`,
        type: "order-addon",
        title: "Additional items",
        message: `Table ${data.tableNumber || "—"} added items (round ${
          data.batchNumber || 2
        })`,
        orderId: data.orderId,
        createdAt: data.updatedAt,
        read: false,
      });

      window.dispatchEvent(new CustomEvent("socket:order-addon", { detail: data }));
      window.dispatchEvent(new CustomEvent("socket:order-updated", { detail: data }));
    };

    const handleTableUpdated = (data) => {
      // Occupancy / payment badge changes land on the Tables dashboard live
      window.dispatchEvent(new CustomEvent("socket:table-updated", { detail: data }));
    };

    const handleSubscriptionPaymentUpdated = (data) => {
      window.dispatchEvent(new CustomEvent("socket:subscription-payment-updated", { detail: data }));
    };

    const handleStoreUpdated = (data) => {
      // Open / closed toggled — refresh the sidebar badge and the QR menu.
      window.dispatchEvent(new CustomEvent("socket:store-updated", { detail: data }));
      window.dispatchEvent(new Event("vendor-settings-updated"));
    };

    const handleBroadcast = (data) => {
      if (!data) return;
      addNotification({
        id: `broadcast-${data._id || Date.now()}`,
        type: "broadcast",
        title: data.title || "Announcement",
        message: data.message || "",
        createdAt: data.createdAt || new Date().toISOString(),
        read: false,
      });
      window.dispatchEvent(new CustomEvent("socket:broadcast", { detail: data }));
    };

    const handleSubscriptionUpdated = (data) => {
      window.dispatchEvent(new CustomEvent("socket:subscription-updated", { detail: data }));
    };

    const handlePrivateFeedback = (data) => {
      if (!data) return;
      addNotification({
        id: `feedback-${data.feedbackId || Date.now()}`,
        type: "feedback",
        title: `Private feedback · ${data.rating}★`,
        message: data.comment || "A guest rated their visit low and wants to hear from you.",
        feedbackId: data.feedbackId,
        createdAt: data.createdAt || new Date().toISOString(),
        read: false,
      });
      window.dispatchEvent(new CustomEvent("socket:feedback", { detail: data }));
    };

    // Canonical store/order events (server also emits legacy aliases for
    // older pages, but we listen to one name each to avoid double refreshes).
    socket.on("order:created", handleNewOrder);
    socket.on("order:addon", handleOrderAddon);
    socket.on("order:updated", handleOrderStatusUpdated);
    socket.on("table:updated", handleTableUpdated);
    socket.on("payment-status-updated", handlePaymentStatusUpdated);
    socket.on("subscription-payment-updated", handleSubscriptionPaymentUpdated);
    socket.on("store:updated", handleStoreUpdated);
    socket.on("broadcast:received", handleBroadcast);
    socket.on("subscription:updated", handleSubscriptionUpdated);
    socket.on("feedback:received", handlePrivateFeedback);

    return () => {
      socket.off("order:created", handleNewOrder);
      socket.off("order:addon", handleOrderAddon);
      socket.off("order:updated", handleOrderStatusUpdated);
      socket.off("table:updated", handleTableUpdated);
      socket.off("payment-status-updated", handlePaymentStatusUpdated);
      socket.off("subscription-payment-updated", handleSubscriptionPaymentUpdated);
      socket.off("store:updated", handleStoreUpdated);
      socket.off("broadcast:received", handleBroadcast);
      socket.off("subscription:updated", handleSubscriptionUpdated);
      socket.off("feedback:received", handlePrivateFeedback);
    };
  }, [getUserInfo]);

  const markAsRead = useCallback((notifId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotification = useCallback((notifId) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const value = {
    socket,
    isConnected,
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotification,
  };

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}
