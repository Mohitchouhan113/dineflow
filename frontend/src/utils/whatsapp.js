/**
 * Shared WhatsApp helpers for digital bills and offers.
 */
export const normalizePhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 10) return digits.slice(-10);
  return digits;
};

/** wa.me expects the country code; Indian numbers default to 91. */
export const toWaPhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits.length > 12 ? digits.slice(-12) : digits;
};

export const buildWhatsAppUrl = (phone, message) => {
  const target = toWaPhone(phone);
  if (!target) return '';
  return `https://wa.me/${target}?text=${encodeURIComponent(message || '')}`;
};

export const formatOrderNumber = (order) =>
  `ORD-${String(order?._id || '').slice(-6).toUpperCase()}`;

/**
 * Digital bill: restaurant, order no, table, itemised lines, grand total and
 * the Google review link.
 */
export const buildReceiptMessage = ({
  restaurantName,
  order,
  tableNumber,
  googleReviewUrl,
  customerName,
}) => {
  const items = order?.items || [];
  const lines = items.map(
    (item) =>
      `• ${item.quantity}× ${item.name} — ₹${Number(item.total || 0).toFixed(2)}`
  );

  return [
    `*${restaurantName || 'Restaurant'}*`,
    customerName ? `Hi ${customerName}, thanks for dining with us!` : 'Thanks for dining with us!',
    '',
    `*Bill #${formatOrderNumber(order)}*`,
    `Table: ${tableNumber || '—'}`,
    '',
    '*Items*',
    ...lines,
    '',
    `Subtotal: ₹${Number(order?.subtotal || 0).toFixed(2)}`,
    `Tax: ₹${Number(order?.tax || 0).toFixed(2)}`,
    `*Grand Total: ₹${Number(order?.totalAmount || 0).toFixed(2)}*`,
    '',
    googleReviewUrl ? `Loved it? Leave us a Google review: ${googleReviewUrl}` : '',
    'Scan • Order • Pay — no app needed.',
    'Thank you! 🙏',
  ]
    .filter((line) => line !== '')
    .join('\n');
};

export const buildOfferMessage = ({ restaurantName, customerName, offerText }) =>
  [
    `*${restaurantName || 'Our restaurant'}*`,
    customerName ? `Hi ${customerName}!` : 'Hi there!',
    '',
    offerText || 'We miss you! Show this message on your next visit for a special offer.',
    '',
    'Scan the QR at your table to order — no app needed. See you soon! 🙏',
  ].join('\n');
