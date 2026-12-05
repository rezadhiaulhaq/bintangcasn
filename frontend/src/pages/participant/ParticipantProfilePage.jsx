import React, { useEffect, useState } from 'react';
import { User as UserIcon, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { participantNav } from './participantNav';

export default function ParticipantProfilePage() {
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
      setProfileMsg({ type: 'success', text: res.data.message || 'Profil berhasil diperbarui.' });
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
    <DashboardLayout title="Profil & Keamanan Akun" navItems={participantNav}>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserIcon className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <h3 className="font-extrabold text-[#1E2030]">Informasi Akun</h3>
          </div>
          {profileMsg && (
            <div className={`p-3 rounded-xl border text-xs font-semibold ${
              profileMsg.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
            }`}>
              {profileMsg.text}
            </div>
          )}
          <div>
            <label htmlFor="profile-name" className="block text-xs font-bold text-[#1E2030] mb-1.5">Nama Lengkap</label>
            <input
              id="profile-name"
              required
              minLength={3}
              value={profileForm.full_name}
              onChange={(e) => setProfileForm((f) => ({ ...f, full_name: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label htmlFor="profile-email" className="block text-xs font-bold text-[#1E2030] mb-1.5">Email</label>
            <input
              id="profile-email"
              disabled
              value={user?.email || ''}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-telemetry text-[#525866]"
            />
          </div>
          <div>
            <label htmlFor="profile-wa" className="block text-xs font-bold text-[#1E2030] mb-1.5">Nomor WhatsApp</label>
            <input
              id="profile-wa"
              required
              minLength={9}
              value={profileForm.whatsapp}
              onChange={(e) => setProfileForm((f) => ({ ...f, whatsapp: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-telemetry outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <p className="text-xs font-bold text-[#1E2030] mb-1.5">Status Verifikasi Email</p>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                user?.email_verified_at
                  ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                  : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
              }`}
            >
              {user?.email_verified_at ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              <span>{user?.email_verified_at ? 'Terverifikasi' : 'Belum Terverifikasi'}</span>
            </span>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] px-6 rounded-full bg-[#2563EB] text-white text-sm font-bold hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <h3 className="font-extrabold text-[#1E2030]">Ganti Password</h3>
          </div>
          {pwMsg && (
            <div className={`p-3 rounded-xl border text-xs font-semibold ${
              pwMsg.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
            }`}>
              {pwMsg.text}
            </div>
          )}
          <div>
            <label htmlFor="pw-current" className="block text-xs font-bold text-[#1E2030] mb-1.5">Password Saat Ini</label>
            <input
              id="pw-current"
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm((f) => ({ ...f, current_password: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-xs font-bold text-[#1E2030] mb-1.5">Password Baru</label>
            <input
              id="pw-new"
              type="password"
              required
              minLength={8}
              value={pwForm.new_password}
              onChange={(e) => setPwForm((f) => ({ ...f, new_password: e.target.value }))}
              placeholder="Minimal 8 karakter"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-bold text-[#1E2030] mb-1.5">Konfirmasi Password Baru</label>
            <input
              id="pw-confirm"
              type="password"
              required
              value={pwForm.confirm_password}
              onChange={(e) => setPwForm((f) => ({ ...f, confirm_password: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            disabled={savingPw}
            className="min-h-[44px] px-6 rounded-full bg-[#1E2030] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {savingPw ? 'Memperbarui...' : 'Ubah Password'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

