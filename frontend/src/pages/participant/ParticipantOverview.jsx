import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Play, XCircle, CalendarPlus, FileText } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Pagination from '../../components/Pagination';
import ExamEntryModal from '../../components/ExamEntryModal';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds } from '../../utils/formatters';
import { participantNav } from './participantNav';

function getRegStatusMeta(status) {
  switch (status) {
    case 'APPROVED':
      return { label: 'Aktif · Siap Ujian', cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]' };
    case 'WAITING_VERIFICATION':
      return { label: 'Menunggu Verifikasi', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]' };
    case 'RESERVED':
      return { label: 'Menunggu Bayar', cls: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]' };
    case 'REJECTED':
      return { label: 'Ditolak', cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]' };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-[#525866] border-slate-200' };
    default:
      return { label: status, cls: 'bg-slate-100 text-[#525866] border-slate-200' };
  }
}

export default function ParticipantOverview() {
  const { user } = useAuth();
  const [regs, setRegs] = useState([]);
  const [announcement, setAnnouncement] = useState(null);
  const [dismissedAnnId, setDismissedAnnId] = useState(() => sessionStorage.getItem('dismissed_ann_id') || '');
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [entryReg, setEntryReg] = useState(null);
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
    const onBatchUpdated = (payload) => {
      if (!payload?.batchId) return;
      setRegs((prev) =>
        prev.map((r) => (r.batch_id === payload.batchId && r.batch ? { ...r, batch: { ...r.batch, ...payload } } : r))
      );
    };
    socket.on('payment:status_changed', loadData);
    socket.on('announcement:updated', onAnnouncement);
    socket.on('batch:updated', onBatchUpdated);
    return () => {
      clearInterval(t);
      socket.off('payment:status_changed', loadData);
      socket.off('announcement:updated', onAnnouncement);
      socket.off('batch:updated', onBatchUpdated);
    };
  }, []);

  const finishedResults = regs.filter((r) => r.attempt?.result).map((r) => r.attempt.result);
  const bestScore = finishedResults.length ? Math.max(...finishedResults.map((x) => x.total_score)) : 0;
  const avgScore = finishedResults.length ? Math.round(finishedResults.reduce((s, x) => s + x.total_score, 0) / finishedResults.length) : 0;
  const nextApproved = regs.find((r) => {
    if (r.status !== 'APPROVED') return false;
    const isTesting = r.batch?.schedule_mode === 'FLEXIBLE' && String(r.batch?.name || '').toLowerCase().includes('testing');
    return isTesting || !r.attempt?.result;
  });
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
        <div className="bg-[#2563EB] rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold">Selamat datang, {user?.full_name}!</h2>
            <p className="text-sm text-[#DBEAFE] mt-1">
              Siapkan diri Anda untuk menghadapi seleksi SKD CPNS 2026–2027 dengan simulasi CAT terstandar.
            </p>
          </div>
          <Link
            to="/dashboard/batches"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#1D4ED8] font-bold text-xs sm:text-sm hover:bg-[#EFF6FF] shrink-0 transition-colors"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            <span>Daftar Batch Baru</span>
          </Link>
        </div>

        {/* Participant KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
            <p className="text-xs font-semibold text-[#525866]">Total Batch Terdaftar</p>
            <p className="text-2xl font-extrabold font-telemetry text-[#1E2030] mt-1">{regs.length}</p>
          </div>
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
            <p className="text-xs font-semibold text-[#525866]">Skor Terbaik</p>
            <p className="text-2xl font-extrabold font-telemetry text-[#2563EB] mt-1">{bestScore || '-'}</p>
          </div>
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
            <p className="text-xs font-semibold text-[#525866]">Rata-rata Skor</p>
            <p className="text-2xl font-extrabold font-telemetry text-[#15803D] mt-1">{avgScore || '-'}</p>
          </div>
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
            <p className="text-xs font-semibold text-[#525866]">Ujian Berikutnya</p>
            <p className="text-lg font-extrabold text-[#1E2030] mt-1 font-telemetry">
              {nextApproved ? (countdownSec > 0 ? formatSeconds(countdownSec) : 'Siap Dimulai') : '-'}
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
              {regs.slice((page - 1) * perPage, page * perPage).map((r) => {
                const statusMeta = getRegStatusMeta(r.status);
                const isTestingBatch =
                  r.batch?.schedule_mode === 'FLEXIBLE' &&
                  String(r.batch?.name || '').toLowerCase().includes('testing');
                return (
                <div key={r.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]/60 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-[#1E2030]">{r.batch?.name}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                        {statusMeta.label}
                      </span>
                      {r.attempt?.result && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold font-telemetry bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                          Skor: {r.attempt.result.total_score}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#525866] font-telemetry">
                      Tanggal: {r.batch?.exam_date} · Pukul {formatTimeShort(r.batch?.start_time)}–{formatTimeShort(r.batch?.end_time)} WIB
                    </p>
                    <p className="text-xs text-[#525866] font-telemetry">No. Peserta: <strong className="text-[#1E2030]">{r.registration_code}</strong></p>
                    {r.status === 'APPROVED' && (r.participant_token || r.batch?.access_code) && (
                      <p className="text-xs text-[#525866] font-telemetry">
                        Token Peserta: <strong className="text-[#1D4ED8]">{r.participant_token || '-'}</strong> · Kode Akses:{' '}
                        <strong className="text-[#0F766E]">{r.batch?.access_code || '-'}</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {r.status === 'RESERVED' && r.payment && (
                      <Link to="/dashboard/payments" className="min-h-[40px] inline-flex items-center px-4 rounded-full bg-[#FEF9C3] border border-[#FDE047] text-[#854D0E] text-xs font-bold hover:bg-[#FEF08A]">
                        Bayar QRIS ({formatRupiah(r.payment.total_amount)})
                      </Link>
                    )}
                    {r.status === 'APPROVED' && (!r.attempt || r.attempt.status === 'IN_PROGRESS' || isTestingBatch) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (r.attempt?.status === 'IN_PROGRESS') {
                            handleStartExam(r.id);
                          } else {
                            setEntryReg(r);
                          }
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" /> {r.attempt?.status === 'IN_PROGRESS' ? 'Lanjutkan Ujian' : 'Masuk Ruang Ujian'}
                      </button>
                    )}
                    {r.attempt?.result && (
                      <Link to={`/exam/result/${r.attempt.id}`} className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] text-xs font-bold hover:bg-[#D1FAE5] transition-colors">
                        <FileText className="w-3.5 h-3.5" /> Lihat Hasil & Pembahasan
                      </Link>
                    )}
                  </div>
                </div>
                );
              })}
              <Pagination page={page} totalPages={Math.max(1, Math.ceil(regs.length / perPage))} total={regs.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      {entryReg && (
        <ExamEntryModal
          reg={entryReg}
          onClose={() => setEntryReg(null)}
          onSuccess={(data) => {
            setEntryReg(null);
            if (data.alreadyFinished) {
              navigate(`/exam/result/${data.attempt.id}`);
            } else {
              navigate(`/exam/${data.attempt.id}`, {
                state: { examToken: data.attempt.exam_token },
              });
            }
          }}
        />
      )}
      </div>
    </DashboardLayout>
  );
}

