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

export default function ParticipantOverview() {
  const { user } = useAuth();
  const [regs, setRegs] = useState([]);
  const [announcement, setAnnouncement] = useState(null);
  const [dismissedAnnId, setDismissedAnnId] = useState(() => sessionStorage.getItem('dismissed_ann_id') || '');
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [page, setPage] = useState(1);
  const perPage = 8;
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const [regRes, annRes] = await Promise.all([
        api.get('/my-registrations'),
        api.get('/notifications/announcement').catch(() => ({ data: { data: null } })),
      ]);
      setRegs(regRes.data.data || []);
      setAnnouncement(annRes.data?.data || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    const onAnnouncement = (ann) => setAnnouncement(ann);
    socket.on('payment:status_changed', loadData);
    socket.on('announcement:updated', onAnnouncement);
    return () => {
      clearInterval(t);
      socket.off('payment:status_changed', loadData);
      socket.off('announcement:updated', onAnnouncement);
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
        navigate(`/exam/${attemptId}`, {
          state: { examToken: res.data.data.attempt.exam_token },
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Ujian belum dapat dimulai.');
    }
  };

  return (
    <DashboardLayout title="Dashboard Peserta" navItems={participantNav}>
      <div className="space-y-6">
        {announcement?.active && announcement.id !== dismissedAnnId && (
          <div
            className={`rounded-2xl p-4 border flex items-start justify-between gap-3 ${
              announcement.level === 'WARNING'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : announcement.level === 'SUCCESS'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="text-sm space-y-1">
              <p className="font-bold">{announcement.title}</p>
              <p className="text-xs opacity-90">{announcement.message}</p>
              {announcement.link_url && (
                <Link to={announcement.link_url} className="inline-block text-xs font-bold underline pt-0.5">
                  Lihat Detail →
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('dismissed_ann_id', announcement.id);
                setDismissedAnnId(announcement.id);
              }}
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
              aria-label="Tutup pengumuman"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        )}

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

