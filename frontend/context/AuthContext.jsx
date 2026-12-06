import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';
import api, { setApiAuthToken } from '../services/api.js';

const AuthContext = createContext(null);
const POLL_INTERVAL_MS = 3000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [providerProfile, setProviderProfile] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestSocketTick, setLatestSocketTick] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data.token) {
        setApiAuthToken(res.data.token);
        setToken(res.data.token);
      }
      setUser(res.data.user);
      setProviderProfile(res.data.providerProfile || null);
    } catch {
      setApiAuthToken(null);
      setToken(null);
      setUser(null);
      setProviderProfile(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshProfile();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  // HTTP polling (3s) + tab-focus sync so Customer, Provider, and Admin statuses & alerts stay live
  useEffect(() => {
    if (!token || !user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const syncUpdates = () => {
      refreshNotifications();
      setLatestSocketTick((t) => t + 1);
    };

    refreshNotifications();

    const intervalId = setInterval(syncUpdates, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncUpdates();
      }
    };

    window.addEventListener('focus', syncUpdates);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncUpdates);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [token, user?.id, refreshNotifications]);

  const loginUser = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setApiAuthToken(res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    setProviderProfile(res.data.providerProfile || null);
    return res.data.user;
  }, []);

  const registerUser = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    setApiAuthToken(res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    setProviderProfile(res.data.providerProfile || null);
    return res.data.user;
  }, []);

  const logoutUser = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setProviderProfile(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const markNotificationRead = useCallback(async (id) => {
    const res = await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount(res.data.unreadCount ?? 0);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        providerProfile,
        token,
        loading,
        notifications,
        unreadCount,
        socketConnected: Boolean(token && user),
        latestSocketTick,
        loginUser,
        registerUser,
        logoutUser,
        refreshProfile,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        setProviderProfile,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}