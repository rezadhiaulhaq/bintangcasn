import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ShieldCheck, MailCheck, AlertCircle, Loader2, Calendar, Clock,
  Tag, Copy, Check, MessageCircle, Upload, QrCode, ArrowRight, CheckCircle2
} from 'lucide-react';
import api, { BASE_ORIGIN } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds } from '../utils/formatters';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

const registerSchema = z.object({
  full_name: z.string().min(3, 'Nama minimal 3 karakter'),
  email: z.string().email('Format email tidak valid'),
  whatsapp: z.string().min(9, 'Nomor WhatsApp minimal 9 digit'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  confirm_password: z.string(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi password tidak cocok',
  path: ['confirm_password'],
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      const user = await login(values.email, values.password);
      const isAdmin = user.roles?.some((r) => r !== 'PARTICIPANT');
      navigate(isAdmin ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal masuk. Periksa email dan password Anda.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-7 sm:p-8">
        <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 mb-6">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          <span>Tryout CPNS 2026–2027</span>
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke Akun</h1>
        <p className="text-sm text-slate-500 mt-1">Gunakan email dan password yang telah terdaftar.</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input {...register('email')} type="email" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="nama@email.com" />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input {...register('password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="••••••••" />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
          </div>
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-medium text-blue-600 hover:underline">Lupa password?</Link>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />} Masuk
          </button>
        </form>

        {import.meta.env.DEV && (
          <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <p className="font-semibold text-slate-700 mb-1">Akun Demo (Mode Dev):</p>
            <p>Peserta: <code>peserta@tryoutcpns.id</code> / <code>Peserta123!</code></p>
            <p>Admin: <code>admin@tryoutcpns.id</code> / <code>Admin123!</code></p>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun? <Link to="/register" className="text-blue-600 font-semibold hover:underline">Daftar Sekarang</Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const initialBatchId = params.get('batch') || '';
  const { establishSession } = useAuth();
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [mode, setMode] = useState('buy'); // 'buy' | 'account'
  const [batches, setBatches] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [selectedBatchId, setSelectedBatchId] = useState(initialBatchId);
  const [formationTrack, setFormationTrack] = useState('UMUM');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherPreview, setVoucherPreview] = useState(null);
  const [voucherErr, setVoucherErr] = useState('');
  const [checkoutResult, setCheckoutResult] = useState(null);
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [payerNotes, setPayerNotes] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  });

  useEffect(() => {
    api.get('/batches').then((res) => {
      const open = (res.data.data || []).filter((b) => b.registration_status === 'OPEN');
      setBatches(open);
      if (open.length === 0) {
        setMode('account');
      } else {
        setSelectedBatchId((cur) => {
          if (cur && open.some((b) => b.id === cur)) return cur;
          return open[0].id;
        });
      }
    }).catch(() => {});
    api.get('/payments/qris-info').then((res) => setQrisInfo(res.data.data || {})).catch(() => {});
  }, []);

  useEffect(() => {
    if (!checkoutResult || checkoutResult.autoApproved) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [checkoutResult]);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) || null;
  const defaultPrice = Number(qrisInfo.tryout_price || 25000);
  const isFreeBatch = Boolean(selectedBatch?.is_free || selectedBatch?.period?.is_free);
  const basePrice = selectedBatch ? (isFreeBatch ? 0 : (selectedBatch.price ?? selectedBatch.period?.price ?? defaultPrice)) : defaultPrice;
  const finalBasePrice = voucherPreview ? Number(voucherPreview.final_amount) : basePrice;

  const handleCheckVoucher = async () => {
    if (!selectedBatchId || !voucherCode.trim()) return;
    setVoucherErr('');
    setVoucherPreview(null);
    try {
      const res = await api.post(`/batches/${selectedBatchId}/validate-voucher`, {
        code: voucherCode.trim(),
      });
      setVoucherPreview(res.data.data);
    } catch (err) {
      setVoucherErr(err.response?.data?.message || 'Kode voucher tidak valid.');
    }
  };

  const handleCopyNominal = async (amount) => {
    try {
      await navigator.clipboard.writeText(String(amount));
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    } catch {
      setError(`Salin nominal manual: ${amount}`);
    }
  };

  const handleUploadProof = async (file) => {
    if (!file || !checkoutResult?.payment?.id) return;
    setUploadingProof(true);
    setError('');
    try {
      const form = new FormData();
      form.append('proof', file);
      if (payerNotes.trim()) form.append('payer_notes', payerNotes.trim());
      await api.post(`/payments/${checkoutResult.payment.id}/upload-proof`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProofUploaded(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploadingProof(false);
    }
  };

  const onSubmit = async (values) => {
    setError('');
    if (mode === 'buy' && selectedBatchId) {
      try {
        const res = await api.post('/auth/register-and-buy', {
          ...values,
          batch_id: selectedBatchId,
          formation_track: formationTrack,
          voucher_code: voucherCode.trim() || null,
        });
        const data = res.data.data;
        establishSession(data);
        if (data.qrisInfo) setQrisInfo(data.qrisInfo);
        setCheckoutResult(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Registrasi dan pemesanan paket gagal.');
      }
      return;
    }

    try {
      const res = await api.post('/auth/register', values);
      setSuccessMsg(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi gagal.');
    }
  };

  if (checkoutResult) {
    const { payment, batch, user: regUser, autoApproved } = checkoutResult;
    const activeQris = checkoutResult.qrisInfo || qrisInfo;
    const expMs = payment?.expires_at ? new Date(payment.expires_at).getTime() : 0;
    const leftSec = expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
    const rawWa = String(activeQris.admin_whatsapp || '6281234567890').replace(/[^\d]/g, '');
    const waPhone = rawWa.startsWith('0') ? `62${rawWa.slice(1)}` : rawWa;
    const waText = encodeURIComponent(
      `Halo Admin Bintang CASN, saya baru mendaftar & memesan paket tryout:\n• Kode Transaksi: ${payment?.transaction_code}\n• Nama: ${regUser?.full_name || '-'}\n• Batch: ${batch?.name || '-'} (${batch?.exam_date || '-'})\n• Nominal Transfer: ${formatRupiah(payment?.total_amount)}`
    );

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-3xl bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck className="w-6 h-6 text-blue-600" />
              <span>Tryout CPNS 2026–2027</span>
            </div>
            {!autoApproved && expMs > 0 && (
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-bold ${leftSec > 0 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                <Clock className="w-3.5 h-3.5" />
                {leftSec > 0 ? `Batas Bayar ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}
              </span>
            )}
          </div>

          {autoApproved ? (
            <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-4 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h1 className="text-xl font-extrabold">Pendaftaran & Paket Tryout Aktif!</h1>
              <p className="text-sm">
                Akun <strong>{regUser?.email}</strong> telah terdaftar dan slot <strong>{batch?.name}</strong> ({batch?.exam_date}) langsung aktif tanpa biaya.
              </p>
              <Link to="/dashboard" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700">
                Masuk ke Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Akun & Reservasi Batch Berhasil Dibuat!</p>
                  <p className="text-xs mt-0.5">Silakan scan QRIS di bawah ini sesuai nominal persis (termasuk 3 digit kode unik), lalu konfirmasi via WhatsApp atau unggah bukti transfer.</p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
              )}

              <div className="grid md:grid-cols-5 gap-6 items-start">
                <div className="md:col-span-2 bg-slate-50 p-5 rounded-2xl border border-slate-200 text-center space-y-3">
                  <div className="flex items-center justify-center gap-1.5 font-bold text-slate-900 text-sm">
                    <QrCode className="w-4 h-4 text-blue-600" /> QRIS Resmi
                  </div>
                  <p className="text-xs text-slate-500">{activeQris.qris_merchant_name || 'Bintang CASN'}</p>
                  {activeQris.qris_image_url ? (
                    <img
                      src={`${BASE_ORIGIN}${activeQris.qris_image_url}`}
                      alt="QRIS Pembayaran"
                      className="w-56 h-56 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-2"
                    />
                  ) : (
                    <div className="w-56 h-56 mx-auto rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 p-4">
                      QRIS belum diunggah Admin
                    </div>
                  )}
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-left">
                    {activeQris.qris_instructions || 'Scan QRIS lalu transfer persis sesuai nominal termasuk 3 digit kode unik.'}
                  </p>
                </div>

                <div className="md:col-span-3 space-y-4">
                  <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Kode Transaksi</span>
                      <span className="font-mono font-bold text-slate-900">{payment?.transaction_code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Peserta</span>
                      <span className="font-semibold text-slate-900">{regUser?.full_name} ({regUser?.email})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Paket Tryout</span>
                      <span className="font-semibold text-slate-900 text-right">{batch?.name} • {batch?.exam_date}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Jadwal Sesi</span>
                      <span className="text-slate-700">{formatTimeShort(batch?.start_time)}–{formatTimeShort(batch?.end_time)} WIB</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                    <p className="text-xs text-blue-800">Total Transfer (termasuk kode unik +{payment?.unique_code})</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                      <span className="text-2xl font-extrabold text-blue-700">{formatRupiah(payment?.total_amount)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyNominal(payment?.total_amount)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        {copiedNominal ? <><Check className="w-3.5 h-3.5 text-emerald-600" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin Nominal</>}
                      </button>
                    </div>
                  </div>

                  {proofUploaded ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                      <strong>Bukti transfer berhasil diunggah!</strong> Status transaksi Anda kini <em>Menunggu Verifikasi Admin</em>.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={payerNotes}
                        onChange={(e) => setPayerNotes(e.target.value)}
                        placeholder="Catatan pengirim / nama e-wallet (opsional)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`https://wa.me/${waPhone}?text=${waText}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                        >
                          <MessageCircle className="w-4 h-4" /> Konfirmasi via WhatsApp
                        </a>
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">
                          <Upload className="w-4 h-4" />
                          {uploadingProof ? 'Mengunggah...' : 'Unggah Bukti Transfer'}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadProof(e.target.files[0])} />
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap gap-3 text-xs">
                    <Link to="/dashboard/payments" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">
                      Lihat Status di Pembayaran Saya <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link to="/dashboard" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50">
                      Ke Dashboard
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-8">
      <div className={`w-full ${mode === 'buy' ? 'max-w-4xl' : 'max-w-md'} bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 mb-3">
              <ShieldCheck className="w-6 h-6 text-blue-600" />
              <span>Tryout CPNS 2026–2027</span>
            </Link>
            <h1 className="text-2xl font-extrabold text-slate-900">
              {mode === 'buy' ? 'Beli Paket Tryout & Daftar' : 'Buat Akun Peserta'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {mode === 'buy'
                ? 'Isi data diri dan pilih paket TO — QRIS pembayaran langsung muncul setelah daftar.'
                : 'Daftar akun terlebih dahulu untuk melihat jadwal batch tryout.'}
            </p>
          </div>
          {batches.length > 0 && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('buy')}
                className={`px-3 py-1.5 rounded-lg transition ${mode === 'buy' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'}`}
              >
                Beli Paket TO
              </button>
              <button
                type="button"
                onClick={() => setMode('account')}
                className={`px-3 py-1.5 rounded-lg transition ${mode === 'account' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'}`}
              >
                Daftar Akun Saja
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
        )}
        {successMsg ? (
          <div className="mt-4 p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm space-y-3">
            <div className="flex items-center gap-2 font-bold text-base"><MailCheck className="w-5 h-5" /> Registrasi Berhasil!</div>
            <p>{successMsg}</p>
            <Link to="/login" className="inline-block px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Ke Halaman Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className={mode === 'buy' ? 'grid md:grid-cols-2 gap-6 items-start' : 'space-y-4'}>
            <div className="space-y-3.5">
              {mode === 'buy' && <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">1. Data Peserta</h2>}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input {...register('full_name')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Contoh: Andi Wijaya" />
                {errors.full_name && <p className="text-xs text-rose-600 mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input {...register('email')} type="email" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="andi@email.com" />
                {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nomor WhatsApp</label>
                <input {...register('whatsapp')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="0812xxxxxxxx" />
                {errors.whatsapp && <p className="text-xs text-rose-600 mt-1">{errors.whatsapp.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input {...register('password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Minimal 8 karakter" />
                {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Konfirmasi Password</label>
                <input {...register('confirm_password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" />
                {errors.confirm_password && <p className="text-xs text-rose-600 mt-1">{errors.confirm_password.message}</p>}
              </div>
            </div>

            {mode === 'buy' && (
              <div className="space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">2. Pilih Paket Tryout</h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jadwal Batch Tryout</label>
                  <select
                    value={selectedBatchId}
                    onChange={(e) => {
                      setSelectedBatchId(e.target.value);
                      setVoucherPreview(null);
                      setVoucherErr('');
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {batches.map((b) => {
                      const rem = Math.max(0, b.max_participants - b.registered_count);
                      const p = b.is_free || b.period?.is_free ? 'GRATIS' : formatRupiah(b.price ?? b.period?.price ?? defaultPrice);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.exam_date} ({formatTimeShort(b.start_time)} WIB) • {p} • Sisa {rem}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedBatch && (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 space-y-1">
                    <p className="font-bold text-slate-900">{selectedBatch.period?.name || selectedBatch.name}</p>
                    <p className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-blue-600" /> {selectedBatch.exam_date}</p>
                    <p className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-blue-600" /> {formatTimeShort(selectedBatch.start_time)}–{formatTimeShort(selectedBatch.end_time)} WIB ({selectedBatch.duration_minutes} menit)</p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jalur Formasi</label>
                  <select
                    value={formationTrack}
                    onChange={(e) => setFormationTrack(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="UMUM">Umum (PG: TWK 65, TIU 80, TKP 166)</option>
                    <option value="CUMLAUDE">Cumlaude (PG: TIU 85, Total 311)</option>
                    <option value="DISABILITAS_PAPUA">Disabilitas / Putra-Putri Papua (TIU 60, Total 286)</option>
                  </select>
                </div>

                {!isFreeBatch && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-blue-600" /> Kode Voucher (Opsional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherCode(e.target.value.toUpperCase());
                          setVoucherPreview(null);
                          setVoucherErr('');
                        }}
                        placeholder="Misal: CASN2026"
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={handleCheckVoucher}
                        className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        Cek
                      </button>
                    </div>
                    {voucherErr && <p className="text-xs text-rose-600 mt-1">{voucherErr}</p>}
                    {voucherPreview && (
                      <p className="text-xs text-emerald-700 mt-1 font-semibold">
                        Voucher {voucherPreview.code} aktif! Diskon {formatRupiah(voucherPreview.discount_amount)}.
                      </p>
                    )}
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-1">
                  <div className="flex justify-between text-slate-700">
                    <span>Harga Paket Tryout:</span>
                    <span className="font-semibold">{isFreeBatch ? 'GRATIS' : formatRupiah(basePrice)}</span>
                  </div>
                  {voucherPreview && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Diskon Voucher:</span>
                      <span className="font-semibold">- {formatRupiah(voucherPreview.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-blue-900 pt-1.5 border-t border-blue-200 text-sm">
                    <span>Estimasi Bayar:</span>
                    <span>{finalBasePrice === 0 ? 'Rp 0 (Gratis)' : `${formatRupiah(finalBasePrice)} + kode unik`}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !selectedBatchId}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Memproses...</> : finalBasePrice === 0 ? 'Daftar & Aktifkan Gratis' : 'Beli Paket & Munculkan QRIS'}
                </button>
              </div>
            )}

            {mode === 'account' && (
              <button type="submit" disabled={isSubmitting} className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60">
                {isSubmitting ? 'Memproses...' : 'Daftar Sekarang'}
              </button>
            )}
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Sudah punya akun? <Link to="/login" className="text-blue-600 font-semibold hover:underline">Masuk</Link>
        </p>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState({ loading: true, ok: false, message: '' });

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus({ loading: false, ok: false, message: 'Token verifikasi tidak ditemukan.' });
      return;
    }
    api.get(`/auth/verify-email?token=${token}`)
      .then((res) => setStatus({ loading: false, ok: true, message: res.data.message }))
      .catch((err) => setStatus({ loading: false, ok: false, message: err.response?.data?.message || 'Verifikasi gagal.' }));
  }, [params]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center">
        {status.loading ? (
          <p className="text-slate-600">Memverifikasi email Anda...</p>
        ) : (
          <>
            <h1 className={`text-xl font-bold ${status.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
              {status.ok ? 'Verifikasi Berhasil' : 'Verifikasi Gagal'}
            </h1>
            <p className="text-sm text-slate-600 mt-2">{status.message}</p>
            <Link to="/login" className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold">
              Masuk ke Akun
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await api.post('/auth/forgot-password', { email });
    setMsg(res.data.message);
  };
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200">
        <h1 className="text-xl font-bold text-slate-900">Lupa Password</h1>
        <p className="text-sm text-slate-500 mt-1">Masukkan email Anda untuk menerima tautan reset password.</p>
        {msg && <div className="mt-4 p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{msg}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Email terdaftar" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm">Kirim Tautan Reset</button>
        </form>
        <Link to="/login" className="block text-center text-sm text-blue-600 mt-4">Kembali ke Login</Link>
      </div>
    </div>
  );
}

const resetSchema = z.object({
  password: z.string().min(8, 'Password minimal 8 karakter'),
  confirm_password: z.string(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi password tidak cocok',
  path: ['confirm_password'],
});

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values) => {
    setError('');
    if (!token) {
      setError('Token reset password tidak ditemukan di URL.');
      return;
    }
    try {
      const res = await api.post('/auth/reset-password', { token, password: values.password });
      setSuccessMsg(res.data.message || 'Password berhasil diperbarui.');
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mereset password. Token mungkin sudah kedaluwarsa.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200">
        <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 mb-5">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          <span>Tryout CPNS 2026–2027</span>
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Atur Ulang Password</h1>
        <p className="text-sm text-slate-500 mt-1">Masukkan password baru Anda (minimal 8 karakter).</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {successMsg ? (
          <div className="mt-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm space-y-3">
            <p className="font-semibold">{successMsg}</p>
            <Link to="/login" className="inline-block px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">
              Masuk dengan Password Baru
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password Baru</label>
              <input {...register('password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Minimal 8 karakter" />
              {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Konfirmasi Password Baru</label>
              <input {...register('confirm_password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Ulangi password baru" />
              {errors.confirm_password && <p className="text-xs text-rose-600 mt-1">{errors.confirm_password.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60">
              {isSubmitting ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </form>
        )}

        <Link to="/login" className="block text-center text-sm text-blue-600 mt-4">Kembali ke Login</Link>
      </div>
    </div>
  );
}
