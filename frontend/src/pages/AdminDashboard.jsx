import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, FileSpreadsheet, Check, X, Download, Upload, Plus, Pencil, Trash2, Eye, Trophy, Shield
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import Badge from '../components/Badge';
import api, { BASE_ORIGIN } from '../services/api';
import { getSocket } from '../services/socket';
import { formatRupiah, formatTimeShort } from '../utils/formatters';

export const adminNav = [
  { to: '/admin', label: 'Statistik', icon: LayoutDashboard },
  { to: '/admin/payments', label: 'Validasi Pembayaran', icon: CreditCard },
  { to: '/admin/batches', label: 'Jadwal & Batch', icon: Calendar },
  { to: '/admin/questions', label: 'Bank Soal & Excel', icon: BookOpen },
  { to: '/admin/monitoring', label: 'Monitoring Ujian', icon: Activity },
  { to: '/admin/results', label: 'Hasil & Ranking', icon: Trophy },
  { to: '/admin/participants', label: 'Manajemen Peserta', icon: Users },
  { to: '/admin/admins', label: 'Manajemen Admin', icon: Shield },
  { to: '/admin/settings', label: 'QRIS, Pengaturan & Audit', icon: Settings },
];

async function downloadProtectedExcel(endpoint, filename) {
  const res = await api.get(endpoint, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url;
  a.setAttribute('download', filename);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) {
    return total ? <p className="text-xs text-slate-500 px-4 py-2">Total: {total} data</p> : null;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs">
      <span className="text-slate-600">
        Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> ({total} data)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 hover:bg-slate-100"
        >
          ← Sebelumnya
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 hover:bg-slate-100"
        >
          Berikutnya →
        </button>
      </div>
    </div>
  );
}

