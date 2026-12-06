import axios from 'axios';

let inMemoryAuthToken = null;

export function setApiAuthToken(token) {
  inMemoryAuthToken = token;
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