import React, { useState, useEffect, useCallback } from 'react';
import { Package, Tag, Plus, Pencil, Trash2, CheckCircle2, Loader2, Bell, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import api from '../../api/axios';

const emptyPlan = {
  name: '',
  price: 0,
  durationDays: 30,
  maxTables: 5,
  description: '',
  features: '',
  isPopular: false,
  isActive: true,
};

const emptyOffer = {
  code: '',
  discountPercent: 10,
  validUntil: '',
  isActive: true,
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminPlans() {
  const [plans, setPlans] = useState([]);
  const [offers, setOffers] = useState([]);
  const [expiringSoon, setExpiringSoon] = useState([]);
  const [expired, setExpired] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertingId, setAlertingId] = useState(null);
  const [message, setMessage] = useState(null);

  const [planForm, setPlanForm] = useState(emptyPlan);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [offerForm, setOfferForm] = useState(emptyOffer);

  const notify = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const fetchAll = useCallback(async () => {
    try {
      const [planRes, offerRes, watchRes] = await Promise.all([
        api.get('/api/admin/plans'),
        api.get('/api/admin/offers'),
        api.get('/api/admin/subscriptions/expiring'),
      ]);
      setPlans(planRes.data.plans || []);
      setOffers(offerRes.data.offers || []);
      setExpiringSoon(watchRes.data.expiringSoon || []);
      setExpired(watchRes.data.expired || []);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const resetPlanForm = () => {
    setPlanForm(emptyPlan);
    setEditingPlanId(null);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!planForm.name.trim()) {
      notify('error', 'Plan name is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...planForm,
        price: Number(planForm.price) || 0,
        durationDays: Number(planForm.durationDays) || 30,
        maxTables: Number(planForm.maxTables) || 0,
        features: String(planForm.features || '')
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean),
      };

      if (editingPlanId) {
        await api.put(`/api/admin/plans/${editingPlanId}`, payload);
        notify('success', 'Plan updated');
      } else {
        await api.post('/api/admin/plans', payload);
        notify('success', 'Plan created');
      }

      resetPlanForm();
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not save the plan');
    } finally {
      setSaving(false);
    }
  };

  const handleEditPlan = (plan) => {
    setEditingPlanId(plan._id);
    setPlanForm({
      name: plan.name || '',
      price: plan.price ?? 0,
      durationDays: plan.durationDays ?? 30,
      maxTables: plan.maxTables ?? 0,
      description: plan.description || '',
      features: (plan.features || []).join('\n'),
      isPopular: !!plan.isPopular,
      isActive: plan.isActive !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletePlan = async (plan) => {
    if (!window.confirm(`Delete the "${plan.name}" plan?`)) return;
    try {
      await api.delete(`/api/admin/plans/${plan._id}`);
      notify('success', 'Plan deleted');
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not delete the plan');
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    if (!offerForm.code.trim()) {
      notify('error', 'Promo code is required');
      return;
    }

    setSaving(true);
    try {
      await api.post('/api/admin/offers', {
        code: offerForm.code.trim().toUpperCase(),
        discountPercent: Number(offerForm.discountPercent) || 0,
        validUntil: offerForm.validUntil || null,
        isActive: offerForm.isActive,
      });
      setOfferForm(emptyOffer);
      notify('success', 'Promo offer created');
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not create the offer');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOffer = async (offer) => {
    try {
      await api.put(`/api/admin/offers/${offer._id}`, { isActive: !offer.isActive });
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not update the offer');
    }
  };

  const handleDeleteOffer = async (offer) => {
    if (!window.confirm(`Delete promo code ${offer.code}?`)) return;
    try {
      await api.delete(`/api/admin/offers/${offer._id}`);
      notify('success', 'Promo offer deleted');
      fetchAll();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not delete the offer');
    }
  };

  const handleRenewalAlert = async (storeId) => {
    setAlertingId(storeId);
    try {
      const res = await api.post(`/api/admin/vendors/${storeId}/renewal-alert`);
      notify('success', res.data.message || 'Renewal alert sent');
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not send the alert');
    } finally {
      setAlertingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-surface" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Plans &amp; Offers</h1>
        <p className="text-sm text-text-secondary">
          Create subscription plans, promo codes and watch vendors nearing expiry.
        </p>
      </div>

      {message && (
        <div
          className={
            'rounded-xl border px-4 py-3 text-sm font-medium ' +
            (message.type === 'success'
              ? 'border-success/25 bg-success-soft text-success'
              : 'border-danger/25 bg-danger-soft text-danger')
          }
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        {/* PLAN EDITOR */}
        <Card className="border-border/40">
          <CardHeader className="flex flex-row items-center gap-2 border-b border-border/30 pb-3">
            <Package className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">
              {editingPlanId ? 'Edit subscription plan' : 'New subscription plan'}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleSavePlan} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Plan Name</label>
                  <Input
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="Growth"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Price (₹)</label>
                  <Input
                    type="number"
                    min="0"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Validity (days)</label>
                  <Input
                    type="number"
                    min="1"
                    value={planForm.durationDays}
                    onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Max Tables</label>
                  <Input
                    type="number"
                    min="0"
                    value={planForm.maxTables}
                    onChange={(e) => setPlanForm({ ...planForm, maxTables: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">Description</label>
                <Input
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="Everything a growing restaurant needs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">
                  Features (one per line)
                </label>
                <textarea
                  value={planForm.features}
                  onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  placeholder={'Unlimited menu items\nPriority support'}
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={planForm.isPopular}
                    onChange={(e) => setPlanForm({ ...planForm, isPopular: e.target.checked })}
                    className="h-4 w-4 rounded border-border text-primary"
                  />
                  Mark as popular
                </label>
                <label className="flex items-center gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={planForm.isActive}
                    onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-border text-primary"
                  />
                  Active (visible to vendors)
                </label>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" disabled={saving} className="gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {editingPlanId ? 'Update Plan' : 'Create Plan'}
                </Button>
                {editingPlanId && (
                  <Button type="button" variant="ghost" onClick={resetPlanForm}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* OFFER EDITOR */}
        <Card className="border-border/40">
          <CardHeader className="flex flex-row items-center gap-2 border-b border-border/30 pb-3">
            <Tag className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Promo offer</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleCreateOffer} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Code</label>
                  <Input
                    value={offerForm.code}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })
                    }
                    placeholder="SAVE20"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Discount %</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={offerForm.discountPercent}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, discountPercent: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">Valid Until</label>
                <Input
                  type="date"
                  value={offerForm.validUntil}
                  onChange={(e) => setOfferForm({ ...offerForm, validUntil: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={offerForm.isActive}
                  onChange={(e) => setOfferForm({ ...offerForm, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary"
                />
                Active
              </label>
              <Button type="submit" disabled={saving} className="gap-2">
                <Plus className="h-4 w-4" />
                Create Offer
              </Button>
            </form>

            <div className="mt-5 space-y-2 border-t border-border/30 pt-4">
              {offers.length === 0 ? (
                <p className="text-sm text-text-muted">No promo offers yet.</p>
              ) : (
                offers.map((offer) => (
                  <div
                    key={offer._id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/40 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold text-text-primary">{offer.code}</p>
                      <p className="text-[11px] text-text-muted">
                        {offer.discountPercent}% off · until {formatDate(offer.validUntil)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleOffer(offer)}
                        className={
                          'rounded-full px-2 py-0.5 text-[10px] font-bold ' +
                          (offer.isActive
                            ? 'bg-success/10 text-success'
                            : 'bg-surface-muted text-text-muted')
                        }
                      >
                        {offer.isActive ? 'Active' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffer(offer)}
                        className="rounded p-1 text-text-muted hover:bg-danger-soft hover:text-danger"
                        aria-label={`Delete ${offer.code}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* PLAN LIST */}
      <Card className="border-border/40">
        <CardHeader className="border-b border-border/30 pb-3">
          <CardTitle className="text-base">Subscription plans ({plans.length})</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {plans.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">
              No plans yet — create the first one above.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan._id}
                  className="relative flex flex-col rounded-xl border border-border/50 p-4"
                >
                  {plan.isPopular && (
                    <span className="absolute right-3 top-3 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      Popular
                    </span>
                  )}
                  <p className="text-sm font-bold text-text-primary">{plan.name}</p>
                  <p className="mt-1 text-2xl font-extrabold text-text-primary">
                    ₹{Number(plan.price || 0).toLocaleString('en-IN')}
                    <span className="ml-1 text-xs font-medium text-text-muted">
                      / {plan.durationDays}d
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Up to {plan.maxTables} tables
                  </p>
                  {plan.description && (
                    <p className="mt-2 text-xs text-text-muted">{plan.description}</p>
                  )}
                  {(plan.features || []).length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11.5px] text-text-secondary">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 flex items-center gap-2 border-t border-border/30 pt-3">
                    <span
                      className={
                        'rounded-full px-2 py-0.5 text-[10px] font-bold ' +
                        (plan.isActive
                          ? 'bg-success/10 text-success'
                          : 'bg-surface-muted text-text-muted')
                      }
                    >
                      {plan.isActive ? 'Active' : 'Hidden'}
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditPlan(plan)}
                        className="rounded p-1.5 text-text-muted hover:bg-surface-muted hover:text-text-primary"
                        aria-label={`Edit ${plan.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(plan)}
                        className="rounded p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                        aria-label={`Delete ${plan.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* EXPIRY WATCHLIST */}
      <Card className="border-border/40">
        <CardHeader className="flex flex-row items-center gap-2 border-b border-border/30 pb-3">
          <AlertTriangle className="h-4 w-4 text-warning" />
          <CardTitle className="text-base">Vendors expiring in ≤ 3 days</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {expiringSoon.length === 0 ? (
            <p className="py-4 text-sm text-text-muted">No vendors are close to expiry.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-text-muted">
                    <th className="pb-2 font-semibold">Restaurant</th>
                    <th className="pb-2 font-semibold">Owner</th>
                    <th className="pb-2 font-semibold">Plan</th>
                    <th className="pb-2 font-semibold">Expires</th>
                    <th className="pb-2 font-semibold">Days left</th>
                    <th className="pb-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {expiringSoon.map((vendor) => (
                    <tr key={vendor.storeId} className="hover:bg-surface-muted">
                      <td className="py-2.5 font-medium text-text-primary">
                        {vendor.restaurantName}
                      </td>
                      <td className="py-2.5 text-text-secondary">{vendor.ownerName || '—'}</td>
                      <td className="py-2.5 text-text-secondary">{vendor.planName || '—'}</td>
                      <td className="py-2.5 text-text-secondary">{formatDate(vendor.expiresAt)}</td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">
                          {vendor.daysRemaining} day(s)
                        </span>
                      </td>
                      <td className="py-2.5">
                        <Button
                          onClick={() => handleRenewalAlert(vendor.storeId)}
                          disabled={alertingId === vendor.storeId}
                          variant="ghost"
                          className="h-auto gap-1 px-2 py-1 text-xs text-primary hover:bg-primary-soft"
                        >
                          <Bell className="h-3 w-3" />
                          {alertingId === vendor.storeId ? 'Sending…' : 'Send Renewal Alert'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {expired.length > 0 && (
            <div className="mt-5 border-t border-border/30 pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-danger">
                Already expired ({expired.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {expired.map((vendor) => (
                  <button
                    key={vendor.storeId}
                    type="button"
                    onClick={() => handleRenewalAlert(vendor.storeId)}
                    className="rounded-lg border border-border/50 px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-danger/40 hover:text-danger"
                  >
                    {vendor.restaurantName} · alert
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
