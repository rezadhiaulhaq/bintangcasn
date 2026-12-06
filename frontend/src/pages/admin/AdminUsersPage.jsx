import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, FileSpreadsheet, Check, X, Download, Upload, Plus, Pencil, Trash2, Eye, Trophy, Shield,
  Flag, Tag, PackageCheck, RefreshCw, Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import AuthProofImage from '../../components/AuthProofImage';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatRupiah, formatTimeShort } from '../../utils/formatters';
import { adminNav, downloadProtectedExcel } from './adminShared';

export default function AdminUsersPage({ group = 'PARTICIPANT' }) {
  const isAdminGroup = group === 'ADMIN';
  const pageTitle = isAdminGroup ? 'Manajemen Admin & Verifikator' : 'Manajemen Peserta';
  const defaultRole = isAdminGroup ? 'ADMIN_VERIFIER' : 'PARTICIPANT';

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [userModal, setUserModal] = useState(null);

  const load = () =>
    api.get(`/admin/users?group=${group}&search=${search}&page=${page}&limit=20`).then((res) => {
      const d = res.data.data;
      setUsers(d?.items || []);
      setMeta({ total: d?.total || 0, totalPages: d?.totalPages || 1 });
    });
  useEffect(() => { setPage(1); }, [group]);
  useEffect(() => { load(); }, [group, search, page]);

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (userModal.mode === 'create') {
        await api.post('/admin/users', userModal);
      } else {
        const payload = {
          role_name: userModal.role_name,
          is_active: userModal.is_active,
        };
        if (userModal.new_password && userModal.new_password.trim()) {
          payload.new_password = userModal.new_password.trim();
        }
        await api.put(`/admin/users/${userModal.id}`, payload);
      }
      setUserModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan pengguna.');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Hapus akun ${u.full_name} (${u.email})?`)) return;
    try {
      await api.delete(`/admin/users/${u.id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menghapus pengguna.');
    }
  };

  return (
    <DashboardLayout title={pageTitle} navItems={adminNav}>
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama atau email..." className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          <div className="flex gap-2">
            <button
              onClick={() => setUserModal({ mode: 'create', full_name: '', email: '', whatsapp: '', password: '', role_name: defaultRole })}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> {isAdminGroup ? 'Tambah Admin' : 'Tambah Peserta'}
            </button>
            {!isAdminGroup && (
              <button
                onClick={() => downloadProtectedExcel('/admin/export/participants', 'laporan_peserta.xlsx')}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export Peserta
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Nama</th>
                <th className="p-4">Email</th>
                <th className="p-4">WhatsApp</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4 font-semibold">{u.full_name}</td>
                  <td className="p-4">{u.email}</td>
                  <td className="p-4">{u.whatsapp}</td>
                  <td className="p-4"><Badge>{u.roles?.[0]?.name || 'PARTICIPANT'}</Badge></td>
                  <td className="p-4"><Badge variant={u.is_active ? 'green' : 'red'}>{u.is_active ? 'Aktif' : 'Nonaktif'}</Badge></td>
                  <td className="p-4 flex gap-1.5">
                    <button
                      onClick={() => setUserModal({ mode: 'edit', id: u.id, full_name: u.full_name, role_name: u.roles?.[0]?.name || 'PARTICIPANT', is_active: u.is_active, new_password: '' })}
                      className="p-1.5 rounded bg-slate-100 text-slate-700"
                      title="Edit Role/Status/Password"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDeleteUser(u)} className="p-1.5 rounded bg-rose-50 text-rose-700" title="Hapus">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>

        {userModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
            <form onSubmit={handleSaveUser} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
              <h3 className="font-bold text-lg">{userModal.mode === 'create' ? 'Tambah Pengguna Baru' : `Edit ${userModal.full_name}`}</h3>
              {userModal.mode === 'create' && (
                <>
                  <input required placeholder="Nama Lengkap" value={userModal.full_name} onChange={(e) => setUserModal({ ...userModal, full_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input required type="email" placeholder="Email" value={userModal.email} onChange={(e) => setUserModal({ ...userModal, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input required placeholder="WhatsApp" value={userModal.whatsapp} onChange={(e) => setUserModal({ ...userModal, whatsapp: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input required type="password" placeholder="Password" value={userModal.password} onChange={(e) => setUserModal({ ...userModal, password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </>
              )}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Role</label>
                <select value={userModal.role_name} onChange={(e) => setUserModal({ ...userModal, role_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                  <option value="PARTICIPANT">PARTICIPANT</option>
                  <option value="ADMIN_VERIFIER">ADMIN_VERIFIER</option>
                  <option value="ADMIN_CONTENT">ADMIN_CONTENT</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>
              {userModal.mode === 'edit' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Password Baru (Opsional, minimal 8 karakter)</label>
                    <input
                      type="password"
                      placeholder="Kosongkan jika tidak ganti password"
                      value={userModal.new_password || ''}
                      onChange={(e) => setUserModal({ ...userModal, new_password: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={userModal.is_active} onChange={(e) => setUserModal({ ...userModal, is_active: e.target.checked })} /> Akun Aktif
                  </label>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUserModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Simpan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

