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

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setStats(res.data.data)).catch(() => {});
  }, []);

  return (
    <DashboardLayout title="Admin Dashboard" navItems={adminNav}>
      {!stats ? (
        <p className="text-slate-500">Memuat statistik...</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Peserta/User', val: stats.totalUsers },
              { label: 'Menunggu Verifikasi', val: stats.waitingVerification },
              { label: 'Total Pendapatan', val: formatRupiah(stats.totalRevenue) },
              { label: 'Sedang Ujian CAT', val: stats.activeExams },
              { label: 'Peserta Daftar Hari Ini', val: stats.usersToday },
              { label: 'Pembayaran Berhasil', val: stats.paidPayments },
              { label: 'Total Batch', val: stats.totalBatches },
              { label: 'Soal Aktif', val: stats.totalQuestions },
            ].map((c, i) => (
              <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium">{c.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{c.val}</p>
              </div>
            ))}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4">Okupansi Peserta per Batch</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.batchOccupancy || []}>
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="registered_count" name="Peserta Terdaftar" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

