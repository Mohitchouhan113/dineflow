const IST = "Asia/Kolkata";

const clampPercent = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(90, Math.max(0, n));
};

/** Current wall-clock day/hour/minute in the restaurant's timezone. */
export const getIstNow = (now = new Date()) => {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: IST,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const map = {};
    parts.forEach((part) => {
      if (part.type !== "literal") map[part.type] = part.value;
    });

    const weekdayIndex = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    const hour = Number(map.hour) % 24;
    const minute = Number(map.minute) || 0;

    return {
      day: weekdayIndex[map.weekday] ?? now.getUTCDay(),
      minutes: hour * 60 + minute,
    };
  } catch {
    return {
      day: now.getDay(),
      minutes: now.getHours() * 60 + now.getMinutes(),
    };
  }
};

const toMinutes = (value, fallback) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
  if (!match) return fallback;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const mins = Math.min(59, Math.max(0, Number(match[2])));
  return hours * 60 + mins;
};

/** Normalise the vendor's happy-hour rule into a safe shape. */
export const normalizeHappyHour = (raw = {}) => {
  const startTime = /^\d{1,2}:\d{2}$/.test(String(raw.startTime || ""))
    ? String(raw.startTime)
    : "15:00";
  const endTime = /^\d{1,2}:\d{2}$/.test(String(raw.endTime || ""))
    ? String(raw.endTime)
    : "18:00";

  const days = Array.isArray(raw.daysOfWeek)
    ? raw.daysOfWeek
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : [0, 1, 2, 3, 4, 5, 6];

  return {
    enabled: !!raw.enabled,
    title: String(raw.title || "Happy Hour").trim().slice(0, 80) || "Happy Hour",
    discountPercent: clampPercent(raw.discountPercent),
    startTime,
    endTime,
    daysOfWeek: days.length ? Array.from(new Set(days)) : [0, 1, 2, 3, 4, 5, 6],
  };
};

export const isHappyHourActive = (raw, now = new Date()) => {
  const rule = normalizeHappyHour(raw);
  if (!rule.enabled || rule.discountPercent <= 0) return false;

  const { day, minutes } = getIstNow(now);
  if (!rule.daysOfWeek.includes(day)) return false;

  const start = toMinutes(rule.startTime, 15 * 60);
  const end = toMinutes(rule.endTime, 18 * 60);

  // Overnight window, e.g. 23:00 → 02:00
  if (start === end) return true;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
};

/** Public-safe happy-hour summary for the QR menu. */
export const getHappyHourInfo = (raw, now = new Date()) => {
  const rule = normalizeHappyHour(raw);
  return {
    enabled: rule.enabled,
    active: isHappyHourActive(rule, now),
    title: rule.title,
    discountPercent: rule.discountPercent,
    startTime: rule.startTime,
    endTime: rule.endTime,
    daysOfWeek: rule.daysOfWeek,
  };
};

export const applyHappyHourPrice = (price, info) => {
  const base = Number(price) || 0;
  if (!info?.active || !info.discountPercent) return Math.round(base * 100) / 100;
  return Math.round(base * (1 - info.discountPercent / 100) * 100) / 100;
};
