import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export default function BatchSchedulePage() {
  const [batches, setBatches] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [page, setPage] = useState(1);
  const [regModal, setRegModal] = useState(null);
  const [submittingReg, setSubmittingReg] = useState(false);
  const perPage = 9;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchBatches = async () => {
    setLoading(true);
    try {
      const q = selectedDate ? `?date=${selectedDate}` : '';
      const res = await api.get(`/batches${q}`);
      const list = res.data.data || [];
      setBatches(list);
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

  const openRegModal = (batch) => {
    setRegModal({
      batch,
      formation_track: 'UMUM',
      voucher_code: '',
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
    try {
      const res = await api.post(`/batches/${regModal.batch.id}/register`, {
        formation_track: regModal.formation_track,
        voucher_code: regModal.voucher_code.trim() || null,
      });
      const autoApproved = res.data.data?.autoApproved;
      setRegModal(null);
      setMsg({ type: 'success', text: res.data.message });
      setTimeout(() => navigate(autoApproved ? '/dashboard' : '/dashboard/payments'), 1200);
    } catch (err) {
      const suggested = err.response?.data?.suggestedBatch;
      setRegModal(null);
      setMsg({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mendaftar batch.',
        suggested,
      });
    } finally {
      setSubmittingReg(false);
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
              const isFree = Boolean(b.is_free || b.period?.is_free);
              const batchPrice = isFree ? 0 : (b.price ?? b.period?.price ?? 25000);
              return (
                <div key={b.id} className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-slate-900 text-base">{b.name}</h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isFree && <Badge variant="blue">GRATIS</Badge>}
                        {b.schedule_mode === 'FLEXIBLE' && <Badge variant="blue">FLEKSIBEL</Badge>}
                        {b.period?.exam_type && b.period.exam_type !== 'CPNS_SKD' && (
                          <Badge variant="yellow">{b.period.exam_type}</Badge>
                        )}
                        <Badge variant={isFull ? 'red' : 'green'}>
                          {isFull ? 'PENUH' : `Sisa ${remaining} Slot`}
                        </Badge>
                      </div>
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
                    onClick={() => openRegModal(b)}
                    className="mt-4 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 transition"
                  >
                    {isFull ? 'Kuota Penuh' : isFree ? 'Daftar Gratis' : `Daftar (${formatRupiah(batchPrice)})`}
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

        {regModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
            <form onSubmit={handleConfirmRegister} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
              <h3 className="font-bold text-lg text-slate-900">Konfirmasi Pendaftaran Batch</h3>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p className="font-bold text-slate-900 text-sm">{regModal.batch.name}</p>
                <p className="text-slate-600">{regModal.batch.exam_date} • {formatTimeShort(regModal.batch.start_time)}–{formatTimeShort(regModal.batch.end_time)} WIB</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Jalur Formasi Passing Grade</label>
                <select
                  value={regModal.formation_track}
                  onChange={(e) => setRegModal((m) => ({ ...m, formation_track: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="UMUM">Umum / Reguler (TWK 65, TIU 80, TKP 166)</option>
                  <option value="CUMLAUDE">Cumlaude / Lulusan Terbaik (TIU 85, Total 311)</option>
                  <option value="DISABILITAS_PAPUA">Disabilitas / Putra-Putri Papua (TIU 60, Total 286)</option>
                </select>
              </div>

              {!(regModal.batch.is_free || regModal.batch.period?.is_free) && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600">Kode Voucher / Promo (Opsional)</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={regModal.voucher_code}
                        onChange={(e) => setRegModal((m) => ({ ...m, voucher_code: e.target.value.toUpperCase(), voucherErr: '', voucherPreview: null }))}
                        placeholder="Misal: CASN2026"
                        className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-sm uppercase font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCheckVoucher}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                    >
                      Cek Voucher
                    </button>
                  </div>
                  {regModal.voucherErr && <p className="text-xs text-rose-600">{regModal.voucherErr}</p>}
                  {regModal.voucherPreview && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-0.5">
                      <p className="font-bold">Voucher {regModal.voucherPreview.code} valid!</p>
                      <p>Diskon: -{formatRupiah(regModal.voucherPreview.discount_amount)} → Nominal dasar: <strong>{formatRupiah(regModal.voucherPreview.final_amount)}</strong></p>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRegModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" disabled={submittingReg} className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-60">
                  {submittingReg ? 'Memproses...' : 'Konfirmasi Daftar'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

