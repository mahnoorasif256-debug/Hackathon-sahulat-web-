import axios from 'axios';

const AUTH_TOKEN_STORAGE_KEY = 'sahulat_auth_token';

function readStoredToken() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || null;
    }
  } catch {
    // ignore storage access restrictions
  }
  return null;
}

let inMemoryAuthToken = readStoredToken();

export function setApiAuthToken(token) {
  inMemoryAuthToken = token || null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage access restrictions
  }
}

export function getApiAuthToken() {
  return inMemoryAuthToken;
}

const envApiOrigin =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
    ? String(import.meta.env.VITE_API_URL).trim().replace(/\/+$/, '')
    : '';

export const API_BASE_URL = envApiOrigin
  ? envApiOrigin.endsWith('/api')
    ? envApiOrigin
    : `${envApiOrigin}/api`
  : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  if ((config.method || 'get').toLowerCase() === 'get') {
    config.params = {
      ...(config.params || {}),
      _t: Date.now(),
    };
  }
  return config;
});

export function extractApiError(err, fallback = 'Something went wrong.') {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;
    if (data?.error) return data.error;
    if (data?.message) return data.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export default api;