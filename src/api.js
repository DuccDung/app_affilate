export const API_BASE_URL = 'https://hoantienmuahang.vn/api/v1/openapi';

export class ApiError extends Error {
  constructor(message, { status, code, payload } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export function buildQuery(query = {}) {
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return params.length ? `?${params.join('&')}` : '';
}

export function normalizeApiError(payload, status) {
  const fieldErrors = payload?.errors
    ? Object.values(payload.errors)
        .flat()
        .filter(Boolean)
        .join('\n')
    : '';

  return payload?.message || fieldErrors || `API trả lỗi ${status || ''}`.trim();
}

export async function apiRequest(path, { method = 'GET', token, body, query } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}${buildQuery(query)}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const rawText = await response.text();
  let payload = {};

  try {
    payload = rawText ? JSON.parse(rawText) : {};
  } catch {
    payload = { success: response.ok, message: rawText };
  }

  if (!response.ok || payload?.success === false) {
    throw new ApiError(normalizeApiError(payload, response.status), {
      status: response.status,
      code: payload?.code,
      payload,
    });
  }

  return payload;
}

const post = (path, body, token) => apiRequest(path, { method: 'POST', token, body });
const get = (path, query, token) => apiRequest(path, { query, token });

export const api = {
  config: () => get('/config'),

  auth: {
    login: (body) => post('/auth/login', body),
    register: (body) => post('/auth/register', body),
    login2fa: (body) => post('/auth/login/2fa', body),
    resend2fa: (body) => post('/auth/login/2fa/resend', body),
    verifyEmail: (body) => post('/auth/verify-email', body),
    resendVerifyEmail: (body) => post('/auth/verify-email/resend', body),
    forgotPassword: (body) => post('/auth/forgot-password', body),
    resetPassword: (body) => post('/auth/reset-password', body),
  },

  cashback: {
    link: (token, body) => post('/cashback/link', body, token),
  },

  account: {
    get: (token) => get('/account', undefined, token),
    updateProfile: (token, body) => post('/account/profile', body, token),
    changePassword: (token, body) => post('/account/password', body, token),
    delete: (token, body) => post('/account/delete', body, token),
  },

  gifts: {
    list: (token, query) => get('/gifts', query, token),
    redemptions: (token, query) => get('/gifts/redemptions', query, token),
    redeem: (token, giftId) => post('/gifts/redeem', { gift_id: giftId }, token),
  },

  orders: {
    list: (token, query) => get('/orders', query, token),
  },

  notifications: {
    list: (token, query) => get('/notifications', query, token),
    unreadCount: (token) => get('/notifications/unread-count', undefined, token),
    read: (token, id) => post(`/notifications/${id}/read`, {}, token),
    readAll: (token) => post('/notifications/read-all', {}, token),
  },

  tasks: {
    list: (token) => get('/tasks', undefined, token),
    sync: (token, id) => get(`/tasks/${id}/sync`, undefined, token),
    claim: (token, id) => post(`/tasks/${id}/claim`, {}, token),
  },

  referrals: {
    get: (token, query) => get('/referrals', query, token),
  },

  pointLogs: {
    list: (token, query) => get('/balance-logs', query, token),
  },

  logs: {
    list: (token, query) => get('/logs', query, token),
  },

  pages: {
    list: () => get('/pages'),
    get: (slug) => get(`/pages/${encodeURIComponent(slug)}`),
  },

  devices: {
    list: (token) => get('/devices', undefined, token),
    register: (token, body) => post('/devices/register', body, token),
    unregister: (token, body) => post('/devices/unregister', body, token),
  },

  security: {
    get: (token) => get('/security', undefined, token),
    setup2fa: (token) => post('/security/2fa/setup', {}, token),
    enable2fa: (token, body) => post('/security/2fa/enable', body, token),
    disable2fa: (token, body) => post('/security/2fa/disable', body, token),
    sendEmailOtp: (token) => post('/security/email-otp/send', {}, token),
    enableEmailOtp: (token, body) => post('/security/email-otp/enable', body, token),
    disableEmailOtp: (token, body) => post('/security/email-otp/disable', body, token),
  },

  sessions: {
    list: (token) => get('/sessions', undefined, token),
    revoke: (token, id) => post(`/sessions/${id}/revoke`, {}, token),
    revokeOthers: (token) => post('/sessions/revoke-others', {}, token),
  },
};
