import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Receipt, ArrowLeft, Clock, Plus, CreditCard, Banknote, Star, Copy, MessageCircle } from 'lucide-react';
import socket from '../../socket/socket';
import api from '../../api/axios';
import { createPayment, verifyPayment } from '../../api/publicApi';
import VendorPreviewBar from '../../components/layout/VendorPreviewBar';
import { buildReceiptMessage, buildWhatsAppUrl } from '../../utils/whatsapp';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'text-primary', bg: 'bg-primary-soft', border: 'border-primary/15' },
  accepted: { label: 'Accepted', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
  preparing: { label: 'Preparing', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100' },
  ready: { label: 'Ready', color: 'text-success', bg: 'bg-green-50', border: 'border-green-100' },
  completed: { label: 'Completed', color: 'text-success', bg: 'bg-emerald-50', border: 'border-emerald-100' },
  cancelled: { label: 'Cancelled', color: 'text-danger', bg: 'bg-red-50', border: 'border-red-100' },
};

function StarPicker({ value, onChange }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          className="rounded-lg p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <Star
            className={`h-9 w-9 ${
              star <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export default function OrderSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const { orderId: routeOrderId } = useParams();

  const stateData = location.state || {};

  const [order, setOrder] = useState(stateData.order || null);
  const [table, setTable] = useState(stateData.table || null);
  const [restaurant, setRestaurant] = useState(stateData.restaurant || null);
  const [method, setMethod] = useState(stateData.method || null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(!stateData.order && !!routeOrderId);

  // Real-time status state — initialized from actual order data
  const [status, setStatus] = useState(
    stateData.status || stateData.order?.orderStatus || 'pending'
  );
  const [paymentStatus, setPaymentStatus] = useState(
    stateData.order?.paymentStatus || 'pending'
  );
  const [lastUpdate, setLastUpdate] = useState(null);

  // Extract order ID safely (route param keeps refresh / deep links working)
  const currentOrderId = order?._id || order?.id || routeOrderId || null;

  // Back-to-menu target built from real ids (deep links still work)
  const vendorId = order?.vendorId || order?.vendor?._id || null;
  const tableId =
    table?._id ||
    order?.tableId?._id ||
    (typeof order?.tableId === 'string' ? order.tableId : null);
  const menuPath = vendorId && tableId ? `/menu/${vendorId}/${tableId}` : null;
  const goToMenu = () => navigate(menuPath || '/');
  const goToOrderMore = () => {
    if (menuPath)
      navigate(`${menuPath}?tab=${currentOrderId}`, {
        state: { tabOrderId: currentOrderId },
      });
    else navigate('/');
  };

  const [paying, setPaying] = useState(false);
  const [requestingCash, setRequestingCash] = useState(false);

  // Post-settlement review / private feedback
  const [rating, setRating] = useState(0);
  const [reviewCopied, setReviewCopied] = useState(false);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackPhone, setFeedbackPhone] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  // Split Bill
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitPeople, setSplitPeople] = useState(2);
  const counterRequested = paymentStatus === 'counter_requested';

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleSettleOnline = async () => {
    if (!order?._id || paying) return;

    try {
      setPaying(true);

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        alert('Unable to load Razorpay. Please check your connection.');
        return;
      }

      const paymentRes = await createPayment({ orderId: order._id });
      const { key, razorpayOrderId, amount, currency } = paymentRes.data.payment;

      const razorpay = new window.Razorpay({
        key,
        amount,
        currency,
        name: restaurant?.name || 'DineFlow',
        description: `Final bill · Table ${tableDisplay}`,
        order_id: razorpayOrderId,
        theme: { color: '#5B4CE6' },
        handler: async (response) => {
          try {
            await verifyPayment({
              orderId: order._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setPaymentStatus('paid');
            setMethod('Online');
          } catch (err) {
            alert(err.response?.data?.message || 'Payment verification failed.');
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });

      razorpay.open();
    } catch (err) {
      console.error('Settle bill error:', err);
      alert(err.response?.data?.message || 'Could not start the payment.');
      setPaying(false);
    }
  };

  const handleRequestCounterPayment = async () => {
    if (!currentOrderId || requestingCash || counterRequested) return;

    try {
      setRequestingCash(true);
      await api.post(`/api/public/orders/${currentOrderId}/counter-payment`);
      setPaymentStatus('counter_requested');
      setMethod('Counter');
    } catch (err) {
      console.error('Counter payment request error:', err);
      alert(
        err.response?.data?.message ||
          'Could not send the cash request. Please tell the staff.'
      );
    } finally {
      setRequestingCash(false);
    }
  };

  const handleSelectRating = (value) => {
    setRating(value);
    setFeedbackError('');
    setFeedbackSent(false);
  };

  const handleCopyReview = async () => {
    const text = reviewSnippet;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older in-app browsers block the async clipboard API.
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setReviewCopied(true);

    if (restaurant?.googleReviewUrl) {
      window.open(restaurant.googleReviewUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSubmitFeedback = async () => {
    if (!currentOrderId || feedbackSending) return;
    setFeedbackSending(true);
    setFeedbackError('');

    try {
      await api.post('/api/feedback', {
        orderId: currentOrderId,
        rating,
        comment: feedbackComment.trim(),
        phone: feedbackPhone.trim(),
      });
      setFeedbackSent(true);
    } catch (err) {
      setFeedbackError(
        err.response?.data?.message || 'Could not send your feedback. Please try again.'
      );
    } finally {
      setFeedbackSending(false);
    }
  };

  // Determine table display
  const tableDisplay =
    order?.tableId?.tableNumber ||
    order?.tableId?.name ||
    order?.table?.tableNumber ||
    order?.tableNumber ||
    table?.tableNumber ||
    'Takeaway';

  // Poll the public order endpoint every 4s so the customer's phone always
  // shows the live status even when the socket is blocked or disconnected.
  useEffect(() => {
    if (!currentOrderId) return;

    let cancelled = false;

    const fetchOrder = async () => {
      try {
        const res = await api.get(`/api/public/orders/${currentOrderId}`);
        if (cancelled) return;

        const fresh = res.data?.order;
        if (fresh) {
          setOrder(fresh);
          setStatus(fresh.orderStatus);
          setPaymentStatus(fresh.paymentStatus);
          if (res.data.restaurant) setRestaurant(res.data.restaurant);
          if (fresh.tableNumber) {
            setTable((prev) => ({ ...(prev || {}), tableNumber: fresh.tableNumber }));
          }
        }
      } catch (err) {
        if (!cancelled) console.error('Order refresh failed:', err?.message);
      } finally {
        if (!cancelled) setIsLoadingOrder(false);
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, 4000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [currentOrderId]);



  // Socket: join order room + listen for status updates
  useEffect(() => {
    if (!currentOrderId) return;

    // Emit join to order-specific room
    if (socket.connected) {
      socket.emit('join-order-room', currentOrderId);
    } else {
      // If not connected yet, wait for connect then join
      const onConnect = () => {
        socket.emit('join-order-room', currentOrderId);
      };
      socket.on('connect', onConnect);
      // Also try connecting
      if (!socket.connected) {
        socket.connect();
      }
    }

    // Listen for status updates
    const handleStatusUpdate = (payload) => {
      if (String(payload.orderId) === String(currentOrderId)) {
        setStatus(payload.status);
        setLastUpdate(payload.updatedAt);
      }
    };

    socket.on('order-status-updated', handleStatusUpdate);

    const handleOrderUpdated = (payload) => {
      const id = payload?.orderId || payload?._id;
      if (String(id) === String(currentOrderId)) {
        if (payload.orderStatus || payload.status) {
          setStatus(payload.orderStatus || payload.status);
        }
        if (payload.paymentStatus) setPaymentStatus(payload.paymentStatus);
        setLastUpdate(payload.updatedAt || new Date().toISOString());
      }
    };

    socket.on('order:updated', handleOrderUpdated);

    return () => {
      socket.off('connect', () => {});
      socket.off('order-status-updated', handleStatusUpdate);
      socket.off('order:updated', handleOrderUpdated);
    };
  }, [currentOrderId]);

  if (!order && isLoadingOrder) {
    return (
      <>
        <VendorPreviewBar />
        <div className="min-h-screen bg-[#FFFFFF] flex flex-col items-center justify-center gap-4 p-6">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-sm font-medium text-[#6B7280]">Loading your order…</p>
        </div>
      </>
    );
  }

  if (!order) {
    return (
      <>
        <VendorPreviewBar />
        <div className="min-h-screen bg-[#FFFFFF] flex flex-col items-center justify-center p-6 text-center">
          <p className="text-[#374151] mb-4">No order found.</p>
          <button onClick={goToMenu} className="px-6 py-2 bg-primary text-white rounded-xl font-bold">
            &larr; Back to Menu
          </button>
        </div>
      </>
    );
  }

  const statusConfig = STATUS_CONFIG[status] || STATUS_CONFIG.pending;

  const amountDue = Math.max(
    0,
    Math.round(((order.totalAmount || 0) - (order.amountPaid || 0)) * 100) / 100
  );

  // Review booster (4–5★) / private feedback shield (1–3★)
  const isSettled = paymentStatus === 'paid' || status === 'completed';
  const dishNames = [
    ...new Set((order.items || []).map((item) => item.name).filter(Boolean)),
  ];
  const dishLabel =
    dishNames.length === 0
      ? 'the food'
      : dishNames.length === 1
      ? dishNames[0]
      : dishNames.length === 2
      ? `${dishNames[0]} and ${dishNames[1]}`
      : `${dishNames[0]}, ${dishNames[1]} and more`;
  const restaurantName = restaurant?.name || 'this restaurant';
  const reviewSnippet =
    rating >= 5
      ? `Amazing ${dishLabel} at ${restaurantName}! Super smooth QR ordering — must visit.`
      : `Really enjoyed ${dishLabel} at ${restaurantName}. Quick QR ordering and friendly service — worth a visit!`;

  const whatsappHref = buildWhatsAppUrl(
    order.customerPhone,
    buildReceiptMessage({
      restaurantName,
      order,
      tableNumber: tableDisplay,
      googleReviewUrl: restaurant?.googleReviewUrl,
      customerName: order.customerName,
    })
  );

  return (
    <>
    <VendorPreviewBar />
    <div className="min-h-screen bg-[#FFFFFF] font-sans selection:bg-[#E7E3FF] selection:text-primary flex flex-col items-center pt-20 px-6">
      
      <motion.div 
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
        className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-6 shadow-inner"
      >
        <CheckCircle2 className="w-12 h-12 text-success" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-center mb-8"
      >
        <h1 className="text-3xl font-black text-[#111827] mb-2 tracking-tight">Order Placed!</h1>
        <p className="text-[#374151] font-medium text-lg">Thank you for ordering with us.</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl shadow-gray-900/5 border border-[#E8ECF4] mb-8 relative overflow-hidden"
      >
        {/* Ticket zig-zag decoration */}
        <div className="absolute top-0 left-0 right-0 flex justify-between px-2 -translate-y-1/2">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="w-3 h-3 bg-[#FFFFFF] rounded-full"></div>
          ))}
        </div>

        <div className="flex items-center gap-3 mb-6 pb-6 border-b border-dashed border-[#E8ECF4]">
          <div className="w-12 h-12 rounded-xl bg-primary-soft flex items-center justify-center text-primary shrink-0">
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#6B7280] uppercase tracking-wider mb-0.5">Order Number</div>
            <div className="text-xl font-black text-[#111827]">#ORD-{order._id?.slice(-6).toUpperCase() || '12345'}</div>
          </div>
        </div>

        {order.items?.length > 0 && (
          <div className="space-y-2 mb-5 pb-5 border-b border-dashed border-[#E8ECF4]">
            {(order.batchCount || 1) > 1 && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Running bill · {order.batchCount} rounds
              </p>
            )}
            {order.items.map((item, index) => (
              <div key={index} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-[#374151]">
                  <span className="font-bold text-[#111827]">{item.quantity}×</span>{" "}
                  {item.name}
                  {(order.batchCount || 1) > 1 && (
                    <span className="ml-2 rounded bg-[#F7F8FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B7280]">
                      R{item.batchNumber || 1}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-semibold text-[#111827]">
                  ₹{Number(item.total || 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-4 mb-6">
          <div className="flex justify-between items-center">
            <span className="text-[#6B7280] font-medium">Table</span>
            <span className="font-bold text-[#111827] text-lg">{tableDisplay}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#6B7280] font-medium">Total Amount</span>
            <span className="font-bold text-primary text-lg">₹{(order.totalAmount || 0).toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#6B7280] font-medium">Payment</span>
            <span
              className={`font-bold px-3 py-1 rounded-lg ${
                paymentStatus === 'paid'
                  ? 'text-success bg-green-50'
                  : 'text-[#111827] bg-[#F7F8FA]'
              }`}
            >
              {paymentStatus === 'paid'
                ? 'Paid Online'
                : paymentStatus === 'counter_requested'
                ? 'Cash Payment Requested'
                : order.paymentMethod === 'online'
                ? 'Online • processing'
                : 'Pay at Counter'}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#6B7280] font-medium">Payment Method</span>
            <span className="font-bold text-[#111827] bg-[#F7F8FA] px-3 py-1 rounded-lg">
              {method || (order.paymentMethod === 'online' ? 'Online' : 'Counter')}
            </span>
          </div>
        </div>

        <div className={`${statusConfig.bg} rounded-2xl p-4 flex items-center gap-3 border ${statusConfig.border}`}>
          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0">
            <Clock className={`w-5 h-5 ${statusConfig.color}`} />
          </div>
          <div>
            <div className="text-sm font-bold text-[#111827]">Current Status</div>
            <div className={`${statusConfig.color} font-medium capitalize text-sm`}>
              {statusConfig.label}
            </div>
            {lastUpdate && (
              <div className="text-xs text-[#6B7280] mt-0.5">
                Updated: {new Date(lastUpdate).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {isSettled && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="w-full max-w-md mb-6 rounded-3xl border border-[#E8ECF4] bg-white p-6 shadow-lg shadow-gray-900/5"
        >
          <h2 className="text-center text-lg font-black text-[#111827]">
            How was your dining experience?
          </h2>
          <p className="mt-1 text-center text-xs text-[#6B7280]">Tap a star to rate your visit</p>

          <div className="mt-4">
            <StarPicker value={rating} onChange={handleSelectRating} />
          </div>

          {rating >= 4 && (
            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] p-3 text-[13px] leading-relaxed text-[#374151]">
                “{reviewSnippet}”
              </div>

              <button
                type="button"
                onClick={handleCopyReview}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90"
              >
                <Copy className="h-4 w-4" />
                {reviewCopied ? 'Copied! Opening Google…' : '📋 Copy Review & Open Google'}
              </button>

              {!restaurant?.googleReviewUrl && (
                <p className="text-center text-[11px] text-[#6B7280]">
                  The Google review link isn&apos;t set up yet — your review text is copied so you can
                  paste it on Google Maps.
                </p>
              )}
            </div>
          )}

          {rating > 0 && rating <= 3 && (
            <div className="mt-5 space-y-3">
              {feedbackSent ? (
                <div className="rounded-xl border border-success/25 bg-success-soft p-3 text-center text-sm font-semibold text-success">
                  Thank you — your feedback went straight to the manager. We&apos;ll make it right.
                </div>
              ) : (
                <>
                  <p className="text-center text-[12.5px] font-semibold text-[#374151]">
                    Tell the Manager Directly
                  </p>
                  <textarea
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    rows={3}
                    placeholder="What could we do better?"
                    className="w-full rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={feedbackPhone}
                    onChange={(e) => setFeedbackPhone(e.target.value)}
                    placeholder="Phone (optional) so we can call you back"
                    className="w-full rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  {feedbackError && (
                    <p className="text-[12px] font-medium text-danger">{feedbackError}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleSubmitFeedback}
                    disabled={feedbackSending}
                    className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                    style={{ backgroundColor: '#5B4CE6' }}
                  >
                    {feedbackSending ? 'Sending…' : 'Send Private Feedback'}
                  </button>
                  <p className="text-center text-[11px] text-[#6B7280]">
                    This stays private with the owner — it won&apos;t be posted publicly.
                  </p>
                </>
              )}
            </div>
          )}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="w-full max-w-md space-y-2.5 mb-6"
      >
        <button
          type="button"
          onClick={goToOrderMore}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary-soft px-4 py-3 text-sm font-bold text-primary transition-colors hover:bg-[#E7E3FF]"
        >
          <Plus className="w-4 h-4" /> Order More Items
        </button>

        {whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            <MessageCircle className="w-4 h-4" />
            📲 Send Bill on WhatsApp
          </a>
        )}

        {amountDue > 0 && (
          <>
            {counterRequested && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-[12.5px] font-semibold text-amber-800">
                Please pay ₹{amountDue.toFixed(2)} in cash at the counter
              </div>
            )}

            <button
              type="button"
              onClick={handleSettleOnline}
              disabled={paying || paymentStatus === 'paid'}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: '#5B4CE6' }}
            >
              <CreditCard className="w-4 h-4" />
              {paying
                ? "Opening payment…"
                : `💳 Pay Online Now • ₹${amountDue.toFixed(2)}`}
            </button>

            <button
              type="button"
              onClick={handleRequestCounterPayment}
              disabled={
                requestingCash || counterRequested || paymentStatus === 'paid'
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-bold text-[#111827] transition-colors hover:bg-[#F7F8FA] disabled:opacity-60"
              style={{ borderColor: '#E8ECF4' }}
            >
              <Banknote className="w-4 h-4" />
              {requestingCash
                ? "Sending request…"
                : counterRequested
                ? "Cash payment requested"
                : `💵 Pay Cash at Counter • ₹${amountDue.toFixed(2)}`}
            </button>
          </>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.48 }}
        className="w-full max-w-md mb-6 rounded-2xl border border-[#E8ECF4] bg-white p-4"
      >
        <button
          type="button"
          onClick={() => setSplitOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-2 text-sm font-bold text-[#111827]"
        >
          <span>➗ Split Bill</span>
          <span className="text-xs font-semibold text-primary">
            {splitOpen ? 'Hide' : 'Open'}
          </span>
        </button>

        {splitOpen && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#374151]">Split between</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSplitPeople((n) => Math.max(2, n - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8ECF4] bg-white text-lg font-bold text-[#374151]"
                  aria-label="Fewer people"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#111827]">
                  {splitPeople}
                </span>
                <button
                  type="button"
                  onClick={() => setSplitPeople((n) => Math.min(20, n + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8ECF4] bg-white text-lg font-bold text-[#374151]"
                  aria-label="More people"
                >
                  +
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#E8ECF4] bg-[#F7F8FA] p-3 text-center">
              <p className="text-[11.5px] font-semibold text-[#6B7280]">
                ₹{Number(order.totalAmount || 0).toFixed(2)} ÷ {splitPeople} people
              </p>
              <p className="mt-1 text-2xl font-black text-primary">
                ₹{(Number(order.totalAmount || 0) / splitPeople).toFixed(2)}
              </p>
              <p className="text-[11px] font-medium text-[#6B7280]">per person</p>
            </div>

            <p className="text-center text-[11px] text-[#6B7280]">
              Each guest pays their own equal share at the counter.
            </p>
          </div>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <button 
          onClick={goToMenu}
          className="flex items-center gap-2 text-[#6B7280] hover:text-[#111827] font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Menu
        </button>
      </motion.div>
    </div>
    </>
  );
}
