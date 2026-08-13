export function payloadData(payload) {
  return payload?.data || payload || {};
}

export function readItems(payload) {
  const data = payloadData(payload);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.orders)) return data.orders;
  if (Array.isArray(data.notifications)) return data.notifications;
  if (Array.isArray(data.gifts)) return data.gifts;
  if (Array.isArray(data.redemptions)) return data.redemptions;
  if (Array.isArray(data.tasks)) return data.tasks;
  if (Array.isArray(data.f1_members)) return data.f1_members;
  if (Array.isArray(data.sessions)) return data.sessions;
  if (Array.isArray(data.devices)) return data.devices;
  return [];
}

export function readPagination(payload) {
  const data = payloadData(payload);
  return data.pagination || data.meta || {};
}

export function compact(value, fallback = 'Chưa cập nhật') {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return String(value);
}

export function points(value) {
  const number = Number(value || 0);
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(number)} điểm`;
}

export function percent(value) {
  const number = Math.max(0, Math.min(100, Number(value || 0)));
  return `${number}%`;
}

export function dateTime(value) {
  if (!value) return 'Chưa cập nhật';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function isHttpUrl(text = '') {
  return /^https?:\/\//i.test(text.trim());
}

export function safeJson(value, fallback = '') {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return fallback;
  }
}
