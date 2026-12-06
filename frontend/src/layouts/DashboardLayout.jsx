import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Bell, CheckCheck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { getSocket } from '../services/socket';
import BrandLogo from '../components/BrandLogo';

export default function DashboardLayout({ title, navItems, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [violationToasts, setViolationToasts] = useState([]);
  const notifRef = useRef(null);
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const loadNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data?.items || []);
      setUnreadCount(res.data.data?.unreadCount || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!user) return;
    loadNotifications();
    const socket = getSocket();
    const onNewNotif = (notif) => {
      setNotifications((prev) => [notif, ...prev.slice(0, 29)]);
      setUnreadCount((c) => c + 1);
    };
    const onViolation = (payload) => {
      if (!isAdmin || !payload) return;
      const toastId = `${payload.attemptId || 'att'}-${Date.now()}`;
      setViolationToasts((prev) => [
        {
          id: toastId,
          fullName: payload.fullName || 'Peserta',
          violationType: payload.violation_type || 'PELANGGARAN',
          details: payload.details || '',
          count: payload.violation_count || 1,
          warningLimit: payload.warning_limit || 3,
          batchId: payload.batchId || '',
        },
        ...prev.slice(0, 2),
      ]);
    };
    socket.on('notification:new', onNewNotif);
    socket.on('exam:violation', onViolation);
    return () => {
      socket.off('notification:new', onNewNotif);
      socket.off('exam:violation', onViolation);
    };
  }, [user, isAdmin]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleOpenNotif = async (n) => {
    if (!n.is_read) {
      try {
        await api.patch(`/notifications/${n.id}/read`);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    setNotifOpen(false);
    if (n.link_url) navigate(n.link_url);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#1E2030] flex print:block print:bg-white">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#1E2030]/40 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 w-64 h-screen shrink-0 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-[72px] px-5 flex items-center justify-between border-b border-slate-100">
          <Link to="/" className="inline-flex items-center" aria-label="Beranda Bintang CASN">
            <BrandLogo size="sm" showSubtitle />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-[#525866] hover:bg-[#EFF6FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
          {navItems
            .filter((item) => {
              if (!item.permissions || item.permissions.length === 0) return true;
              if (user?.roles?.includes('SUPER_ADMIN')) return true;
              const userPerms = user?.permissions || [];
              return item.permissions.some((p) => userPerms.includes(p));
            })
            .map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.40)]'
                      : 'text-[#525866] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <div className="px-3 py-2.5 rounded-2xl bg-[#F4F8FF] border border-slate-200/70">
            <p className="text-sm font-bold text-[#1E2030] truncate">{user?.full_name}</p>
            <p className="text-xs text-[#525866] truncate mt-0.5">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 min-h-[42px] px-3.5 rounded-xl text-sm font-bold text-[#B91C1C] bg-[#FEE2E2]/60 hover:bg-[#FEE2E2] transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-[72px] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white text-[#1E2030]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#1E2030] tracking-tight truncate">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-200/80 bg-white text-[#525866] hover:text-[#2563EB] hover:border-[#93C5FD] transition-colors"
                title="Notifikasi"
                aria-label="Buka notifikasi"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold font-telemetry flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-[0_20px_50px_-14px_rgba(30,64,175,0.22)] border border-slate-200/90 z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-bold text-sm text-[#1E2030]">Notifikasi ({unreadCount} baru)</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Tandai dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#525866]">Belum ada notifikasi.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotif(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F4F8FF] transition ${!n.is_read ? 'bg-[#EFF6FF]/60' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-[#1E2030]">{n.title}</p>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0 mt-1" />}
                          </div>
                          <p className="text-xs text-[#525866] mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1 font-telemetry">
                            {new Date(n.created_at).toLocaleString('id-ID')}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
              {user?.roles?.[0] === 'PARTICIPANT' ? 'PESERTA' : (user?.roles?.[0] || 'PESERTA')}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Realtime Cheating Push Notification Toast (Admin) */}
      {isAdmin && violationToasts.length > 0 && (
        <div className="fixed top-20 right-4 z-[65] w-80 sm:w-96 space-y-2.5">
          {violationToasts.map((toast) => (
            <div
              key={toast.id}
              role="alert"
              className="rounded-2xl bg-[#991B1B] text-white border-2 border-[#FCA5A5] p-4 shadow-2xl space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#FECACA] shrink-0" aria-hidden="true" />
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#FEE2E2]">
                    Terdeteksi Kecurangan ({toast.count}/{toast.warningLimit})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViolationToasts((prev) => prev.filter((x) => x.id !== toast.id))}
                  aria-label="Tutup peringatan kecurangan"
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-sm">{toast.fullName}</p>
                <p className="text-[#FEE2E2]">{toast.violationType}{toast.details ? `: ${toast.details}` : ''}</p>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setViolationToasts((prev) => prev.filter((x) => x.id !== toast.id));
                    navigate(toast.batchId ? `/admin/monitoring?batch=${toast.batchId}` : '/admin/monitoring');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#991B1B] text-xs font-extrabold hover:bg-[#FEE2E2]"
                >
                  Pantau Peserta
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 bg-[#1E2030]/65 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <LogOut className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="logout-modal-title" className="text-base font-extrabold text-[#1E2030]">
                    Keluar dari Akun?
                  </h3>
                  <p className="text-xs text-[#525866] mt-0.5">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutModalOpen(false)}
                aria-label="Tutup modal keluar"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#525866] leading-relaxed">
              Anda perlu login kembali menggunakan email dan password untuk mengakses dashboard dan jadwal tryout.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutModalOpen(false)}
                className="min-h-[42px] px-4 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E2030] hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="min-h-[42px] px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{loggingOut ? 'Keluar...' : 'Ya, Keluar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
