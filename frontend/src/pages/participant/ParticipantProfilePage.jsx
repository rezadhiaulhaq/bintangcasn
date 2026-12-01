import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, CreditCard, FileText, Trophy,
  User as UserIcon, Clock, CheckCircle2, AlertTriangle, Upload, Play, Copy, Check, XCircle, Tag, Zap, MessageCircle
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds } from '../../utils/formatters';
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
      <div className="grid md:grid-cols-2 gap-6 max-w-4xl">
        <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="font-bold text-slate-900">Informasi Akun</h3>
          {profileMsg && (
            <div className={`p-3 rounded-lg border text-xs ${profileMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
              {profileMsg.text}
            </div>
          )}
          <div>
            <label className="block text-xs text-slate-500 mb-1">Nama Lengkap</label>
            <input
              required
              minLength={3}
              value={profileForm.full_name}
              onChange={(e) => setProfileForm((f) => ({ ...f, full_name: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Email</label>
            <input
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Nomor WhatsApp</label>
            <input
              required
              minLength={9}
              value={profileForm.whatsapp}
              onChange={(e) => setProfileForm((f) => ({ ...f, whatsapp: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Status Verifikasi Email</p>
            <Badge variant={user?.email_verified_at ? 'green' : 'yellow'}>
              {user?.email_verified_at ? 'Terverifikasi' : 'Belum Terverifikasi'}
            </Badge>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-60"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
          <h3 className="font-bold text-slate-900">Ganti Password</h3>
          {pwMsg && (
            <div className={`p-3 rounded-lg border text-xs ${pwMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
              {pwMsg.text}
            </div>
          )}
          <div>
            <label className="block text-xs text-slate-500 mb-1">Password Saat Ini</label>
            <input
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm((f) => ({ ...f, current_password: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Password Baru</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.new_password}
              onChange={(e) => setPwForm((f) => ({ ...f, new_password: e.target.value }))}
              placeholder="Minimal 8 karakter"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Konfirmasi Password Baru</label>
            <input
              type="password"
              required
              value={pwForm.confirm_password}
              onChange={(e) => setPwForm((f) => ({ ...f, confirm_password: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingPw}
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-60"
          >
            {savingPw ? 'Memperbarui...' : 'Ubah Password'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

