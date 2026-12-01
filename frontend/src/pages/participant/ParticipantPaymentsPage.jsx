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

export default function ParticipantPaymentsPage() {
  const { user } = useAuth();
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
  const [page, setPage] = useState(1);
  const perPage = 8;

  const load = async () => {
    const [pRes, qRes] = await Promise.all([api.get('/payments/my'), api.get('/payments/qris-info')]);
    setPayments(pRes.data.data || []);
    setQrisInfo(qRes.data.data || {});
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    socket.on('payment:status_changed', load);
    return () => {
      clearInterval(timer);
      socket.off('payment:status_changed', load);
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
          {feedback && (
            <div className={`p-3.5 rounded-xl border text-sm ${feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
              {feedback.text}
            </div>
          )}

          {payments.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
              Belum ada riwayat transaksi pembayaran.
            </div>
          ) : (
            <>
              {payments.slice((page - 1) * perPage, page * perPage).map((p) => {
                const expMs = p.expires_at ? new Date(p.expires_at).getTime() : 0;
                const leftSec = p.status === 'PENDING' && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
                const latestVerif = p.verifications?.[0];
                const canUpload = ['PENDING', 'REJECTED'].includes(p.status);

                return (
                  <div key={p.id} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500 font-mono">{p.transaction_code}</p>
                        <h4 className="font-bold text-slate-900">{p.batch?.name} ({p.batch?.exam_date})</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.status === 'PENDING' && expMs > 0 && (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold ${leftSec > 0 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                            <Clock className="w-3.5 h-3.5" />
                            {leftSec > 0 ? `Sisa ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}
                          </span>
                        )}
                        <Badge variant={p.status === 'PAID' ? 'green' : p.status === 'WAITING_VERIFICATION' ? 'blue' : p.status === 'PENDING' ? 'yellow' : 'red'}>
                          {p.status}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-500">Total Transfer (termasuk kode unik +{p.unique_code})</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-xl font-extrabold text-blue-700">{formatRupiah(p.total_amount)}</p>
                            <button
                              type="button"
                              onClick={() => handleCopyNominal(p.id, p.total_amount)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {copiedId === p.id ? <><Check className="w-3.5 h-3.5 text-emerald-600" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin Nominal</>}
                            </button>
                          </div>
                        </div>
                        {canUpload && (
                          <div className="flex flex-wrap items-center gap-2">
                            {(() => {
                              const rawWa = String(qrisInfo.admin_whatsapp || '6281234567890').replace(/[^\d]/g, '');
                              const waPhone = rawWa.startsWith('0') ? `62${rawWa.slice(1)}` : rawWa;
                              const waText = encodeURIComponent(
                                `Halo Admin Bintang CASN, saya ingin konfirmasi transfer pembayaran tryout:\n• Kode Transaksi: ${p.transaction_code}\n• Nama: ${user?.full_name || '-'}\n• Batch: ${p.batch?.name || '-'} (${p.batch?.exam_date || '-'})\n• Nominal Transfer: ${formatRupiah(p.total_amount)}`
                              );
                              return (
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" /> Konfirmasi via WhatsApp
                                </a>
                              );
                            })()}
                            {qrisInfo.payment_gateway_enabled !== 'false' && (
                              <button
                                type="button"
                                disabled={gatewayLoading}
                                onClick={() => handleGatewayCheckout(p, 'GATEWAY_VA')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                              >
                                <Zap className="w-3.5 h-3.5" /> Bayar Instan
                              </button>
                            )}
                            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">
                              <Upload className="w-4 h-4" />
                              {uploadingId === p.id ? 'Mengunggah...' : 'Unggah Bukti'}
                              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(p.id, e.target.files[0])} />
                            </label>
                          </div>
                        )}
                      </div>

                      {canUpload && (
                        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between pt-2 border-t border-slate-200">
                          <input
                            type="text"
                            value={payerNotes[p.id] ?? p.payer_notes ?? ''}
                            onChange={(e) => setPayerNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder="Catatan pengirim (opsional, misal: Nama rekening / e-wallet pengirim)"
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                          {p.status === 'PENDING' && (
                            confirmCancelId === p.id ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={cancellingId === p.id}
                                  onClick={() => handleCancelPayment(p.id)}
                                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                                >
                                  {cancellingId === p.id ? 'Membatalkan...' : 'Ya, Batalkan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(p.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 shrink-0"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Batalkan Reservasi
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {p.status === 'REJECTED' && latestVerif?.notes && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        <strong>Alasan Penolakan Admin:</strong> {latestVerif.notes} — Silakan unggah ulang bukti transfer yang sesuai.
                      </div>
                    )}

                    {p.proof_image_url && (
                      <p className="text-xs text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Bukti pembayaran telah diunggah.
                        {p.payer_notes && <span className="text-slate-500 ml-1">({p.payer_notes})</span>}
                      </p>
                    )}
                  </div>
                );
              })}
              <div className="bg-white rounded-xl border border-slate-200">
                <Pagination page={page} totalPages={Math.max(1, Math.ceil(payments.length / perPage))} total={payments.length} onPageChange={setPage} />
              </div>
            </>
          )}
        </div>
      </div>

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