export function AdminOverviewPage() {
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

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [previewUrl, setPreviewUrl] = useState(null);

  const load = async () => {
    const res = await api.get(`/admin/payments?status=${filter}&page=${page}&limit=20`);
    const d = res.data.data;
    if (Array.isArray(d)) {
      setPayments(d);
    } else {
      setPayments(d?.items || []);
      setMeta({ total: d?.total || 0, totalPages: d?.totalPages || 1 });
    }
  };

  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on('payment:new_proof', load);
    return () => socket.off('payment:new_proof', load);
  }, [filter, page]);

  const handleVerify = async (id, decision) => {
    const notes = window.prompt(`Catatan verifikasi (${decision}):`, decision === 'APPROVED' ? 'Mutasi valid' : 'Nominal tidak sesuai');
    if (notes === null) return;
    try {
      await api.post(`/admin/payments/${id}/verify`, { decision, notes });
      await load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memverifikasi.');
    }
  };

  return (
    <DashboardLayout title="Validasi Pembayaran QRIS" navItems={adminNav}>
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap">
            {['', 'WAITING_VERIFICATION', 'PENDING', 'PAID', 'REJECTED'].map((st) => (
              <button
                key={st}
                onClick={() => { setFilter(st); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${filter === st ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                {st || 'Semua'}
              </button>
            ))}
          </div>
          <button
            onClick={() => downloadProtectedExcel('/admin/export/payments', 'laporan_pembayaran.xlsx')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            <Download className="w-4 h-4" /> Export Excel
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Kode Transaksi</th>
                <th className="p-4">Peserta</th>
                <th className="p-4">Batch</th>
                <th className="p-4">Nominal Unik</th>
                <th className="p-4">Bukti</th>
                <th className="p-4">Status</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-slate-500">Belum ada transaksi pembayaran.</td></tr>
              ) : payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-mono text-xs">{p.transaction_code}</td>
                  <td className="p-4">
                    <p className="font-semibold">{p.user?.full_name}</p>
                    <p className="text-xs text-slate-500">{p.user?.email} • {p.user?.whatsapp}</p>
                  </td>
                  <td className="p-4 text-xs">{p.batch?.name} ({p.batch?.exam_date})</td>
                  <td className="p-4 font-bold text-blue-700">{formatRupiah(p.total_amount)}</td>
                  <td className="p-4">
                    {p.proof_image_url ? (
                      <button onClick={() => setPreviewUrl(`${BASE_ORIGIN}${p.proof_image_url}`)} className="text-xs text-blue-600 underline font-semibold">
                        Lihat Bukti
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Belum ada</span>
                    )}
                  </td>
                  <td className="p-4">
                    <Badge variant={p.status === 'PAID' ? 'green' : p.status === 'WAITING_VERIFICATION' ? 'blue' : p.status === 'PENDING' ? 'yellow' : 'red'}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="p-4">
                    {['WAITING_VERIFICATION', 'PENDING'].includes(p.status) && (
                      <div className="flex gap-1.5">
                        <button onClick={() => handleVerify(p.id, 'APPROVED')} className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700" title="Setujui">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleVerify(p.id, 'REJECTED')} className="p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700" title="Tolak">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>

        {previewUrl && (
          <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4" onClick={() => setPreviewUrl(null)}>
            <div className="bg-white p-4 rounded-2xl max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
              <img src={previewUrl} alt="Bukti Transfer" className="w-full max-h-[75vh] object-contain rounded-xl" />
              <button onClick={() => setPreviewUrl(null)} className="mt-3 w-full py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Tutup</button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminBatchesPage() {
  const [batches, setBatches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [periodForm, setPeriodForm] = useState(null);
  const [batchModal, setBatchModal] = useState(null);

  const load = async () => {
    const [bRes, pRes] = await Promise.all([api.get('/batches'), api.get('/periods')]);
    setBatches(bRes.data.data || []);
    const pList = pRes.data.data || [];
    setPeriods(pList);
    if (pList[0]) setPeriodForm(pList[0]);
  };
  useEffect(() => { load(); }, []);

  const handleSavePeriod = async (e) => {
    e.preventDefault();
    if (!periodForm) return;
    await api.put(`/admin/periods/${periodForm.id}`, {
      twk_count: Number(periodForm.twk_count),
      tiu_count: Number(periodForm.tiu_count),
      tkp_count: Number(periodForm.tkp_count),
      duration_minutes: Number(periodForm.duration_minutes),
      passing_grade_twk: Number(periodForm.passing_grade_twk),
      passing_grade_tiu: Number(periodForm.passing_grade_tiu),
      passing_grade_tkp: Number(periodForm.passing_grade_tkp),
      ranking_method: periodForm.ranking_method,
    });
    alert('Konfigurasi format SKD & ambang batas berhasil diperbarui.');
    load();
  };

  const handleGenerate = async () => {
    if (!periods[0]) return alert('Belum ada periode aktif.');
    try {
      const res = await api.post('/admin/batches/generate-daily', {
        period_id: periods[0].id,
        exam_date: examDate,
        count: 7,
      });
      alert(res.data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal generate batch.');
    }
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    try {
      if (batchModal.mode === 'create') {
        await api.post('/admin/batches', {
          period_id: periods[0]?.id,
          name: batchModal.name,
          batch_number: Number(batchModal.batch_number),
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: Number(batchModal.duration_minutes),
          max_participants: Number(batchModal.max_participants),
        });
      } else {
        await api.put(`/admin/batches/${batchModal.id}`, {
          name: batchModal.name,
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: Number(batchModal.duration_minutes),
          max_participants: Number(batchModal.max_participants),
          registration_status: batchModal.registration_status,
          exam_status: batchModal.exam_status,
        });
      }
      setBatchModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan batch.');
    }
  };

  const handleDeleteBatch = async (b) => {
    if (!window.confirm(`Hapus ${b.name} (${b.exam_date})?`)) return;
    await api.delete(`/admin/batches/${b.id}`);
    load();
  };

  return (
    <DashboardLayout title="Manajemen Jadwal & Batch" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button onClick={handleGenerate} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700">
              + Generate 7 Batch Harian
            </button>
            <button
              onClick={() => setBatchModal({
                mode: 'create',
                name: 'Batch Custom',
                batch_number: 1,
                exam_date: examDate,
                start_time: '07:00',
                end_time: '08:40',
                duration_minutes: 100,
                max_participants: 100,
              })}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Tambah Batch
            </button>
          </div>
          {periods[0] && (
            <button
              onClick={() => downloadProtectedExcel(`/admin/export/period-ranking/${periods[0].id}`, 'ranking_periode.xlsx')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
            >
              <FileSpreadsheet className="w-4 h-4" /> Export Ranking Periode
            </button>
          )}
        </div>

        {periodForm && (
          <form onSubmit={handleSavePeriod} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-bold text-slate-900 text-sm">Konfigurasi Format SKD & Ambang Batas ({periodForm.name})</h3>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
                Simpan Konfigurasi 2026/2027
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Soal TWK</label>
                <input type="number" value={periodForm.twk_count} onChange={(e) => setPeriodForm({ ...periodForm, twk_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Soal TIU</label>
                <input type="number" value={periodForm.tiu_count} onChange={(e) => setPeriodForm({ ...periodForm, tiu_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Soal TKP</label>
                <input type="number" value={periodForm.tkp_count} onChange={(e) => setPeriodForm({ ...periodForm, tkp_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Durasi (Menit)</label>
                <input type="number" value={periodForm.duration_minutes} onChange={(e) => setPeriodForm({ ...periodForm, duration_minutes: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TWK</label>
                <input type="number" value={periodForm.passing_grade_twk} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_twk: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TIU</label>
                <input type="number" value={periodForm.passing_grade_tiu} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tiu: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TKP</label>
                <input type="number" value={periodForm.passing_grade_tkp} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tkp: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
            </div>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Batch</th>
                <th className="p-4">Tanggal & Jam</th>
                <th className="p-4">Kuota</th>
                <th className="p-4">Pendaftaran</th>
                <th className="p-4">Status Ujian</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="p-4 font-bold">{b.name}</td>
                  <td className="p-4 text-xs">{b.exam_date} • {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)}</td>
                  <td className="p-4">{b.registered_count} / {b.max_participants}</td>
                  <td className="p-4"><Badge variant={b.registration_status === 'OPEN' ? 'green' : 'red'}>{b.registration_status}</Badge></td>
                  <td className="p-4"><Badge variant={b.exam_status === 'ONGOING' ? 'green' : 'blue'}>{b.exam_status}</Badge></td>
                  <td className="p-4 flex gap-1.5 flex-wrap">
                    <button
                      onClick={() => setBatchModal({ mode: 'edit', ...b, start_time: formatTimeShort(b.start_time), end_time: formatTimeShort(b.end_time) })}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                      title="Edit Batch"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteBatch(b)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                      title="Hapus Batch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => downloadProtectedExcel(`/admin/export/batch-ranking/${b.id}`, `ranking_${b.name}_${b.exam_date}.xlsx`)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      Excel Ranking
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {batchModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
            <form onSubmit={handleSaveBatch} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
              <h3 className="font-bold text-lg">{batchModal.mode === 'create' ? 'Tambah Batch Baru' : 'Edit Batch'}</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2">
                  <label className="block text-xs text-slate-500 mb-1">Nama Batch</label>
                  <input required value={batchModal.name} onChange={(e) => setBatchModal({ ...batchModal, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Tanggal</label>
                  <input type="date" required value={batchModal.exam_date} onChange={(e) => setBatchModal({ ...batchModal, exam_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Batch Ke- (1..7)</label>
                  <input type="number" min="1" max="7" value={batchModal.batch_number} onChange={(e) => setBatchModal({ ...batchModal, batch_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jam Mulai</label>
                  <input type="time" required value={batchModal.start_time} onChange={(e) => setBatchModal({ ...batchModal, start_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jam Selesai</label>
                  <input type="time" required value={batchModal.end_time} onChange={(e) => setBatchModal({ ...batchModal, end_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Durasi (Menit)</label>
                  <input type="number" required value={batchModal.duration_minutes} onChange={(e) => setBatchModal({ ...batchModal, duration_minutes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kuota Maks (≤100)</label>
                  <input type="number" max="100" required value={batchModal.max_participants} onChange={(e) => setBatchModal({ ...batchModal, max_participants: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                {batchModal.mode === 'edit' && (
                  <>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Status Pendaftaran</label>
                      <select value={batchModal.registration_status} onChange={(e) => setBatchModal({ ...batchModal, registration_status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="OPEN">OPEN</option>
                        <option value="FULL">FULL</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Status Ujian</label>
                      <select value={batchModal.exam_status} onChange={(e) => setBatchModal({ ...batchModal, exam_status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="ONGOING">ONGOING</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </div>
                  </>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBatchModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Simpan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

const emptyQuestionForm = {
  mode: 'create',
  category_code: 'TWK',
  subcategory_id: '',
  difficulty: 'MEDIUM',
  question_text: '',
  explanation: '',
  reference_source: '',
  tags: '',
  is_active: true,
  options: ['A', 'B', 'C', 'D', 'E'].map((lbl) => ({
    option_label: lbl,
    option_text: '',
    is_correct: lbl === 'A',
    weight: lbl === 'A' ? 5 : 1,
  })),
};

export function AdminQuestionsPage() {
  const [questions, setQuestions] = useState([]);
  const [stats, setStats] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [noExpOnly, setNoExpOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [qModal, setQModal] = useState(null);
  const [previewQ, setPreviewQ] = useState(null);

  const load = async () => {
    const [qRes, sRes, cRes] = await Promise.all([
      api.get(`/admin/questions?category=${category}&search=${search}&no_explanation=${noExpOnly}&page=${page}&limit=20`),
      api.get('/admin/questions/stats'),
      api.get('/admin/questions/categories'),
    ]);
    const qData = qRes.data.data;
    setQuestions(qData?.items || []);
    setMeta({ total: qData?.total || 0, totalPages: qData?.totalPages || 1 });
    setStats(sRes.data.data || []);
    setCategories(cRes.data.data || []);
  };

  useEffect(() => { load(); }, [category, search, noExpOnly, page]);

  const handleImport = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await api.post('/admin/questions/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      alert(res.data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal import Excel.');
    }
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    try {
      if (qModal.mode === 'create') {
        await api.post('/admin/questions', qModal);
      } else {
        await api.put(`/admin/questions/${qModal.id}`, qModal);
      }
      setQModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan soal.');
    }
  };

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm('Arsipkan/hapus soal ini?')) return;
    await api.delete(`/admin/questions/${q.id}`);
    load();
  };

  const openEditQuestion = (q) => {
    const sortedOpts = [...(q.options || [])].sort((a, b) => a.option_label.localeCompare(b.option_label));
    setQModal({
      mode: 'edit',
      id: q.id,
      category_code: q.category?.code || 'TWK',
      subcategory_id: q.subcategory_id || '',
      difficulty: q.difficulty,
      question_text: q.question_text,
      explanation: q.explanation || '',
      reference_source: q.reference_source || '',
      tags: q.tags || '',
      is_active: q.is_active,
      options: sortedOpts.length === 5 ? sortedOpts : emptyQuestionForm.options,
    });
  };

  const currentSubs = categories.find((c) => c.code === qModal?.category_code)?.subcategories || [];

  return (
    <DashboardLayout title="Bank Soal & Import Excel" navItems={adminNav}>
      <div className="space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div key={s.code} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-blue-600">{s.code}</p>
                <p className="font-bold text-slate-900 text-lg">{s.active} Soal Aktif</p>
              </div>
              <span className="text-xs text-slate-500">Tanpa pembahasan: {s.noExplanation}</span>
            </div>
          ))}
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap items-center">
            <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
              <option value="">Semua Kategori</option>
              <option value="TWK">TWK</option>
              <option value="TIU">TIU</option>
              <option value="TKP">TKP</option>
            </select>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari pertanyaan..." className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <label className="text-xs flex items-center gap-1.5 text-slate-600">
              <input type="checkbox" checked={noExpOnly} onChange={(e) => { setNoExpOnly(e.target.checked); setPage(1); }} /> Tanpa Pembahasan
            </label>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setQModal({ ...emptyQuestionForm })} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Tambah Soal
            </button>
            <button onClick={() => downloadProtectedExcel('/admin/questions/template', 'template_import_soal.xlsx')} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> Template
            </button>
            <label className="cursor-pointer px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" /> Import Excel
              <input type="file" accept=".xlsx" className="hidden" onChange={(e) => handleImport(e.target.files[0])} />
            </label>
            <button onClick={() => downloadProtectedExcel('/admin/questions/export', 'bank_soal_cpns.xlsx')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Kategori</th>
                <th className="p-4">Pertanyaan</th>
                <th className="p-4">Kesulitan</th>
                <th className="p-4">Dipakai</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {questions.map((q) => (
                <tr key={q.id}>
                  <td className="p-4 font-bold text-blue-700">{q.category?.code}</td>
                  <td className="p-4 max-w-md truncate">{q.question_text}</td>
                  <td className="p-4"><Badge>{q.difficulty}</Badge></td>
                  <td className="p-4 text-xs text-slate-500">{q.usage_count}x</td>
                  <td className="p-4 flex gap-1.5">
                    <button onClick={() => setPreviewQ(q)} className="p-1.5 rounded bg-blue-50 text-blue-700" title="Preview"><Eye className="w-3.5 h-3.5" /></button>
                    <button onClick={() => openEditQuestion(q)} className="p-1.5 rounded bg-slate-100 text-slate-700" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDeleteQuestion(q)} className="p-1.5 rounded bg-rose-50 text-rose-700" title="Hapus"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>

        {previewQ && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4" onClick={() => setPreviewQ(null)}>
            <div className="bg-white rounded-2xl p-6 max-w-xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center">
                <Badge variant="blue">{previewQ.category?.code} • {previewQ.difficulty}</Badge>
                <button onClick={() => setPreviewQ(null)} className="text-xs text-slate-500">Tutup</button>
              </div>
              <p className="font-medium text-slate-900 whitespace-pre-line">{previewQ.question_text}</p>
              <div className="space-y-1.5 text-sm">
                {(previewQ.options || []).map((o) => (
                  <div key={o.option_label} className={`p-2 rounded border ${o.is_correct ? 'bg-emerald-50 border-emerald-300 font-semibold' : 'bg-slate-50 border-slate-200'}`}>
                    {o.option_label}. {o.option_text} (Bobot: {o.weight})
                  </div>
                ))}
              </div>
              {previewQ.explanation && <p className="text-xs bg-blue-50 p-3 rounded-lg text-slate-700"><strong>Pembahasan:</strong> {previewQ.explanation}</p>}
            </div>
          </div>
        )}

        {qModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <form onSubmit={handleSaveQuestion} className="bg-white rounded-2xl p-6 max-w-2xl w-full space-y-3 my-8">
              <h3 className="font-bold text-lg">{qModal.mode === 'create' ? 'Tambah Soal Baru' : 'Edit Soal'}</h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kategori</label>
                  <select disabled={qModal.mode === 'edit'} value={qModal.category_code} onChange={(e) => setQModal({ ...qModal, category_code: e.target.value, subcategory_id: '' })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="TWK">TWK</option>
                    <option value="TIU">TIU</option>
                    <option value="TKP">TKP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Subkategori</label>
                  <select value={qModal.subcategory_id} onChange={(e) => setQModal({ ...qModal, subcategory_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="">-- Pilih --</option>
                    {currentSubs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kesulitan</label>
                  <select value={qModal.difficulty} onChange={(e) => setQModal({ ...qModal, difficulty: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Pertanyaan</label>
                <textarea required rows={3} value={qModal.question_text} onChange={(e) => setQModal({ ...qModal, question_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600">
                  Pilihan Jawaban {qModal.category_code === 'TKP' ? '(Isi bobot 1–5 tiap opsi)' : '(Pilih 1 kunci benar)'}
                </label>
                {qModal.options.map((opt, idx) => (
                  <div key={opt.option_label} className="flex items-center gap-2">
                    <span className="font-bold text-xs w-5">{opt.option_label}.</span>
                    <input
                      required
                      value={opt.option_text}
                      onChange={(e) => {
                        const next = [...qModal.options];
                        next[idx] = { ...opt, option_text: e.target.value };
                        setQModal({ ...qModal, options: next });
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                      placeholder={`Teks pilihan ${opt.option_label}`}
                    />
                    {qModal.category_code === 'TKP' ? (
                      <input
                        type="number"
                        min="1"
                        max="5"
                        value={opt.weight}
                        onChange={(e) => {
                          const next = [...qModal.options];
                          next[idx] = { ...opt, weight: Number(e.target.value) };
                          setQModal({ ...qModal, options: next });
                        }}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-sm text-center"
                      />
                    ) : (
                      <input
                        type="radio"
                        name="correct_opt"
                        checked={opt.is_correct}
                        onChange={() => {
                          const next = qModal.options.map((o, i) => ({ ...o, is_correct: i === idx, weight: i === idx ? 5 : 0 }));
                          setQModal({ ...qModal, options: next });
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Pembahasan</label>
                <textarea rows={2} value={qModal.explanation} onChange={(e) => setQModal({ ...qModal, explanation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setQModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Simpan Soal</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminMonitoringPage() {
  const [data, setData] = useState({ attempts: [], violations: [], totalAttempts: 0, totalPages: 1 });
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const load = () =>
    api
      .get(`/admin/monitoring?batch_id=${batchId}&status=${statusFilter}&page=${page}&limit=20`)
      .then((res) => setData(res.data.data || { attempts: [], violations: [], totalAttempts: 0, totalPages: 1 }));

  useEffect(() => {
    api.get('/batches').then((res) => setBatches(res.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on('exam:violation', load);
    socket.on('exam:participant_started', load);
    socket.on('exam:submitted', load);
    return () => {
      socket.off('exam:violation', load);
      socket.off('exam:participant_started', load);
      socket.off('exam:submitted', load);
    };
  }, [batchId, statusFilter, page]);

  return (
    <DashboardLayout title="Monitoring Ujian Realtime" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchId}
              onChange={(e) => { setBatchId(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="">Semua Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.exam_date})</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="IN_PROGRESS">IN_PROGRESS (Sedang Ujian)</option>
              <option value="SUBMITTED">SUBMITTED (Selesai)</option>
              <option value="AUTO_SUBMITTED">AUTO_SUBMITTED</option>
              <option value="FLAGGED">FLAGGED (Ditandai)</option>
            </select>
          </div>
          <span className="text-xs text-slate-500">Total sesi: <strong>{data.totalAttempts || 0}</strong></span>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-slate-900 mb-3">Peserta Ujian Aktif & Terbaru</h3>
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                {data.attempts.length === 0 ? (
                  <p className="text-sm text-slate-500">Belum ada peserta pada filter ini.</p>
                ) : data.attempts.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold">{a.user?.full_name}</p>
                      <p className="text-xs text-slate-500">{a.batch?.name} ({a.batch?.exam_date}) • Pelanggaran: {a.violation_count}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.status === 'IN_PROGRESS' ? 'blue' : a.status === 'FLAGGED' ? 'red' : 'green'}>
                        {a.status}
                      </Badge>
                      {a.status === 'FLAGGED' && (
                        <button
                          onClick={async () => {
                            await api.post(`/admin/attempts/${a.id}/review`, { decision: 'APPROVE_TO_RANKING' });
                            load();
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Sahkan ke Ranking
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <Pagination page={page} totalPages={data.totalPages || 1} total={data.totalAttempts || 0} onPageChange={setPage} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-3">Log Pelanggaran Anti-Cheating</h3>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
              {data.violations.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada catatan pelanggaran pada filter ini.</p>
              ) : data.violations.map((v) => (
                <div key={v.id} className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 text-xs">
                  <div className="flex justify-between font-bold text-rose-800">
                    <span>{v.user?.full_name} — {v.violation_type}</span>
                    <span>#{v.violation_number} ({v.system_action})</span>
                  </div>
                  <p className="text-slate-600 mt-1">{v.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function AdminResultsPage() {
  const [batches, setBatches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [mode, setMode] = useState('BATCH');
  const [selectedId, setSelectedId] = useState('');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const perPage = 20;

  useEffect(() => {
    Promise.all([api.get('/batches'), api.get('/periods')]).then(([bRes, pRes]) => {
      const bList = bRes.data.data || [];
      const pList = pRes.data.data || [];
      setBatches(bList);
      setPeriods(pList);
      if (bList[0]) setSelectedId(bList[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setPage(1);
    const url = mode === 'BATCH' ? `/rankings/batch/${selectedId}` : `/rankings/period/${selectedId}`;
    api.get(url).then((res) => setRows(res.data.data || [])).catch(() => setRows([]));
  }, [mode, selectedId]);

  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const pagedRows = rows.slice((page - 1) * perPage, page * perPage);

  return (
    <DashboardLayout title="Hasil Ujian & Ranking Peserta" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => { setMode('BATCH'); if (batches[0]) setSelectedId(batches[0].id); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold ${mode === 'BATCH' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Per Batch
            </button>
            <button
              onClick={() => { setMode('PERIOD'); if (periods[0]) setSelectedId(periods[0].id); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold ${mode === 'PERIOD' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Keseluruhan Periode
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
              {mode === 'BATCH'
                ? batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.exam_date})</option>)
                : periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {selectedId && (
              <button
                onClick={() =>
                  downloadProtectedExcel(
                    mode === 'BATCH' ? `/admin/export/batch-ranking/${selectedId}` : `/admin/export/period-ranking/${selectedId}`,
                    mode === 'BATCH' ? 'ranking_batch.xlsx' : 'ranking_periode.xlsx'
                  )
                }
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export Excel
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Nama Peserta</th>
                <th className="p-4">TWK</th>
                <th className="p-4">TIU</th>
                <th className="p-4">TKP</th>
                <th className="p-4">Total</th>
                <th className="p-4">Waktu</th>
                <th className="p-4">Status PG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr><td colSpan="8" className="p-8 text-center text-slate-500">Belum ada hasil ujian pada pilihan ini.</td></tr>
              ) : pagedRows.map((r) => (
                <tr key={r.user_id}>
                  <td className="p-4 font-extrabold text-slate-900">#{r.rank}</td>
                  <td className="p-4">
                    <p className="font-semibold">{r.full_name}</p>
                    {r.email && <p className="text-xs text-slate-500">{r.email} • {r.whatsapp}</p>}
                  </td>
                  <td className="p-4">{r.twk_score}</td>
                  <td className="p-4">{r.tiu_score}</td>
                  <td className="p-4">{r.tkp_score}</td>
                  <td className="p-4 font-bold text-blue-700">{r.total_score}</td>
                  <td className="p-4 text-xs text-slate-500">{Math.floor((r.completion_seconds || 0) / 60)}m {(r.completion_seconds || 0) % 60}d</td>
                  <td className="p-4">
                    <Badge variant={r.passed_all ? 'green' : 'yellow'}>
                      {r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={totalPages} total={rows.length} onPageChange={setPage} />
        </div>
      </div>
    </DashboardLayout>
  );
}

export function AdminUsersPage({ group = 'PARTICIPANT' }) {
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
        await api.put(`/admin/users/${userModal.id}`, {
          role_name: userModal.role_name,
          is_active: userModal.is_active,
        });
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
                      onClick={() => setUserModal({ mode: 'edit', id: u.id, full_name: u.full_name, role_name: u.roles?.[0]?.name || 'PARTICIPANT', is_active: u.is_active })}
                      className="p-1.5 rounded bg-slate-100 text-slate-700"
                      title="Edit Role/Status"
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
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={userModal.is_active} onChange={(e) => setUserModal({ ...userModal, is_active: e.target.checked })} /> Akun Aktif
                </label>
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

export function AdminSettingsPage() {
  const [settings, setSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);

  useEffect(() => {
    api.get('/admin/settings').then((res) => setSettings(res.data.data || {}));
    api.get('/admin/audit-logs').then((res) => setAuditLogs(res.data.data || [])).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    await api.put('/admin/settings', settings);
    alert('Pengaturan berhasil disimpan.');
  };

  const handleQrisUpload = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('qris', file);
    const res = await api.post('/admin/settings/qris-image', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    setSettings((s) => ({ ...s, qris_image_url: res.data.data.qris_image_url }));
    alert('Gambar QRIS berhasil diunggah.');
  };

  return (
    <DashboardLayout title="Pengaturan QRIS, Sistem & Audit Log" navItems={adminNav}>
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
          <h3 className="font-bold text-slate-900">Pengaturan QRIS & Anti-Cheating</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Penerima QRIS</label>
            <input value={settings.qris_merchant_name || ''} onChange={(e) => setSettings({ ...settings, qris_merchant_name: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Harga Dasar Tryout (Rp)</label>
            <input type="number" value={settings.tryout_price || ''} onChange={(e) => setSettings({ ...settings, tryout_price: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Instruksi Pembayaran QRIS</label>
            <textarea rows={3} value={settings.qris_instructions || ''} onChange={(e) => setSettings({ ...settings, qris_instructions: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Batas Peringatan Anti-Cheating (Auto-Submit)</label>
            <input type="number" value={settings.anti_cheat_warning_limit || '3'} onChange={(e) => setSettings({ ...settings, anti_cheat_warning_limit: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Upload Gambar QRIS Statis</label>
            <input type="file" accept="image/*" onChange={(e) => handleQrisUpload(e.target.files[0])} className="text-sm" />
          </div>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700">
            Simpan Pengaturan
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h3 className="font-bold text-slate-900 mb-3">Audit Log Sistem Terbaru</h3>
          <div className="space-y-2 max-h-[460px] overflow-y-auto text-xs">
            {auditLogs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{l.action}</span>
                  <p className="text-slate-500">{l.user?.full_name || 'System'} • {l.entity_type || '-'}</p>
                </div>
                <span className="text-slate-400 shrink-0">{new Date(l.created_at).toLocaleString('id-ID')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
