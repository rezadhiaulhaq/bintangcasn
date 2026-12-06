import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock, CheckCircle2, Upload, Copy, Check, XCircle, Zap, QrCode, X
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import QrisDownloadButton from '../../components/QrisDownloadButton';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatSeconds } from '../../utils/formatters';
import { participantNav } from './participantNav';

function getPaymentStatusMeta(status) {
  switch (status) {
    case 'PAID':
      return { label: 'Lunas', cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]' };
    case 'WAITING_VERIFICATION':
      return { label: 'Menunggu Verifikasi', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]' };
    case 'PENDING':
      return { label: 'Menunggu Bayar', cls: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]' };
    case 'REJECTED':
      return { label: 'Ditolak', cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]' };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-[#525866] border-slate-200' };
    default:
      return { label: status, cls: 'bg-slate-100 text-[#525866] border-slate-200' };
  }
}

export default function ParticipantPaymentsPage() {
  const { user, refreshParticipantAccess } = useAuth();
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [uploadingId, setUploadingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [payerNotes, setPayerNotes] = useState({});
  const [nowMs, setNowMs] = useState(Date.now());
  const [feedback, setFeedback] = useState(null);
  const [gatewayModal, setGatewayModal] = useState(null);
  const [gatewayLoading, setGatewayLoading] = useState(false);
  const [detailPaymentId, setDetailPaymentId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const perPage = 8;

  const load = async () => {
    const [pRes, qRes] = await Promise.all([api.get('/payments/my'), api.get('/payments/qris-info')]);
    setPayments(pRes.data.data || []);
    setQrisInfo(qRes.data.data || {});
  };

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    const onPaymentChanged = () => loadRef.current();
    socket.on('payment:status_changed', onPaymentChanged);
    return () => {
      clearInterval(timer);
      socket.off('payment:status_changed', onPaymentChanged);
    };
  }, []);

  const handleCopyNominal = async (paymentId, amount) => {
    try {
      await navigator.clipboard.writeText(String(amount));
      setCopiedId(paymentId);
      setTimeout(() => setCopiedId((cur) => (cur === paymentId ? null : cur)), 2000);
    } catch {
      setFeedback({ type: 'error', text: `Silakan salin nominal manual: ${amount}` });
    }
  };

  const handleUpload = async (paymentId, file) => {
    if (!file) return;
    const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExt = /\.(jpe?g|png|webp)$/i;
    if (!allowedMime.includes(file.type) && !allowedExt.test(file.name || '')) {
      setFeedback({ type: 'error', text: 'Format gambar harus JPG, JPEG, PNG, atau WEBP yang valid.' });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Ukuran file terlalu besar. Maksimal 15 MB.' });
      return;
    }
    setUploadingId(paymentId);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append('proof', file);
      if (payerNotes[paymentId]) {
        form.append('payer_notes', payerNotes[paymentId]);
      }
      await api.post(`/payments/${paymentId}/upload-proof`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const nextAccess = await refreshParticipantAccess();
      if (nextAccess?.locked) {
        navigate('/dashboard', { replace: true });
        return;
      }
      await load();
      setFeedback({ type: 'success', text: 'Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal mengunggah bukti.' });
    } finally {
      setUploadingId(null);
    }
  };

  const handleCancelPayment = async (paymentId) => {
    setCancellingId(paymentId);
    setFeedback(null);
    try {
      const res = await api.post(`/payments/${paymentId}/cancel`);
      setConfirmCancelId(null);
      await load();
      setFeedback({ type: 'success', text: res.data.message || 'Reservasi berhasil dibatalkan.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal membatalkan reservasi.' });
    } finally {
      setCancellingId(null);
    }
  };

  const handleGatewayCheckout = async (payment, method) => {
    setGatewayLoading(true);
    setFeedback(null);
    try {
      const res = await api.post(`/payments/${payment.id}/gateway-checkout`, { method });
      const data = res.data.data;
      if (data.checkout_url && !data.simulator) {
        window.open(data.checkout_url, '_blank', 'noopener,noreferrer');
      }
      setGatewayModal({ payment, checkout: data });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal memproses gateway pembayaran.' });
    } finally {
      setGatewayLoading(false);
    }
  };

  const handleSimulateGatewayPaid = async () => {
    if (!gatewayModal?.payment) return;
    setGatewayLoading(true);
    try {
      const res = await api.post(`/payments/${gatewayModal.payment.id}/simulate-webhook`);
      setGatewayModal(null);
      await load();
      setFeedback({ type: 'success', text: res.data.message || 'Pembayaran terkonfirmasi otomatis!' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal simulasi pembayaran.' });
    } finally {
      setGatewayLoading(false);
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (statusFilter === 'PENDING') return ['PENDING', 'WAITING_VERIFICATION', 'REJECTED'].includes(p.status);
    if (statusFilter === 'PAID') return p.status === 'PAID';
    if (statusFilter === 'EXPIRED') return ['EXPIRED', 'CANCELLED'].includes(p.status);
    return true;
  });
  const detailPayment = payments.find((p) => p.id === detailPaymentId) || null;

  return (
    <DashboardLayout title="Pembayaran Saya" navItems={participantNav}>
      <div className="space-y-5">
        {feedback && (
          <div className={`p-3.5 rounded-2xl border text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
              : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
          }`}>
            {feedback.text}
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-[#1E2030]">Riwayat Transaksi & Pembayaran</h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Klik <strong>Detail</strong> pada transaksi untuk melihat kode QRIS dan rincian pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { k: 'ALL', l: 'Semua' },
              { k: 'PENDING', l: 'Menunggu Bayar' },
              { k: 'PAID', l: 'Lunas' },
              { k: 'EXPIRED', l: 'Kedaluwarsa' },
            ].map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => { setStatusFilter(tab.k); setPage(1); }}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors ${
                  statusFilter === tab.k
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                }`}
              >
                {tab.l}
              </button>
            ))}
          </div>
        </div>

        {/* Payments List */}
        {filteredPayments.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-[#525866]">
            Belum ada riwayat transaksi pada filter ini.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {filteredPayments.slice((page - 1) * perPage, page * perPage).map((p) => {
                const expMs = p.expires_at ? new Date(p.expires_at).getTime() : 0;
                const leftSec = p.status === 'PENDING' && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
                const statusMeta = getPaymentStatusMeta(p.status);
                const needsPayment = ['PENDING', 'REJECTED'].includes(p.status);

                return (
                  <li key={p.id} className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8FAFC]/70 transition-colors">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-telemetry font-bold text-[#525866]">{p.transaction_code}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                          {statusMeta.label}
                        </span>
                        {p.package_plan === 'MODUL_SERTIFIKAT' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                            Bundle Modul &amp; Sertifikat
                          </span>
                        )}
                        {p.status === 'PENDING' && expMs > 0 && (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-telemetry font-bold border ${
                            leftSec > 0
                              ? 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                              : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                          }`}>
                            <Clock className="w-3 h-3" />
                            {leftSec > 0 ? `Sisa ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}
                          </span>
                        )}
                      </div>
                      <h4 className="font-extrabold text-[#1E2030] text-sm sm:text-base truncate">
                        {p.batch?.name} <span className="font-telemetry font-semibold text-[#525866] text-xs">({p.batch?.exam_date})</span>
                      </h4>
                      <p className="text-xs text-[#525866] font-telemetry">
                        Total Transfer (kode unik +{p.unique_code}):{' '}
                        <strong className="text-[#1D4ED8] text-sm">{formatRupiah(p.total_amount)}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyNominal(p.id, p.total_amount)}
                        className="min-h-[38px] px-3.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#525866] hover:bg-slate-50 inline-flex items-center gap-1.5"
                      >
                        {copiedId === p.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin Nominal</>}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailPaymentId(p.id)}
                        className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                          needsPayment
                            ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                            : 'border border-slate-200 bg-white text-[#1E2030] hover:bg-slate-50'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{needsPayment ? 'Bayar & QRIS' : 'Detail'}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-slate-100">
              <Pagination
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredPayments.length / perPage))}
                total={filteredPayments.length}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>

      {/* Detail & QRIS Modal */}
      {detailPayment && (() => {
        const p = detailPayment;
        const expMs = p.expires_at ? new Date(p.expires_at).getTime() : 0;
        const leftSec = p.status === 'PENDING' && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
        const latestVerif = p.verifications?.[0];
        const canUpload = ['PENDING', 'REJECTED'].includes(p.status);
        const statusMeta = getPaymentStatusMeta(p.status);

        return (
          <div className="fixed inset-0 bg-[#1E2030]/65 backdrop-blur-[2px] z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-slate-200">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-telemetry font-bold text-[#2563EB]">{p.transaction_code}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                    {p.status === 'PENDING' && expMs > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-telemetry font-bold bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                        <Clock className="w-3 h-3" />
                        {leftSec > 0 ? `Sisa ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-lg text-[#1E2030] mt-1">
                    {p.batch?.name} ({p.batch?.exam_date})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => { setDetailPaymentId(null); setFeedback(null); }}
                  aria-label="Tutup detail pembayaran"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-5 items-start">
                {/* QRIS Card inside Modal */}
                <div className="p-4 rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] space-y-3 text-center">
                  <div>
                    <p className="font-extrabold text-sm text-[#1E2030]">QRIS Resmi Penyelenggara</p>
                    <p className="text-xs text-[#525866]">{qrisInfo.qris_merchant_name || 'Bintang CASN'}</p>
                  </div>
                  {qrisInfo.qris_image_url ? (
                    <>
                      <img
                        src={qrisInfo.qris_image_url.startsWith('http') ? qrisInfo.qris_image_url : `${BASE_ORIGIN}${qrisInfo.qris_image_url}`}
                        alt="QRIS Resmi"
                        className="w-48 h-48 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-1.5"
                      />
                      <QrisDownloadButton
                        imageUrl={qrisInfo.qris_image_url}
                        transactionCode={p.transaction_code}
                        className="max-w-[192px] mx-auto"
                      />
                    </>
                  ) : (
                    <div className="w-48 h-48 mx-auto rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs p-4">
                      QRIS belum diunggah oleh Admin
                    </div>
                  )}
                  <div className="p-3 rounded-xl bg-[#FEF9C3] border border-[#FDE047] text-xs text-[#854D0E] text-left space-y-1">
                    <p className="font-bold">Penting:</p>
                    <p>{qrisInfo.qris_instructions}</p>
                    {qrisInfo.qris_bank_info && <p className="font-semibold pt-1">Alternatif: {qrisInfo.qris_bank_info}</p>}
                  </div>
                </div>

                {/* Payment Details & Actions */}
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                    <p className="text-xs text-[#525866]">Total Transfer (termasuk kode unik +{p.unique_code})</p>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-2xl font-extrabold font-telemetry text-[#1D4ED8]">{formatRupiah(p.total_amount)}</p>
                      <button
                        type="button"
                        onClick={() => handleCopyNominal(p.id, p.total_amount)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#1E2030] hover:bg-slate-100"
                      >
                        {copiedId === p.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin</>}
                      </button>
                    </div>
                  </div>

                  {p.status === 'REJECTED' && latestVerif?.notes && (
                    <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
                      <strong>Alasan Penolakan Admin:</strong> {latestVerif.notes}. Silakan unggah ulang bukti transfer yang sesuai.
                    </div>
                  )}

                  {p.proof_image_url && (
                    <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#15803D] flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Bukti pembayaran telah diunggah.
                        {p.payer_notes ? ` (${p.payer_notes})` : ''}
                      </span>
                    </div>
                  )}

                  {canUpload && (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={payerNotes[p.id] ?? p.payer_notes ?? ''}
                        onChange={(e) => setPayerNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        placeholder="Catatan pengirim (opsional, misal: Nama rekening)"
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#2563EB]"
                      />

                      {feedback && (
                        <div
                          role="alert"
                          className={`p-3 rounded-xl border text-xs font-semibold ${
                            feedback.type === 'success'
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                              : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
                          }`}
                        >
                          {feedback.text}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <label className="flex-1 min-h-[42px] cursor-pointer inline-flex items-center justify-center gap-2 px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors">
                          <Upload className="w-4 h-4" />
                          <span>{uploadingId === p.id ? 'Mengunggah...' : 'Unggah Bukti'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              handleUpload(p.id, file);
                            }}
                          />
                        </label>

                        {qrisInfo.payment_gateway_enabled !== 'false' && (
                          <button
                            type="button"
                            disabled={gatewayLoading}
                            onClick={() => handleGatewayCheckout(p, 'GATEWAY_VA')}
                            className="min-h-[42px] px-4 rounded-full bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5"
                          >
                            <Zap className="w-3.5 h-3.5" /> Bayar Instan
                          </button>
                        )}
                      </div>

                      {p.status === 'PENDING' && (
                        confirmCancelId === p.id ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={cancellingId === p.id}
                              onClick={() => handleCancelPayment(p.id)}
                              className="flex-1 min-h-[38px] px-3 rounded-full bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C]"
                            >
                              {cancellingId === p.id ? 'Membatalkan...' : 'Ya, Batalkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[38px] px-4 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#525866]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(p.id)}
                            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-full border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold hover:bg-[#FECACA]/60 transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Batalkan Reservasi
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {gatewayModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-900">Checkout Payment Gateway</h3>
              <Badge variant="blue">{gatewayModal.checkout.provider}</Badge>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <p><strong>Referensi:</strong> <span className="font-mono">{gatewayModal.checkout.gateway_reference}</span></p>
              <p><strong>Nominal:</strong> <span className="text-blue-700 font-extrabold text-base">{formatRupiah(gatewayModal.checkout.amount)}</span></p>
              {gatewayModal.checkout.va_number && (
                <p><strong>Virtual Account:</strong> <span className="font-mono font-bold text-slate-900">{gatewayModal.checkout.va_number}</span></p>
              )}
              {gatewayModal.checkout.checkout_url && (
                <a href={gatewayModal.checkout.checkout_url} target="_blank" rel="noreferrer" className="text-blue-600 font-bold underline block pt-1">
                  Buka Halaman Pembayaran →
                </a>
              )}
            </div>
            {gatewayModal.checkout.simulator && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
                <p>Mode <strong>SANDBOX_SIMULATOR</strong> aktif. Klik tombol di bawah untuk mensimulasikan callback webhook pembayaran lunas secara instan.</p>
                <button
                  type="button"
                  disabled={gatewayLoading}
                  onClick={handleSimulateGatewayPaid}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  {gatewayLoading ? 'Memproses...' : 'Simulasikan Pembayaran Lunas Sekarang'}
                </button>
              </div>
            )}
            <button type="button" onClick={() => setGatewayModal(null)} className="w-full py-2 rounded-lg border text-sm font-semibold">
              Tutup
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

