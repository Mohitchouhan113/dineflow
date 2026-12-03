export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Resolve a vendor's effective subscription window.
 *
 * New vendors use `subscription.{status,startDate,expiresAt}`. Older documents
 * only have the legacy `subscriptionStatus` / `nextDueDate` fields, so both are
 * read and the most specific date wins.
 */
export const getSubscriptionWindow = (vendor, now = new Date()) => {
  const sub = vendor?.subscription || {};

  const startDate =
    sub.startDate || vendor?.subscriptionStartDate || vendor?.lastPaymentDate || null;

  const expiresAt =
    sub.expiresAt || vendor?.subscriptionEndDate || vendor?.nextDueDate || null;

  const expiry = expiresAt ? new Date(expiresAt) : null;
  const validExpiry = expiry && !Number.isNaN(expiry.getTime()) ? expiry : null;

  const daysRemaining = validExpiry
    ? Math.ceil((validExpiry.getTime() - now.getTime()) / DAY_MS)
    : null;

  const explicitStatus = sub.status || null;
  const legacyStatus = vendor?.subscriptionStatus || null;

  let status;
  if (validExpiry && daysRemaining <= 0) {
    status = "expired";
  } else if (explicitStatus) {
    status = explicitStatus;
  } else if (legacyStatus === "trial") {
    status = "trial";
  } else if (legacyStatus === "expired") {
    status = "expired";
  } else {
    status = "active";
  }

  const expired = status === "expired";

  return {
    planId: sub.planId || null,
    planName: sub.planName || vendor?.subscriptionPlan || "Free",
    status,
    startDate,
    expiresAt: validExpiry,
    maxTables: sub.maxTables ?? null,
    daysRemaining,
    expired,
    expiringSoon: !expired && daysRemaining !== null && daysRemaining <= 3,
  };
};
