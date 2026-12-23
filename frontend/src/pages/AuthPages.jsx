import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ShieldCheck, MailCheck, AlertCircle, Loader2, Calendar, Clock,
  Tag, Copy, Check, Upload, QrCode, ArrowRight, CheckCircle2, RefreshCw
} from 'lucide-react';
import api, { BASE_ORIGIN } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds, isBatchOpenForRegistration } from '../utils/formatters';
import { captureReferralFromSearch, getInitialReferralState, normalizeReferralCode, setStoredReferralCode } from '../utils/referral';
import {
  getPlanDefaultValue,
  trackMetaEvent,
  trackMetaInitiateCheckout,
  trackMetaPurchase,
  trackMetaViewContent,
} from '../utils/metaPixel';
import CustomSelect, { buildBatchSelectOption } from '../components/CustomSelect';
import PublicNavbar from '../components/PublicNavbar';
import BrandLogo from '../components/BrandLogo';
import QrisDownloadButton from '../components/QrisDownloadButton';
import ProofUploadConfirm from '../components/ProofUploadConfirm';
import PasswordInput from '../components/PasswordInput';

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
      if (!err.response) {
        setError('Server backend tidak merespons. Pastikan server backend (port 5000) aktif.');
      } else {
        setError(err.response?.data?.message || 'Gagal masuk. Periksa email dan password Anda.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FF] flex flex-col text-[#1E2030]">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-[0_24px_60px_-20px_rgba(30,64,175,0.14)] border border-slate-200/80 p-7 sm:p-8">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Tryout CPNS 2026–2027
            </span>
            <h1 className="text-2xl font-extrabold text-[#1E2030] mt-1">Masuk ke Akun</h1>
            <p className="text-sm text-[#525866] mt-1">Gunakan email dan password yang telah terdaftar.</p>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E2030] mb-1.5">Email</label>
              <input {...register('email')} type="email" className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="email@domain.com" />
              {errors.email && <p className="text-xs text-[#B91C1C] mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1E2030] mb-1.5">Password</label>
              <PasswordInput {...register('password')} className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="Minimal 8 karakter" />
              {errors.password && <p className="text-xs text-[#B91C1C] mt-1">{errors.password.message}</p>}
            </div>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-bold text-[#2563EB] hover:underline">Lupa password?</Link>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white font-bold text-sm hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 shadow-[0_12px_26px_-6px_rgba(37,99,235,0.40)] transition-opacity"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Masuk
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-5 p-3.5 rounded-xl bg-[#F4F8FF] border border-slate-200 text-xs text-[#525866]">
              <p className="font-bold text-[#1E2030] mb-1">Akun Demo (Mode Dev):</p>
              <p>Peserta: <code className="font-telemetry text-[#1E2030]">peserta@tryoutcpns.id</code> / <code className="font-telemetry text-[#1E2030]">Peserta123!</code></p>
              <p>Admin: <code className="font-telemetry text-[#1E2030]">admin@tryoutcpns.id</code> / <code className="font-telemetry text-[#1E2030]">Admin123!</code></p>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-[#525866]">
            Belum punya akun? <Link to="/register" className="text-[#2563EB] font-bold hover:underline">Daftar Sekarang</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initialBatchId = params.get('batch') || '';
  const initialPlan = params.get('plan') === 'MODUL_SERTIFIKAT' ? 'MODUL_SERTIFIKAT' : 'REGULER';
  const { establishSession, refreshParticipantAccess } = useAuth();
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(initialPlan); // 'REGULER' | 'MODUL_SERTIFIKAT'
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState(false);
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
  const [emailOtp, setEmailOtp] = useState('');
  const [otpSentEmail, setOtpSentEmail] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpFeedback, setOtpFeedback] = useState('');
  const startedFormTrackedRef = React.useRef(false);

  const trackRegisterEvent = (payload) => {
    try {
      let sid = sessionStorage.getItem('bc_visitor_sid');
      if (!sid) {
        sid = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
        sessionStorage.setItem('bc_visitor_sid', sid);
      }
      const isMobileUa =
        Boolean(navigator.userAgentData?.mobile) ||
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
      api.post('/analytics/track', {
        session_id: sid,
        device_type: isMobileUa ? 'mobile' : 'desktop',
        ...payload,
      }).catch(() => {});
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    trackRegisterEvent({ viewed_form: true });
    trackMetaViewContent({
      contentName: initialPlan,
      value: getPlanDefaultValue(initialPlan),
    });
  }, []);

  const { register, handleSubmit, watch, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  });
  const watchedEmail = watch('email') || '';
  const location = useLocation();
  const [referralState, setReferralState] = useState(() => getInitialReferralState());
  const [referralCode, setReferralCode] = useState(referralState.code);

  useEffect(() => {
    const fromUrl = captureReferralFromSearch(location.search);
    if (fromUrl) {
      setReferralState({ code: fromUrl, fromLink: true });
      setReferralCode(fromUrl);
    }
  }, [location.search]);

  const loadRegistrationData = () => {
    setBatchesLoading(true);
    setBatchesError(false);
    api.get('/batches')
      .then((res) => {
        const upcoming = (res.data.data || []).filter((b) => isBatchOpenForRegistration(b));
        setBatches(upcoming);
        const firstAvailable = upcoming.find((b) => (b.max_participants - b.registered_count) > 0) || null;
        if (firstAvailable) {
          setSelectedBatchId((cur) => {
            if (cur && upcoming.some((b) => b.id === cur && (b.max_participants - b.registered_count) > 0)) return cur;
            return firstAvailable.id;
          });
        } else {
          setSelectedBatchId('');
        }
      })
      .catch(() => {
        setBatchesError(true);
      })
      .finally(() => {
        setBatchesLoading(false);
      });
    api.get('/payments/qris-info').then((res) => setQrisInfo(res.data.data || {})).catch(() => {});
  };

  useEffect(() => {
    loadRegistrationData();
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
  const planPrice = selectedPlan === 'MODUL_SERTIFIKAT' ? 30000 : basePrice;
  const finalBasePrice = voucherPreview ? Math.max(0, planPrice - Number(voucherPreview.discount_amount || 0)) : planPrice;

  const handleCheckVoucher = async () => {
    if (!selectedBatchId || !voucherCode.trim()) return;
    setVoucherErr('');
    setVoucherPreview(null);
    try {
      const res = await api.post(`/batches/${selectedBatchId}/validate-voucher`, {
        code: voucherCode.trim(),
        package_plan: selectedPlan,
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
      trackMetaPurchase({
        plan: checkoutResult?.payment?.package_plan || selectedPlan,
        batchName: checkoutResult?.batch?.name,
        value: Number(checkoutResult?.payment?.total_amount || getPlanDefaultValue(selectedPlan)),
        paymentId: checkoutResult?.payment?.id,
      });
      await refreshParticipantAccess();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploadingProof(false);
    }
  };

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setTimeout(() => setOtpCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const handleSendOtp = async (overrideEmail, overrideName) => {
    const rawEmail = overrideEmail ?? getValues('email') ?? '';
    const normalizedEmail = String(rawEmail).trim().toLowerCase();
    setError('');
    setOtpFeedback('');
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Masukkan alamat email yang valid terlebih dahulu.');
      return false;
    }
    setOtpSending(true);
    try {
      const res = await api.post('/auth/send-register-otp', {
        email: normalizedEmail,
        full_name: String(overrideName ?? getValues('full_name') ?? '').trim() || undefined,
      });
      setOtpSentEmail(normalizedEmail);
      setOtpCooldown(45);
      setOtpFeedback(res.data?.message || `Kode OTP 6 digit dikirim ke ${normalizedEmail}.`);
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengirim kode OTP ke email.');
      return false;
    } finally {
      setOtpSending(false);
    }
  };

  const onSubmit = async (values) => {
    setError('');
    if (!selectedBatchId) {
      setError('Pilih jadwal batch tryout terlebih dahulu.');
      return;
    }
    const normalizedEmail = String(values.email || '').trim().toLowerCase();
    if (otpSentEmail !== normalizedEmail) {
      await handleSendOtp(normalizedEmail, values.full_name);
      return;
    }
    const cleanOtp = emailOtp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Masukkan 6 digit kode OTP yang dikirim ke email Anda.');
      return;
    }
    try {
      const res = await api.post('/auth/register-and-buy', {
        ...values,
        email: normalizedEmail,
        email_otp: cleanOtp,
        batch_id: selectedBatchId,
        formation_track: formationTrack,
        package_plan: selectedPlan,
        voucher_code: voucherCode.trim() || null,
        referral_code: normalizeReferralCode(referralCode) || null,
      });
      const data = res.data.data;
      establishSession(data);
      if (data.qrisInfo) setQrisInfo(data.qrisInfo);
      setCheckoutResult(data);
      const chosenBatch = batches.find((b) => b.id === selectedBatchId);
      const checkoutValue = Number(data?.payment?.total_amount || getPlanDefaultValue(selectedPlan));
      trackMetaEvent('CompleteRegistration', {
        content_name: chosenBatch?.name || selectedPlan,
        currency: 'IDR',
        value: checkoutValue,
      });
      trackMetaInitiateCheckout({
        plan: selectedPlan,
        batchName: chosenBatch?.name,
        value: checkoutValue,
      });
      if (data?.autoApproved) {
        trackMetaPurchase({
          plan: selectedPlan,
          batchName: chosenBatch?.name,
          value: checkoutValue,
          paymentId: data?.payment?.id,
        });
      }
      trackRegisterEvent({
        viewed_form: true,
        started_form: true,
        submitted_form: true,
        selected_interest: chosenBatch?.name || null,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi dan pemesanan paket gagal.');
    }
  };

  if (checkoutResult) {
    const { payment, batch, user: regUser, autoApproved } = checkoutResult;
    const activeQris = checkoutResult.qrisInfo || qrisInfo;
    const expMs = payment?.expires_at ? new Date(payment.expires_at).getTime() : 0;
    const leftSec = expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;

    return (
      <div className="min-h-screen bg-[#F4F8FF] flex flex-col text-[#1E2030] overflow-x-hidden">
        <PublicNavbar />
        <div className="flex-1 flex items-center justify-center px-3 py-6 sm:p-4 sm:py-10">
          <div className="w-full max-w-3xl min-w-0 bg-white rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-20px_rgba(30,64,175,0.14)] border border-slate-200/80 p-4 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <Link to="/" className="inline-flex items-center" aria-label="Beranda Bintang CASN">
              <BrandLogo size="md" />
            </Link>
            {!autoApproved && expMs > 0 && (
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-telemetry font-bold ${leftSec > 0 ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#FEE2E2] text-[#B91C1C]'}`}>
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{leftSec > 0 ? `Batas Bayar ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}</span>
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
                  <p className="text-xs mt-0.5">Silakan scan QRIS di bawah ini sesuai nominal persis (termasuk 3 digit kode unik), lalu unggah bukti transfer.</p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
              )}

              <div className="grid md:grid-cols-5 gap-6 items-start">
                <div className="md:col-span-2 min-w-0 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 text-center space-y-3">
                  <div className="flex items-center justify-center gap-1.5 font-bold text-slate-900 text-sm">
                    <QrCode className="w-4 h-4 text-blue-600" /> QRIS Resmi
                  </div>
                  <p className="text-xs text-slate-500">{activeQris.qris_merchant_name || 'Bintang CASN'}</p>
                  {activeQris.qris_image_url ? (
                    <>
                      <img
                        src={activeQris.qris_image_url.startsWith('http') ? activeQris.qris_image_url : `${BASE_ORIGIN}${activeQris.qris_image_url}`}
                        alt="QRIS Pembayaran"
                        className="w-56 h-56 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-2"
                      />
                      <QrisDownloadButton
                        imageUrl={activeQris.qris_image_url}
                        transactionCode={payment?.transaction_code}
                        className="max-w-[224px] mx-auto"
                      />
                    </>
                  ) : (
                    <div className="w-56 h-56 mx-auto rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 p-4">
                      QRIS belum diunggah Admin
                    </div>
                  )}
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-left">
                    {activeQris.qris_instructions || 'Scan QRIS lalu transfer persis sesuai nominal termasuk 3 digit kode unik.'}
                  </p>
                </div>

                <div className="md:col-span-3 min-w-0 space-y-4">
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
                      <ProofUploadConfirm
                        uploading={uploadingProof}
                        totalAmount={payment?.total_amount}
                        payerNotes={payerNotes}
                        buttonLabel="Unggah Bukti Transfer"
                        onConfirmUpload={handleUploadProof}
                      />
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap gap-3 text-xs">
                    <Link to="/dashboard" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">
                      Masuk ke Dashboard <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F8FF] flex flex-col text-[#1E2030] overflow-x-hidden">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center px-3 py-6 sm:p-4 sm:py-10">
        <div className="w-full max-w-4xl min-w-0 bg-white rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-20px_rgba(30,64,175,0.14)] border border-slate-200/80 p-4 sm:p-8">
        <div className="mb-6 pb-5 border-b border-slate-100">
          <Link to="/" className="inline-flex items-center mb-2" aria-label="Beranda Bintang CASN">
            <BrandLogo size="md" />
          </Link>
          <h1 className="text-2xl font-extrabold text-[#1E2030] tracking-tight">
            Beli Paket Tryout & Daftar
          </h1>
          <p className="text-xs sm:text-sm text-[#525866] mt-1">
            Isi data diri dan pilih paket tryout: QRIS pembayaran langsung muncul setelah daftar.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FEE2E2] border border-rose-200 text-[#B91C1C] text-xs sm:text-sm font-medium">{error}</div>
        )}
          <form
            onSubmit={handleSubmit(onSubmit)}
            onFocus={() => {
              if (!startedFormTrackedRef.current) {
                startedFormTrackedRef.current = true;
                trackRegisterEvent({ viewed_form: true, started_form: true });
              }
            }}
            className="grid md:grid-cols-2 gap-5 sm:gap-6 items-start"
          >
            <div className="space-y-3.5 min-w-0">
              <h2 className="text-xs font-extrabold text-[#2563EB] uppercase tracking-wider">1. Data Peserta</h2>
              <div>
                <label htmlFor="reg-fullname" className="block text-xs font-bold text-[#1E2030] mb-1.5">Nama Lengkap</label>
                <input id="reg-fullname" {...register('full_name')} className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="Nama lengkap Anda" />
                {errors.full_name && <p className="text-xs text-[#B91C1C] mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-bold text-[#1E2030] mb-1.5">Email Aktif (Wajib Verifikasi OTP)</label>
                <div className="flex gap-2">
                  <input
                    id="reg-email"
                    {...register('email', {
                      onChange: (e) => {
                        if (e.target.value.trim().toLowerCase() !== otpSentEmail) {
                          setEmailOtp('');
                          setOtpFeedback('');
                        }
                      },
                    })}
                    type="email"
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none"
                    placeholder="email@domain.com"
                  />
                  <button
                    type="button"
                    onClick={() => handleSendOtp()}
                    disabled={otpSending || otpCooldown > 0 || !watchedEmail.trim()}
                    className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold hover:bg-[#DBEAFE] disabled:opacity-50"
                  >
                    {otpSending ? 'Mengirim...' : otpCooldown > 0 ? `Ulang (${otpCooldown}d)` : 'Kirim OTP'}
                  </button>
                </div>
                {errors.email && <p className="text-xs text-[#B91C1C] mt-1">{errors.email.message}</p>}
                {otpFeedback && <p className="text-xs text-[#15803D] font-semibold mt-1">{otpFeedback}</p>}
              </div>
              {otpSentEmail && otpSentEmail === watchedEmail.trim().toLowerCase() && (
                <div>
                  <label htmlFor="reg-email-otp" className="block text-xs font-bold text-[#1E2030] mb-1.5">Kode OTP Email (6 Digit)</label>
                  <input
                    id="reg-email-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Masukkan 6 angka OTP dari inbox/spam"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/50 text-sm font-telemetry font-bold tracking-[0.25em] text-[#1D4ED8] focus:border-[#2563EB] outline-none"
                  />
                </div>
              )}
              <div>
                <label htmlFor="reg-whatsapp" className="block text-xs font-bold text-[#1E2030] mb-1.5">Nomor WhatsApp</label>
                <input id="reg-whatsapp" {...register('whatsapp')} className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-telemetry focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="08xxxxxxxxxx" />
                {errors.whatsapp && <p className="text-xs text-[#B91C1C] mt-1">{errors.whatsapp.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-bold text-[#1E2030] mb-1.5">Password</label>
                <PasswordInput id="reg-password" {...register('password')} className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="Minimal 8 karakter" />
                {errors.password && <p className="text-xs text-[#B91C1C] mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-[#1E2030] mb-1.5">Konfirmasi Password</label>
                <PasswordInput id="reg-confirm-password" {...register('confirm_password')} className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none" placeholder="Ulangi password Anda" />
                {errors.confirm_password && <p className="text-xs text-[#B91C1C] mt-1">{errors.confirm_password.message}</p>}
              </div>
            </div>

            <div className="min-w-0 w-full space-y-4 bg-[#F4F8FF] p-3.5 sm:p-5 rounded-2xl border border-[#DBEAFE]">
                <h2 className="text-xs font-extrabold text-[#2563EB] uppercase tracking-wider">2. Pilih Paket Tryout</h2>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[#1E2030]">Pilih Paket</span>
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 rounded-xl bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSelectedPlan('REGULER')}
                      className={`min-h-[48px] py-2 px-2 sm:px-3 rounded-lg flex flex-col items-center justify-center text-center transition-colors ${
                        selectedPlan === 'REGULER'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      <span className="text-[11px] sm:text-xs font-bold leading-tight">Reguler</span>
                      <span className={`text-[11px] font-telemetry font-bold mt-0.5 whitespace-nowrap ${selectedPlan === 'REGULER' ? 'text-blue-100' : 'text-[#1D4ED8]'}`}>
                        {formatRupiah(defaultPrice)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan('MODUL_SERTIFIKAT')}
                      className={`min-h-[48px] py-2 px-2 sm:px-3 rounded-lg flex flex-col items-center justify-center text-center transition-colors ${
                        selectedPlan === 'MODUL_SERTIFIKAT'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      <span className="text-[11px] sm:text-xs font-bold leading-tight">Plus Modul</span>
                      <span className={`text-[11px] font-telemetry font-bold mt-0.5 whitespace-nowrap ${selectedPlan === 'MODUL_SERTIFIKAT' ? 'text-blue-100' : 'text-[#1D4ED8]'}`}>
                        Rp 30.000
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-batch-select" className="block text-xs font-bold text-[#1E2030] mb-1.5">Jadwal Batch Tryout</label>
                  {batchesLoading ? (
                    <div className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white flex items-center gap-2 text-xs text-[#525866]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
                      <span>Memuat jadwal batch terbuka...</span>
                    </div>
                  ) : batchesError ? (
                    <div className="p-3.5 rounded-xl border border-rose-200 bg-[#FEE2E2]/70 space-y-2">
                      <p className="text-xs font-bold text-[#B91C1C]">
                        Jadwal tidak dapat dimuat (server backend tidak merespons).
                      </p>
                      <button
                        type="button"
                        onClick={loadRegistrationData}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#B91C1C] text-white text-[11px] font-bold"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Muat Ulang</span>
                      </button>
                    </div>
                  ) : batches.length === 0 ? (
                    <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-white">
                      <p className="text-xs text-[#525866]">Belum ada batch tryout yang sedang dibuka.</p>
                    </div>
                  ) : (
                    <CustomSelect
                      id="reg-batch-select"
                      ariaLabel="Pilih Jadwal Batch Tryout"
                      value={selectedBatchId}
                      onChange={(val) => {
                        setSelectedBatchId(val);
                        setVoucherPreview(null);
                        setVoucherErr('');
                      }}
                      options={batches.map((b) => buildBatchSelectOption(b, formatTimeShort))}
                    />
                  )}
                </div>

                {selectedBatch && (
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 text-xs text-[#525866] space-y-1">
                    <p className="font-bold text-[#1E2030]">{selectedBatch.period?.name || selectedBatch.name}</p>
                    <p className="flex items-center gap-1.5 font-telemetry"><Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" /> {selectedBatch.exam_date}</p>
                    <p className="flex items-center gap-1.5 font-telemetry"><Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" /> {formatTimeShort(selectedBatch.start_time)}–{formatTimeShort(selectedBatch.end_time)} WIB ({selectedBatch.duration_minutes} menit)</p>
                  </div>
                )}

                <div>
                  <label htmlFor="reg-formation-select" className="block text-xs font-bold text-[#1E2030] mb-1.5">Jalur Formasi</label>
                  <CustomSelect
                    id="reg-formation-select"
                    ariaLabel="Pilih Jalur Formasi"
                    value={formationTrack}
                    onChange={setFormationTrack}
                    options={[
                      { value: 'UMUM', label: 'Umum' },
                      { value: 'CUMLAUDE', label: 'Cumlaude' },
                      { value: 'DISABILITAS_PAPUA', label: 'Disabilitas / Putra-Putri Papua' },
                    ]}
                  />
                </div>

                {!isFreeBatch && (
                  <div>
                    <label htmlFor="reg-voucher" className="block text-xs font-bold text-[#1E2030] mb-1.5 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" /> Kode Voucher (Opsional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="reg-voucher"
                        type="text"
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherCode(e.target.value.toUpperCase());
                          setVoucherPreview(null);
                          setVoucherErr('');
                        }}
                        placeholder="Kode voucher"
                        className="flex-1 min-w-0 w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-telemetry uppercase focus:border-[#2563EB] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCheckVoucher}
                        disabled={!selectedBatchId || !voucherCode.trim()}
                        className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                      >
                        Cek
                      </button>
                    </div>
                    {voucherErr && <p className="text-xs text-[#B91C1C] mt-1">{voucherErr}</p>}
                    {voucherPreview && (
                      <p className="text-xs text-[#15803D] mt-1 font-semibold">
                        Voucher {voucherPreview.code} aktif! Diskon {formatRupiah(voucherPreview.discount_amount)}.
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="reg-referral" className="block text-xs font-bold text-[#1E2030]">
                      Kode Referal (Opsional)
                    </label>
                    {referralState.code && referralCode === referralState.code && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-bold text-[#1D4ED8]">
                        Dari Link Referal
                      </span>
                    )}
                  </div>
                  <input
                    id="reg-referral"
                    type="text"
                    value={referralCode}
                    onChange={(e) => {
                      const clean = normalizeReferralCode(e.target.value);
                      setReferralCode(clean);
                      setStoredReferralCode(clean);
                    }}
                    placeholder="Masukkan kode referal jika ada"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-telemetry uppercase text-[#1E2030] focus:border-[#2563EB] outline-none"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs space-y-1">
                  <div className="flex justify-between gap-2 text-[#525866]">
                    <span>Paket Dipilih:</span>
                    <span className="font-bold text-[#1E2030] text-right">
                      {selectedPlan === 'MODUL_SERTIFIKAT' ? 'Tryout + Modul & Sertifikat' : 'Tryout Reguler + Sertifikat'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-[#525866]">
                    <span>Harga Paket Tryout:</span>
                    <span className="font-bold text-[#1E2030] font-telemetry text-right">{formatRupiah(planPrice)}</span>
                  </div>
                  {voucherPreview && (
                    <div className="flex justify-between gap-2 text-[#15803D]">
                      <span>Diskon Voucher:</span>
                      <span className="font-bold font-telemetry text-right">- {formatRupiah(voucherPreview.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 font-extrabold text-[#1D4ED8] pt-1.5 border-t border-[#BFDBFE] text-sm">
                    <span>Estimasi Bayar:</span>
                    <span className="font-telemetry text-right">{finalBasePrice === 0 ? 'Rp 0 (Gratis)' : `${formatRupiah(finalBasePrice)} + kode unik`}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !selectedBatchId}
                  className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white font-bold text-sm hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_12px_26px_-6px_rgba(37,99,235,0.40)] transition-opacity"
                >
                  {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Memproses...</> : 'Beli Paket & Munculkan QRIS'}
                </button>
              </div>
          </form>

        <p className="mt-6 text-center text-sm text-[#525866]">
          Sudah punya akun? <Link to="/login" className="text-[#2563EB] font-bold hover:underline">Masuk</Link>
        </p>
      </div>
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
              <PasswordInput {...register('password')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Minimal 8 karakter" />
              {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Konfirmasi Password Baru</label>
              <PasswordInput {...register('confirm_password')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Ulangi password baru" />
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
