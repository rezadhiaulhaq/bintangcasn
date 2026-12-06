import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { disconnectSocket, getSocket } from '../services/socket';

const AuthContext = createContext(null);

function computeParticipantAccess(regsList) {
  const list = Array.isArray(regsList) ? regsList : [];
  const hasApproved = list.some((r) => r.status === 'APPROVED');
  const hasPendingOrVerify = list.some((r) => ['RESERVED', 'WAITING_VERIFICATION'].includes(r.status));
  return {
    loaded: true,
    locked: !hasApproved && hasPendingOrVerify,
    regs: list,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('cpns_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);
  const [participantAccess, setParticipantAccess] = useState({ loaded: false, locked: false, regs: [] });

  const refreshParticipantAccess = useCallback(async (overrideUser) => {
    const target = overrideUser !== undefined ? overrideUser : user;
    if (!target) {
      const next = { loaded: true, locked: false, regs: [] };
      setParticipantAccess(next);
      return next;
    }
    const targetIsAdmin = Boolean(target?.roles?.some((r) => r !== 'PARTICIPANT'));
    if (targetIsAdmin) {
      const next = { loaded: true, locked: false, regs: [] };
      setParticipantAccess(next);
      return next;
    }
    try {
      const res = await api.get('/my-registrations');
      const next = computeParticipantAccess(res.data?.data || []);
      setParticipantAccess(next);
      return next;
    } catch {
      const fallback = { loaded: true, locked: false, regs: [] };
      setParticipantAccess(fallback);
      return fallback;
    }
  }, [user]);

  useEffect(() => {
    const token = localStorage.getItem('cpns_access_token');
    if (!token) {
      setParticipantAccess({ loaded: true, locked: false, regs: [] });
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(async (res) => {
        const me = res.data.data;
        setUser(me);
        localStorage.setItem('cpns_user', JSON.stringify(me));
        getSocket();
        await refreshParticipantAccess(me);
      })
      .catch(() => {
        localStorage.removeItem('cpns_access_token');
        localStorage.removeItem('cpns_refresh_token');
        localStorage.removeItem('cpns_user');
        setUser(null);
        setParticipantAccess({ loaded: true, locked: false, regs: [] });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const isAdminUser = Boolean(user?.roles?.some((r) => r !== 'PARTICIPANT'));
    if (isAdminUser) return undefined;
    const socket = getSocket();
    const onPaymentChanged = () => {
      refreshParticipantAccess(user);
    };
    const onReconnect = () => {
      refreshParticipantAccess(user);
    };
    socket.on('payment:status_changed', onPaymentChanged);
    socket.on('connect', onReconnect);
    return () => {
      socket.off('payment:status_changed', onPaymentChanged);
      socket.off('connect', onReconnect);
    };
  }, [user, refreshParticipantAccess]);

  const establishSession = ({ accessToken, refreshToken, user: u }) => {
    localStorage.setItem('cpns_access_token', accessToken);
    localStorage.setItem('cpns_refresh_token', refreshToken);
    localStorage.setItem('cpns_user', JSON.stringify(u));
    setUser(u);
    getSocket();
    refreshParticipantAccess(u);
    return u;
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const loggedIn = establishSession(data.data);
    await refreshParticipantAccess(loggedIn);
    return loggedIn;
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
    setParticipantAccess({ loaded: true, locked: false, regs: [] });
  };

  const isAdmin = Boolean(user?.roles?.some((r) => r !== 'PARTICIPANT'));

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        establishSession,
        logout,
        isAdmin,
        participantAccess,
        refreshParticipantAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
