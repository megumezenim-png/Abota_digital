import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';
import { API } from '../constants/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('abota_token');
    const storedUser = localStorage.getItem('abota_user');
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('abota_user');
      }
    }
    setLoading(false);
  }, []);

  const persist = (token, refreshToken, user) => {
    localStorage.setItem('abota_token', token);
    if (refreshToken) localStorage.setItem('abota_refresh', refreshToken);
    localStorage.setItem('abota_user', JSON.stringify(user));
    setUser(user);
  };

  const login = async (identifier, password) => {
    const { data } = await api.post(API.auth.login, { identifier, password });
    if (data.two_factor_required) {
      return data;
    }
    persist(data.token, data.refresh_token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post(API.auth.register, payload);
    persist(data.token, data.refresh_token, data.user);
    return data.user;
  };

  const verify2FA = async (twoFactorToken, code) => {
    const { data } = await api.post(API.auth.login2fa, { two_factor_token: twoFactorToken, code });
    persist(data.token, data.refresh_token, data.user);
    return data.user;
  };

  const googleLogin = async (credential) => {
    const { data } = await api.post(API.auth.google, { credential });
    if (data.two_factor_required) {
      return data;
    }
    persist(data.token, data.refresh_token, data.user);
    return data.user;
  };

  const appleLogin = async (payload) => {
    const { data } = await api.post(API.auth.apple, payload);
    if (data.two_factor_required) {
      return data;
    }
    persist(data.token, data.refresh_token, data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('abota_refresh');
      if (refreshToken) {
        await api.post(API.auth.logout, { refresh_token: refreshToken });
      }
    } catch {
      /* ignora */
    }
    localStorage.removeItem('abota_token');
    localStorage.removeItem('abota_refresh');
    localStorage.removeItem('abota_user');
    setUser(null);
  };

  const updateUser = (updated) => {
    setUser((prev) => {
      const next = { ...prev, ...updated };
      localStorage.setItem('abota_user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, verify2FA, googleLogin, appleLogin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}