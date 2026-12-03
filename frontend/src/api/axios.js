import axios from 'axios';
import { clearAuth, readAuth, scopeForPath } from '../utils/authStorage';

// In dev, stay on the Vite origin so vite.config.js proxies /api to the
// backend (avoids CORS and keeps 127.0.0.1 / localhost interchangeable).
// Production still uses VITE_API_URL when provided.
const API_BASE_URL = import.meta.env.DEV
  ? ''
  : import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Attach the JWT of the console this tab belongs to (admin / vendor / chef).
api.interceptors.request.use(
  (config) => {
    const { token } = readAuth();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        // Expire only this tab's console — never the other role sessions.
        clearAuth(scopeForPath());
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      } else if (error.response.status === 403) {
        console.error('Access denied. You do not have permission for this action.');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
