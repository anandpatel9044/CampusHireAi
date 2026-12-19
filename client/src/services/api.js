import axios from 'axios';

const rawBaseUrl = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).trim();
const normalizedBaseUrl = rawBaseUrl.replace(/\/+$/, '');
const baseURL = normalizedBaseUrl.endsWith('/api')
  ? normalizedBaseUrl
  : `${normalizedBaseUrl}/api`;

export const API_BASE_URL = baseURL;

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

/**
 * Registers a callback invoked whenever the API responds with HTTP 401.
 * Returns an unsubscribe function to clean up listeners on unmount.
 */
export const registerUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
};

api.interceptors.request.use(
  (config) => {
    config.headers = config.headers || {};
    config.headers['X-Requested-With'] = 'XMLHttpRequest';
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status ?? null;

    if (status === 401 && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      'An unexpected network error occurred.';

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.data = error?.response?.data ?? null;
    normalizedError.cause = error;

    return Promise.reject(normalizedError);
  },
);

export const checkBackendHealth = async () => {
  const response = await api.get('/health');
  return response.data;
};

export const getAuthProviders = async () => {
  const response = await api.get('/auth/providers');
  return response.data?.data || { google: false };
};

export default api;
