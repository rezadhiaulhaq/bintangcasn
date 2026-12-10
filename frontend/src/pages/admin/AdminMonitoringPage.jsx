import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatTimeShort } from '../../utils/formatters';
import { adminNav } from './adminShared';

function getBatchStatusBadge(status) {
  switch (status) {
    case 'ONGOING':
      return { label: 'Sedang Berjalan', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: true };
    case 'SCHEDULED':
      return { label: 'Terjadwal', cls: 'bg-blue-50 text-blue-700 border-blue-200', dot: false };
    case 'COMPLETED':
      return { label: 'Selesai', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: false };
    default:
      return { label: status || 'Draft', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: false };
  }
}

export default function AdminMonitoringPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBatch = searchParams.get('batch') || '';

  const [selectedBatchId, setSelectedBatchId] = useState(initialBatch);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    attempts: [],
    violations: [],
    batchesSummary: [],
    waitingParticipants: [],
    totalAttempts: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [liveAlert, setLiveAlert] = useState(null);
  const [pulsingAttemptIds, setPulsingAttemptIds] = useState({});

  useEffect(() => {
    const paramBatch = searchParams.get('batch') || '';
    if (paramBatch !== selectedBatchId) {
      setSelectedBatchId(paramBatch);
      setPage(1);
    }
  }, [searchParams, selectedBatchId]);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: selectedBatchId ? '60' : '20',
      });
      if (selectedBatchId) params.set('batch_id', selectedBatchId);
      if (statusFilter && statusFilter !== 'CHEATING' && statusFilter !== 'WAITING') {
        params.set('status', statusFilter);
      }
      const res = await api.get(`/admin/monitoring?${params.toString()}`);
      setData(
        res.data?.data || {
          attempts: [],
          violations: [],
          batchesSummary: [],
          waitingParticipants: [],
          totalAttempts: 0,
          totalPages: 1,
        }
      );
    } finally {
      setLoading(false);
    }
  }, [selectedBatchId, statusFilter, page]);

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = getSocket();
    const onViolation = (payload) => {
      if (payload?.attemptId) {
        setPulsingAttemptIds((prev) => ({ ...prev, [payload.attemptId]: Date.now() }));
        setTimeout(() => {
          setPulsingAttemptIds((prev) => {
            const copy = { ...prev };
            delete copy[payload.attemptId];
            return copy;
          });
        }, 12000);
      }
      setLiveAlert({
        fullName: payload?.fullName || 'Peserta',
        violationType: payload?.violation_type || 'PELANGGARAN',
        details: payload?.details || '',
        count: payload?.violation_count || 1,
        batchId: payload?.batchId || '',
        at: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });
      loadRef.current();
    };
    const onRefreshEvent = () => loadRef.current();

    socket.on('exam:violation', onViolation);
    socket.on('exam:participant_started', onRefreshEvent);
    socket.on('exam:submitted', onRefreshEvent);
    socket.on('exam:auto_submitted', onRefreshEvent);
    socket.on('batch:updated', onRefreshEvent);

    const periodic = setInterval(() => loadRef.current(), 20000);
    return () => {
      clearInterval(periodic);
      socket.off('exam:violation', onViolation);
      socket.off('exam:participant_started', onRefreshEvent);
      socket.off('exam:submitted', onRefreshEvent);
      socket.off('exam:auto_submitted', onRefreshEvent);
      socket.off('batch:updated', onRefreshEvent);
    };
  }, []);

  const openBatchDetail = (id) => {
    setSelectedBatchId(id);
    setStatusFilter('');
    setSearchText('');
    setPage(1);
    setSearchParams(id ? { batch: id } : {});
  };

  const batchesSummary = data.batchesSummary || [];
  const selectedBatch = batchesSummary.find((b) => b.id === selectedBatchId) || null;

  const overallMetrics = useMemo(() => {
    return batchesSummary.reduce(
      (acc, b) => {
        if (b.exam_status === 'ONGOING') acc.ongoingBatches += 1;
        acc.activeParticipants += Number(b.in_progress_count || 0);
        acc.cheatingParticipants += Number(b.cheating_count || 0);
        acc.totalViolations += Number(b.total_violations || 0);
        return acc;
      },
      { ongoingBatches: 0, activeParticipants: 0, cheatingParticipants: 0, totalViolations: 0 }
    );
  }, [batchesSummary]);

  const sortedAndFilteredAttempts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (data.attempts || [])
      .filter((a) => {
        if (statusFilter === 'CHEATING' && !a.is_cheating && Number(a.violation_count || 0) === 0) {
          return false;
        }
        if (statusFilter === 'WAITING') return false;
        if (!q) return true;
        return (
          String(a.user?.full_name || '').toLowerCase().includes(q) ||
          String(a.user?.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aCheat = a.is_cheating || Number(a.violation_count || 0) > 0 ? 1 : 0;
        const bCheat = b.is_cheating || Number(b.violation_count || 0) > 0 ? 1 : 0;
        if (aCheat !== bCheat) return bCheat - aCheat;
        if (a.status === 'IN_PROGRESS' && b.status !== 'IN_PROGRESS') return -1;
        if (b.status === 'IN_PROGRESS' && a.status !== 'IN_PROGRESS') return 1;
        return Number(b.violation_count || 0) - Number(a.violation_count || 0);
      });
  }, [data.attempts, statusFilter, searchText]);

  const filteredWaiting = useMemo(() => {
    if (statusFilter && statusFilter !== 'WAITING') return [];
    const q = searchText.trim().toLowerCase();
    return (data.waitingParticipants || []).filter((r) => {
      if (!q) return true;
      return (
        String(r.user?.full_name || '').toLowerCase().includes(q) ||
        String(r.user?.email || '').toLowerCase().includes(q) ||
        String(r.registration_code || '').toLowerCase().includes(q)
      );
    });
  }, [data.waitingParticipants, statusFilter, searchText]);

  const cheatingCountInView = (data.attempts || []).filter(
    (a) => a.is_cheating || Number(a.violation_count || 0) > 0
  ).length;

  return (
    <DashboardLayout title="Monitoring Peserta & Batch Realtime" navItems={adminNav}>
      <div className="space-y-5">
        {/* Live Alert Banner */}
        {liveAlert && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-600 text-white border-2 border-rose-300 flex flex-wrap items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-6 h-6 shrink-0 text-rose-100" aria-hidden="true" />
              <div className="text-xs sm:text-sm">
                <p className="font-extrabold">
                  PERINGATAN REALTIME ({liveAlert.at} WIB): {liveAlert.fullName} terdeteksi {liveAlert.violationType} (#{liveAlert.count})
                </p>
                {liveAlert.details && <p className="text-rose-100 text-xs">{liveAlert.details}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {liveAlert.batchId && liveAlert.batchId !== selectedBatchId && (
                <button
                  type="button"
                  onClick={() => openBatchDetail(liveAlert.batchId)}
                  className="px-3 py-1.5 rounded-lg bg-white text-rose-700 text-xs font-extrabold hover:bg-rose-50"
                >
                  Buka Batch Ini
                </button>
              )}
              <button
                type="button"
                onClick={() => setLiveAlert(null)}
                className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* Overview View: Active & Running Batches */}
        {!selectedBatchId ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Batch Sedang Berjalan</p>
                <p className="text-2xl font-extrabold font-telemetry text-emerald-600 mt-1">
                  {overallMetrics.ongoingBatches}
                </p>
              </div>
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Peserta Sedang Ujian</p>
                <p className="text-2xl font-extrabold font-telemetry text-blue-600 mt-1">
                  {overallMetrics.activeParticipants}
                </p>
              </div>
              <div
                className={`p-4 sm:p-5 rounded-2xl border ${
                  overallMetrics.cheatingParticipants > 0
                    ? 'bg-rose-50 border-rose-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <p className="text-xs font-semibold text-slate-600">Peserta Terindikasi Curang</p>
                <p
                  className={`text-2xl font-extrabold font-telemetry mt-1 ${
                    overallMetrics.cheatingParticipants > 0 ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {overallMetrics.cheatingParticipants}
                </p>
              </div>
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Total Pelanggaran Tercatat</p>
                <p className="text-2xl font-extrabold font-telemetry text-slate-900 mt-1">
                  {overallMetrics.totalViolations}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-base text-slate-900">Pantau Batch Berjalan & Jadwal Ujian</h2>
                  <p className="text-xs text-slate-500">
                    Klik <strong>Detail Peserta</strong> pada batch untuk melihat status tiap peserta secara realtime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => load()}
                  className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>

              {batchesSummary.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">Belum ada data batch ujian.</p>
              ) : (
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {batchesSummary.map((b) => {
                    const st = getBatchStatusBadge(b.exam_status);
                    const hasCheating = Number(b.cheating_count || 0) > 0;
                    return (
                      <div
                        key={b.id}
                        className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between gap-4 ${
                          hasCheating
                            ? 'bg-rose-50/70 border-2 border-rose-400'
                            : b.exam_status === 'ONGOING'
                              ? 'bg-emerald-50/30 border-emerald-300'
                              : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.cls}`}>
                              {st.dot && <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />}
                              <span>{st.label}</span>
                            </span>
                            {hasCheating && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-600 text-white">
                                <AlertTriangle className="w-3 h-3" />
                                <span>{b.cheating_count} Curang</span>
                              </span>
                            )}
                          </div>

                          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">{b.name}</h3>
                          <p className="text-xs text-slate-500 font-telemetry flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {b.exam_date} • {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} WIB
                            </span>
                          </p>

                          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                            <div className="p-2 rounded-xl bg-white border border-slate-200/80">
                              <p className="text-[10px] text-slate-500">Terdaftar</p>
                              <p className="font-extrabold text-slate-900 font-telemetry">{b.approved_count}</p>
                            </div>
                            <div className="p-2 rounded-xl bg-white border border-slate-200/80">
                              <p className="text-[10px] text-slate-500">Sedang Ujian</p>
                              <p className="font-extrabold text-blue-600 font-telemetry">
                                {b.in_progress_count}
                                {b.online_count > 0 && (
                                  <span className="text-[10px] text-emerald-600 font-normal"> ({b.online_count} on)</span>
                                )}
                              </p>
                            </div>
                            <div
                              className={`p-2 rounded-xl border ${
                                hasCheating ? 'bg-rose-100 border-rose-300' : 'bg-white border-slate-200/80'
                              }`}
                            >
                              <p className="text-[10px] text-slate-500">Pelanggaran</p>
                              <p
                                className={`font-extrabold font-telemetry ${
                                  hasCheating ? 'text-rose-700' : 'text-slate-700'
                                }`}
                              >
                                {b.total_violations}
                              </p>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openBatchDetail(b.id)}
                          className={`w-full min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            hasCheating
                              ? 'bg-rose-600 hover:bg-rose-700 text-white'
                              : 'bg-[#1E2030] hover:bg-slate-800 text-white'
                          }`}
                        >
                          <Eye className="w-4 h-4" />
                          <span>Detail Peserta</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          /* Detail Batch View: Participant Cards (turns RED on cheating) */
          <>
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openBatchDetail('')}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Semua Batch</span>
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-extrabold text-base sm:text-lg text-slate-900">
                        {selectedBatch?.name || 'Detail Peserta Batch'}
                      </h2>
                      {selectedBatch && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            getBatchStatusBadge(selectedBatch.exam_status).cls
                          }`}
                        >
                          {getBatchStatusBadge(selectedBatch.exam_status).label}
                        </span>
                      )}
                    </div>
                    {selectedBatch && (
                      <p className="text-xs text-slate-500 font-telemetry">
                        {selectedBatch.exam_date} • {formatTimeShort(selectedBatch.start_time)}–
                        {formatTimeShort(selectedBatch.end_time)} WIB • Terdaftar: {selectedBatch.approved_count} peserta
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <label htmlFor="monitor-search" className="sr-only">
                      Cari peserta
                    </label>
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="monitor-search"
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Cari nama / email peserta..."
                      className="min-h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 text-xs w-52 focus:border-blue-600 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => load()}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Sinkronkan</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                {[
                  { key: '', label: `Semua Sesi (${data.totalAttempts || 0})` },
                  { key: 'CHEATING', label: `Curang / Pelanggaran (${cheatingCountInView})`, danger: cheatingCountInView > 0 },
                  { key: 'IN_PROGRESS', label: 'Sedang Ujian' },
                  { key: 'WAITING', label: `Belum Mulai (${(data.waitingParticipants || []).length})` },
                  { key: 'SUBMITTED', label: 'Selesai (Normal)' },
                  { key: 'FLAGGED', label: 'Ditandai (Flagged)' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold border transition-colors ${
                      statusFilter === tab.key
                        ? tab.danger
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-[#2563EB] text-white border-[#2563EB]'
                        : tab.danger
                          ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Participant Cards Grid */}
            <div className="space-y-4">
              {sortedAndFilteredAttempts.length === 0 && filteredWaiting.length === 0 ? (
                <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
                  Belum ada peserta pada filter ini.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {sortedAndFilteredAttempts.map((a) => {
                    const isCheat = a.is_cheating || Number(a.violation_count || 0) > 0;
                    const isPulsing = Boolean(pulsingAttemptIds[a.id]);
                    const pct = Math.min(
                      100,
                      Math.round(((a.answered_count || 0) / (a.total_questions || 110)) * 100)
                    );

                    return (
                      <div
                        key={a.id}
                        className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between gap-3 ${
                          isCheat
                            ? `bg-rose-50 border-2 border-rose-500 shadow-[0_12px_28px_-12px_rgba(225,29,72,0.4)] ${
                                isPulsing ? 'ring-4 ring-rose-300' : ''
                              }`
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isCheat ? (
                                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Users className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                                )}
                                <h3
                                  className={`font-extrabold text-sm truncate ${
                                    isCheat ? 'text-rose-950' : 'text-slate-900'
                                  }`}
                                >
                                  {a.user?.full_name}
                                </h3>
                                {a.is_dummy && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    DUMMY
                                  </span>
                                )}
                              </div>
                              <p className={`text-[11px] truncate ${isCheat ? 'text-rose-800' : 'text-slate-500'}`}>
                                {a.user?.email}
                              </p>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              {isCheat ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-600 text-white">
                                  CURANG · {a.violation_count}x
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Aman</span>
                                </span>
                              )}
                              <div className="flex items-center gap-1">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    a.connection_status === 'ONLINE'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {a.connection_status || 'OFFLINE'}
                                </span>
                                <Badge
                                  variant={
                                    a.status === 'IN_PROGRESS' ? 'blue' : a.status === 'FLAGGED' ? 'red' : 'green'
                                  }
                                >
                                  {a.status}
                                </Badge>
                              </div>
                            </div>
                          </div>

                          {/* Progress Soal */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={isCheat ? 'text-rose-900 font-semibold' : 'text-slate-600'}>
                                Progres: <strong className="font-telemetry">{a.answered_count ?? 0}/{a.total_questions ?? 110}</strong> ({pct}%)
                              </span>
                              {a.result && (
                                <span className="font-bold font-telemetry text-blue-700">
                                  Skor: {a.result.total_score}
                                </span>
                              )}
                            </div>
                            <div className={`w-full h-2 rounded-full overflow-hidden ${isCheat ? 'bg-rose-200' : 'bg-slate-100'}`}>
                              <div
                                className={`h-full transition-all ${isCheat ? 'bg-rose-600' : 'bg-blue-600'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Violation details inside RED card */}
                          {isCheat && a.recent_violations?.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-white/90 border border-rose-300 text-[11px] space-y-1">
                              <p className="font-extrabold text-rose-800">Pelanggaran Terakhir:</p>
                              {a.recent_violations.map((rv) => (
                                <div key={rv.id} className="text-rose-900 leading-snug">
                                  <span className="font-bold">[{rv.violation_type}]</span>{' '}
                                  <span>{rv.details || 'Pelanggaran terdeteksi'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-black/5">
                          {a.is_dummy ? (
                            <span className="text-[11px] font-medium text-slate-400">
                              Peserta dummy (seeding otomatis)
                            </span>
                          ) : (
                            <>
                              {a.status === 'IN_PROGRESS' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api.post(`/admin/attempts/${a.id}/extend-time`, { extra_minutes: 10 });
                                      load();
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-blue-700 border border-blue-200 text-xs font-semibold hover:bg-blue-50"
                                  >
                                    <Clock className="w-3 h-3" /> +10 Menit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!window.confirm(`Force submit ujian ${a.user?.full_name}?`)) return;
                                      await api.post(`/admin/attempts/${a.id}/force-submit`);
                                      load();
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                                  >
                                    Force Submit
                                  </button>
                                </>
                              )}
                              {a.status === 'FLAGGED' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.post(`/admin/attempts/${a.id}/review`, { decision: 'APPROVE_TO_RANKING' });
                                    load();
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                  Sahkan ke Ranking
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`Reset total sesi ujian ${a.user?.full_name}? Jawaban & hasil sebelumnya akan dihapus.`)) return;
                                  await api.post(`/admin/attempts/${a.id}/reset`);
                                  load();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
                              >
                                <RefreshCw className="w-3 h-3" /> Reset Sesi
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Waiting (APPROVED but haven't started attempt yet) */}
                  {filteredWaiting.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl p-4 sm:p-5 border border-dashed border-slate-300 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-slate-800 truncate">{r.user?.full_name}</h3>
                          <p className="text-[11px] text-slate-500 truncate">{r.user?.email}</p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700 shrink-0">
                          Belum Mulai
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-telemetry">No. Peserta: {r.registration_code}</p>
                    </div>
                  ))}
                </div>
              )}

              {data.totalPages > 1 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-3">
                  <Pagination
                    page={page}
                    totalPages={data.totalPages || 1}
                    total={data.totalAttempts || 0}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </div>

            {/* Live Violation Log Table for this Batch */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-rose-600" />
                  <span>Log Pelanggaran Anti-Cheating Batch Ini ({(data.violations || []).length})</span>
                </h3>
              </div>
              {(data.violations || []).length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada catatan pelanggaran pada batch ini.</p>
              ) : (
                <div className="grid md:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto">
                  {data.violations.map((v) => (
                    <div key={v.id} className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                      <div className="flex justify-between font-bold text-rose-800 gap-2">
                        <span>{v.user?.full_name} · {v.violation_type}</span>
                        <span>#{v.violation_number} ({v.system_action})</span>
                      </div>
                      <p className="text-rose-900">{v.details}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
