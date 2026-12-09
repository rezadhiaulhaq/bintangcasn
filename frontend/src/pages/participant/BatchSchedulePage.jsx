import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, Clock, Tag, Users, Loader2, X, CheckCircle2, Play, CreditCard, BellRing, FileText } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Pagination from '../../components/Pagination';
import CustomSelect from '../../components/CustomSelect';
import CustomDatePicker from '../../components/CustomDatePicker';
import ExamEntryModal from '../../components/ExamEntryModal';
import QrisPaymentModal from '../../components/QrisPaymentModal';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatTimeShort, computeBatchWindowMs } from '../../utils/formatters';
import { getStoredReferralCode, normalizeReferralCode, setStoredReferralCode } from '../../utils/referral';
import { participantNav } from './participantNav';

function getSeatBadge(remaining) {
  if (remaining === 0) {
    return {
      text: '0 kursi · Penuh',
      badgeClass: 'bg-slate-200 text-slate-500 border border-slate-300',
    };
  }
  if (remaining <= 19) {
    return {
      text: `Sisa ${remaining} kursi`,
      badgeClass: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]',
    };
  }
  if (remaining <= 50) {
    return {
      text: `Sisa ${remaining} kursi`,
      badgeClass: 'bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]',
    };
  }
  return {
    text: `Sisa ${remaining} kursi`,
    badgeClass: 'bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0]',
  };
}

