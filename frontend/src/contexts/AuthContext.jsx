import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { disconnectSocket, getSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('cpns_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('cpns_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then((res) => {
        setUser(res.data.data);
        localStorage.setItem('cpns_user', JSON.stringify(res.data.data));
        getSocket();
      })
      .catch(() => {
        localStorage.removeItem('cpns_access_token');
        localStorage.removeItem('cpns_refresh_token');
        localStorage.removeItem('cpns_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const establishSession = ({ accessToken, refreshToken, user: u }) => {
    localStorage.setItem('cpns_access_token', accessToken);
    localStorage.setItem('cpns_refresh_token', refreshToken);
    localStorage.setItem('cpns_user', JSON.stringify(u));
    setUser(u);
    getSocket();
    return u;
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    return establishSession(data.data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('cpns_access_token');
    localStorage.removeItem('cpns_refresh_token');
    localStorage.removeItem('cpns_user');
    disconnectSocket();
    setUser(null);
  };

  const isAdmin = Boolean(user?.roles?.some((r) => r !== 'PARTICIPANT'));

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, establishSession, logout, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
