const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const RT_KEY = 'bookstore.refreshToken';

let accessToken = null; // kept in memory only
let authLostHandler = () => {};

export const API_BASE = BASE;
export const getAccessToken = () => accessToken;
export const getRefreshToken = () => localStorage.getItem(RT_KEY);
export const onAuthLost = (fn) => { authLostHandler = fn; };

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function setSession(data) {
  accessToken = data.accessToken;
  localStorage.setItem(RT_KEY, data.refreshToken);
}
export function clearSession() {
  accessToken = null;
  localStorage.removeItem(RT_KEY);
}

// One refresh at a time: refresh tokens are single-use, so concurrent calls must share the request.
let refreshing = null;
export function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      const res = await fetch(`${BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: getRefreshToken() }),
      });
      if (!res.ok) throw new ApiError(res.status, 'Session expired');
      const data = await res.json();
      setSession(data);
      return data;
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function restoreSession() {
  if (!getRefreshToken()) return null;
  try {
    return await refreshSession();
  } catch {
    clearSession();
    return null;
  }
}

export async function api(path, { method = 'GET', body, params, formData, retry = true } = {}) {
  const url = new URL(`${BASE}/api/v1${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  // Expired access token: refresh once and retry the original request.
  if (res.status === 401 && retry && !path.startsWith('/auth/') && getRefreshToken()) {
    try {
      await refreshSession();
      return api(path, { method, body, params, formData, retry: false });
    } catch {
      clearSession();
      authLostHandler();
      throw new ApiError(401, 'Your session has expired. Please log in again.');
    }
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (data && data.error && data.error.message) || 'Request failed', data && data.error && data.error.details);
  return data;
}
