import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, CreditCard, FileText, Trophy,
  User as UserIcon, Clock, CheckCircle2, AlertTriangle, Upload, Play
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import api, { BASE_ORIGIN } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds } from '../utils/formatters';

export const participantNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/dashboard/batches', label: 'Jadwal Tryout', icon: Calendar },
  { to: '/dashboard/payments', label: 'Pembayaran Saya', icon: CreditCard },
  { to: '/dashboard/history', label: 'Riwayat & Hasil', icon: FileText },
  { to: '/dashboard/ranking', label: 'Ranking', icon: Trophy },
  { to: '/dashboard/profile', label: 'Profil Saya', icon: UserIcon },
];

export function ParticipantOverview() {
  const { user } = useAuth();
  const [regs, setRegs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [page, setPage] = useState(1);
  const perPage = 8;
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const res = await api.get('/my-registrations');
      setRegs(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    socket.on('payment:status_changed', loadData);
    return () => {
      clearInterval(t);
      socket.off('payment:status_changed', loadData);
    };
  }, []);

  const finishedResults = regs.filter((r) => r.attempt?.result).map((r) => r.attempt.result);
  const bestScore = finishedResults.length ? Math.max(...finishedResults.map((x) => x.total_score)) : 0;
  const avgScore = finishedResults.length ? Math.round(finishedResults.reduce((s, x) => s + x.total_score, 0) / finishedResults.length) : 0;
  const nextApproved = regs.find((r) => r.status === 'APPROVED' && !r.attempt?.result);
  const nextStartMs = nextApproved?.batch ? new Date(`${nextApproved.batch.exam_date}T${nextApproved.batch.start_time}+07:00`).getTime() : 0;
  const countdownSec = nextStartMs > nowMs ? Math.floor((nextStartMs - nowMs) / 1000) : 0;

  const handleStartExam = async (regId) => {
    try {
      const res = await api.post(`/exams/start/${regId}`);
      const attemptId = res.data.data.attempt.id;
      if (res.data.data.alreadyFinished) {
        navigate(`/exam/result/${attemptId}`);
      } else {
        navigate(`/exam/${attemptId}`);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Ujian belum dapat dimulai.');
    }
  };

  return (
    <DashboardLayout title="Dashboard Peserta" navItems={participantNav}>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-slate-900 to-blue-800 rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">Selamat datang, {user?.full_name}!</h2>
            <p className="text-sm text-blue-100 mt-1">
              Siapkan diri Anda untuk menghadapi seleksi SKD CPNS 2026–2027 dengan simulasi CAT terstandar.
            </p>
          </div>
          <Link to="/dashboard/batches" className="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm hover:bg-cyan-300 shrink-0 text-center">
            + Daftar Batch Baru
          </Link>
        </div>

        {/* Participant KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-xs text-slate-500">Total Batch Terdaftar</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{regs.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-xs text-slate-500">Skor Terbaik</p>
            <p className="text-2xl font-extrabold text-blue-700 mt-1">{bestScore || '-'}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-xs text-slate-500">Rata-rata Skor</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{avgScore || '-'}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-xs text-slate-500">Ujian Berikutnya</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1 font-mono">
              {nextApproved ? (countdownSec > 0 ? formatSeconds(countdownSec) : 'Siap Dimulai!') : '-'}
            </p>
          </div>
        </div>

        {!user?.email_verified_at && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Email Anda belum diverifikasi. Verifikasi email diperlukan sebelum mendaftar batch tryout.</span>
            </div>
            <button
              onClick={() => api.post('/auth/resend-verification', { email: user.email }).then((r) => alert(r.data.message))}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold shrink-0"
            >
              Kirim Ulang Email
            </button>
          </div>
        )}

        {/* Registrations List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <h3 className="font-bold text-lg text-slate-900 mb-4">Pendaftaran & Jadwal Ujian Saya</h3>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat data...</p>
          ) : regs.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">
              Anda belum mendaftar batch tryout apa pun. <Link to="/dashboard/batches" className="text-blue-600 font-semibold hover:underline">Pilih jadwal sekarang</Link>.
            </div>
          ) : (
            <div className="space-y-3">
              {regs.slice((page - 1) * perPage, page * perPage).map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">{r.batch?.name}</span>
                      <Badge variant={r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' || r.status === 'EXPIRED' ? 'red' : 'yellow'}>
                        {r.status}
                      </Badge>
                      {r.attempt?.result && (
                        <Badge variant="blue">Skor: {r.attempt.result.total_score}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Tanggal: {r.batch?.exam_date} • Pukul {formatTimeShort(r.batch?.start_time)}–{formatTimeShort(r.batch?.end_time)} WIB
                    </p>
                    <p className="text-xs text-slate-500">Kode Reg: {r.registration_code}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {r.status === 'RESERVED' && r.payment && (
                      <Link to="/dashboard/payments" className="px-4 py-2 rounded-lg bg-amber-500 text-white text-xs font-bold hover:bg-amber-600">
                        Bayar QRIS ({formatRupiah(r.payment.total_amount)})
                      </Link>
                    )}
                    {r.status === 'APPROVED' && (!r.attempt || r.attempt.status === 'IN_PROGRESS') && (
                      <button
                        onClick={() => handleStartExam(r.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                      >
                        <Play className="w-3.5 h-3.5" /> {r.attempt ? 'Lanjutkan Ujian' : 'Masuk Ruang Ujian'}
                      </button>
                    )}
                    {r.attempt?.result && (
                      <Link to={`/exam/result/${r.attempt.id}`} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                        Lihat Hasil & Pembahasan
                      </Link>
                    )}
                  </div>
                </div>
              ))}
              <Pagination page={page} totalPages={Math.max(1, Math.ceil(regs.length / perPage))} total={regs.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function BatchSchedulePage() {
  const [batches, setBatches] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [page, setPage] = useState(1);
  const perPage = 9;
  const navigate = useNavigate();

  const fetchBatches = async () => {
    setLoading(true);
    try {
      const q = selectedDate ? `?date=${selectedDate}` : '';
      const res = await api.get(`/batches${q}`);
      setBatches(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
    const socket = getSocket();
    const onUpdate = (payload) => {
      setBatches((prev) =>
        prev.map((b) => (b.id === payload.batchId ? { ...b, ...payload } : b))
      );
    };
    socket.on('batch:updated', onUpdate);
    return () => socket.off('batch:updated', onUpdate);
  }, [selectedDate]);

  const handleRegister = async (batchId) => {
    setMsg(null);
    try {
      const res = await api.post(`/batches/${batchId}/register`);
      setMsg({ type: 'success', text: res.data.message });
      setTimeout(() => navigate('/dashboard/payments'), 1200);
    } catch (err) {
      const suggested = err.response?.data?.suggestedBatch;
      setMsg({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mendaftar batch.',
        suggested,
      });
    }
  };

  return (
    <DashboardLayout title="Jadwal Batch Tryout" navItems={participantNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-600">
            Pilih batch yang tersedia (maksimal <strong>100 peserta</strong> per batch). Slot direservasi selama <strong>30 menit</strong>.
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
            />
            {selectedDate && (
              <button onClick={() => setSelectedDate('')} className="text-xs text-blue-600 font-semibold">Reset</button>
            )}
          </div>
        </div>

        {msg && (
          <div className={`p-4 rounded-xl border text-sm ${msg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
            <p>{msg.text}</p>
            {msg.suggested && (
              <p className="mt-1 font-semibold">
                Saran batch tersedia berikutnya: {msg.suggested.name} ({msg.suggested.exam_date}, {formatTimeShort(msg.suggested.start_time)})
              </p>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Memuat jadwal batch...</p>
        ) : (
          <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {batches.slice((page - 1) * perPage, page * perPage).map((b) => {
              const remaining = Math.max(0, b.max_participants - b.registered_count);
              const isFull = remaining === 0 || b.registration_status === 'FULL';
              return (
                <div key={b.id} className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-base">{b.name}</h3>
                      <Badge variant={isFull ? 'red' : 'green'}>
                        {isFull ? 'PENUH' : `Sisa ${remaining} Slot`}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{b.period?.name}</p>
                    <div className="mt-3 space-y-1 text-sm text-slate-700">
                      <p className="flex items-center gap-2"><Calendar className="w-4 h-4 text-blue-600" /> {b.exam_date}</p>
                      <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-blue-600" /> {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} WIB ({b.duration_minutes} mnt)</p>
                    </div>
                    <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full ${isFull ? 'bg-rose-500' : 'bg-blue-600'}`}
                        style={{ width: `${Math.min(100, (b.registered_count / b.max_participants) * 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{b.registered_count} / {b.max_participants} peserta terdaftar</p>
                  </div>

                  <button
                    disabled={isFull}
                    onClick={() => handleRegister(b.id)}
                    className="mt-4 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 transition"
                  >
                    {isFull ? 'Kuota Penuh' : `Daftar (${formatRupiah(b.price || b.period?.price || 25000)})`}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="bg-white rounded-xl border border-slate-200">
            <Pagination page={page} totalPages={Math.max(1, Math.ceil(batches.length / perPage))} total={batches.length} onPageChange={setPage} />
          </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export function ParticipantPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [uploadingId, setUploadingId] = useState(null);
  const [page, setPage] = useState(1);
  const perPage = 8;

  const load = async () => {
    const [pRes, qRes] = await Promise.all([api.get('/payments/my'), api.get('/payments/qris-info')]);
    setPayments(pRes.data.data || []);
    setQrisInfo(qRes.data.data || {});
  };

  useEffect(() => { load(); }, []);

  const handleUpload = async (paymentId, file) => {
    if (!file) return;
    setUploadingId(paymentId);
    try {
      const form = new FormData();
      form.append('proof', file);
      await api.post(`/payments/${paymentId}/upload-proof`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await load();
      alert('Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.');
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengunggah bukti.');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <DashboardLayout title="Pembayaran QRIS Saya" navItems={participantNav}>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 h-fit">
          <h3 className="font-bold text-slate-900 mb-2">QRIS Resmi Penyelenggara</h3>
          <p className="text-xs text-slate-500 mb-4">{qrisInfo.qris_merchant_name}</p>
          {qrisInfo.qris_image_url ? (
            <img src={`${BASE_ORIGIN}${qrisInfo.qris_image_url}`} alt="QRIS" className="w-56 h-56 object-contain mx-auto rounded-xl border border-slate-200" />
          ) : (
            <div className="w-56 h-56 mx-auto rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 text-xs p-4 text-center">
              QRIS statis dapat diunggah oleh Admin di menu Pengaturan QRIS
            </div>
          )}
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
            <p className="font-bold">Penting:</p>
            <p>{qrisInfo.qris_instructions}</p>
            {qrisInfo.qris_bank_info && <p className="font-semibold pt-1">Alternatif: {qrisInfo.qris_bank_info}</p>}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {payments.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
              Belum ada riwayat transaksi pembayaran.
            </div>
          ) : (
            <>
              {payments.slice((page - 1) * perPage, page * perPage).map((p) => (
              <div key={p.id} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">{p.transaction_code}</p>
                    <h4 className="font-bold text-slate-900">{p.batch?.name} ({p.batch?.exam_date})</h4>
                  </div>
                  <Badge variant={p.status === 'PAID' ? 'green' : p.status === 'WAITING_VERIFICATION' ? 'blue' : p.status === 'PENDING' ? 'yellow' : 'red'}>
                    {p.status}
                  </Badge>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">Total Transfer (termasuk kode unik +{p.unique_code})</p>
                    <p className="text-xl font-extrabold text-blue-700">{formatRupiah(p.total_amount)}</p>
                  </div>
                  {['PENDING', 'REJECTED'].includes(p.status) && (
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">
                      <Upload className="w-4 h-4" />
                      {uploadingId === p.id ? 'Mengunggah...' : 'Unggah Bukti Bayar'}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(p.id, e.target.files[0])} />
                    </label>
                  )}
                </div>

                {p.proof_image_url && (
                  <p className="text-xs text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Bukti pembayaran telah diunggah.
                  </p>
                )}
              </div>
            ))}
              <div className="bg-white rounded-xl border border-slate-200">
                <Pagination page={page} totalPages={Math.max(1, Math.ceil(payments.length / perPage))} total={payments.length} onPageChange={setPage} />
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function ParticipantHistoryPage() {
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const perPage = 10;
  useEffect(() => {
    api.get('/exams/my-history').then((res) => setResults(res.data.data || [])).catch(() => {});
  }, []);

  return (
    <DashboardLayout title="Riwayat & Hasil Tryout" navItems={participantNav}>
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="p-4">Batch</th>
              <th className="p-4">TWK</th>
              <th className="p-4">TIU</th>
              <th className="p-4">TKP</th>
              <th className="p-4">Total</th>
              <th className="p-4">Ambang Batas</th>
              <th className="p-4">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {results.length === 0 ? (
              <tr><td colSpan="7" className="p-8 text-center text-slate-500">Belum ada riwayat ujian selesai.</td></tr>
            ) : results.slice((page - 1) * perPage, page * perPage).map((r) => (
              <tr key={r.id}>
                <td className="p-4 font-semibold">{r.batch?.name} <span className="text-xs text-slate-500 block">{r.batch?.exam_date}</span></td>
                <td className="p-4">{r.twk_score}</td>
                <td className="p-4">{r.tiu_score}</td>
                <td className="p-4">{r.tkp_score}</td>
                <td className="p-4 font-bold text-blue-700">{r.total_score}</td>
                <td className="p-4"><Badge variant={r.passed_all ? 'green' : 'yellow'}>{r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}</Badge></td>
                <td className="p-4"><Link to={`/exam/result/${r.attempt_id}`} className="text-blue-600 font-semibold hover:underline">Detail & Pembahasan</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(results.length / perPage))} total={results.length} onPageChange={setPage} />
      </div>
    </DashboardLayout>
  );
}

export function ParticipantProfilePage() {
  const { user } = useAuth();
  return (
    <DashboardLayout title="Profil Saya" navItems={participantNav}>
      <div className="max-w-xl bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <div>
          <p className="text-xs text-slate-500">Nama Lengkap</p>
          <p className="font-bold text-slate-900">{user?.full_name}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Email</p>
          <p className="font-semibold text-slate-900">{user?.email}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Nomor WhatsApp</p>
          <p className="font-semibold text-slate-900">{user?.whatsapp}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Status Verifikasi Email</p>
          <Badge variant={user?.email_verified_at ? 'green' : 'yellow'}>
            {user?.email_verified_at ? 'Terverifikasi' : 'Belum Terverifikasi'}
          </Badge>
        </div>
      </div>
    </DashboardLayout>
  );
}
