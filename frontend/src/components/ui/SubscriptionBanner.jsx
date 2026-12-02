import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, Ban, X } from 'lucide-react';
import api from '../../api/axios';
import { cn } from '../../utils/cn';

export default function SubscriptionBanner() {
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api.get('/api/vendor/subscription/status');
      setSubscription(res.data.subscription);
    } catch (e) {
      // Silently ignore
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  useEffect(() => {
    const handler = () => fetchStatus();
    window.addEventListener('socket:subscription-payment-updated', handler);
    return () => window.removeEventListener('socket:subscription-payment-updated', handler);
  }, [fetchStatus]);

  if (!subscription || dismissed) return null;
  if (subscription.status === 'active' && subscription.paymentStatus === 'paid') return null;

  const { paymentStatus, graceDaysRemaining, isRestricted, isGrace } = subscription;

  let tone, Icon, message, actionLabel;

  if (isRestricted) {
    tone = 'bg-danger-soft text-danger border-[#FBD5D5]';
    Icon = Ban;
    message = 'Your subscription is restricted due to an overdue payment. Complete payment to restore ordering and management features.';
    actionLabel = 'Pay Now';
  } else if (isGrace) {
    tone = 'bg-warning-soft text-warning border-[#FDE7BE]';
    Icon = Clock;
    message = `Your subscription payment is overdue. You have ${graceDaysRemaining ?? '?'} days remaining before account restrictions.`;
    actionLabel = 'Pay Now';
  } else if (paymentStatus === 'overdue') {
    tone = 'bg-warning-soft text-warning border-[#FDE7BE]';
    Icon = AlertTriangle;
    message = 'Your subscription payment is overdue.';
    actionLabel = 'Pay Now';
  } else if (paymentStatus === 'pending') {
    tone = 'bg-info-soft text-info border-[#D6E6FF]';
    Icon = AlertTriangle;
    message = 'Subscription payment pending.';
    actionLabel = 'View Billing';
  } else {
    return null;
  }

  return (
    <div className={cn('mb-1 flex items-center gap-3 rounded-xl border px-4 py-3', tone)}>
      <Icon className="h-5 w-5 shrink-0" />
      <p className="flex-1 text-[13px] font-medium">{message}</p>
      <button
        onClick={() => navigate('/vendor/billing')}
        className="whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-text-primary shadow-[0_1px_2px_rgba(17,24,39,0.06)] ring-1 ring-black/5 transition-colors hover:bg-surface-muted"
      >
        {actionLabel}
      </button>
      <button
        onClick={() => setDismissed(true)}
        className="rounded-md p-1 opacity-60 transition-opacity hover:bg-white/60 hover:opacity-100"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
