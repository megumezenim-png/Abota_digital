import axios from 'axios';
import { APP_ROUTES } from '../constants/routes';
import { API } from '../constants/endpoints';

const api = axios.create({
  baseURL: '/api'
});

// Injeta o token em todos os pedidos
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('abota_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Renovação automática da sessão em background (refresh token)
let refreshPromise = null;

async function refreshSession() {
  const refreshToken = localStorage.getItem('abota_refresh');
  if (!refreshToken) return null;
  try {
    const { data } = await axios.post('/api' + API.auth.refresh, { refresh_token: refreshToken });
    localStorage.setItem('abota_token', data.token);
    if (data.refresh_token) localStorage.setItem('abota_refresh', data.refresh_token);
    if (data.user) localStorage.setItem('abota_user', JSON.stringify(data.user));
    return data.token;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response && err.response.status === 401 && !original._retry) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshSession().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      localStorage.removeItem('abota_token');
      localStorage.removeItem('abota_refresh');
      localStorage.removeItem('abota_user');
      if (window.location.pathname !== APP_ROUTES.login) {
        window.location.href = APP_ROUTES.login;
      }
    }
    return Promise.reject(err);
  }
);

export default api;