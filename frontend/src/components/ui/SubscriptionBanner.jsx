import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, Ban, X, Megaphone, CalendarClock } from 'lucide-react';
import api from '../../api/axios';
import { cn } from '../../utils/cn';

export default function SubscriptionBanner() {
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [plan, setPlan] = useState(null);
  const [broadcast, setBroadcast] = useState(null);
  const [dismissedPayment, setDismissedPayment] = useState(false);
  const [dismissedExpiry, setDismissedExpiry] = useState(false);
  const [dismissedBroadcast, setDismissedBroadcast] = useState(null);

  const fetchStatus = useCallback(async () => {
    try {
      const [statusRes, planRes, broadcastRes] = await Promise.all([
        api.get('/api/vendor/subscription/status'),
        api.get('/api/vendor/subscription/plan'),
        api.get('/api/vendor/broadcasts'),
      ]);
      setSubscription(statusRes.data.subscription);
      setPlan(planRes.data.subscription);
      setBroadcast((broadcastRes.data.broadcasts || [])[0] || null);
    } catch (e) {
      // Silently ignore — banners are advisory
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const handler = () => fetchStatus();
    window.addEventListener('socket:subscription-payment-updated', handler);
    window.addEventListener('socket:subscription-updated', handler);
    window.addEventListener('socket:broadcast', handler);
    return () => {
      window.removeEventListener('socket:subscription-payment-updated', handler);
      window.removeEventListener('socket:subscription-updated', handler);
      window.removeEventListener('socket:broadcast', handler);
    };
  }, [fetchStatus]);

  const banners = [];

  // 1) Expired / expiring subscription (<= 3 days)
  if (plan && !dismissedExpiry) {
    if (plan.expired) {
      banners.push({
        key: 'expired',
        tone: 'bg-danger-soft text-danger border-[#FBD5D5]',
        Icon: Ban,
        message:
          'Expired — Renew Subscription. New QR customer orders are paused until you renew.',
        actionLabel: 'Renew Subscription',
        onDismiss: () => setDismissedExpiry(true),
      });
    } else if (plan.expiringSoon && plan.daysRemaining > 0) {
      banners.push({
        key: 'expiring',
        tone: 'bg-warning-soft text-warning border-[#FDE7BE]',
        Icon: Clock,
        message: `⚠️ Your subscription expires in ${plan.daysRemaining} day(s)! Renew now to keep your QR menu active.`,
        actionLabel: 'Renew now',
        onDismiss: () => setDismissedExpiry(true),
      });
    }
  }

  // 2) Legacy payment-state banner
  if (subscription && !dismissedPayment) {
    const { paymentStatus, graceDaysRemaining, isRestricted, isGrace } = subscription;

    if (isRestricted) {
      banners.push({
        key: 'restricted',
        tone: 'bg-danger-soft text-danger border-[#FBD5D5]',
        Icon: Ban,
        message:
          'Your subscription is restricted due to an overdue payment. Complete payment to restore ordering and management features.',
        actionLabel: 'Pay Now',
        onDismiss: () => setDismissedPayment(true),
      });
    } else if (isGrace) {
      banners.push({
        key: 'grace',
        tone: 'bg-warning-soft text-warning border-[#FDE7BE]',
        Icon: Clock,
        message: `Your subscription payment is overdue. You have ${graceDaysRemaining ?? '?'} days remaining before account restrictions.`,
        actionLabel: 'Pay Now',
        onDismiss: () => setDismissedPayment(true),
      });
    } else if (paymentStatus === 'overdue') {
      banners.push({
        key: 'overdue',
        tone: 'bg-warning-soft text-warning border-[#FDE7BE]',
        Icon: AlertTriangle,
        message: 'Your subscription payment is overdue.',
        actionLabel: 'Pay Now',
        onDismiss: () => setDismissedPayment(true),
      });
    } else if (paymentStatus === 'pending' && !plan?.expiresAt) {
      banners.push({
        key: 'pending',
        tone: 'bg-info-soft text-info border-[#D6E6FF]',
        Icon: AlertTriangle,
        message: 'Subscription payment pending.',
        actionLabel: 'View Billing',
        onDismiss: () => setDismissedPayment(true),
      });
    }
  }

  // 3) Latest admin announcement
  if (broadcast && dismissedBroadcast !== broadcast._id) {
    banners.push({
      key: `broadcast-${broadcast._id}`,
      tone: 'bg-primary-soft text-primary border-primary/20',
      Icon: Megaphone,
      title: broadcast.title,
      message: broadcast.message,
      actionLabel: 'Billing',
      onAction: () => navigate('/vendor/billing'),
      onDismiss: () => setDismissedBroadcast(broadcast._id),
    });
  }

  if (banners.length === 0) return null;

  return (
    <div className="space-y-2">
      {banners.map(({ key, tone, Icon, title, message, actionLabel, onAction, onDismiss }) => (
        <div key={key} className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', tone)}>
          <Icon className="mt-0.5 h-5 w-5 shrink-0" />

          <div className="min-w-0 flex-1">
            {title && <p className="text-[13px] font-bold">{title}</p>}
            <p className="text-[13px] font-medium leading-relaxed">{message}</p>
          </div>

          <button
            onClick={onAction || (() => navigate('/vendor/billing'))}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-text-primary shadow-[0_1px_2px_rgba(17,24,39,0.06)] ring-1 ring-black/5 transition-colors hover:bg-surface-muted"
          >
            {key.startsWith('broadcast') && <CalendarClock className="h-3.5 w-3.5" />}
            {actionLabel}
          </button>

          <button
            onClick={onDismiss}
            className="rounded-md p-1 opacity-60 transition-opacity hover:bg-white/60 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
