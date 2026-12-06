import React, { useEffect, useState } from 'react';
import { User as UserIcon, Lock, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { adminNav } from './adminShared';

export default function AdminProfilePage() {
  const { user, setUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    whatsapp: user?.whatsapp || '',
  });
  const [profileMsg, setProfileMsg] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwMsg, setPwMsg] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || '',
        whatsapp: user.whatsapp || '',
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await api.put('/auth/profile', profileForm);
      const updatedUser = res.data.data;
      setUser(updatedUser);
      localStorage.setItem('cpns_user', JSON.stringify(updatedUser));
      setProfileMsg({ type: 'success', text: res.data.message || 'Profil admin berhasil diperbarui.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.response?.data?.message || 'Gagal memperbarui profil.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg(null);
    if (pwForm.new_password.length < 8) {
      setPwMsg({ type: 'error', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwMsg({ type: 'error', text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.put('/auth/change-password', pwForm);
      setPwMsg({ type: 'success', text: res.data.message || 'Password berhasil diubah.' });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setPwMsg({ type: 'error', text: err.response?.data?.message || 'Gagal mengubah password.' });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <DashboardLayout title="Profil & Sandi Admin" navItems={adminNav}>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <h3 className="font-extrabold text-[#1E2030]">Informasi Akun Admin</h3>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              {user?.roles?.[0] || 'ADMIN'}
            </span>
          </div>

          {profileMsg && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                profileMsg.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
              }`}
            >
              {profileMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#1E2030] mb-1">Email Login</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="admin-full-name" className="block text-xs font-bold text-[#1E2030] mb-1">Nama Lengkap</label>
            <input
              id="admin-full-name"
              type="text"
              required
              minLength={3}
              value={profileForm.full_name}
              onChange={(e) => setProfileForm((f) => ({ ...f, full_name: e.target.value }))}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-wa" className="block text-xs font-bold text-[#1E2030] mb-1">Nomor WhatsApp</label>
            <input
              id="admin-wa"
              type="text"
              required
              value={profileForm.whatsapp}
              onChange={(e) => setProfileForm((f) => ({ ...f, whatsapp: e.target.value }))}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs sm:text-sm font-bold hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil Admin'}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <h3 className="font-extrabold text-[#1E2030]">Ganti Password Super Admin / Admin</h3>
          </div>

          {pwMsg && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                pwMsg.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
              }`}
            >
              {pwMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{pwMsg.text}</span>
            </div>
          )}

          <div>
            <label htmlFor="admin-cur-pw" className="block text-xs font-bold text-[#1E2030] mb-1">Password Saat Ini</label>
            <input
              id="admin-cur-pw"
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm((f) => ({ ...f, current_password: e.target.value }))}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-new-pw" className="block text-xs font-bold text-[#1E2030] mb-1">Password Baru (Minimal 8 Karakter)</label>
            <input
              id="admin-new-pw"
              type="password"
              required
              minLength={8}
              value={pwForm.new_password}
              onChange={(e) => setPwForm((f) => ({ ...f, new_password: e.target.value }))}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-conf-pw" className="block text-xs font-bold text-[#1E2030] mb-1">Konfirmasi Password Baru</label>
            <input
              id="admin-conf-pw"
              type="password"
              required
              minLength={8}
              value={pwForm.confirm_password}
              onChange={(e) => setPwForm((f) => ({ ...f, confirm_password: e.target.value }))}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="min-h-[42px] px-5 rounded-full bg-[#1E2030] text-white text-xs sm:text-sm font-bold hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {savingPw ? 'Memproses...' : 'Perbarui Password'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
