import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Play,
  XCircle,
  CalendarPlus,
  FileText,
  FolderDown,
  ExternalLink,
  Clock,
  QrCode,
  Upload,
  Copy,
  Check,
  X,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Pagination from '../../components/Pagination';
import ExamEntryModal from '../../components/ExamEntryModal';
import QrisDownloadButton from '../../components/QrisDownloadButton';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatCountdown, formatSeconds } from '../../utils/formatters';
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
  const { user, participantAccess, refreshParticipantAccess } = useAuth();
  const [regs, setRegs] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [payModalReg, setPayModalReg] = useState(null);
  const [payerNotes, setPayerNotes] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [payFeedback, setPayFeedback] = useState(null);
  const [copiedNominal, setCopiedNominal] = useState(false);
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
      const [regRes, annRes, qrisRes] = await Promise.all([
        api.get('/my-registrations'),
        api.get('/notifications/announcement').catch(() => ({ data: { data: null } })),
        api.get('/payments/qris-info').catch(() => ({ data: { data: {} } })),
      ]);
      setRegs(regRes.data.data || []);
      setAnnouncement(annRes.data?.data || null);
      setQrisInfo(qrisRes.data?.data || {});
    } finally {
      setLoading(false);
    }
  };

  const loadDataRef = useRef(loadData);
  loadDataRef.current = loadData;

  useEffect(() => {
    loadData();
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    const onAnnouncement = (ann) => setAnnouncement(ann);
    const onPaymentChanged = () => {
      loadDataRef.current();
      refreshParticipantAccess();
    };
    const onBatchUpdated = (payload) => {
      if (!payload?.batchId) return;
      setRegs((prev) =>
        prev.map((r) => (r.batch_id === payload.batchId && r.batch ? { ...r, batch: { ...r.batch, ...payload } } : r))
      );
    };
    socket.on('payment:status_changed', onPaymentChanged);
    socket.on('announcement:updated', onAnnouncement);
    socket.on('batch:updated', onBatchUpdated);
    return () => {
      clearInterval(t);
      socket.off('payment:status_changed', onPaymentChanged);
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
  const bundleModuleReg = regs.find(
    (r) =>
      r.status === 'APPROVED' &&
      r.module_access?.gdrive_url &&
      /^https:\/\/.+/i.test(String(r.module_access.gdrive_url).trim())
  );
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

  const handleLockedUploadProof = async (paymentId, file) => {
    if (!file || !paymentId) return;
    setUploadingProof(true);
    setPayFeedback(null);
    try {
      const form = new FormData();
      form.append('proof', file);
      if (payerNotes.trim()) form.append('payer_notes', payerNotes.trim());
      await api.post(`/payments/${paymentId}/upload-proof`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPayModalReg(null);
      setPayerNotes('');
      setPayFeedback({
        type: 'success',
        text: 'Konfirmasi pembayaran diterima. Pembayaran Anda sedang dalam pengecekan admin.',
      });
      await Promise.all([loadData(), refreshParticipantAccess()]);
    } catch (err) {
      setPayFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mengunggah bukti pembayaran.',
      });
    } finally {
      setUploadingProof(false);
    }
  };

  const handleCopyLockedNominal = async (amount) => {
    try {
      await navigator.clipboard.writeText(String(amount));
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    } catch {
      setPayFeedback({ type: 'error', text: `Salin nominal manual: ${amount}` });
    }
  };

  const pendingLockedRegs = regs.filter((r) => ['WAITING_VERIFICATION', 'RESERVED'].includes(r.status));
  const isPaymentLockedView =
    participantAccess?.locked ||
    (!loading &&
      regs.length > 0 &&
      !regs.some((r) => r.status === 'APPROVED') &&
      pendingLockedRegs.length > 0);

  if (isPaymentLockedView) {
    const hasWaitingVerify = pendingLockedRegs.some((r) => r.status === 'WAITING_VERIFICATION');
    const hasReservedUnpaid = pendingLockedRegs.some((r) => r.status === 'RESERVED');
    const lockedNavItems = [participantNav[0]];

    return (
      <DashboardLayout title="Dashboard Peserta" navItems={lockedNavItems}>
        <div className="max-w-3xl space-y-5">
          {payFeedback && (
            <div
              className={`p-4 rounded-2xl border text-sm font-medium ${
                payFeedback.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
              }`}
            >
              {payFeedback.text}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-2">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold ${
              hasReservedUnpaid
                ? 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]'
                : 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]'
            }`}>
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {hasReservedUnpaid
                  ? 'Silahkan Upload Bukti Pembayaran'
                  : hasWaitingVerify
                    ? 'Pembayaran Sedang Diproses · Pengecekan Admin'
                    : 'Menunggu Pembayaran & Konfirmasi'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1E2030] pt-1">
              Halo, {user?.full_name}
            </h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              {hasReservedUnpaid
                ? 'Silahkan upload bukti pembayaran Anda pada kartu batch di bawah ini (atau download QRIS terlebih dahulu jika belum transfer) agar pesanan Anda segera diproses admin.'
                : 'Bukti pembayaran Anda telah kami terima dan sedang dicek oleh admin. Seluruh menu tryout dan akses ujian akan otomatis terbuka setelah pembayaran dikonfirmasi.'}
            </p>
          </div>

          <div className="space-y-4">
            {pendingLockedRegs.map((r) => {
              const isWaiting = r.status === 'WAITING_VERIFICATION';
              const isBundle =
                r.package_plan === 'MODUL_SERTIFIKAT' || r.payment?.package_plan === 'MODUL_SERTIFIKAT';
              const parsedExpMs = r.payment?.expires_at ? new Date(r.payment.expires_at).getTime() : 0;
              const expMs = Number.isFinite(parsedExpMs) ? parsedExpMs : 0;
              const leftSec = !isWaiting && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;

              return (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-telemetry font-bold text-[#525866]">
                          {r.payment?.transaction_code || r.registration_code}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isWaiting
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]'
                              : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                          }`}
                        >
                          {isWaiting ? 'Sedang Diproses · Pengecekan Admin' : 'Menunggu Pembayaran'}
                        </span>
                        {isBundle && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-[#1E2030] border border-slate-200">
                            Bundle Modul &amp; Sertifikat
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#1E2030]">
                        {r.batch?.name}
                      </h3>
                      <p className="text-xs text-[#525866] font-telemetry">
                        Jadwal: {r.batch?.exam_date} · {formatTimeShort(r.batch?.start_time)}–{formatTimeShort(r.batch?.end_time)} WIB
                      </p>
                      <p className="text-xs text-[#525866] font-telemetry">
                        No. Peserta: <strong className="text-[#1E2030]">{r.registration_code}</strong>
                      </p>
                    </div>

                    {r.payment && (
                      <div className="sm:text-right">
                        <p className="text-[11px] text-[#525866]">Total Pembayaran</p>
                        <p className="text-lg font-extrabold font-telemetry text-[#1D4ED8]">
                          {formatRupiah(r.payment.total_amount)}
                        </p>
                        {!isWaiting && expMs > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-telemetry font-bold text-[#854D0E] mt-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>{leftSec > 0 ? `Batas ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {isWaiting ? (
                    <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs sm:text-sm text-[#1E40AF] leading-relaxed">
                      <strong>Sedang dalam pengecekan admin.</strong> Terima kasih sudah melakukan konfirmasi pembayaran. Anda cukup menunggu di halaman ini, status akan otomatis aktif begitu admin menyetujui pembayaran.
                    </div>
                  ) : (
                    r.payment && (
                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <div className="p-3 rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] text-xs text-[#854D0E] font-medium">
                          Silahkan upload bukti pembayaran untuk melanjutkan aktivasi paket tryout Anda.
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPayModalReg(r)}
                            className="min-h-[42px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <QrCode className="w-4 h-4" aria-hidden="true" />
                            <span>Bayar QRIS &amp; Upload Bukti</span>
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>

          {payModalReg?.payment && (
            <div
              className="fixed inset-0 bg-[#1E2030]/60 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-extrabold text-[#1E2030] text-base">Pembayaran QRIS Statis</h3>
                    <p className="text-xs text-[#525866] font-telemetry">{payModalReg.payment.transaction_code}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPayModalReg(null)}
                    aria-label="Tutup jendela pembayaran QRIS"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-center space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <p className="text-xs font-bold text-[#1E2030]">{qrisInfo.qris_merchant_name || 'Bintang CASN'}</p>
                  {qrisInfo.qris_image_url ? (
                    <>
                      <img
                        src={qrisInfo.qris_image_url.startsWith('http') ? qrisInfo.qris_image_url : `${BASE_ORIGIN}${qrisInfo.qris_image_url}`}
                        alt="QRIS Pembayaran Bintang CASN"
                        className="w-52 h-52 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-2"
                      />
                      <QrisDownloadButton
                        imageUrl={qrisInfo.qris_image_url}
                        transactionCode={payModalReg.payment.transaction_code}
                        className="max-w-[208px] mx-auto"
                      />
                    </>
                  ) : (
                    <div className="w-52 h-52 mx-auto rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 p-4">
                      QRIS belum diunggah Admin
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <span className="text-lg font-extrabold font-telemetry text-[#1D4ED8]">
                      {formatRupiah(payModalReg.payment.total_amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLockedNominal(payModalReg.payment.total_amount)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1"
                    >
                      {copiedNominal ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedNominal ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  {qrisInfo.qris_bank_info && (
                    <p className="text-[11px] text-slate-600">{qrisInfo.qris_bank_info}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="locked-payer-notes" className="block text-xs font-bold text-[#1E2030] mb-1">
                      Catatan / Nama Rekening Pengirim (Opsional)
                    </label>
                    <input
                      id="locked-payer-notes"
                      type="text"
                      value={payerNotes}
                      onChange={(e) => setPayerNotes(e.target.value)}
                      placeholder="Misal: Transfer a.n. Budi"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <label className="cursor-pointer w-full min-h-[44px] px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{uploadingProof ? 'Mengunggah Bukti...' : 'Pilih & Unggah Bukti Transfer'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingProof}
                      onChange={(e) => handleLockedUploadProof(payModalReg.payment.id, e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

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
              {nextApproved ? (countdownSec > 0 ? formatCountdown(countdownSec) : 'Siap Dimulai') : '-'}
            </p>
            {nextApproved?.batch && (
              <p className="text-[11px] font-medium text-[#525866] mt-0.5">
                {nextApproved.batch.exam_date} · {formatTimeShort(nextApproved.batch.start_time)} WIB
              </p>
            )}
          </div>
        </div>

        {bundleModuleReg && (
          <div className="rounded-2xl p-5 bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <FolderDown className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-[#1D4ED8] border border-[#DBEAFE] text-[11px] font-bold">
                  Akses Eksklusif Paket Bundle
                </span>
                <h3 className="font-extrabold text-[#1E2030] text-sm sm:text-base">
                  {bundleModuleReg.module_access.title || 'Modul Materi & Bank Soal SKD'}
                </h3>
                {bundleModuleReg.module_access.notes && (
                  <p className="text-xs text-[#525866] max-w-2xl">{bundleModuleReg.module_access.notes}</p>
                )}
              </div>
            </div>
            <a
              href={bundleModuleReg.module_access.gdrive_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors shrink-0"
            >
              <span>Buka Modul Google Drive</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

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
                const isFlexibleBatch = r.batch?.schedule_mode === 'FLEXIBLE';
                const batchStartMs = r.batch?.exam_date
                  ? new Date(
                      isFlexibleBatch
                        ? `${r.batch.exam_date}T00:00:00+07:00`
                        : `${r.batch.exam_date}T${r.batch.start_time}+07:00`
                    ).getTime()
                  : 0;
                const isBeforeSchedule =
                  !isTestingBatch &&
                  r.attempt?.status !== 'IN_PROGRESS' &&
                  batchStartMs > 0 &&
                  nowMs < batchStartMs;
                return (
                <div key={r.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]/60 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-[#1E2030]">{r.batch?.name}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                        {statusMeta.label}
                      </span>
                      {(r.package_plan === 'MODUL_SERTIFIKAT' || r.payment?.package_plan === 'MODUL_SERTIFIKAT') && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                          Bundle Modul &amp; Sertifikat
                        </span>
                      )}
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
                      isBeforeSchedule ? (
                        <button
                          type="button"
                          disabled
                          title={`Ujian dimulai pada ${r.batch?.exam_date} pukul ${formatTimeShort(r.batch?.start_time)} WIB`}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed"
                        >
                          <Clock className="w-3.5 h-3.5" /> Belum Jadwalnya ({formatTimeShort(r.batch?.start_time)} WIB)
                        </button>
                      ) : (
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
                      )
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

