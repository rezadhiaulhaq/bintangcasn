import React, { useEffect, useRef, useState } from 'react';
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

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [previewPaymentId, setPreviewPaymentId] = useState(null);
  const [verifyModal, setVerifyModal] = useState(null);
  const [confirmStep, setConfirmStep] = useState(false);
  const [submittingVerify, setSubmittingVerify] = useState(false);

  const load = async () => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (filter) params.set('status', filter);
    if (search.trim()) params.set('search', search.trim());
    if (dateFilter) params.set('date', dateFilter);

    const res = await api.get(`/admin/payments?${params.toString()}`);
    const d = res.data.data;
    if (Array.isArray(d)) {
      setPayments(d);
    } else {
      setPayments(d?.items || []);
      setMeta({ total: d?.total || 0, totalPages: d?.totalPages || 1 });
    }
  };

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
  }, [filter, search, dateFilter, page]);

  useEffect(() => {
    const socket = getSocket();
    const onRealtimePayment = () => loadRef.current();
    socket.on('payment:new_proof', onRealtimePayment);
    socket.on('payment:created', onRealtimePayment);
    socket.on('payment:status_changed', onRealtimePayment);
    return () => {
      socket.off('payment:new_proof', onRealtimePayment);
      socket.off('payment:created', onRealtimePayment);
      socket.off('payment:status_changed', onRealtimePayment);
    };
  }, []);

  const DECISION_META = {
    APPROVED: { label: 'Setujui / Lunas (ACC)', badge: 'green', defaultNote: 'Mutasi valid sesuai kode unik' },
    WAITING_VERIFICATION: { label: 'Kembalikan ke Cek Admin', badge: 'blue', defaultNote: 'Dikembalikan ke antrean pengecekan admin' },
    PENDING: { label: 'Kembalikan ke Menunggu Bayar', badge: 'yellow', defaultNote: 'Dikembalikan ke status menunggu pembayaran' },
    REJECTED: { label: 'Tolak Pembayaran', badge: 'red', defaultNote: 'Nominal transfer tidak sesuai kode unik' },
    REFUNDED: { label: 'Refund Dana', badge: 'red', defaultNote: 'Dana dikembalikan (refund) sesuai permintaan' },
  };

  const PAYMENT_STATUS_TO_DECISION = {
    PAID: 'APPROVED',
    WAITING_VERIFICATION: 'WAITING_VERIFICATION',
    PENDING: 'PENDING',
    REJECTED: 'REJECTED',
    REFUNDED: 'REFUNDED',
  };

  const openVerifyModal = (payment, decision) => {
    const currentDec = PAYMENT_STATUS_TO_DECISION[payment.status];
    const picked =
      decision && decision !== currentDec
        ? decision
        : payment.status === 'PAID'
          ? 'WAITING_VERIFICATION'
          : 'APPROVED';
    setConfirmStep(false);
    setVerifyModal({
      payment,
      decision: picked,
      notes: DECISION_META[picked]?.defaultNote || '',
    });
  };

  const submitVerify = async (e) => {
    e.preventDefault();
    if (!verifyModal) return;
    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }
    setSubmittingVerify(true);
    try {
      await api.post(`/admin/payments/${verifyModal.payment.id}/verify`, {
        decision: verifyModal.decision,
        notes: verifyModal.notes,
      });
      setVerifyModal(null);
      setConfirmStep(false);
      await load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memverifikasi pembayaran.');
    } finally {
      setSubmittingVerify(false);
    }
  };

  const presetNotes = {
    APPROVED: ['Mutasi valid sesuai kode unik', 'Transfer terkonfirmasi di rekening tujuan'],
    WAITING_VERIFICATION: ['Dikembalikan ke antrean cek admin untuk verifikasi ulang'],
    PENDING: ['Dikembalikan ke menunggu bayar agar peserta dapat unggah ulang'],
    REJECTED: [
      'Nominal transfer tidak sesuai kode unik',
      'Bukti transfer buram / tidak terbaca',
      'Mutasi belum masuk ke rekening penyelenggara',
    ],
    REFUNDED: ['Refund dana diproses ke rekening peserta', 'Pembatalan peserta disetujui'],
  };

  return (
    <DashboardLayout title="Validasi Pembayaran QRIS" navItems={adminNav}>
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 flex-wrap">
              {['', 'WAITING_VERIFICATION', 'PENDING', 'PAID', 'REJECTED', 'EXPIRED', 'REFUNDED'].map((st) => (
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

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari kode transaksi, nama, email, atau nominal (misal 25123)..."
              className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            {(search || dateFilter || filter) && (
              <button
                type="button"
                onClick={() => { setSearch(''); setDateFilter(''); setFilter(''); setPage(1); }}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Kode Transaksi</th>
                <th className="p-4">Peserta</th>
                <th className="p-4">Batch</th>
                <th className="p-4">Nominal Unik</th>
                <th className="p-4">Sumber</th>
                <th className="p-4">Bukti</th>
                <th className="p-4">Status</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr><td colSpan="8" className="p-8 text-center text-slate-500">Belum ada transaksi pembayaran.</td></tr>
              ) : payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-mono text-xs">{p.transaction_code}</td>
                  <td className="p-4">
                    <p className="font-semibold">{p.user?.full_name}</p>
                    <p className="text-xs text-slate-500">{p.user?.email} • {p.user?.whatsapp}</p>
                    {p.payer_notes && <p className="text-[11px] text-blue-600 mt-0.5">Catatan: {p.payer_notes}</p>}
                  </td>
                  <td className="p-4 text-xs">{p.batch?.name} ({p.batch?.exam_date})</td>
                  <td className="p-4 font-bold text-blue-700">{formatRupiah(p.total_amount)}</td>
                  <td className="p-4">
                    {p.referral_code ? (
                      <div className="space-y-0.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold font-telemetry border ${
                            p.referral_id
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {p.referral_code}
                        </span>
                        {p.referral?.owner_name ? (
                          <p className="text-[11px] text-slate-500">{p.referral.owner_name}</p>
                        ) : !p.referral_id ? (
                          <p className="text-[11px] text-slate-400">Tidak terdaftar</p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-300">-</span>
                    )}
                  </td>
                  <td className="p-4">
                    {p.proof_image_url ? (
                      <button onClick={() => setPreviewPaymentId(p.id)} className="text-xs text-blue-600 underline font-semibold">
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      {['WAITING_VERIFICATION', 'PENDING', 'REJECTED', 'EXPIRED', 'REFUNDED'].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => openVerifyModal(p, 'APPROVED')}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          title="Setujui (ACC)"
                          aria-label="Setujui pembayaran"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      {['WAITING_VERIFICATION', 'PENDING'].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => openVerifyModal(p, 'REJECTED')}
                          className="p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                          title="Tolak"
                          aria-label="Tolak pembayaran"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openVerifyModal(p)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold inline-flex items-center gap-1"
                        title="Ubah status pembayaran"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Ubah Status</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>

        {previewPaymentId && (
          <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4" onClick={() => setPreviewPaymentId(null)}>
            <div className="bg-white p-4 rounded-2xl max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
              <AuthProofImage paymentId={previewPaymentId} alt="Bukti Transfer" className="w-full max-h-[75vh] object-contain rounded-xl" />
              <button onClick={() => setPreviewPaymentId(null)} className="mt-3 w-full py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Tutup</button>
            </div>
          </div>
        )}

        {verifyModal && (
          <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <form onSubmit={submitVerify} className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-4 my-8">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Verifikasi &amp; Ubah Status Pembayaran</h3>
                  <p className="text-xs text-slate-500">Status saat ini: <strong>{verifyModal.payment.status}</strong></p>
                </div>
                <Badge variant={DECISION_META[verifyModal.decision]?.badge || 'red'}>
                  {DECISION_META[verifyModal.decision]?.label || verifyModal.decision}
                </Badge>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p><strong>Kode:</strong> <span className="font-mono">{verifyModal.payment.transaction_code}</span></p>
                <p><strong>Peserta:</strong> {verifyModal.payment.user?.full_name} ({verifyModal.payment.user?.email})</p>
                <p><strong>Nominal Unik:</strong> <span className="text-blue-700 font-bold">{formatRupiah(verifyModal.payment.total_amount)}</span></p>
                {verifyModal.payment.referral_code && (
                  <p>
                    <strong>Sumber Referal:</strong>{' '}
                    <span className="font-mono font-bold text-[#1D4ED8]">{verifyModal.payment.referral_code}</span>
                    {verifyModal.payment.referral?.owner_name
                      ? ` (${verifyModal.payment.referral.owner_name})`
                      : !verifyModal.payment.referral_id
                        ? ' (Tidak terdaftar)'
                        : ''}
                  </p>
                )}
                {verifyModal.payment.payer_notes && <p><strong>Catatan Peserta:</strong> {verifyModal.payment.payer_notes}</p>}
              </div>

              {verifyModal.payment.status === 'PAID' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <strong>Perhatian:</strong> Transaksi ini sedang berstatus <strong>PAID (Lunas)</strong>. Mengubah statusnya akan langsung mengunci/memperbarui akses peserta secara realtime.
                </div>
              )}

              {verifyModal.payment.proof_image_url && (
                <AuthProofImage
                  paymentId={verifyModal.payment.id}
                  alt="Bukti Transfer"
                  className="w-full max-h-60 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Pilih Status Baru</label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(DECISION_META)
                    .filter((dec) => dec !== PAYMENT_STATUS_TO_DECISION[verifyModal.payment.status])
                    .map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={() => {
                          setConfirmStep(false);
                          setVerifyModal((v) => ({
                            ...v,
                            decision: dec,
                            notes: presetNotes[dec]?.[0] || v.notes,
                          }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          verifyModal.decision === dec
                            ? dec === 'APPROVED'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : dec === 'WAITING_VERIFICATION' || dec === 'PENDING'
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {DECISION_META[dec]?.label || dec}
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Catatan Verifikator</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(presetNotes[verifyModal.decision] || []).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVerifyModal((v) => ({ ...v, notes: preset }))}
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  required
                  value={verifyModal.notes}
                  onChange={(e) => {
                    setConfirmStep(false);
                    setVerifyModal((v) => ({ ...v, notes: e.target.value }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              {confirmStep ? (
                <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-3">
                  <p className="text-xs sm:text-sm font-bold text-slate-900">
                    Konfirmasi Akhir: Yakin ingin mengubah status transaksi{' '}
                    <span className="font-mono">{verifyModal.payment.transaction_code}</span> milik{' '}
                    <strong>{verifyModal.payment.user?.full_name}</strong> menjadi{' '}
                    <strong className={verifyModal.decision === 'APPROVED' ? 'text-emerald-700' : 'text-rose-700'}>
                      {DECISION_META[verifyModal.decision]?.label || verifyModal.decision}
                    </strong>
                    ?
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={submittingVerify}
                      onClick={() => setConfirmStep(false)}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                    >
                      Kembali Edit
                    </button>
                    <button
                      type="submit"
                      disabled={submittingVerify}
                      className={`px-4 py-2 rounded-lg text-white text-xs sm:text-sm font-bold disabled:opacity-60 ${
                        verifyModal.decision === 'APPROVED'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : verifyModal.decision === 'WAITING_VERIFICATION' || verifyModal.decision === 'PENDING'
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {submittingVerify ? 'Menyimpan...' : 'Ya, Konfirmasi & Simpan'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmStep(false);
                      setVerifyModal(null);
                    }}
                    className="px-4 py-2 rounded-lg border text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-lg text-white text-sm font-bold ${
                      verifyModal.decision === 'APPROVED'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : verifyModal.decision === 'WAITING_VERIFICATION' || verifyModal.decision === 'PENDING'
                          ? 'bg-blue-600 hover:bg-blue-700'
                          : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    Lanjutkan ke Konfirmasi
                  </button>
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

