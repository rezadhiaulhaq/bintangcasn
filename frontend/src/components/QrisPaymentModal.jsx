import React, { useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Upload,
  Copy,
  Check,
  XCircle,
  Zap,
  X,
} from 'lucide-react';
import QrisDownloadButton, { resolveQrisImageUrl } from './QrisDownloadButton';
import api from '../services/api';
import { formatRupiah, formatSeconds, formatTimeShort } from '../utils/formatters';

function getPaymentModalStatusMeta(status) {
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
      return { label: status || 'Menunggu Bayar', cls: 'bg-slate-100 text-[#525866] border-slate-200' };
  }
}

export default function QrisPaymentModal({
  payment: initialPayment,
  qrisInfo = {},
  bannerText = '',
  onClose,
  onUpdated,
}) {
  const [payment, setPayment] = useState(initialPayment);
  const [nowMs, setNowMs] = useState(Date.now());
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [payerNotes, setPayerNotes] = useState(initialPayment?.payer_notes || '');
  const [uploading, setUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [gatewayLoading, setGatewayLoading] = useState(false);
  const [gatewayModal, setGatewayModal] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setPayment(initialPayment);
    setPayerNotes(initialPayment?.payer_notes || '');
    setConfirmCancel(false);
    setFeedback(null);
    setGatewayModal(null);
  }, [initialPayment]);

  useEffect(() => {
    if (!payment) return undefined;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [payment]);

  if (!payment) return null;

  const parsedExp = payment.expires_at ? new Date(payment.expires_at).getTime() : 0;
  const expMs = Number.isFinite(parsedExp) ? parsedExp : 0;
  const leftSec = payment.status === 'PENDING' && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
  const latestVerif = payment.verifications?.[0];
  const canUpload = ['PENDING', 'REJECTED'].includes(payment.status);
  const statusMeta = getPaymentModalStatusMeta(payment.status);

  const handleCopyNominal = async () => {
    try {
      await navigator.clipboard.writeText(String(payment.total_amount));
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: `Silakan salin nominal manual: ${payment.total_amount}` });
    }
  };

  const handleUploadProof = async (file) => {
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

    setUploading(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append('proof', file);
      if (payerNotes.trim()) {
        form.append('payer_notes', payerNotes.trim());
      }
      const res = await api.post(`/payments/${payment.id}/upload-proof`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const updated = res.data?.data
        ? { ...payment, ...res.data.data, batch: payment.batch }
        : { ...payment, status: 'WAITING_VERIFICATION', payer_notes: payerNotes.trim() || payment.payer_notes };
      setPayment(updated);
      setFeedback({
        type: 'success',
        text: 'Bukti transfer berhasil diunggah! Status transaksi Anda kini Menunggu Verifikasi Admin.',
      });
      if (onUpdated) {
        await onUpdated('uploaded', updated);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal mengunggah bukti.' });
    } finally {
      setUploading(false);
    }
  };

  const handleCancelPayment = async () => {
    setCancelling(true);
    setFeedback(null);
    try {
      const res = await api.post(`/payments/${payment.id}/cancel`);
      setConfirmCancel(false);
      if (onUpdated) {
        await onUpdated('cancelled', payment, res.data?.message);
      }
      if (onClose) onClose();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal membatalkan reservasi.' });
    } finally {
      setCancelling(false);
    }
  };

  const handleGatewayCheckout = async (method) => {
    setGatewayLoading(true);
    setFeedback(null);
    try {
      const res = await api.post(`/payments/${payment.id}/gateway-checkout`, { method });
      const data = res.data.data;
      if (data.checkout_url && !data.simulator) {
        window.open(data.checkout_url, '_blank', 'noopener,noreferrer');
      }
      setGatewayModal(data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal memproses gateway pembayaran.' });
    } finally {
      setGatewayLoading(false);
    }
  };

  const handleSimulateGatewayPaid = async () => {
    setGatewayLoading(true);
    try {
      const res = await api.post(`/payments/${payment.id}/simulate-webhook`);
      setGatewayModal(null);
      const updated = { ...payment, status: 'PAID' };
      setPayment(updated);
      setFeedback({ type: 'success', text: res.data?.message || 'Pembayaran terkonfirmasi otomatis!' });
      if (onUpdated) {
        await onUpdated('paid', updated);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal simulasi pembayaran.' });
    } finally {
      setGatewayLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[#1E2030]/65 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-telemetry font-bold text-[#2563EB]">{payment.transaction_code}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                {statusMeta.label}
              </span>
              {payment.status === 'PENDING' && expMs > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-telemetry font-bold bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <span>{leftSec > 0 ? `Sisa ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}</span>
                </span>
              )}
            </div>
            <h3 className="font-extrabold text-base sm:text-lg text-[#1E2030] mt-1">
              {payment.batch?.name || 'Pembayaran Tryout'}
              {payment.batch?.exam_date ? ` (${payment.batch.exam_date})` : ''}
            </h3>
            {payment.batch?.start_time && (
              <p className="text-xs text-[#525866] font-telemetry mt-0.5">
                Jadwal Sesi: {formatTimeShort(payment.batch.start_time)}–{formatTimeShort(payment.batch.end_time)} WIB
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela pembayaran QRIS"
            className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {bannerText && !feedback && (
          <div className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] text-xs sm:text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{bannerText}</span>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-5 items-start">
          {/* QRIS Card */}
          <div className="p-4 rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] space-y-3 text-center">
            <div>
              <p className="font-extrabold text-sm text-[#1E2030]">QRIS Resmi Penyelenggara</p>
              <p className="text-xs text-[#525866]">{qrisInfo?.qris_merchant_name || 'Bintang CASN'}</p>
            </div>
            {qrisInfo?.qris_image_url ? (
              <>
                <img
                  src={resolveQrisImageUrl(qrisInfo.qris_image_url)}
                  alt="QRIS Resmi"
                  className="w-48 h-48 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-1.5"
                />
                <QrisDownloadButton
                  imageUrl={qrisInfo.qris_image_url}
                  transactionCode={payment.transaction_code}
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
              <p>{qrisInfo?.qris_instructions || 'Scan QRIS lalu transfer persis sesuai nominal termasuk 3 digit kode unik.'}</p>
              {qrisInfo?.qris_bank_info && <p className="font-semibold pt-1">Alternatif: {qrisInfo.qris_bank_info}</p>}
            </div>
          </div>

          {/* Nominal & Upload Actions */}
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-2">
              <p className="text-xs text-[#525866]">
                Total Transfer (termasuk kode unik +{payment.unique_code || 0})
              </p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-2xl font-extrabold font-telemetry text-[#1D4ED8]">
                  {formatRupiah(payment.total_amount)}
                </p>
                <button
                  type="button"
                  onClick={handleCopyNominal}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#1E2030] hover:bg-slate-100"
                >
                  {copiedNominal ? (
                    <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Tersalin</>
                  ) : (
                    <><Copy className="w-3.5 h-3.5" /> Salin</>
                  )}
                </button>
              </div>
            </div>

            {payment.status === 'REJECTED' && latestVerif?.notes && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
                <strong>Alasan Penolakan Admin:</strong> {latestVerif.notes}. Silakan unggah ulang bukti transfer yang sesuai.
              </div>
            )}

            {payment.proof_image_url && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#15803D] flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Bukti pembayaran telah diunggah.
                  {payment.payer_notes ? ` (${payment.payer_notes})` : ''}
                </span>
              </div>
            )}

            {payment.status === 'WAITING_VERIFICATION' && (
              <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs text-[#1E40AF] leading-relaxed">
                Pembayaran Anda sedang dicek oleh admin. Akses batch akan aktif otomatis setelah pembayaran disetujui.
              </div>
            )}

            {canUpload && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={payerNotes}
                  onChange={(e) => setPayerNotes(e.target.value)}
                  placeholder="Catatan pengirim (opsional, misal: Nama rekening)"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#2563EB]"
                />

                <div className="flex flex-wrap gap-2">
                  <label className="flex-1 min-h-[42px] cursor-pointer inline-flex items-center justify-center gap-2 px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>{uploading ? 'Mengunggah...' : 'Unggah Bukti'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => handleUploadProof(e.target.files?.[0])}
                    />
                  </label>

                  {qrisInfo?.payment_gateway_enabled !== 'false' && (
                    <button
                      type="button"
                      disabled={gatewayLoading}
                      onClick={() => handleGatewayCheckout('GATEWAY_VA')}
                      className="min-h-[42px] px-4 rounded-full bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" /> Bayar Instan
                    </button>
                  )}
                </div>

                {payment.status === 'PENDING' && (
                  confirmCancel ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={cancelling}
                        onClick={handleCancelPayment}
                        className="flex-1 min-h-[38px] px-3 rounded-full bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C]"
                      >
                        {cancelling ? 'Membatalkan...' : 'Ya, Batalkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="flex-1 min-h-[38px] px-3 rounded-full border border-slate-200 bg-white text-[#525866] text-xs font-bold"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(true)}
                      className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 rounded-full bg-[#FEE2E2]/70 text-[#B91C1C] text-xs font-bold hover:bg-[#FEE2E2]"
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

      {gatewayModal && (
        <div className="fixed inset-0 bg-[#1E2030]/70 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-lg text-[#1E2030]">Pembayaran Instan</h3>
              {gatewayModal.provider && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                  {gatewayModal.provider}
                </span>
              )}
            </div>
            <div className="p-4 rounded-xl bg-[#F4F8FF] border border-[#DBEAFE] space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">Referensi</span>
                <span className="font-telemetry font-bold text-[#1E2030]">{gatewayModal.gateway_reference}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">Total Tagihan</span>
                <span className="font-extrabold font-telemetry text-[#1D4ED8] text-sm">
                  {formatRupiah(gatewayModal.amount ?? payment.total_amount)}
                </span>
              </div>
              {gatewayModal.va_number && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#525866]">Nomor Virtual Account</span>
                  <span className="font-telemetry font-bold text-[#1E2030]">{gatewayModal.va_number}</span>
                </div>
              )}
              {gatewayModal.checkout_url && (
                <a
                  href={gatewayModal.checkout_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#2563EB] font-bold underline block pt-1"
                >
                  Buka Halaman Pembayaran →
                </a>
              )}
            </div>
            {gatewayModal.simulator && (
              <button
                type="button"
                disabled={gatewayLoading}
                onClick={handleSimulateGatewayPaid}
                className="w-full min-h-[44px] rounded-full bg-[#15803D] text-white font-bold text-sm hover:opacity-95"
              >
                {gatewayLoading ? 'Memproses...' : 'Simulasikan Pembayaran Berhasil (Auto-Approve)'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setGatewayModal(null)}
              className="w-full min-h-[40px] rounded-full border border-slate-200 text-xs font-bold text-[#525866]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