export default function BatchSchedulePage() {
  const { refreshParticipantAccess } = useAuth();
  const [batches, setBatches] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [viewFilter, setViewFilter] = useState('UPCOMING'); // 'UPCOMING' | 'MY_ALL' | 'UNFINISHED' | 'COMPLETED'
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [page, setPage] = useState(1);
  const [regModal, setRegModal] = useState(null);
  const [qrisInfo, setQrisInfo] = useState({});
  const [qrisModal, setQrisModal] = useState(null);
  const [entryReg, setEntryReg] = useState(null);
  const [submittingReg, setSubmittingReg] = useState(false);
  const perPage = 10;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchData = async () => {
    setLoading(true);
    try {
      const q = selectedDate ? `?date=${selectedDate}` : '';
      const [bRes, rRes, qRes] = await Promise.all([
        api.get(`/batches${q}`),
        api.get('/my-registrations').catch(() => ({ data: { data: [] } })),
        api.get('/payments/qris-info').catch(() => ({ data: { data: {} } })),
      ]);
      const list = bRes.data.data || [];
      setBatches(list);
      setMyRegs(rRes.data.data || []);
      setQrisInfo(qRes.data?.data || {});
      const targetId = searchParams.get('batch');
      if (targetId) {
        const target = list.find((b) => b.id === targetId && b.registration_status === 'OPEN');
        if (target) openRegModal(target);
        setSearchParams({}, { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const socket = getSocket();
    const onUpdate = (payload) => {
      if (!payload?.batchId) return;
      setBatches((prev) =>
        prev.map((b) => (b.id === payload.batchId ? { ...b, ...payload } : b))
      );
      setMyRegs((prev) =>
        prev.map((r) => (r.batch_id === payload.batchId && r.batch ? { ...r, batch: { ...r.batch, ...payload } } : r))
      );
    };
    const onBatchCreated = () => {
      fetchData();
    };
    const onPaymentStatusChanged = () => {
      api.get('/my-registrations')
        .then((rRes) => setMyRegs(rRes.data.data || []))
        .catch(() => {});
    };
    socket.on('batch:updated', onUpdate);
    socket.on('batch:created', onBatchCreated);
    socket.on('payment:status_changed', onPaymentStatusChanged);
    return () => {
      socket.off('batch:updated', onUpdate);
      socket.off('batch:created', onBatchCreated);
      socket.off('payment:status_changed', onPaymentStatusChanged);
    };
  }, [selectedDate]);

  const openRegModal = (batch) => {
    setRegModal({
      batch,
      formation_track: 'UMUM',
      package_plan: 'REGULER',
      voucher_code: '',
      referral_code: getStoredReferralCode() || '',
      voucherPreview: null,
      voucherErr: '',
    });
  };

  const handleCheckVoucher = async () => {
    if (!regModal || !regModal.voucher_code.trim()) return;
    setRegModal((m) => ({ ...m, voucherErr: '', voucherPreview: null }));
    try {
      const res = await api.post(`/batches/${regModal.batch.id}/validate-voucher`, {
        code: regModal.voucher_code.trim(),
        package_plan: regModal.package_plan,
      });
      setRegModal((m) => ({ ...m, voucherPreview: res.data.data }));
    } catch (err) {
      setRegModal((m) => ({
        ...m,
        voucherErr: err.response?.data?.message || 'Kode voucher tidak valid.',
      }));
    }
  };

  const handleConfirmRegister = async (e) => {
    e.preventDefault();
    if (!regModal) return;
    setSubmittingReg(true);
    setMsg(null);
    const bookedBatch = regModal.batch;
    const alreadyHasApproved = myRegs.some((r) => r.status === 'APPROVED');
    try {
      const res = await api.post(`/batches/${bookedBatch.id}/register`, {
        formation_track: regModal.formation_track,
        package_plan: regModal.package_plan || 'REGULER',
        voucher_code: regModal.voucher_code.trim() || null,
        referral_code: normalizeReferralCode(regModal.referral_code) || null,
      });
      const result = res.data?.data || {};
      setRegModal(null);
      await fetchData();

      if (!result.autoApproved && result.payment) {
        if (alreadyHasApproved) {
          await refreshParticipantAccess();
        }
        setQrisModal({
          payment: { ...result.payment, batch: result.batch || bookedBatch },
          banner:
            'Reservasi batch berhasil dibuat! Silakan scan QRIS sesuai nominal persis (termasuk 3 digit kode unik), lalu unggah bukti transfer.',
          syncAccessOnClose: !alreadyHasApproved,
        });
      } else {
        await refreshParticipantAccess();
        setMsg({ type: 'success', text: res.data.message });
      }
    } catch (err) {
      const suggested = err.response?.data?.suggestedBatch;
      const errText = err.response?.data?.message || 'Gagal mendaftar batch.';
      const isInfo =
        err.response?.status === 409 ||
        /menunggu verifikasi|menunggu pembayaran|sudah terdaftar/i.test(errText);
      setRegModal(null);
      setMsg({
        type: isInfo ? 'info' : 'error',
        text: errText,
        suggested,
      });
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleExamNavigate = (data) => {
    const attemptId = data.attempt.id;
    setEntryReg(null);
    if (data.alreadyFinished) {
      navigate(`/exam/result/${attemptId}`);
    } else {
      navigate(`/exam/${attemptId}`, {
        state: { examToken: data.attempt.exam_token },
      });
    }
  };

  const handleStartExam = async (reg) => {
    if (reg?.attempt?.status === 'IN_PROGRESS') {
      try {
        const res = await api.post(`/exams/start/${reg.id}`);
        handleExamNavigate(res.data.data);
        return;
      } catch (err) {
        if (err.response?.data?.code !== 'EXAM_CREDENTIALS_REQUIRED') {
          setMsg({
            type: 'error',
            text: err.response?.data?.message || 'Ujian belum dapat dimulai saat ini.',
          });
          return;
        }
      }
    }
    setEntryReg(reg);
  };

  const nowDate = new Date();
  const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const twoMonthsDate = new Date(nowDate.getFullYear(), nowDate.getMonth() + 2, nowDate.getDate());
  const maxUpcomingStr = `${twoMonthsDate.getFullYear()}-${String(twoMonthsDate.getMonth() + 1).padStart(2, '0')}-${String(twoMonthsDate.getDate()).padStart(2, '0')}`;
  const pickerMinDate = viewFilter === 'UPCOMING' ? todayStr : '';
  const pickerMaxDate = viewFilter === 'UPCOMING' ? maxUpcomingStr : todayStr;

  const regByBatchId = new Map();
  myRegs.forEach((r) => {
    if (r.batch_id && ['APPROVED', 'RESERVED', 'WAITING_VERIFICATION'].includes(r.status)) {
      const prev = regByBatchId.get(r.batch_id);
      if (!prev || r.status === 'APPROVED') {
        regByBatchId.set(r.batch_id, r);
      }
    }
  });

  const isRegAfterSchedule = (reg, batchObj = reg?.batch) => {
    if (!reg || reg.attempt?.status === 'IN_PROGRESS' || !batchObj) return false;
    if (batchObj.schedule_mode === 'FLEXIBLE') return false;
    if (['COMPLETED', 'CANCELLED'].includes(batchObj.exam_status)) return true;
    const { endMs } = computeBatchWindowMs(batchObj);
    return endMs > 0 && Date.now() > endMs;
  };

  const upcomingMyRegs = myRegs
    .filter(
      (r) =>
        ['APPROVED', 'RESERVED', 'WAITING_VERIFICATION'].includes(r.status) &&
        !r.attempt?.result &&
        !isRegAfterSchedule(r) &&
        (!r.batch?.exam_date || r.batch.exam_date >= todayStr)
    )
    .sort((a, b) => {
      const da = `${a.batch?.exam_date || ''} ${a.batch?.start_time || ''}`;
      const db = `${b.batch?.exam_date || ''} ${b.batch?.start_time || ''}`;
      return da.localeCompare(db);
    });
  const nextMyReg = upcomingMyRegs[0] || null;

  const batchDates = batches
    .filter((b) => ['OPEN', 'FULL'].includes(b.registration_status) && (!b.exam_date || b.exam_date >= todayStr))
    .map((b) => b.exam_date)
    .filter(Boolean);

  const isBatchStartPassed = (b) => {
    if (!b || b.schedule_mode === 'FLEXIBLE') return false;
    const isTesting = String(b.name || '').toLowerCase().includes('testing');
    if (isTesting || !b.exam_date || !b.start_time) return false;
    const startMs = new Date(`${b.exam_date}T${b.start_time}+07:00`).getTime();
    return startMs > 0 && Date.now() >= startMs;
  };

  const filteredBatches = batches.filter((b) => {
    const myReg = regByBatchId.get(b.id);
    const isUserFinished = Boolean(myReg?.attempt?.result);
    const isUserUnfinished = Boolean(myReg && !isUserFinished);

    if (viewFilter === 'MY_ALL') return isUserFinished || isUserUnfinished;
    if (viewFilter === 'UNFINISHED') return isUserUnfinished;
    if (viewFilter === 'COMPLETED') return isUserFinished;
    if (selectedDate) {
      return (['OPEN', 'FULL'].includes(b.registration_status) && !isBatchStartPassed(b)) || isUserFinished || isUserUnfinished;
    }
    return (!b.exam_date || b.exam_date >= todayStr) && ['OPEN', 'FULL'].includes(b.registration_status) && (!isBatchStartPassed(b) || isUserUnfinished);
  });

  const isRegBeforeSchedule = (reg, batchObj = reg?.batch) => {
    if (!reg || reg.attempt?.status === 'IN_PROGRESS' || !batchObj?.exam_date) return false;
    const isTesting =
      batchObj.schedule_mode === 'FLEXIBLE' &&
      String(batchObj.name || '').toLowerCase().includes('testing');
    if (isTesting) return false;
    const isFlex = batchObj.schedule_mode === 'FLEXIBLE';
    const startMs = new Date(
      isFlex ? `${batchObj.exam_date}T00:00:00+07:00` : `${batchObj.exam_date}T${batchObj.start_time}+07:00`
    ).getTime();
    return startMs > 0 && Date.now() < startMs;
  };

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / perPage));
  const pagedBatches = filteredBatches.slice((page - 1) * perPage, page * perPage);

  return (
    <DashboardLayout title="Jadwal Batch Tryout" navItems={participantNav}>
      <div className="space-y-4 sm:space-y-5">
        {/* Upcoming Tryout Reminder Banner (Solid Blue, No Gradient) */}
        {nextMyReg && (
          <div className="rounded-3xl bg-[#2563EB] text-white p-4 sm:p-6 shadow-[0_14px_32px_-14px_rgba(37,99,235,0.40)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#1D4ED8] flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#DBEAFE]">
                    Pengingat Jadwal Tryout Anda
                  </span>
                  {upcomingMyRegs.length > 1 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1E40AF] text-white text-[10px] font-bold">
                      +{upcomingMyRegs.length - 1} lainnya
                    </span>
                  )}
                </div>
                <p className="text-base sm:text-lg font-extrabold leading-snug">
                  {nextMyReg.batch?.name || 'Batch Tryout Terdaftar'}
                </p>
                <p className="text-xs text-[#EFF6FF] font-telemetry">
                  {nextMyReg.batch?.exam_date} · {formatTimeShort(nextMyReg.batch?.start_time)}–{formatTimeShort(nextMyReg.batch?.end_time)} WIB
                  <span className="hidden sm:inline">
                    {nextMyReg.status === 'WAITING_VERIFICATION'
                      ? ' · Menunggu Verifikasi Pembayaran'
                      : nextMyReg.status === 'RESERVED'
                        ? ' · Menunggu Pembayaran'
                        : ' · Siap Ujian'}
                  </span>
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {nextMyReg.status === 'APPROVED' ? (
                isRegBeforeSchedule(nextMyReg) ? (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-white/25 text-white/90 text-xs font-bold cursor-not-allowed"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mulai {formatTimeShort(nextMyReg.batch?.start_time)} WIB</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartExam(nextMyReg)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#1D4ED8] text-xs font-bold hover:bg-[#EFF6FF] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mulai Ujian</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (nextMyReg.payment) {
                      setQrisModal({
                        payment: { ...nextMyReg.payment, batch: nextMyReg.batch },
                        banner: '',
                        syncAccessOnClose: false,
                      });
                    } else {
                      navigate('/dashboard/payments');
                    }
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#1D4ED8] text-xs font-bold hover:bg-[#EFF6FF] transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{nextMyReg.status === 'WAITING_VERIFICATION' ? 'Lihat Pembayaran' : 'Bayar QRIS'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Filter & Info Toolbar */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-[0_14px_34px_-16px_rgba(30,64,175,0.08)] space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-extrabold text-[#1E2030]">Daftar Jadwal Simulasi CAT SKD</p>
              <p className="text-xs text-[#525866]">
                Kuota maks <strong className="text-[#1E2030]">100 peserta</strong>/batch. Pilih jadwal tersedia atau cek riwayat Anda.
              </p>
            </div>

            <CustomDatePicker
              value={selectedDate}
              onChange={(val) => {
                setSelectedDate(val);
                setPage(1);
              }}
              highlightedDates={batchDates}
              minDate={pickerMinDate}
              maxDate={pickerMaxDate}
              placeholder="Pilih Tanggal"
            />
          </div>

          <div
            className="grid grid-cols-2 sm:inline-flex gap-1.5 sm:gap-1 p-1.5 sm:p-1 rounded-2xl sm:rounded-full bg-[#F4F8FF] border border-slate-200/80"
            role="tablist"
            aria-label="Filter jadwal batch"
          >
            {[
              { key: 'UPCOMING', label: 'Jadwal Tersedia' },
              { key: 'MY_ALL', label: 'Semua Jadwal Saya' },
              { key: 'UNFINISHED', label: 'Belum Dimulai' },
              { key: 'COMPLETED', label: 'Sudah Selesai' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={viewFilter === tab.key}
                onClick={() => {
                  const nextMin = tab.key === 'UPCOMING' ? todayStr : '';
                  const nextMax = tab.key === 'UPCOMING' ? maxUpcomingStr : todayStr;
                  if (selectedDate && ((nextMin && selectedDate < nextMin) || (nextMax && selectedDate > nextMax))) {
                    setSelectedDate('');
                  }
                  setViewFilter(tab.key);
                  setPage(1);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl sm:rounded-full text-xs font-bold transition-colors text-center ${
                  viewFilter === tab.key
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#525866] hover:text-[#1E2030]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {msg && (
          <div
            role="alert"
            className={`fixed top-20 right-4 z-50 max-w-md w-[calc(100%-2rem)] p-4 rounded-2xl border shadow-xl flex items-start justify-between gap-3 text-sm ${
              msg.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : msg.type === 'info'
                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            <div className="space-y-1">
              <p className="font-semibold">{msg.text}</p>
              {msg.suggested && (
                <p className="mt-1 text-xs font-bold">
                  Saran batch tersedia berikutnya: {msg.suggested.name} ({msg.suggested.exam_date}, {formatTimeShort(msg.suggested.start_time)})
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMsg(null)}
              aria-label="Tutup notifikasi"
              className="shrink-0 w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-black/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 divide-y divide-slate-100">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="p-5 animate-pulse flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-44 bg-slate-200 rounded" />
                  <div className="h-3 w-64 bg-slate-100 rounded" />
                </div>
                <div className="h-10 w-32 bg-slate-200 rounded-full" />
              </div>
            ))}
          </div>
        ) : filteredBatches.length === 0 ? (
          <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-2">
            <p className="text-base font-bold text-[#1E2030]">
              {viewFilter === 'MY_ALL'
                ? 'Anda belum memiliki jadwal tryout terdaftar'
                : viewFilter === 'UNFINISHED'
                  ? 'Tidak ada jadwal terdaftar yang belum dimulai'
                  : viewFilter === 'COMPLETED'
                    ? 'Belum ada jadwal tryout yang sudah selesai Anda tempuh'
                    : 'Tidak ada jadwal batch pada filter ini'}
            </p>
            <p className="text-xs sm:text-sm text-[#525866]">
              Pilih tab <strong>Jadwal Tersedia</strong> untuk melihat batch tryout yang masih dibuka.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_14px_34px_-16px_rgba(30,64,175,0.08)] overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {pagedBatches.map((b) => {
                const maxP = Number(b.max_participants || 100);
                const regP = Number(b.registered_count || 0);
                const remaining = Math.max(0, maxP - regP);
                const myReg = regByBatchId.get(b.id);
                const isTestingBypass =
                  b.schedule_mode === 'FLEXIBLE' &&
                  String(b.name || '').toLowerCase().includes('testing') &&
                  (!b.exam_date || b.exam_date >= todayStr);
                const isFinished = Boolean(myReg?.attempt?.result) && !isTestingBypass;
                const isApproved = myReg?.status === 'APPROVED' && !isFinished;
                const isWaitingVerify = myReg?.status === 'WAITING_VERIFICATION';
                const isPendingPay = myReg?.status === 'RESERVED';
                const isClosed = b.registration_status === 'CLOSED' || b.exam_status === 'COMPLETED';
                const isFull = remaining === 0 || b.registration_status === 'FULL';
                const isPassedStart = isBatchStartPassed(b);
                const isUnavailable = !myReg && (isFull || isClosed || isPassedStart);
                const isFree = Boolean(b.is_free || b.period?.is_free);
                const batchPrice = isFree ? 0 : (b.price ?? b.period?.price ?? 25000);
                const seatInfo = getSeatBadge(remaining);

                const statusPill = isFinished ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] shrink-0">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>Selesai</span>
                  </span>
                ) : isApproved ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] shrink-0">
                    Siap Ujian
                  </span>
                ) : isPendingPay ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047] shrink-0">
                    Menunggu Bayar
                  </span>
                ) : (
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold font-telemetry shrink-0 ${isClosed ? 'bg-slate-200 text-slate-500 border border-slate-300' : seatInfo.badgeClass}`}>
                    {isClosed ? 'Ditutup' : seatInfo.text}
                  </span>
                );

                return (
                  <li
                    key={b.id}
                    className={`p-4 sm:px-6 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-colors ${
                      isUnavailable ? 'bg-slate-50/90 text-slate-400' : 'hover:bg-[#F8FAFF]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className={`font-extrabold text-sm sm:text-base truncate ${isUnavailable ? 'text-slate-500' : 'text-[#1E2030]'}`}>
                            {b.name}
                          </h3>
                          <p className={`text-xs truncate mt-0.5 ${isUnavailable ? 'text-slate-400' : 'text-[#525866]'}`}>
                            {b.period?.name || 'Tryout SKD CPNS'}
                          </p>
                        </div>
                        <div className="md:hidden">{statusPill}</div>
                      </div>

                      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${isUnavailable ? 'text-slate-400' : 'text-[#525866]'}`}>
                        <span className="inline-flex items-center gap-1.5 font-telemetry">
                          <Calendar className={`w-3.5 h-3.5 ${isUnavailable ? 'text-slate-400' : 'text-[#2563EB]'}`} aria-hidden="true" />
                          <span>{b.exam_date}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-telemetry">
                          <Clock className={`w-3.5 h-3.5 ${isUnavailable ? 'text-slate-400' : 'text-[#2563EB]'}`} aria-hidden="true" />
                          <span>{formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} WIB</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-telemetry">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{regP}/{maxP}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 pt-2.5 md:pt-0 border-t border-slate-100 md:border-t-0">
                      <div className="hidden md:block">{statusPill}</div>

                      {isFinished ? (
                        <div className="flex items-center justify-between w-full md:w-auto gap-3">
                          <span className="text-sm font-extrabold font-telemetry text-[#1E2030]">
                            Skor {myReg.attempt.result.total_score}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(`/exam/result/${myReg.attempt.id}`)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Nilai & Pembahasan</span>
                          </button>
                        </div>
                      ) : isApproved ? (
                        isRegBeforeSchedule(myReg, b) ? (
                          <button
                            type="button"
                            disabled
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Belum Jadwalnya ({formatTimeShort(b.start_time)} WIB)</span>
                          </button>
                        ) : isRegAfterSchedule(myReg, b) ? (
                          <button
                            type="button"
                            disabled
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Jadwal Ujian Berakhir</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStartExam(myReg)}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mulai Ujian</span>
                          </button>
                        )
                      ) : isWaitingVerify ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (myReg?.payment) {
                              setQrisModal({
                                payment: { ...myReg.payment, batch: myReg.batch || b },
                                banner: '',
                                syncAccessOnClose: false,
                              });
                            } else {
                              navigate('/dashboard/payments');
                            }
                          }}
                          className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-200 transition-colors"
                        >
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Menunggu Verifikasi</span>
                        </button>
                      ) : isPendingPay ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (myReg?.payment) {
                              setQrisModal({
                                payment: { ...myReg.payment, batch: myReg.batch || b },
                                banner: '',
                                syncAccessOnClose: false,
                              });
                            } else {
                              navigate('/dashboard/payments');
                            }
                          }}
                          className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bayar QRIS</span>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between w-full md:w-auto gap-3">
                          <span className={`text-sm font-extrabold font-telemetry ${isUnavailable ? 'text-slate-400' : 'text-[#1E2030]'}`}>
                            {isFree ? 'GRATIS' : formatRupiah(batchPrice)}
                          </span>
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => openRegModal(b)}
                            className={`min-h-[42px] px-5 rounded-full text-xs font-bold transition-colors ${
                              isUnavailable
                                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                            }`}
                          >
                            {isClosed ? 'Sesi Berakhir' : isPassedStart ? 'Jadwal Lewat' : isFull ? 'Kuota Penuh' : 'Daftar Batch'}
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-slate-100">
              <Pagination page={page} totalPages={totalPages} total={filteredBatches.length} onPageChange={setPage} />
            </div>
          </div>
        )}

        {regModal && (
          <div className="fixed inset-0 bg-[#1E2030]/60 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
            <form onSubmit={handleConfirmRegister} className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full space-y-5 shadow-[0_24px_60px_-18px_rgba(30,64,175,0.35)] border border-slate-200">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">Konfirmasi Booking</p>
                  <h3 className="font-extrabold text-lg text-[#1E2030] mt-0.5">Daftar Batch Tryout</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRegModal(null)}
                  aria-label="Tutup modal"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] text-xs space-y-1">
                <p className="font-extrabold text-[#1E2030] text-sm">{regModal.batch.name}</p>
                <p className="text-[#525866] font-telemetry">
                  {regModal.batch.exam_date} · {formatTimeShort(regModal.batch.start_time)}–{formatTimeShort(regModal.batch.end_time)} WIB
                </p>
              </div>

              {!(regModal.batch.is_free || regModal.batch.period?.is_free) && (
                <div>
                  <span className="block text-xs font-bold text-[#1E2030] mb-1.5">Pilihan Paket Tryout</span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F4F8FF] border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setRegModal((m) => ({ ...m, package_plan: 'REGULER', voucherPreview: null, voucherErr: '' }))}
                      className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                        regModal.package_plan !== 'MODUL_SERTIFIKAT'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      Reguler ({formatRupiah(regModal.batch.price ?? regModal.batch.period?.price ?? 25000)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegModal((m) => ({ ...m, package_plan: 'MODUL_SERTIFIKAT', voucherPreview: null, voucherErr: '' }))}
                      className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                        regModal.package_plan === 'MODUL_SERTIFIKAT'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      Plus Modul ({formatRupiah(30000)})
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="modal-formation-track" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                  Jalur Formasi Passing Grade
                </label>
                <CustomSelect
                  id="modal-formation-track"
                  ariaLabel="Pilih Jalur Formasi Passing Grade"
                  value={regModal.formation_track}
                  onChange={(val) => setRegModal((m) => ({ ...m, formation_track: val }))}
                  options={[
                    { value: 'UMUM', label: 'Umum' },
                    { value: 'CUMLAUDE', label: 'Cumlaude' },
                    { value: 'DISABILITAS_PAPUA', label: 'Disabilitas / Putra-Putri Papua' },
                  ]}
                />
              </div>

              {!(regModal.batch.is_free || regModal.batch.period?.is_free) && (
                <div className="space-y-2">
                  <label htmlFor="modal-voucher-input" className="block text-xs font-bold text-[#1E2030]">
                    Kode Voucher / Promo (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="modal-voucher-input"
                        type="text"
                        value={regModal.voucher_code}
                        onChange={(e) => setRegModal((m) => ({ ...m, voucher_code: e.target.value.toUpperCase(), voucherErr: '', voucherPreview: null }))}
                        placeholder="Kode voucher"
                        className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 text-sm uppercase font-telemetry focus:border-[#2563EB] outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCheckVoucher}
                      className="min-h-[44px] px-4 rounded-xl bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800"
                    >
                      Cek
                    </button>
                  </div>
                  {regModal.voucherErr && <p className="text-xs text-[#B91C1C] font-medium">{regModal.voucherErr}</p>}
                  {regModal.voucherPreview && (
                    <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#15803D] space-y-0.5">
                      <p className="font-bold">Voucher {regModal.voucherPreview.code} valid!</p>
                      <p className="font-telemetry">Diskon: -{formatRupiah(regModal.voucherPreview.discount_amount)} → Nominal dasar: <strong>{formatRupiah(regModal.voucherPreview.final_amount)}</strong></p>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="modal-referral-input" className="block text-xs font-bold text-[#1E2030]">
                  Kode Referal (Opsional)
                </label>
                <input
                  id="modal-referral-input"
                  type="text"
                  value={regModal.referral_code || ''}
                  onChange={(e) => {
                    const clean = normalizeReferralCode(e.target.value);
                    setRegModal((m) => ({ ...m, referral_code: clean }));
                    setStoredReferralCode(clean);
                  }}
                  placeholder="Masukkan kode referal jika ada"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm uppercase font-telemetry text-[#1E2030] focus:border-[#2563EB] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRegModal(null)}
                  className="min-h-[44px] px-5 rounded-full border border-slate-200 text-[#1E2030] text-xs sm:text-sm font-bold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReg}
                  className="min-h-[44px] px-6 rounded-full bg-[#2563EB] text-white text-xs sm:text-sm font-bold hover:bg-[#1D4ED8] disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
                >
                  {submittingReg && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{submittingReg ? 'Memproses...' : 'Konfirmasi Daftar'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
        {entryReg && (
          <ExamEntryModal
            reg={entryReg}
            onClose={() => setEntryReg(null)}
            onSuccess={handleExamNavigate}
          />
        )}
        {qrisModal?.payment && (
          <QrisPaymentModal
            payment={qrisModal.payment}
            qrisInfo={qrisInfo}
            bannerText={qrisModal.banner}
            onClose={async () => {
              const shouldSync = qrisModal.syncAccessOnClose;
              setQrisModal(null);
              if (shouldSync) {
                await refreshParticipantAccess();
              }
            }}
            onUpdated={async (action, _updatedPayment, message) => {
              await fetchData();
              await refreshParticipantAccess();
              if (action === 'cancelled') {
                setMsg({ type: 'success', text: message || 'Reservasi berhasil dibatalkan.' });
              }
            }}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
