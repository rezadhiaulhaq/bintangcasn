import React, { useEffect, useState, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Clock, Award, BarChart3, CheckCircle2,
  Calendar, ArrowRight, BookOpen, Lock, Users,
  Menu, X, Layers, Plus, Home, User as UserIcon, LayoutGrid, Send, Settings, Check,
  ChevronDown, RefreshCw, QrCode, FileDown, ShieldAlert, Mail, Flag,
  Copy, Upload, Tag, Loader2, Quote, Star, ChevronLeft, ChevronRight
} from 'lucide-react';
import api, { BASE_ORIGIN } from '../services/api';
import { getSocket } from '../services/socket';
import { formatRupiah, formatSeconds, formatTimeShort, isBatchOpenForRegistration } from '../utils/formatters';
import { captureReferralFromSearch, getInitialReferralState, normalizeReferralCode, setStoredReferralCode } from '../utils/referral';
import {
  getPlanDefaultValue,
  trackMetaEvent,
  trackMetaInitiateCheckout,
  trackMetaPurchase,
  trackMetaViewContent,
} from '../utils/metaPixel';
import { useAuth } from '../contexts/AuthContext';
import CustomSelect, { buildBatchSelectOption } from '../components/CustomSelect';
import PublicNavbar from '../components/PublicNavbar';
import BrandLogo from '../components/BrandLogo';
import QrisDownloadButton from '../components/QrisDownloadButton';
import ProofUploadConfirm from '../components/ProofUploadConfirm';
import PasswordInput from '../components/PasswordInput';

const SKD_PREVIEW_ITEMS = [
  {
    code: 'TWK',
    shortName: 'TWK Kebangsaan',
    name: 'Wawasan Kebangsaan',
    count: '30 Soal',
    pg: 65,
    max: 150,
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8]',
    scoring: 'Benar +5, Salah/Kosong 0',
    summary: 'Mengukur pemahaman kebangsaan, integritas ASN, konstitusi, dan tata bahasa Indonesia.',
    topics: [
      'Nasionalisme dan penguatan jati diri kebangsaan',
      'Integritas, kejujuran, dan etika pelayanan ASN',
      'Bela negara, Pancasila, UUD 1945, NKRI, dan Bahasa Indonesia',
    ],
  },
  {
    code: 'TIU',
    shortName: 'TIU Intelegensi',
    name: 'Intelegensi Umum',
    count: '35 Soal',
    pg: 80,
    max: 175,
    badgeClass: 'bg-[#DBEAFE] text-[#1E40AF]',
    scoring: 'Benar +5, Salah/Kosong 0',
    summary: 'Mengukur ketajaman verbal, perhitungan numerik cepat, deret pola, serta penalaran logis.',
    topics: [
      'Kemampuan verbal: analogi, silogisme, dan analisis wacana',
      'Kemampuan numerik: berhitung cepat, deret angka, dan soal cerita',
      'Penalaran logis, analitis, dan ketelitian gambar figural',
    ],
  },
  {
    code: 'TKP',
    shortName: 'TKP Karakteristik',
    name: 'Karakteristik Pribadi',
    count: '45 Soal',
    pg: 166,
    max: 225,
    badgeClass: 'bg-[#E0F2FE] text-[#0369A1]',
    scoring: 'Skala poin 1 sampai 5 per opsi (tanpa 0)',
    summary: 'Mengukur orientasi pelayanan publik, jejaring kerja, adaptasi TIK, dan profesionalisme kerja.',
    topics: [
      'Pelayanan publik, sosial budaya, dan jejaring kerja',
      'Teknologi informasi dan komunikasi (TIK) dalam birokrasi',
      'Profesionalisme kerja serta sikap anti-radikalisme',
    ],
  },
];

const FORMATION_THRESHOLDS = [
  {
    id: 'UMUM',
    label: 'Jalur Umum',
    twk: '65',
    tiu: '80',
    tkp: '166',
    total: '311',
    note: 'Setiap subtes TWK, TIU, dan TKP wajib memenuhi ambang batas masing-masing.',
  },
  {
    id: 'CUMLAUDE',
    label: 'Cumlaude / Diaspora',
    twk: 'Ikut Total',
    tiu: '85',
    tkp: 'Ikut Total',
    total: '311',
    note: 'Mengutamakan syarat TIU minimal 85 dan akumulasi skor total SKD minimal 311.',
  },
  {
    id: 'DISABILITAS',
    label: 'Disabilitas / Putra Papua',
    twk: 'Ikut Total',
    tiu: '60',
    tkp: 'Ikut Total',
    total: '286',
    note: 'Ambang batas TIU minimal 60 dengan akumulasi skor total SKD minimal 286.',
  },
];

const MINI_CAT_QUESTION = {
  number: 1,
  category: 'TWK',
  subcategory: 'Integritas ASN',
  prompt: 'Saat meninjau berkas pertanggungjawaban perjalanan dinas, Anda menemukan selisih nominal bukti transaksi dari rekan satu tim. Tindakan yang tepat adalah:',
  options: [
    { key: 'A', text: 'Melaporkan temuan melalui mekanisme pemeriksaan internal secara objektif' },
    { key: 'B', text: 'Membiarkan agar proses administrasi tim tidak tertunda' },
    { key: 'C', text: 'Menutupi selisih tanpa membuat catatan perbaikan resmi' },
  ],
  correctKey: 'A',
  explanation: 'Skor +5 (TWK): Kejujuran dan kepatuhan terhadap mekanisme pengawasan merupakan inti integritas ASN.',
};

const CPNS_FAQS = [
  {
    q: 'Apakah Bintang CASN merupakan portal resmi dari BKN atau instansi pemerintah?',
    a: 'Bukan. Bintang CASN adalah platform latihan mandiri dan simulasi CAT independen yang disusun mengacu pada kisi-kisi serta standar pembobotan SKD CPNS terbaru untuk membantu persiapan peserta.',
  },
  {
    q: 'Apa perbedaan Tryout Batch Serentak dan Drilling Mandiri?',
    a: 'Tryout Batch Serentak mensimulasikan ujian penuh 110 soal dalam 100 menit dengan timer sinkron server, pengawasan anti-cheating, ranking batch, serta sertifikat PDF ber-QR. Drilling Mandiri dapat Anda akses kapan saja untuk melatih topik spesifik TWK, TIU, atau TKP.',
  },
  {
    q: 'Bagaimana pembobotan nilai TWK, TIU, TKP dan ambang batasnya?',
    a: 'TWK (30 soal) dan TIU (35 soal) bernilai 5 untuk jawaban benar dan 0 jika salah atau kosong. TKP (45 soal) memiliki bobot 1 sampai 5 di setiap opsi jawaban. Untuk jalur Umum, batas lulus simulasi adalah TWK 65, TIU 80, dan TKP 166.',
  },
  {
    q: 'Apakah ujian bisa dikerjakan melalui HP atau harus memakai laptop?',
    a: 'Keduanya didukung. Antarmuka ruang CAT menyesuaikan layar smartphone (tersedia pengatur ukuran teks A-, A, A+ dan panel nomor soal) maupun desktop. Untuk kenyamanan membaca soal panjang selama 100 menit, layar laptop tetap disarankan.',
  },
  {
    q: 'Bagaimana sistem pembayaran QRIS dan apakah ada kode voucher atau batch gratis?',
    a: 'Penyelenggara dapat membuka batch gratis maupun berbayar. Untuk batch berbayar, Anda dapat memasukkan kode voucher saat mendaftar, lalu melakukan transfer QRIS sesuai nominal unik (3 digit terakhir) dalam 30 menit dan mengunggah bukti untuk diverifikasi admin.',
  },
  {
    q: 'Bagaimana jika koneksi internet terputus saat tryout sedang berjalan?',
    a: 'Jawaban Anda tersimpan otomatis ke server serta ditampung sementara di penyimpanan lokal browser. Selama waktu server batch masih tersedia, Anda dapat melanjutkan pengerjaan tanpa mengulang dari awal.',
  },
];

export default function LandingPage() {
  const { user, isAdmin, establishSession } = useAuth();
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState(false);
  const [price, setPrice] = useState(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState(false);
  const [landingPackages, setLandingPackages] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [supportEmail, setSupportEmail] = useState('support@bintangcasn.com');
  const [activeSubtestIdx, setActiveSubtestIdx] = useState(0);

  // Interactive controls across sections
  const [showcaseMode, setShowcaseMode] = useState('CAT'); // 'CAT' | 'PG'
  const [miniCatSelected, setMiniCatSelected] = useState('');
  const [miniCatFlagged, setMiniCatFlagged] = useState(false);
  const [programTab, setProgramTab] = useState('TRYOUT'); // 'TRYOUT' | 'DRILLING'
  const [formationTrack, setFormationTrack] = useState('UMUM');
  const [activeMaterialIdx, setActiveMaterialIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [activeReviewIdx, setActiveReviewIdx] = useState(0);
  const [reviewPaused, setReviewPaused] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('REGULER'); // 'REGULER' | 'MODUL_SERTIFIKAT'

  // Inline Booking & QRIS Payment state
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [bookingFormation, setBookingFormation] = useState('UMUM');
  const [bookingVoucher, setBookingVoucher] = useState('');
  const location = useLocation();
  const [referralState, setReferralState] = useState(() => getInitialReferralState());
  const [bookingReferral, setBookingReferral] = useState(referralState.code);

  useEffect(() => {
    const fromUrl = captureReferralFromSearch(location.search);
    if (fromUrl) {
      setReferralState({ code: fromUrl, fromLink: true });
      setBookingReferral(fromUrl);
    }
  }, [location.search]);
  const [voucherPreview, setVoucherPreview] = useState(null);
  const [voucherErr, setVoucherErr] = useState('');
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    full_name: '',
    email: '',
    whatsapp: '',
    password: '',
    confirm_password: '',
  });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [otpSentEmail, setOtpSentEmail] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpFeedback, setOtpFeedback] = useState('');
  const [checkoutResult, setCheckoutResult] = useState(null);
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [payerNotes, setPayerNotes] = useState('');

  const loadLandingData = () => {
    setBatchesLoading(true);
    setBatchesError(false);
    api.get('/batches')
      .then((res) => {
        const all = res.data.data || [];
        const upcoming = all.filter((b) => isBatchOpenForRegistration(b));
        const open = upcoming.filter((b) => b.registration_status === 'OPEN');
        const list = (open.length > 0 ? open : upcoming).slice(0, 8);
        setBatches(list);
        if (open.length > 0) {
          const firstAvail = open.find((b) => b.max_participants - b.registered_count > 0) || open[0];
          setSelectedBatchId((cur) => (cur && open.some((b) => b.id === cur) ? cur : firstAvail.id));
        } else if (list.length > 0) {
          setSelectedBatchId(list[0].id);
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

    api.get('/landing-packages')
      .then((res) => {
        if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
          setLandingPackages(res.data.data);
        }
      })
      .catch(() => {});

    setPriceLoading(true);
    setPriceError(false);
    api.get('/payments/qris-info')
      .then((res) => {
        const data = res.data.data || {};
        setQrisInfo(data);
        if (data.tryout_price) setPrice(Number(data.tryout_price));
        if (data.support_email) setSupportEmail(String(data.support_email));
      })
      .catch(() => {
        setPriceError(true);
      })
      .finally(() => {
        setPriceLoading(false);
      });
  };

  useEffect(() => {
    loadLandingData();
    const socket = getSocket();
    const onPackagesUpdated = (pkgs) => {
      if (Array.isArray(pkgs) && pkgs.length > 0) {
        setLandingPackages(pkgs);
      }
    };
    const onBatchUpdated = (payload) => {
      if (!payload?.batchId) return;
      setBatches((prev) =>
        prev
          .map((b) => (b.id === payload.batchId ? { ...b, ...payload } : b))
          .filter((b) => isBatchOpenForRegistration(b))
      );
    };
    socket.on('packages:updated', onPackagesUpdated);
    socket.on('batch:updated', onBatchUpdated);
    return () => {
      socket.off('packages:updated', onPackagesUpdated);
      socket.off('batch:updated', onBatchUpdated);
    };
  }, []);

  // Visitor, scroll depth, section reach, and booking funnel tracking
  const trackAnalytics = useCallback((payload) => {
    try {
      let sid = sessionStorage.getItem('bc_visitor_sid');
      if (!sid) {
        sid = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
        sessionStorage.setItem('bc_visitor_sid', sid);
      }
      const params = new URLSearchParams(window.location.search);
      const utmSource = params.get('utm_source');
      const ref = document.referrer || '';
      const source = utmSource
        ? utmSource
        : ref.includes('google')
          ? 'Google Search'
          : ref.includes('instagram')
            ? 'Instagram'
            : ref.includes('tiktok')
              ? 'TikTok'
              : ref.includes('facebook')
                ? 'Facebook'
                : 'Organik / Langsung';
      const isMobileUa =
        Boolean(navigator.userAgentData?.mobile) ||
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
      api.post('/analytics/track', {
        session_id: sid,
        source,
        referrer: ref.slice(0, 240) || null,
        device_type: isMobileUa ? 'mobile' : 'desktop',
        ...payload,
      }).catch(() => {});
    } catch {
      // ignore analytics errors
    }
  }, []);

  useEffect(() => {
    const sectionIds = ['hero', 'keunggulan', 'materi', 'harga', 'ulasan', 'form-booking', 'faq'];
    const seenSections = new Set(['hero']);
    let maxScroll = 0;

    const getScrollPct = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) return 100;
      return Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100)));
    };

    const collectVisibleSections = () => {
      let added = false;
      sectionIds.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.9 && rect.bottom >= 0) {
          if (!seenSections.has(id)) {
            seenSections.add(id);
            added = true;
          }
        }
      });
      return added;
    };

    maxScroll = getScrollPct();
    collectVisibleSections();
    trackAnalytics({
      max_scroll_pct: maxScroll,
      sections_seen: Array.from(seenSections),
    });

    let scrollTimer = null;
    const onScroll = () => {
      const pct = getScrollPct();
      const added = collectVisibleSections();
      if (pct > maxScroll || added) {
        if (pct > maxScroll) maxScroll = pct;
        if (!scrollTimer) {
          scrollTimer = setTimeout(() => {
            scrollTimer = null;
            collectVisibleSections();
            trackAnalytics({
              max_scroll_pct: maxScroll,
              sections_seen: Array.from(seenSections),
            });
          }, 500);
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          let added = false;
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.id;
            if (id && !seenSections.has(id)) {
              seenSections.add(id);
              added = true;
            }
          });
          if (added) {
            trackAnalytics({
              sections_seen: Array.from(seenSections),
              max_scroll_pct: maxScroll,
            });
          }
        },
        { threshold: 0.02 }
      );
      sectionIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    }

    const activeTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        trackAnalytics({
          active_seconds_delta: 10,
          max_scroll_pct: maxScroll,
          sections_seen: Array.from(seenSections),
        });
      }
    }, 10000);

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollTimer) clearTimeout(scrollTimer);
      if (observer) observer.disconnect();
      clearInterval(activeTimer);
    };
  }, [trackAnalytics]);

  useEffect(() => {
    if (!checkoutResult || checkoutResult.autoApproved) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [checkoutResult]);

  useEffect(() => {
    if (reviewPaused) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const timer = setInterval(() => {
      setActiveReviewIdx((i) => (i + 1) % 3);
    }, 3000);
    return () => clearInterval(timer);
  }, [reviewPaused]);

  const activeSubtest = SKD_PREVIEW_ITEMS[activeSubtestIdx];
  const activeMaterial = SKD_PREVIEW_ITEMS[activeMaterialIdx];
  const activeThreshold = FORMATION_THRESHOLDS.find((f) => f.id === formationTrack) || FORMATION_THRESHOLDS[0];
  const openBatches = batches.filter((b) => ['OPEN', 'FULL'].includes(b.registration_status));
  const selectedBookingBatch = openBatches.find((b) => b.id === selectedBatchId) || openBatches[0] || null;
  const isBookingBatchFree = Boolean(selectedBookingBatch?.is_free || selectedBookingBatch?.period?.is_free);
  const bundlePackage = landingPackages.find((p) => String(p.key || '').toUpperCase() === 'MODUL_SERTIFIKAT');
  const bundlePrice = bundlePackage && Number(bundlePackage.price) > 0 ? Number(bundlePackage.price) : 30000;
  const regularBatchPrice = selectedBookingBatch
    ? (isBookingBatchFree ? 0 : Number(selectedBookingBatch.price ?? selectedBookingBatch.period?.price ?? price ?? 0))
    : Number(price ?? 0);
  const bookingBasePrice = isBookingBatchFree
    ? 0
    : selectedPlan === 'MODUL_SERTIFIKAT'
      ? bundlePrice
      : regularBatchPrice;
  const bookingFinalPrice = voucherPreview ? Number(voucherPreview.final_amount) : bookingBasePrice;

  const handleCheckVoucher = async () => {
    if (!selectedBatchId || !bookingVoucher.trim()) return;
    setCheckingVoucher(true);
    setVoucherErr('');
    setVoucherPreview(null);
    try {
      const res = await api.post(`/batches/${selectedBatchId}/validate-voucher`, {
        code: bookingVoucher.trim(),
        package_plan: selectedPlan,
      });
      setVoucherPreview(res.data.data);
    } catch (err) {
      setVoucherErr(err.response?.data?.message || 'Kode voucher tidak valid.');
    } finally {
      setCheckingVoucher(false);
    }
  };

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setTimeout(() => setOtpCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const handleSendBookingOtp = async () => {
    const normalizedEmail = bookingForm.email.trim().toLowerCase();
    setBookingError('');
    setOtpFeedback('');
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setBookingError('Masukkan alamat email yang valid terlebih dahulu.');
      return false;
    }
    setOtpSending(true);
    try {
      const res = await api.post('/auth/send-register-otp', {
        email: normalizedEmail,
        full_name: bookingForm.full_name.trim() || undefined,
      });
      setOtpSentEmail(normalizedEmail);
      setOtpCooldown(45);
      setOtpFeedback(res.data?.message || `Kode OTP 6 digit dikirim ke ${normalizedEmail}.`);
      return true;
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Gagal mengirim kode OTP ke email.');
      return false;
    } finally {
      setOtpSending(false);
    }
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setBookingError('');
    if (!bookingForm.full_name.trim() || bookingForm.full_name.trim().length < 3) {
      setBookingError('Nama lengkap minimal 3 karakter.');
      return;
    }
    const normalizedEmail = bookingForm.email.trim().toLowerCase();
    if (!normalizedEmail) {
      setBookingError('Email wajib diisi.');
      return;
    }
    if (!bookingForm.whatsapp.trim() || bookingForm.whatsapp.trim().length < 9) {
      setBookingError('Nomor WhatsApp minimal 9 digit.');
      return;
    }
    if (bookingForm.password.length < 8) {
      setBookingError('Password minimal 8 karakter.');
      return;
    }
    if (bookingForm.password !== bookingForm.confirm_password) {
      setBookingError('Konfirmasi password tidak cocok.');
      return;
    }
    if (!selectedBookingBatch) {
      setBookingError('Silakan pilih jadwal batch yang tersedia.');
      return;
    }

    if (otpSentEmail !== normalizedEmail) {
      await handleSendBookingOtp();
      return;
    }

    const cleanOtp = emailOtp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setBookingError('Masukkan 6 digit kode OTP yang dikirim ke email Anda.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const res = await api.post('/auth/register-and-buy', {
        full_name: bookingForm.full_name.trim(),
        email: normalizedEmail,
        whatsapp: bookingForm.whatsapp.trim(),
        password: bookingForm.password,
        confirm_password: bookingForm.confirm_password,
        email_otp: cleanOtp,
        batch_id: selectedBookingBatch.id,
        formation_track: bookingFormation,
        package_plan: selectedPlan,
        voucher_code: bookingVoucher.trim() || null,
        referral_code: normalizeReferralCode(bookingReferral) || null,
      });
      const data = res.data.data;
      establishSession(data);
      if (data.qrisInfo) setQrisInfo(data.qrisInfo);
      setCheckoutResult(data);
      const checkoutValue = Number(data?.payment?.total_amount || getPlanDefaultValue(selectedPlan));
      trackMetaEvent('CompleteRegistration', {
        content_name: selectedBookingBatch?.name || selectedPlan,
        currency: 'IDR',
        value: checkoutValue,
      });
      trackMetaInitiateCheckout({
        plan: selectedPlan,
        batchName: selectedBookingBatch?.name,
        value: checkoutValue,
      });
      if (data?.autoApproved) {
        trackMetaPurchase({
          plan: selectedPlan,
          batchName: selectedBookingBatch?.name,
          value: checkoutValue,
          paymentId: data?.payment?.id,
        });
      }
      trackAnalytics({
        submitted_form: true,
        started_form: true,
        viewed_form: true,
        selected_interest: selectedBookingBatch?.name || null,
      });
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Registrasi dan pemesanan batch gagal.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCopyNominal = async (amount) => {
    try {
      await navigator.clipboard.writeText(String(amount));
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    } catch {
      setBookingError(`Salin nominal manual: ${amount}`);
    }
  };

  const handleUploadProof = async (file) => {
    if (!file || !checkoutResult?.payment?.id) return;
    setUploadingProof(true);
    setBookingError('');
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
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploadingProof(false);
    }
  };

  const scrollToForm = (e, plan) => {
    if (plan) {
      setSelectedPlan(plan);
      trackMetaViewContent({
        contentName: plan,
        value: getPlanDefaultValue(plan),
      });
    }
    const el = document.getElementById('form-booking');
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFEFF] text-[#1E2030]">
      <PublicNavbar />

      <main>
        {/* Hero Section */}
        <section id="hero" className="relative overflow-hidden bg-[#FDFEFF] pt-4 pb-10 sm:pt-8 lg:pb-12">
          {/* Flat-bottom, Diagonal-top Blue Band */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute right-0 left-[max(2rem,calc((100vw-1220px)/2+1.5rem))] top-[262px] bottom-4 pointer-events-none"
          >
            <svg
              viewBox="0 0 1200 390"
              preserveAspectRatio="none"
              className="w-full h-full drop-shadow-[0_24px_50px_rgba(37,99,235,0.20)]"
            >
              <defs>
                <linearGradient id="heroBandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
              </defs>
              <path
                d="M 0 162 C 0 130 16 116 46 113 L 1200 0 L 1200 390 L 44 390 C 16 390 0 374 0 346 Z"
                fill="url(#heroBandGrad)"
              />
            </svg>
          </div>

          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-6 items-start">
              {/* LEFT COLUMN: Vertical Section Rail + Hero Copy + Lower Band 2 Pillars */}
              <div className="lg:col-span-5 flex flex-col justify-between">
                {/* Upper White Zone */}
                <div className="pt-4 sm:pt-8 lg:pt-10 pb-6 lg:pb-28 flex items-start gap-5">
                  {/* Subtle Vertical Left Navigation Rail (Desktop XL) */}
                  <nav
                    aria-label="Pintasan bagian halaman"
                    className="hidden xl:flex flex-col items-center gap-4 pr-5 border-r border-slate-200/70 pt-1 text-[#9CA3AF]"
                  >
                    <a href="#keunggulan" aria-label="Keunggulan Sistem CAT" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#form-booking" aria-label="Jadwal Batch Tryout" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#materi" aria-label="Materi SKD CPNS" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#faq" aria-label="Pertanyaan Umum" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <Settings className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </nav>

                  <div className="pb-6 sm:pb-8 lg:pb-12">
                    <h1 className="text-[32px] sm:text-[40px] lg:text-[44px] font-extrabold leading-[1.12] tracking-[-0.025em]">
                      <span className="block text-[#1E2030]">Tryout CAT SKD</span>
                      <span className="block text-[#2563EB] mt-0.5">CPNS 2026 Online</span>
                    </h1>

                    <p className="mt-3.5 text-[14px] text-[#525866] leading-[1.6] max-w-[330px]">
                      Bintang CASN adalah platform tryout CPNS online berstandar CAT BKN dengan 110 soal TWK, TIU, dan TKP berdurasi 100 menit serta pembahasan lengkap.
                    </p>

                    <p className="mt-2.5 text-xs font-bold text-[#1D4ED8] max-w-[330px]">
                      Hanya Rp 25.000 / sesi · 5.000+ peserta terdaftar
                    </p>

                    <div className="mt-5">
                      {user ? (
                        <Link
                          to={isAdmin ? '/admin' : '/dashboard'}
                          className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-[13px] font-bold shadow-[0_14px_28px_-6px_rgba(37,99,235,0.45)] hover:opacity-95 transition-opacity"
                        >
                          <span>Buka Dashboard</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      ) : (
                        <Link
                          to="/register"
                          className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-[13px] font-bold shadow-[0_14px_28px_-6px_rgba(37,99,235,0.45)] hover:opacity-95 transition-opacity"
                        >
                          <span>Daftar & Mulai</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Lower Left inside Angled Band (Desktop) */}
                <div className="hidden lg:grid grid-cols-2 gap-7 pt-14 pb-10 lg:pl-12 text-white">
                  <div>
                    <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center mb-3">
                      <Clock className="w-4 h-4 text-white" aria-hidden="true" />
                    </div>
                    <h2 className="text-[13px] font-bold text-white">Timer Sinkron Server</h2>
                    <p className="mt-1.5 text-[11px] text-[#EFF6FF] leading-relaxed">
                      Durasi 100 menit berjalan serentak per batch dengan simpan otomatis.
                    </p>
                  </div>

                  <div>
                    <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center mb-3">
                      <Layers className="w-4 h-4 text-white" aria-hidden="true" />
                    </div>
                    <h2 className="text-[13px] font-bold text-white">Drilling & Pembahasan</h2>
                    <p className="mt-1.5 text-[11px] text-[#EFF6FF] leading-relaxed">
                      Latihan mandiri per topik TWK, TIU, TKP lengkap evaluasi skor.
                    </p>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Sleek White Phone + Staggered Floating Cards + Lower Info Row */}
              <div className="lg:col-span-7 flex flex-col items-center lg:items-start">
                <div className="w-full flex flex-col md:flex-row items-center md:items-start justify-center lg:justify-start gap-5 xl:gap-7">
                  {/* Upright Tall Realistic iPhone Hardware Mockup (1:2.15 proportions) */}
                  <div className="relative shrink-0 w-[230px] sm:w-[238px]">
                    {/* Subtle Secondary Card Peeking Behind Top-Right Edge of Phone (Desktop) */}
                    <div
                      aria-hidden="true"
                      className="hidden xl:block absolute -right-12 top-12 w-32 h-24 rounded-2xl bg-white/90 shadow-[0_14px_34px_-12px_rgba(30,64,175,0.12)] -z-10 p-3"
                    >
                      <div className="w-16 h-2 rounded-full bg-slate-200/80" />
                      <div className="w-20 h-1.5 rounded-full bg-slate-100 mt-2" />
                      <div className="w-12 h-1.5 rounded-full bg-slate-100 mt-1.5" />
                    </div>

                    {/* Small Overlapping Pill on Left Margin */}
                    <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white shadow-[0_14px_34px_-6px_rgba(30,64,175,0.22)] ring-1 ring-slate-100 absolute -left-14 top-[43%] z-20">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center text-[9px] font-extrabold">
                        <Check className="w-2.5 h-2.5" aria-hidden="true" />
                      </span>
                      <span className="text-[11px] font-bold text-[#1E2030] font-telemetry whitespace-nowrap">
                        Skor Maks 550
                      </span>
                    </div>

                    {/* Physical Left Side Buttons (Mute & Volume) */}
                    <div aria-hidden="true" className="absolute top-[86px] -left-[4px] w-[4px] h-5 rounded-l-sm bg-[#94A3B8]" />
                    <div aria-hidden="true" className="absolute top-[120px] -left-[4px] w-[4px] h-8 rounded-l-sm bg-[#94A3B8]" />
                    <div aria-hidden="true" className="absolute top-[162px] -left-[4px] w-[4px] h-8 rounded-l-sm bg-[#94A3B8]" />
                    {/* Physical Right Side Power Button */}
                    <div aria-hidden="true" className="absolute top-[134px] -right-[4px] w-[4px] h-12 rounded-r-sm bg-[#94A3B8]" />

                    {/* Outer Silver-Titanium Metallic Rim */}
                    <div className="rounded-[38px] p-[2.5px] bg-gradient-to-br from-[#F8FAFC] via-[#94A3B8] to-[#475569] shadow-[0_32px_72px_-16px_rgba(30,64,175,0.28)]">
                      {/* Thin Dark Glass Bezel */}
                      <div className="rounded-[35.5px] p-[5px] bg-[#141722]">
                        {/* Inner Phone Screen */}
                        <div className="rounded-[30.5px] bg-[#EFF6FF] overflow-hidden flex flex-col justify-between min-h-[480px]">
                          <div>
                            {/* Dynamic Island & iOS Status Bar */}
                            <div className="px-4 pt-2.5 pb-1 flex items-center justify-between text-[9px] font-bold text-[#1E2030]">
                              <span className="font-telemetry">09:41</span>
                              <span className="w-14 h-3.5 rounded-full bg-[#141722]" aria-hidden="true" />
                              <span className="font-telemetry">5G</span>
                            </div>

                            {/* Mobile Web Browser URL Bar */}
                            <div className="mx-3 mt-1 mb-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center gap-1 text-[8.5px] font-telemetry text-[#525866]">
                              <Lock className="w-2.5 h-2.5 text-[#15803D]" aria-hidden="true" />
                              <span>bintangcans.com</span>
                            </div>

                            {/* Phone Top Header (No Brand Logo/Name) */}
                            <div className="px-4 pt-2 pb-1.5 flex items-center justify-between">
                              <span className="text-[10.5px] font-extrabold tracking-tight text-[#1E2030]">
                                Simulasi CAT SKD
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] text-[8px] font-bold">
                                SIAP UJIAN
                              </span>
                            </div>

                            {/* Phone Greeting */}
                            <div className="px-4 pt-1 pb-2.5">
                              <p className="text-[10px] text-[#64697D] font-medium">Jadwal Tryout Anda</p>
                              <p className="text-[13px] font-extrabold text-[#1E2030] leading-tight">Tryout Akbar SKD 2026</p>
                            </div>

                            {/* Phone Featured Card */}
                            <div className="mx-3 mb-2.5 p-3 rounded-[18px] bg-[#2563EB] text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.5)]">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                                  <LayoutGrid className="w-3 h-3 text-white" aria-hidden="true" />
                                </span>
                                <div>
                                  <p className="text-[10.5px] font-bold leading-snug">CAT SKD Serentak</p>
                                  <p className="text-[9px] text-[#DBEAFE] font-telemetry">110 Soal · 100 Menit</p>
                                </div>
                              </div>
                              <div className="mt-3.5 flex items-center justify-between">
                                {user ? (
                                  <Link
                                    to={isAdmin ? '/admin' : '/dashboard/batches'}
                                    className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-white hover:bg-[#EFF6FF] text-[9.5px] font-bold text-[#1D4ED8] transition-colors"
                                  >
                                    Mulai Ujian
                                  </Link>
                                ) : (
                                  <Link
                                    to="/register"
                                    className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-white hover:bg-[#EFF6FF] text-[9.5px] font-bold text-[#1D4ED8] transition-colors"
                                  >
                                    Mulai Ujian
                                  </Link>
                                )}
                                <svg width="52" height="16" viewBox="0 0 56 18" fill="none" aria-hidden="true">
                                  <rect x="2" y="10" width="2.5" height="6" rx="1" fill="white" fillOpacity="0.45" />
                                  <rect x="7" y="7" width="2.5" height="9" rx="1" fill="white" fillOpacity="0.6" />
                                  <rect x="12" y="11" width="2.5" height="5" rx="1" fill="white" fillOpacity="0.45" />
                                  <rect x="17" y="5" width="2.5" height="11" rx="1" fill="white" fillOpacity="0.75" />
                                  <rect x="22" y="8" width="2.5" height="8" rx="1" fill="white" fillOpacity="0.55" />
                                  <path d="M30 14L38 8L43 11L53 3" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                  <path d="M49 3H53V7" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </div>
                            </div>

                            {/* Phone Bottom White Sheet */}
                            <div className="bg-[#F4F8FF] rounded-t-[22px] px-3 pt-7 pb-3">
                              <div className="flex items-center justify-between px-1 mb-2">
                                <span className="text-[10px] font-bold text-[#1E2030]">Subtes SKD</span>
                                <span className="text-[9px] font-semibold text-[#2563EB]">Rincian</span>
                              </div>

                              <div className="space-y-1.5" role="tablist" aria-label="Pilih subtes SKD untuk melihat rincian">
                                {SKD_PREVIEW_ITEMS.map((item, idx) => {
                                  const selected = idx === activeSubtestIdx;
                                  return (
                                    <button
                                      key={item.code}
                                      type="button"
                                      role="tab"
                                      aria-selected={selected}
                                      onClick={() => setActiveSubtestIdx(idx)}
                                      className={`w-full text-left rounded-xl px-2 py-2 flex items-center justify-between gap-1.5 transition-all ${
                                        selected
                                          ? 'bg-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.20)] ring-1 ring-[#BFDBFE]'
                                          : 'bg-white/90 hover:bg-white shadow-[0_2px_8px_rgba(31,34,51,0.03)]'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span
                                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-extrabold shrink-0 ${
                                            selected ? 'bg-[#2563EB] text-white' : 'bg-[#EFF6FF] text-[#2563EB]'
                                          }`}
                                        >
                                          {item.code}
                                        </span>
                                        <div className="min-w-0">
                                          <p className="text-[10px] font-bold text-[#1E2030] leading-none whitespace-nowrap">
                                            {item.shortName}
                                          </p>
                                          <p className="text-[8.5px] text-[#64697D] mt-1 font-telemetry">
                                            {item.count} · Maks {item.max}
                                          </p>
                                        </div>
                                      </div>
                                      <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-bold font-telemetry shrink-0 ${item.badgeClass}`}>
                                        PG {item.pg}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          {/* Phone Bottom Nav Bar & iOS Home Indicator */}
                          <div className="bg-white border-t border-slate-100/80 pt-2.5 pb-1.5 px-6 space-y-1.5">
                            <div className="flex items-center justify-between text-[#9AA0B4]">
                              <Home className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                              <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            </div>
                            <div className="flex justify-center">
                              <span className="w-16 h-1 rounded-full bg-slate-300" aria-hidden="true" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Two Staggered Floating White Cards beside the Phone */}
                  <div className="w-full max-w-[300px] md:w-[255px] xl:w-[280px] flex flex-col gap-5 md:pt-8">
                    <div className="bg-white/95 rounded-2xl p-4 shadow-[0_18px_44px_-14px_rgba(30,64,175,0.12)] md:ml-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1E2030]">
                          Ringkasan {activeSubtest.code}
                        </span>
                        <span className="text-[10px] font-bold text-[#2563EB] font-telemetry">
                          PG {activeSubtest.pg}/{activeSubtest.max}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#525866] leading-relaxed">
                        {activeSubtest.summary}
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold text-[#2563EB]">
                        {activeSubtest.scoring}
                      </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 shadow-[0_20px_48px_-14px_rgba(30,64,175,0.16)] md:mr-4">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <span className="text-xs font-extrabold text-[#1E2030]">
                          Kisi-Kisi {activeSubtest.code}
                        </span>
                        <a href="#materi" className="text-[10px] font-bold text-[#2563EB] hover:underline">
                          + Semua &gt;
                        </a>
                      </div>
                      <ul className="mt-3 space-y-2.5">
                        {activeSubtest.topics.map((topic, tIdx) => (
                          <li key={topic} className="flex items-start gap-2.5 text-[11px] text-[#525866] leading-snug">
                            {tIdx === 0 ? (
                              <span className="w-4 h-4 rounded-full bg-[#2563EB] text-white inline-flex items-center justify-center shrink-0 mt-0.5">
                                <Check className="w-2.5 h-2.5" aria-hidden="true" />
                              </span>
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span>{topic}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Lower Right inside Flat-Bottom Band */}
                <a
                  href="#form-booking"
                  className="hidden lg:inline-flex items-center gap-4 pt-9 pb-10 pl-1 text-white group"
                >
                  <div className="flex items-center -space-x-2">
                    <span className="w-9 h-9 rounded-full bg-white text-[#2563EB] border-2 border-[#1D4ED8] flex items-center justify-center shadow-xs">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] border-2 border-[#1D4ED8] flex items-center justify-center shadow-xs">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="w-9 h-9 rounded-full bg-[#E0F2FE] text-[#0369A1] border-2 border-[#1D4ED8] flex items-center justify-center shadow-xs">
                      <Award className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="w-9 h-9 rounded-full bg-[#1E40AF] text-white border-2 border-[#1D4ED8] flex items-center justify-center text-[10px] font-bold font-telemetry">
                      110
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white group-hover:underline">
                      {batchesLoading
                        ? 'Memeriksa jadwal batch terbuka...'
                        : batchesError
                          ? '110 Soal SKD · 100 Menit · Skor Maks 550'
                          : batches.length > 0
                            ? `${batches.length} Jadwal Batch Tryout Terbuka`
                            : 'Mode Drilling Mandiri Siap Dipakai'}
                    </p>
                    <p className="text-[11px] text-[#DBEAFE]">
                      Kuota maks. 100 peserta per batch · Cek jadwal
                    </p>
                  </div>
                </a>
              </div>
            </div>

            {/* Mobile & Tablet Blue Feature Band (< lg) */}
            <div className="lg:hidden mt-6 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-5 sm:p-6 text-white space-y-5 shadow-md">
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center mb-2.5">
                    <Clock className="w-4 h-4 text-white" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-bold text-white">Timer Sinkron Server</h2>
                  <p className="mt-1 text-xs text-[#EFF6FF] leading-relaxed">
                    Durasi 100 menit berjalan serentak per batch dengan penyimpanan jawaban otomatis.
                  </p>
                </div>
                <div>
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center mb-2.5">
                    <Layers className="w-4 h-4 text-white" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-bold text-white">Drilling & Pembahasan</h2>
                  <p className="mt-1 text-xs text-[#EFF6FF] leading-relaxed">
                    Latihan mandiri per topik TWK, TIU, TKP lengkap dengan evaluasi ambang batas.
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-semibold text-white font-telemetry">
                  {batchesLoading
                    ? 'Memeriksa jadwal batch terbuka...'
                    : batchesError
                      ? '110 Soal SKD · 100 Menit · Skor Maks 550'
                      : batches.length > 0
                        ? `${batches.length} Jadwal Batch Terbuka`
                        : 'Mode Drilling Mandiri Siap Dipakai'}
                </p>
                <a
                  href="#form-booking"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-white text-[#1D4ED8] text-xs font-bold"
                >
                  Cek Jadwal Batch
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Keunggulan & Pratinjau CAT + Ambang Batas (Asymmetric 3-Column Showcase) */}
        <section id="keunggulan" className="scroll-mt-20 py-16 sm:py-20 bg-white">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Interactive Visual Showcase Card */}
            <div className="lg:col-span-5">
              <div className="rounded-[28px] bg-[#F4F8FF] p-5 sm:p-6">
                {/* Switcher: Simulasi Soal CAT vs Grafik Ambang Batas */}
                <div className="inline-flex p-1 rounded-xl bg-white shadow-xs mb-4" role="tablist" aria-label="Pilih mode pratinjau fitur">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={showcaseMode === 'CAT'}
                    onClick={() => setShowcaseMode('CAT')}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors ${
                      showcaseMode === 'CAT' ? 'bg-[#2563EB] text-white' : 'text-[#525866] hover:text-[#1E2030]'
                    }`}
                  >
                    Contoh Soal CAT
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={showcaseMode === 'PG'}
                    onClick={() => setShowcaseMode('PG')}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors ${
                      showcaseMode === 'PG' ? 'bg-[#2563EB] text-white' : 'text-[#525866] hover:text-[#1E2030]'
                    }`}
                  >
                    Grafik Ambang Batas
                  </button>
                </div>

                {showcaseMode === 'CAT' ? (
                  <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-[0_18px_40px_-14px_rgba(30,64,175,0.12)] space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] font-bold">
                        Soal {MINI_CAT_QUESTION.number} · {MINI_CAT_QUESTION.category}
                      </span>
                      <span className="text-[#525866] font-medium">{MINI_CAT_QUESTION.subcategory}</span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-[#1E2030] font-medium leading-relaxed">
                      {MINI_CAT_QUESTION.prompt}
                    </p>
                    <div className="space-y-2">
                      {MINI_CAT_QUESTION.options.map((opt) => {
                        const selected = miniCatSelected === opt.key;
                        const isCorrect = opt.key === MINI_CAT_QUESTION.correctKey;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setMiniCatSelected(opt.key)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-colors ${
                              selected
                                ? isCorrect
                                  ? 'bg-[#ECFDF5] border-[#15803D] text-[#1E2030]'
                                  : 'bg-[#EFF6FF] border-[#2563EB] text-[#1E2030]'
                                : 'bg-[#FAFAFD] border-slate-100 hover:bg-[#F4F8FF] text-[#1E2030]'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                selected ? 'bg-[#2563EB] text-white' : 'bg-white text-[#2563EB] border border-slate-200'
                              }`}
                            >
                              {opt.key}
                            </span>
                            <span className="leading-snug">{opt.text}</span>
                          </button>
                        );
                      })}
                    </div>
                    {miniCatSelected && (
                      <p className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#15803D] text-[11px] font-medium leading-snug">
                        {MINI_CAT_QUESTION.explanation}
                      </p>
                    )}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setMiniCatFlagged((v) => !v)}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-[11px] font-semibold border transition-colors ${
                          miniCatFlagged
                            ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
                            : 'bg-white text-[#525866] border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Flag className="w-3 h-3" aria-hidden="true" />
                        <span>{miniCatFlagged ? 'Ditandai Ragu' : 'Ragu-ragu'}</span>
                      </button>
                      <span className="text-[11px] text-[#525866]">Klik opsi untuk cek skor</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-[0_18px_40px_-14px_rgba(30,64,175,0.12)] space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#1E2030]">Perbandingan Target Nilai SKD</span>
                      <span className="text-[11px] font-bold text-[#2563EB] font-telemetry">Maks 550</span>
                    </div>
                    {[
                      { label: 'TWK', pg: 65, max: 150, pct: 43 },
                      { label: 'TIU', pg: 80, max: 175, pct: 46 },
                      { label: 'TKP', pg: 166, max: 225, pct: 74 },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#1E2030]">{row.label}</span>
                          <span className="text-[#525866] font-telemetry">Ambang Batas {row.pg} / {row.max}</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#DBEAFE] overflow-hidden">
                          <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${row.pct}%` }} />
                        </div>
                      </div>
                    ))}
                    <p className="text-[11px] text-[#525866] pt-1 border-t border-slate-100">
                      Setiap akhir tryout menampilkan grafik nilai Anda dibanding ambang batas jalur formasi pilihan.
                    </p>
                  </div>
                )}

                {/* Bottom Visual Accent Row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="px-3.5 py-2.5 rounded-2xl bg-white shadow-xs flex items-end gap-1.5" aria-hidden="true">
                    {[14, 22, 18, 28, 20, 26, 32].map((h, i) => (
                      <span
                        key={i}
                        className={`w-1.5 rounded-full ${i >= 5 ? 'bg-[#2563EB]' : 'bg-[#BFDBFE]'}`}
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#2563EB] bg-white px-3.5 py-2 rounded-2xl shadow-xs">
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Simpan Jawaban Otomatis</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Middle Official Telemetry Numbers */}
            <div className="lg:col-span-3 flex flex-row lg:flex-col gap-8 lg:gap-10 justify-between lg:justify-center lg:pl-4">
              <div>
                <p className="text-4xl sm:text-5xl font-extrabold text-[#1E2030] tracking-tight font-telemetry">110</p>
                <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#2563EB]">Butir Soal SKD</p>
                <p className="mt-1 text-xs text-[#525866] leading-relaxed">
                  Komposisi 30 TWK, 35 TIU, dan 45 TKP dalam durasi 100 menit.
                </p>
              </div>
              <div>
                <p className="text-4xl sm:text-5xl font-extrabold text-[#1E2030] tracking-tight font-telemetry">550</p>
                <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#2563EB]">Skor Maksimal</p>
                <p className="mt-1 text-xs text-[#525866] leading-relaxed">
                  Pembobotan otomatis 5/0 untuk TWK & TIU serta skala 1 sampai 5 untuk TKP.
                </p>
              </div>
            </div>

            {/* Right 3 System Pillars */}
            <div className="lg:col-span-4 space-y-6">
              <div>
                <h2 className="text-base font-extrabold text-[#1E2030]">Ujian Serentak & Anti-Cheating</h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[#525866] leading-relaxed">
                  Mode fullscreen wajib, deteksi pindah tab, blokir copy-paste, serta sinkronisasi waktu server untuk keadilan tiap batch.
                </p>
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#1E2030]">Drilling Mandiri per Subkategori</h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[#525866] leading-relaxed">
                  Latih kelemahan spesifik seperti silogisme, deret numerik, atau pelayanan publik lengkap dengan pembahasan teks dan video.
                </p>
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#1E2030]">Analitik Waktu & Sertifikat QR</h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[#525866] leading-relaxed">
                  Evaluasi kecepatan menjawab per subtes, saring soal yang masih salah, dan unduh ringkasan sertifikat PDF ber-QR.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Kurikulum & Sistem Latihan Terstruktur (Soft Blue Showcase) */}
        <section id="program" className="scroll-mt-20 py-16 sm:py-20 bg-[#F4F8FF]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy & Interactive Mode Tabs */}
            <div className="lg:col-span-6 space-y-6">
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold leading-tight tracking-tight text-[#1E2030]">
                Dua Mode Latihan
                <span className="block text-[#2563EB]">Tryout & Drilling Terarah</span>
              </h2>
              <p className="text-sm sm:text-base text-[#525866] leading-relaxed max-w-xl">
                Persiapan CPNS yang efektif memadukan simulasi ujian penuh berbatas waktu dengan latihan intensif per topik kelemahan.
              </p>

              {/* Mode Switcher */}
              <div className="inline-flex p-1 rounded-xl bg-white shadow-xs border border-slate-200/70" role="tablist" aria-label="Pilih mode belajar">
                <button
                  type="button"
                  role="tab"
                  aria-selected={programTab === 'TRYOUT'}
                  onClick={() => setProgramTab('TRYOUT')}
                  className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                    programTab === 'TRYOUT' ? 'bg-[#2563EB] text-white' : 'text-[#525866] hover:text-[#1E2030]'
                  }`}
                >
                  Tryout Batch Serentak
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={programTab === 'DRILLING'}
                  onClick={() => setProgramTab('DRILLING')}
                  className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                    programTab === 'DRILLING' ? 'bg-[#2563EB] text-white' : 'text-[#525866] hover:text-[#1E2030]'
                  }`}
                >
                  Drilling Soal Mandiri
                </button>
              </div>

              <div className="space-y-5 pt-2">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-white text-[#2563EB] shadow-sm flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#1E2030]">
                      {programTab === 'TRYOUT' ? 'Simulasi CAT Serentak Hingga 7 Batch Harian' : 'Atur Topik, Kesulitan & Jumlah Soal Sendiri'}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#525866] leading-relaxed">
                      {programTab === 'TRYOUT'
                        ? 'Paket soal diacak antar-batch dengan komposisi setara, pengatur ukuran teks A-/A/A+, zoom gambar figural, serta simpan jawaban offline.'
                        : 'Pilih kategori TWK, TIU, atau TKP beserta subkategori spesifik, tingkat kesulitan, dan durasi latihan singkat kapan saja.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-white text-[#2563EB] shadow-sm flex items-center justify-center shrink-0">
                    <FileDown className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#1E2030]">
                      {programTab === 'TRYOUT' ? 'Ranking Batch, Periode & Sertifikat PDF QR' : 'Pembahasan Lengkap & Video Materi'}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#525866] leading-relaxed">
                      {programTab === 'TRYOUT'
                        ? 'Pantau peringkat per batch dan periode, tinjau waktu pengerjaan tiap subtes, dan verifikasi keaslian sertifikat melalui kode QR.'
                        : 'Selesai berlatih, langsung telaah kunci jawaban, penjelasan terstruktur, dan video pembahasan pada butir soal yang tersedia.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Connected Floating UI Cards */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-[440px] rounded-[32px] bg-[#DBEAFE]/60 p-6 sm:p-8 space-y-5">
                <div className="bg-white rounded-2xl p-4 shadow-[0_16px_38px_-14px_rgba(30,64,175,0.12)] flex items-center justify-between gap-3 sm:ml-6">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-[#1E2030]">
                        {programTab === 'TRYOUT' ? 'Ruang CAT Serentak' : 'Sesi Drilling Terfokus'}
                      </p>
                      <p className="text-[11px] text-[#525866] font-telemetry">
                        {programTab === 'TRYOUT' ? '110 Soal · 100 Menit · Auto-Save' : 'TWK / TIU / TKP · 15–30 Soal'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] text-[10px] font-bold">
                    Aktif
                  </span>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-[0_18px_42px_-14px_rgba(30,64,175,0.14)] sm:mr-8">
                  <p className="text-xs font-extrabold text-[#1E2030]">Analitik Hasil & Subkategori</p>
                  <p className="mt-1 text-[11px] text-[#525866] leading-relaxed">
                    {programTab === 'TRYOUT'
                      ? 'Perbandingan nilai TWK, TIU, TKP terhadap ambang batas jalur formasi beserta lama waktu per bagian.'
                      : 'Tinjau riwayat skor sesi drilling sebelumnya untuk melihat peningkatan akurasi pada topik yang lemah.'}
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-[0_18px_42px_-14px_rgba(30,64,175,0.14)] flex items-center justify-between gap-3 sm:ml-10">
                  <div>
                    <p className="text-[11px] font-semibold text-[#525866]">Ringkasan Evaluasi Digital</p>
                    <p className="text-sm font-extrabold text-[#1E2030] font-telemetry mt-0.5">
                      Sertifikat PDF + Verifikasi QR
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#15803D] text-[10px] font-bold shrink-0">
                    Siap Unduh
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Mid-Page Rounded Blue Banner with Protruding Tall 3D iPhone */}
        <section className="py-20 sm:py-24 lg:py-28 bg-white overflow-x-clip">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[32px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] px-6 py-10 sm:px-10 lg:px-14 lg:py-11 text-white shadow-[0_24px_60px_-20px_rgba(29,78,216,0.38)] grid lg:grid-cols-12 gap-8 items-center">
              {/* Left Tilted Tall 3D iPhone (1:2.15 aspect ratio, protruding cleanly above & below) */}
              <div className="lg:col-span-5 flex justify-center lg:-my-24">
                <div className="relative w-[224px] sm:w-[232px] lg:-rotate-[9deg] transition-transform">
                  {/* 3D Left Metallic Side Thickness Layer */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-0 -translate-x-[6px] translate-y-[2px] rounded-[38px] bg-gradient-to-b from-[#CBD5E1] via-[#64748B] to-[#334155]"
                  />

                  {/* 3D Left Physical Side Buttons */}
                  <div
                    aria-hidden="true"
                    className="absolute top-[86px] -left-[9px] w-[4px] h-5 rounded-l-sm bg-[#94A3B8]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-[122px] -left-[9px] w-[4px] h-9 rounded-l-sm bg-[#94A3B8]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-[168px] -left-[9px] w-[4px] h-9 rounded-l-sm bg-[#94A3B8]"
                  />

                  {/* Outer Silver-Blue Metallic Rim */}
                  <div className="relative rounded-[38px] p-[2.5px] bg-gradient-to-br from-[#F8FAFC] via-[#94A3B8] to-[#475569] shadow-[-16px_26px_52px_-12px_rgba(15,23,42,0.48)]">
                    {/* Inner Thin Dark Glass Bezel */}
                    <div className="rounded-[35.5px] p-[5px] bg-[#141722]">
                      {/* Tall iPhone Screen (475px height -> true ~1:2.15 phone proportion) */}
                      <div className="rounded-[30.5px] bg-[#F4F8FF] text-[#1E2030] overflow-hidden flex flex-col justify-between min-h-[472px]">
                        <div>
                          {/* Dynamic Island & Status Bar */}
                          <div className="px-4 pt-2.5 pb-1 flex items-center justify-between text-[9px] font-bold text-[#1E2030]">
                            <span className="font-telemetry">09:41</span>
                            <span className="w-14 h-3.5 rounded-full bg-[#141722]" aria-hidden="true" />
                            <span className="font-telemetry">5G</span>
                          </div>

                          {/* Mobile Web Browser URL Bar */}
                          <div className="mx-3.5 mt-1 mb-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center gap-1 text-[8.5px] font-telemetry text-[#525866]">
                            <Lock className="w-2.5 h-2.5 text-[#15803D]" aria-hidden="true" />
                            <span>bintangcans.com/exam/result</span>
                          </div>

                          {/* App Header (No Brand Logo/Name) */}
                          <div className="px-4 pt-1.5 pb-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-[#1E2030] whitespace-nowrap">
                              Hasil & Pembahasan
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] text-[8px] font-bold whitespace-nowrap shrink-0">
                              Lulus PG
                            </span>
                          </div>

                          {/* Score Summary Card (Matches ExamResultPage, Zero Wrapping) */}
                          <div className="mx-3.5 mb-2.5 p-3 rounded-2xl bg-[#2563EB] text-white space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[8px] text-[#DBEAFE] font-bold uppercase tracking-wide whitespace-nowrap">
                                Total Skor SKD
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] text-[7.5px] font-bold whitespace-nowrap shrink-0">
                                Memenuhi PG
                              </span>
                            </div>
                            <p className="text-2xl font-extrabold font-telemetry leading-none">
                              405 <span className="text-[10.5px] font-normal text-[#DBEAFE]">/ 550</span>
                            </p>
                            <p className="text-[8px] text-[#DBEAFE] font-telemetry whitespace-nowrap">
                              Benar 81 · Salah 29 · Kosong 0
                            </p>
                          </div>

                          {/* Subtest 3-Column Grid (Matches Real ExamResultPage Cards) */}
                          <div className="px-3.5 grid grid-cols-3 gap-1.5">
                            {[
                              { label: 'TWK', val: '80', max: '150', pg: 'PG 65' },
                              { label: 'TIU', val: '100', max: '175', pg: 'PG 80' },
                              { label: 'TKP', val: '225', max: '225', pg: 'PG 166' },
                            ].map((s) => (
                              <div
                                key={s.label}
                                className="bg-white rounded-xl p-2 border border-slate-200/80 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[8.5px] font-extrabold text-[#1E2030]">{s.label}</span>
                                  <CheckCircle2 className="w-3 h-3 text-[#16A34A] shrink-0" aria-hidden="true" />
                                </div>
                                <p className="text-[11px] font-extrabold font-telemetry text-[#1E2030] leading-none">
                                  {s.val}<span className="text-[7.5px] font-normal text-[#525866]">/{s.max}</span>
                                </p>
                                <p className="text-[7.5px] font-telemetry text-[#525866]">{s.pg}</p>
                              </div>
                            ))}
                          </div>

                          {/* Real Sample Pembahasan Soal (A-E Options, Matches Real ExamResultPage) */}
                          <div className="mx-3.5 mt-2.5 p-2.5 rounded-2xl bg-white border border-slate-200/80 space-y-1.5 text-[8px]">
                            <div className="flex items-center justify-between gap-1">
                              <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-bold font-telemetry">
                                No. 1 · TWK
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] font-bold">
                                Salah
                              </span>
                            </div>
                            <p className="font-bold text-[#1E2030] leading-snug">
                              Semboyan Bhinneka Tunggal Ika diambil dari kitab...
                            </p>
                            <div className="space-y-1">
                              <div className="px-2 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] font-semibold flex items-center justify-between gap-1">
                                <span>A. Sutasoma</span>
                                <span className="text-[7px] font-bold">Kunci</span>
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] font-semibold flex items-center justify-between gap-1">
                                <span>B. Negarakertagama</span>
                                <span className="text-[7px] font-bold">Anda</span>
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#525866]">
                                C. Pararaton
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#525866]">
                                D. Arjunawiwaha
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#525866]">
                                E. Bharatayuddha
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-[#F4F8FF] border border-[#DBEAFE] text-[#1E2030] leading-snug">
                              <strong className="text-[#1D4ED8]">Pembahasan:</strong> Tertulis dalam Kitab Sutasoma karya Mpu Tantular.
                            </div>
                          </div>
                        </div>

                        {/* Clean iOS Home Indicator Only */}
                        <div className="pt-2 pb-2 bg-[#F4F8FF]">
                          <div className="flex justify-center">
                            <span className="w-16 h-1 rounded-full bg-slate-300" aria-hidden="true" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right CTA Copy */}
              <div className="lg:col-span-7 text-center lg:text-left">
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight">
                  Siap Uji Kesiapan Anda di Simulasi CAT Berikutnya?
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#EFF6FF] leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Buat akun peserta Bintang CASN, coba latihan drilling per topik, atau pesan slot batch tryout serentak langsung dari ponsel maupun laptop Anda.
                </p>
                <div className="mt-7">
                  {user ? (
                    <Link
                      to={isAdmin ? '/admin/batches' : '/dashboard/batches'}
                      className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 rounded-full bg-white text-[#1D4ED8] text-sm font-bold shadow-[0_14px_28px_-6px_rgba(15,23,42,0.28)] hover:bg-[#EFF6FF] transition-colors"
                    >
                      <span>Pilih Jadwal Batch</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link
                      to="/register"
                      className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 rounded-full bg-white text-[#1D4ED8] text-sm font-bold shadow-[0_14px_28px_-6px_rgba(15,23,42,0.28)] hover:bg-[#EFF6FF] transition-colors"
                    >
                      <span>Buat Akun & Daftar Batch</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Ulasan & Pengalaman Simulasi */}
        <section id="ulasan" className="scroll-mt-20 py-16 bg-white">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
            {/* Left: Visual Rating & Evaluation Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl bg-[#EFF6FF] p-6 sm:p-8 border border-[#DBEAFE]">
                <div className="rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white p-6 space-y-4 shadow-[0_20px_44px_-16px_rgba(37,99,235,0.45)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#BFDBFE]">
                      Umpan Balik Simulasi
                    </span>
                    <div className="flex items-center gap-0.5 text-[#FBBF24]" aria-label="5 bintang">
                      {[0, 1, 2, 3, 4].map((s) => (
                        <Star key={s} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                  </div>
                  <p className="text-lg font-extrabold leading-snug">
                    Pengalaman Ujian CAT Mendekati Kondisi Asli
                  </p>
                  <ul className="space-y-2 text-xs text-[#EFF6FF] pt-2 border-t border-white/20">
                    {[
                      'Timer sinkron server & simpan jawaban otomatis',
                      'Evaluasi passing grade per jalur formasi',
                      'Pembahasan terstruktur, modul & sertifikat QR',
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#BFDBFE] shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 rounded-2xl bg-white border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
                  <div>
                    <p className="text-xs font-extrabold text-[#1E2030]">Ulasan Peserta Tryout</p>
                    <p className="text-[11px] text-[#525866]">Dari peserta simulasi CAT SKD Bintang CASN</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold font-telemetry">
                    3 Ulasan
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Quote Carousel (Auto-rotates every 3s) */}
            <div
              className="lg:col-span-7 space-y-6"
              onMouseEnter={() => setReviewPaused(true)}
              onMouseLeave={() => setReviewPaused(false)}
            >
              {(() => {
                const reviews = [
                  {
                    quote:
                      'Tipe soal HOTS TIU dan TWK-nya terasa seperti ujian CAT SKD asli. Dengan timer sinkron server 100 menit, saya sangat terbantu melatih ritme dan manajemen waktu sebelum tes sesungguhnya.',
                    name: 'Raka Pratama',
                    location: 'Analis Kebijakan, Pemprov Jawa Barat (Bandung)',
                    focus: 'Simulasi CAT · Jalur Umum',
                  },
                  {
                    quote:
                      'Soal-soalnya sangat mirip dengan kisi-kisi asli, mulai dari penalaran analitis sampai studi kasus TKP. Saya sangat terbantu dengan pembahasan lengkap serta filter jawaban salahnya untuk mengulang materi yang masih kurang.',
                    name: 'Nadia Kusuma',
                    location: 'Penata Layanan Operasional, Pemkot Surabaya',
                    focus: 'Paket Modul & Sertifikat · Jalur Cumlaude',
                  },
                  {
                    quote:
                      'Selain soalnya mendekati ujian asli, evaluasi skor TWK, TIU, dan TKP langsung dibandingkan dengan passing grade resmi. Saya sangat terbantu memantau perkembangan nilai dari setiap sesi tryout.',
                    name: 'Bagas Permana',
                    location: 'Pranata Komputer Pertama, Pemprov DI Yogyakarta',
                    focus: 'Paket Modul & Sertifikat · Batch Reguler',
                  },
                ];
                const activeReview = reviews[activeReviewIdx] || reviews[0];
                return (
                  <>
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
                      <Quote className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <blockquote className="text-lg sm:text-xl font-bold text-[#1E2030] leading-relaxed">
                      "{activeReview.quote}"
                    </blockquote>
                    <div className="space-y-1">
                      <p className="text-base font-extrabold text-[#1E2030]">{activeReview.name}</p>
                      <p className="text-xs sm:text-sm font-medium text-[#525866]">{activeReview.location}</p>
                      <p className="text-xs font-semibold text-[#2563EB]">{activeReview.focus}</p>
                    </div>
                    <div className="flex items-center justify-between gap-4 pt-2">
                      <div className="flex items-center gap-2" role="tablist" aria-label="Pilih ulasan peserta">
                        {reviews.map((r, idx) => (
                          <button
                            key={r.name}
                            type="button"
                            role="tab"
                            aria-selected={activeReviewIdx === idx}
                            aria-label={`Ulasan ${idx + 1}`}
                            onClick={() => setActiveReviewIdx(idx)}
                            className={`h-2.5 rounded-full transition-all ${
                              activeReviewIdx === idx ? 'w-8 bg-[#2563EB]' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Ulasan sebelumnya"
                          onClick={() => setActiveReviewIdx((i) => (i - 1 + reviews.length) % reviews.length)}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-slate-200 bg-white text-[#1E2030] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Ulasan berikutnya"
                          onClick={() => setActiveReviewIdx((i) => (i + 1) % reviews.length)}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </section>

        {/* Section 6: Kisi-Kisi Materi SKD & Passing Grade per Jalur Formasi */}
        <section id="materi" className="scroll-mt-20 py-16 bg-[#F4F8FF]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2030]">
                Kisi-Kisi Materi & Nilai Ambang Batas SKD
              </h2>
              <p className="mt-2 text-sm text-[#525866] leading-relaxed">
                Sesuaikan target belajar dengan ambang batas jalur formasi Anda dan pelajari cakupan materi tiap subtes.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left: Threshold Matrix per Formation Track */}
              <div className="lg:col-span-6 bg-white rounded-3xl p-6 shadow-[0_18px_44px_-16px_rgba(30,64,175,0.10)] space-y-5">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih jalur formasi CPNS">
                  {FORMATION_THRESHOLDS.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      role="tab"
                      aria-selected={formationTrack === track.id}
                      onClick={() => setFormationTrack(track.id)}
                      className={`min-h-[44px] px-4 rounded-full text-xs font-bold transition-colors ${
                        formationTrack === track.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#EFF6FF] text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  {[
                    { label: 'TWK (30)', val: activeThreshold.twk, max: 'Maks 150' },
                    { label: 'TIU (35)', val: activeThreshold.tiu, max: 'Maks 175' },
                    { label: 'TKP (45)', val: activeThreshold.tkp, max: 'Maks 225' },
                    { label: 'Total Min', val: activeThreshold.total, max: 'Maks 550' },
                  ].map((box) => (
                    <div key={box.label} className="p-3.5 rounded-2xl bg-[#F4F8FF] border border-slate-100">
                      <p className="text-[11px] font-bold text-[#525866]">{box.label}</p>
                      <p className="text-lg sm:text-xl font-extrabold text-[#2563EB] mt-1 font-telemetry">{box.val}</p>
                      <p className="text-[10px] text-[#525866] mt-0.5 font-telemetry">{box.max}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-[#525866] leading-relaxed">
                  {activeThreshold.note} Standar penilaian ini juga digunakan pada halaman hasil evaluasi Bintang CASN sesuai jalur formasi yang Anda pilih.
                </p>
              </div>

              {/* Right: Tabbed SKD Material Breakdown */}
              <div className="lg:col-span-6 bg-white rounded-3xl p-6 shadow-[0_18px_44px_-16px_rgba(30,64,175,0.10)] space-y-5">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih kisi-kisi subtes SKD">
                  {SKD_PREVIEW_ITEMS.map((item, idx) => (
                    <button
                      key={item.code}
                      type="button"
                      role="tab"
                      aria-selected={activeMaterialIdx === idx}
                      onClick={() => setActiveMaterialIdx(idx)}
                      className={`min-h-[44px] px-4 rounded-full text-xs font-bold transition-colors ${
                        activeMaterialIdx === idx
                          ? 'bg-[#1E2030] text-white'
                          : 'bg-[#EFF6FF] text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      {item.code} ({item.count})
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-[#1E2030]">{activeMaterial.name}</h3>
                    <span className="text-xs font-bold text-[#2563EB]">{activeMaterial.scoring}</span>
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#525866] leading-relaxed">{activeMaterial.summary}</p>
                  <ul className="mt-4 space-y-2.5">
                    {activeMaterial.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E2030]">
                        <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: Pricelist, Alur Pendaftaran, Booking Tryout & Pembayaran QRIS */}
        <section id="harga" className="scroll-mt-20 py-16 sm:py-20 bg-white">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {/* Pricelist Header & 2-Card Honest Package Comparison */}
            <div className="space-y-8">
              <div className="text-center max-w-2xl mx-auto">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold tracking-wide">
                  Biaya & Akses Tryout
                </span>
                <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#1E2030]">
                  Pilihan Paket Tryout SKD CPNS
                </h2>
                <p className="mt-2 text-sm text-[#525866] leading-relaxed">
                  Pilih paket simulasi CAT SKD CPNS sesuai kebutuhan Anda. Pembayaran sekali per batch via QRIS dengan kode unik dan dukungan voucher.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto items-stretch">
                {(landingPackages.length > 0
                  ? landingPackages
                  : [
                      {
                        key: 'REGULER',
                        name: 'Paket Tryout Reguler',
                        badge: 'Simulasi CAT',
                        right_label: 'QRIS + Voucher',
                        price: price ?? 25000,
                        original_price: 50000,
                        unit: '/ batch reguler',
                        description: 'Simulasi CAT serentak 110 soal dengan timer sinkron server dan evaluasi skor langsung.',
                        features: [
                          'Simulasi CAT serentak 110 soal (TWK, TIU, TKP) dalam 100 menit',
                          'Timer sinkron server dengan simpan jawaban otomatis',
                          'Evaluasi skor otomatis vs ambang batas jalur formasi',
                          'Pembahasan soal & peringkat peserta per batch',
                        ],
                        cta_label: 'Pilih Paket Reguler',
                        is_featured: false,
                      },
                      {
                        key: 'MODUL_SERTIFIKAT',
                        name: 'Paket Tryout + Modul & Sertifikat',
                        badge: 'Modul & Sertifikat',
                        right_label: 'QRIS + Voucher',
                        price: 30000,
                        original_price: 60000,
                        unit: '/ batch lengkap',
                        description: 'Semua fasilitas tryout serentak ditambah modul materi SKD dan sertifikat skor PDF ber-QR.',
                        features: [
                          'Semua fasilitas Simulasi CAT Serentak 110 soal (100 menit)',
                          'Akses Modul Materi & Latihan Drilling SKD per subtes',
                          'Pembahasan lengkap, filter jawaban salah & analisis waktu per soal',
                          'Peringkat batch per jalur formasi (Umum, Cumlaude, Disabilitas/Papua)',
                          'Sertifikat ringkasan skor PDF dengan kode verifikasi QR',
                        ],
                        cta_label: 'Pilih Paket 30K (Modul & Sertifikat)',
                        is_featured: true,
                      },
                    ]
                ).map((pkg) => {
                  const featured = Boolean(pkg.is_featured);
                  const activePrice = Number(pkg.price) || 0;
                  const strikePrice = Number(pkg.original_price) || 0;
                  const hasStrike = strikePrice > activePrice;

                  return (
                    <div
                      key={pkg.key || pkg.name}
                      className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between ${
                        featured
                          ? 'bg-[#2563EB] text-white shadow-[0_24px_60px_-20px_rgba(37,99,235,0.42)]'
                          : 'bg-[#F4F8FF] border border-slate-200 text-[#1E2030]'
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              featured
                                ? 'bg-[#1E40AF] text-white'
                                : 'bg-white border border-slate-200 text-[#1E2030]'
                            }`}
                          >
                            {pkg.badge || 'Simulasi CAT'}
                          </span>
                          <span className={`text-xs font-semibold ${featured ? 'text-[#EFF6FF]' : 'text-[#525866]'}`}>
                            {pkg.right_label || 'QRIS + Voucher'}
                          </span>
                        </div>
                        <div>
                          <h3 className={`text-xl font-extrabold ${featured ? 'text-white' : 'text-[#1E2030]'}`}>
                            {pkg.name}
                          </h3>
                          {hasStrike && (
                            <div className="mt-2 flex items-center gap-2">
                              <span className={`text-sm font-telemetry line-through ${featured ? 'text-[#DBEAFE]/80' : 'text-slate-400'}`}>
                                {formatRupiah(strikePrice)}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-telemetry ${
                                featured ? 'bg-[#1E40AF] text-[#FEF08A]' : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}>
                                Hemat {Math.round(((strikePrice - activePrice) / strikePrice) * 100)}%
                              </span>
                            </div>
                          )}
                          <div className={`${hasStrike ? 'mt-0.5' : 'mt-2'} flex items-baseline gap-1.5`}>
                            {priceLoading && landingPackages.length === 0 ? (
                              <span className={`text-xl font-bold font-telemetry ${featured ? 'text-[#EFF6FF]' : 'text-[#525866]'}`}>
                                Memuat tarif...
                              </span>
                            ) : (
                              <>
                                <span className={`text-3xl font-extrabold font-telemetry ${featured ? 'text-white' : 'text-[#1E2030]'}`}>
                                  {formatRupiah(activePrice)}
                                </span>
                                <span className={`text-xs font-medium ${featured ? 'text-[#EFF6FF]' : 'text-[#525866]'}`}>
                                  {pkg.unit || '/ batch'}
                                </span>
                              </>
                            )}
                          </div>
                          <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${featured ? 'text-[#EFF6FF]' : 'text-[#525866]'}`}>
                            {pkg.description}
                          </p>
                        </div>
                        <ul className={`space-y-2.5 pt-2 border-t text-xs sm:text-sm ${
                          featured ? 'border-white/20 text-white' : 'border-slate-200/80 text-[#1E2030]'
                        }`}>
                          {(pkg.features || []).map((feat) => (
                            <li key={feat} className="flex items-start gap-2.5">
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 mt-0.5 ${featured ? 'text-[#BFDBFE]' : 'text-[#15803D]'}`}
                                aria-hidden="true"
                              />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6 pt-4">
                        <Link
                          to={`/register?plan=${encodeURIComponent(pkg.key || 'REGULER')}`}
                          className={`w-full inline-flex items-center justify-center min-h-[44px] px-5 rounded-full text-xs sm:text-sm font-bold transition-colors ${
                            featured
                              ? 'bg-white text-[#1D4ED8] hover:bg-[#EFF6FF]'
                              : 'bg-white border border-slate-300 text-[#1E2030] hover:bg-slate-50'
                          }`}
                        >
                          {pkg.cta_label || 'Pilih Paket'}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Alur Pendaftaran + Form Booking & QRIS */}
            <div className="grid lg:grid-cols-12 gap-10 items-start">
            {/* Left: 4 Registration Steps + Live QRIS Info Card */}
            <div className="lg:col-span-5 order-2 lg:order-1 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2030]">
                  Pendaftaran & Pembayaran QRIS
                </h2>
                <p className="mt-2 text-sm text-[#525866] leading-relaxed">
                  Daftar akun sekaligus pesan slot batch tryout dalam satu langkah. QRIS pembayaran langsung muncul setelah formulir dikirim.
                </p>
              </div>

              <ol className="space-y-3">
                {[
                  {
                    step: '01',
                    title: 'Isi Data & Pilih Jadwal Batch',
                    desc: 'Pilih jadwal batch yang masih terbuka serta jalur formasi SKD Anda.',
                  },
                  {
                    step: '02',
                    title: 'Masukkan Kode Voucher (Opsional)',
                    desc: 'Gunakan kode promo yang valid untuk potongan biaya paket tryout.',
                  },
                  {
                    step: '03',
                    title: 'Scan QRIS & Transfer Kode Unik',
                    desc: 'Bayar sesuai nominal persis (termasuk 3 digit unik) dalam 30 menit, lalu unggah bukti.',
                  },
                  {
                    step: '04',
                    title: 'Masuk Ruang CAT & Evaluasi',
                    desc: 'Ikuti ujian serentak sesuai jadwal dan unduh sertifikat skor ber-QR.',
                  },
                ].map((item) => (
                  <li key={item.step} className="p-4 rounded-2xl bg-[#F4F8FF] border border-slate-100 flex items-start gap-3.5">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#2563EB] text-white text-[11px] font-extrabold font-telemetry shrink-0 mt-0.5">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#1E2030]">{item.title}</h3>
                      <p className="text-xs text-[#525866] leading-relaxed mt-0.5">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Live QRIS Merchant Card */}
              <div className="rounded-2xl bg-[#1E2030] text-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                    Metode Pembayaran Resmi
                  </span>
                  <QrCode className="w-4 h-4 text-[#93C5FD]" aria-hidden="true" />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold">{qrisInfo.qris_merchant_name || 'Bintang CASN'}</p>
                    <p className="text-xs text-slate-300 mt-0.5">QRIS Statis + Kode Unik 3 Digit</p>
                  </div>
                  <div className="text-right">
                    {priceLoading ? (
                      <span className="text-xs text-slate-300">Memuat tarif...</span>
                    ) : priceError || price === null ? (
                      <span className="text-xs text-slate-300">Lihat per batch</span>
                    ) : (
                      <>
                        <p className="text-xl font-extrabold font-telemetry">{formatRupiah(price)}</p>
                        <p className="text-[11px] text-slate-300">/ batch reguler</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Real Interactive Registration + Batch Booking + QRIS Checkout */}
            <div
              id="form-booking"
              onFocus={() => trackAnalytics({ started_form: true, selected_interest: selectedBookingBatch?.name || null })}
              className="lg:col-span-7 order-1 lg:order-2 scroll-mt-24"
            >
              {checkoutResult ? (() => {
                const { payment, batch, user: regUser, autoApproved } = checkoutResult;
                const activeQris = checkoutResult.qrisInfo || qrisInfo;
                const expMs = payment?.expires_at ? new Date(payment.expires_at).getTime() : 0;
                const leftSec = expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;

                return (
                  <div className="rounded-3xl bg-white border border-slate-200 shadow-[0_24px_60px_-20px_rgba(30,64,175,0.16)] p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <p className="text-xs font-bold text-[#2563EB] uppercase tracking-wider">Checkout & Pembayaran QRIS</p>
                        <h3 className="text-lg font-extrabold text-[#1E2030] mt-0.5">
                          {autoApproved ? 'Pendaftaran & Paket Aktif' : 'Selesaikan Pembayaran Batch'}
                        </h3>
                      </div>
                      {!autoApproved && expMs > 0 && (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-telemetry font-bold ${leftSec > 0 ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#FEE2E2] text-[#B91C1C]'}`}>
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{leftSec > 0 ? `Batas Bayar ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}</span>
                        </span>
                      )}
                    </div>

                    {autoApproved ? (
                      <div className="p-6 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] space-y-3 text-center">
                        <CheckCircle2 className="w-10 h-10 mx-auto" aria-hidden="true" />
                        <p className="text-base font-extrabold">Slot Tryout Anda Langsung Aktif!</p>
                        <p className="text-xs sm:text-sm">
                          Akun <strong>{regUser?.email}</strong> telah terdaftar pada <strong>{batch?.name}</strong> ({batch?.exam_date}) tanpa biaya tambahan.
                        </p>
                        <Link
                          to="/dashboard"
                          className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-full bg-[#15803D] text-white text-xs font-bold hover:opacity-95"
                        >
                          Masuk ke Dashboard
                        </Link>
                      </div>
                    ) : (
                      <>
                        {bookingError && (
                          <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">{bookingError}</div>
                        )}

                        <div className="grid sm:grid-cols-5 gap-5 items-start">
                          <div className="sm:col-span-2 bg-[#F4F8FF] p-4 rounded-2xl border border-[#DBEAFE] text-center space-y-2.5">
                            <p className="text-xs font-extrabold text-[#1E2030]">
                              {activeQris.qris_merchant_name || 'Bintang CASN'}
                            </p>
                            {activeQris.qris_image_url ? (
                              <>
                                <img
                                  src={activeQris.qris_image_url.startsWith('http') ? activeQris.qris_image_url : `${BASE_ORIGIN}${activeQris.qris_image_url}`}
                                  alt="QRIS Pembayaran Bintang CASN"
                                  width={200}
                                  height={200}
                                  className="w-44 h-44 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-2"
                                />
                                <QrisDownloadButton
                                  imageUrl={activeQris.qris_image_url}
                                  transactionCode={payment?.transaction_code}
                                  className="max-w-[176px] mx-auto"
                                />
                              </>
                            ) : (
                              <div className="w-44 h-44 mx-auto rounded-xl border-2 border-dashed border-slate-300 bg-white flex items-center justify-center text-xs text-[#525866] p-3">
                                QRIS belum diunggah Admin
                              </div>
                            )}
                            <p className="text-[11px] text-[#525866] text-left leading-relaxed">
                              {activeQris.qris_instructions || 'Scan QRIS lalu transfer persis sesuai nominal termasuk 3 digit kode unik.'}
                            </p>
                          </div>

                          <div className="sm:col-span-3 space-y-4">
                            <div className="p-3.5 rounded-2xl bg-[#F4F8FF] border border-slate-100 space-y-1.5 text-xs">
                              <div className="flex justify-between gap-2">
                                <span className="text-[#525866]">Kode Transaksi</span>
                                <span className="font-telemetry font-bold text-[#1E2030]">{payment?.transaction_code}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className="text-[#525866]">Paket Tryout</span>
                                <span className="font-bold text-[#1E2030] text-right">{batch?.name} · {batch?.exam_date}</span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span className="text-[#525866]">Jadwal Sesi</span>
                                <span className="font-telemetry text-[#1E2030]">{formatTimeShort(batch?.start_time)}–{formatTimeShort(batch?.end_time)} WIB</span>
                              </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE]">
                              <p className="text-[11px] font-semibold text-[#1E40AF]">
                                Total Transfer (termasuk kode unik +{payment?.unique_code})
                              </p>
                              <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                                <span className="text-2xl font-extrabold text-[#1D4ED8] font-telemetry">
                                  {formatRupiah(payment?.total_amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyNominal(payment?.total_amount)}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-white border border-[#93C5FD] text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                                >
                                  {copiedNominal ? (
                                    <><Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" /> Tersalin</>
                                  ) : (
                                    <><Copy className="w-3.5 h-3.5" aria-hidden="true" /> Salin Nominal</>
                                  )}
                                </button>
                              </div>
                            </div>

                            {proofUploaded ? (
                              <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] text-xs sm:text-sm">
                                <strong>Bukti transfer berhasil diunggah.</strong> Status transaksi Anda kini menunggu verifikasi admin.
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                <label htmlFor="landing-payer-notes" className="block text-xs font-semibold text-[#1E2030]">
                                  Catatan Pengirim / Nama E-Wallet (Opsional)
                                </label>
                                <input
                                  id="landing-payer-notes"
                                  type="text"
                                  value={payerNotes}
                                  onChange={(e) => setPayerNotes(e.target.value)}
                                  placeholder="Misal: Transfer dari BCA / DANA"
                                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-xs"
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

                            <div className="pt-2 flex flex-wrap gap-2.5 text-xs">
                              <Link
                                to="/dashboard/payments"
                                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#1E2030] text-white font-bold"
                              >
                                Cek Pembayaran Saya
                              </Link>
                              <Link
                                to="/dashboard"
                                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full border border-slate-200 text-[#1E2030] font-bold"
                              >
                                Buka Dashboard
                              </Link>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })() : !user && openBatches.length > 0 ? (
                <form
                  onSubmit={handleBookingSubmit}
                  className="min-w-0 rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-[0_24px_60px_-20px_rgba(30,64,175,0.14)] p-4 sm:p-8 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#1E2030]">Formulir Daftar & Booking Tryout</h3>
                      <p className="text-xs text-[#525866] mt-0.5">
                        Sudah punya akun? <Link to="/login" className="text-[#2563EB] font-bold hover:underline">Masuk di sini</Link>
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold font-telemetry">
                      {selectedPlan === 'MODUL_SERTIFIKAT'
                        ? formatRupiah(30000)
                        : bookingFinalPrice > 0
                          ? formatRupiah(bookingFinalPrice)
                          : 'Cek Batch'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 rounded-xl bg-[#F4F8FF] border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setSelectedPlan('REGULER')}
                      className={`min-h-[48px] py-2 px-2 sm:px-3 rounded-lg flex flex-col items-center justify-center text-center transition-colors ${
                        selectedPlan === 'REGULER'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      <span className="text-[11px] sm:text-xs font-bold leading-tight">Paket Reguler</span>
                      <span className={`text-[11px] font-telemetry font-bold mt-0.5 whitespace-nowrap ${selectedPlan === 'REGULER' ? 'text-blue-100' : 'text-[#1D4ED8]'}`}>
                        {price ? formatRupiah(price) : 'Reguler'}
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

                  {bookingError && (
                    <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">{bookingError}</div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2 min-w-0">
                      <label htmlFor="booking-batch" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Pilih Jadwal Batch Tryout
                      </label>
                      <CustomSelect
                        id="booking-batch"
                        ariaLabel="Pilih Jadwal Batch Tryout"
                        value={selectedBookingBatch?.id || ''}
                        onChange={(val) => {
                          setSelectedBatchId(val);
                          setVoucherPreview(null);
                          setVoucherErr('');
                        }}
                        options={openBatches.map((b) => buildBatchSelectOption(b, formatTimeShort))}
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="booking-formation" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Jalur Formasi
                      </label>
                      <CustomSelect
                        id="booking-formation"
                        ariaLabel="Pilih Jalur Formasi"
                        value={bookingFormation}
                        onChange={setBookingFormation}
                        options={[
                          { value: 'UMUM', label: 'Umum' },
                          { value: 'CUMLAUDE', label: 'Cumlaude' },
                          { value: 'DISABILITAS_PAPUA', label: 'Disabilitas / Putra-Putri Papua' },
                        ]}
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="booking-voucher" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Kode Voucher (Opsional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="booking-voucher"
                          type="text"
                          value={bookingVoucher}
                          onChange={(e) => {
                            setBookingVoucher(e.target.value.toUpperCase());
                            setVoucherPreview(null);
                            setVoucherErr('');
                          }}
                          placeholder="Kode voucher"
                          className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-telemetry uppercase"
                        />
                        <button
                          type="button"
                          onClick={handleCheckVoucher}
                          disabled={checkingVoucher || !bookingVoucher.trim()}
                          className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold hover:bg-[#DBEAFE] disabled:opacity-50"
                        >
                          <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{checkingVoucher ? 'Cek...' : 'Cek'}</span>
                        </button>
                      </div>
                      {voucherErr && <p className="text-[11px] text-[#B91C1C] mt-1">{voucherErr}</p>}
                      {voucherPreview && (
                        <p className="text-[11px] text-[#15803D] font-semibold mt-1">
                          Potongan aktif: total menjadi {formatRupiah(voucherPreview.final_amount)}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="booking-referral" className="block text-xs font-bold text-[#1E2030]">
                          Kode Referal (Opsional)
                        </label>
                        {referralState.code && bookingReferral === referralState.code && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-bold text-[#1D4ED8]">
                            Dari Link Referal
                          </span>
                        )}
                      </div>
                      <input
                        id="booking-referral"
                        type="text"
                        value={bookingReferral}
                        onChange={(e) => {
                          const clean = normalizeReferralCode(e.target.value);
                          setBookingReferral(clean);
                          setStoredReferralCode(clean);
                        }}
                        placeholder="Masukkan kode referal jika ada"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-telemetry uppercase text-[#1E2030] focus:border-[#2563EB] outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="booking-name" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Nama Lengkap
                      </label>
                      <input
                        id="booking-name"
                        type="text"
                        value={bookingForm.full_name}
                        onChange={(e) => setBookingForm((f) => ({ ...f, full_name: e.target.value }))}
                        placeholder="Nama lengkap Anda"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm"
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="booking-email" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Email Aktif (Wajib Verifikasi OTP)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="booking-email"
                          type="email"
                          value={bookingForm.email}
                          onChange={(e) => {
                            const nextEmail = e.target.value;
                            setBookingForm((f) => ({ ...f, email: nextEmail }));
                            if (nextEmail.trim().toLowerCase() !== otpSentEmail) {
                              setEmailOtp('');
                              setOtpFeedback('');
                            }
                          }}
                          placeholder="email@domain.com"
                          className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm"
                          required
                        />
                        <button
                          type="button"
                          onClick={handleSendBookingOtp}
                          disabled={otpSending || otpCooldown > 0 || !bookingForm.email.trim()}
                          className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold hover:bg-[#DBEAFE] disabled:opacity-50"
                        >
                          {otpSending ? 'Mengirim...' : otpCooldown > 0 ? `Ulang (${otpCooldown}d)` : 'Kirim OTP'}
                        </button>
                      </div>
                      {otpFeedback && <p className="text-[11px] text-[#15803D] font-semibold mt-1">{otpFeedback}</p>}
                    </div>

                    {otpSentEmail && otpSentEmail === bookingForm.email.trim().toLowerCase() && (
                      <div className="sm:col-span-2">
                        <label htmlFor="booking-email-otp" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                          Kode OTP Email (6 Digit)
                        </label>
                        <input
                          id="booking-email-otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={emailOtp}
                          onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Masukkan 6 angka OTP dari inbox/spam"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 text-sm font-telemetry font-bold tracking-[0.25em] text-[#1D4ED8]"
                          required
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="booking-wa" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Nomor WhatsApp
                      </label>
                      <input
                        id="booking-wa"
                        type="tel"
                        value={bookingForm.whatsapp}
                        onChange={(e) => setBookingForm((f) => ({ ...f, whatsapp: e.target.value }))}
                        placeholder="08xxxxxxxxxx"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-telemetry"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="booking-password" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Password Akun
                      </label>
                      <PasswordInput
                        id="booking-password"
                        value={bookingForm.password}
                        onChange={(e) => setBookingForm((f) => ({ ...f, password: e.target.value }))}
                        placeholder="Minimal 8 karakter"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm"
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="booking-confirm-password" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                        Konfirmasi Password
                      </label>
                      <PasswordInput
                        id="booking-confirm-password"
                        value={bookingForm.confirm_password}
                        onChange={(e) => setBookingForm((f) => ({ ...f, confirm_password: e.target.value }))}
                        placeholder="Ulangi password Anda"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={bookingSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-sm font-bold shadow-[0_12px_26px_-6px_rgba(37,99,235,0.42)] hover:opacity-95 disabled:opacity-60 transition-opacity"
                  >
                    {bookingSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>
                      {bookingSubmitting
                        ? 'Memproses Pendaftaran...'
                        : isBookingBatchFree || bookingFinalPrice === 0
                          ? 'Daftar & Aktifkan Batch Gratis'
                          : 'Daftar & Munculkan QRIS Pembayaran'}
                    </span>
                  </button>
                </form>
              ) : (
                <div className="rounded-3xl bg-white border border-slate-200 shadow-[0_24px_60px_-20px_rgba(30,64,175,0.14)] p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                      Akses Tryout & Drilling Bintang CASN
                    </span>
                    <QrCode className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-[#525866] leading-relaxed">
                    {user
                      ? 'Akun Anda sudah masuk. Pilih jadwal batch atau kelola pembayaran langsung dari dashboard peserta.'
                      : 'Saat ini belum ada jadwal batch terbuka. Anda dapat membuat akun terlebih dahulu untuk mencoba fitur Drilling Mandiri.'}
                  </p>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-[#1E2030]">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>110 Soal CAT Serentak (TWK, TIU, TKP) + Timer Server</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>Pembahasan Soal, Analitik Waktu & Filter Jawaban Salah</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>Sertifikat Ringkasan Skor PDF dengan Verifikasi QR</span>
                    </li>
                  </ul>
                  <Link
                    to={user ? (isAdmin ? '/admin/batches' : '/dashboard/batches') : '/register'}
                    className="w-full inline-flex justify-center items-center min-h-[46px] px-6 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-sm font-bold hover:opacity-95 transition-opacity"
                  >
                    {user ? 'Buka Jadwal Batch di Dashboard' : 'Buat Akun Peserta'}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
        </section>

        {/* Section 8: FAQ Pejuang CPNS */}
        <section id="faq" className="scroll-mt-20 py-16 sm:py-20 bg-[#F4F8FF]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2030]">
                Pertanyaan Peserta Tryout CPNS
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Jawaban ringkas mengenai sistem penilaian SKD, mekanisme pembayaran QRIS, dan keandalan ujian saat koneksi tidak stabil.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {CPNS_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="rounded-2xl bg-white border border-slate-100 shadow-xs overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full min-h-[54px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAFAFD] transition-colors"
                    >
                      <span className="text-sm font-bold text-[#1E2030] leading-snug">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-[#525866] leading-relaxed border-t border-slate-100 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#EDF3FC] border-t border-slate-200/80 text-[#525866]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="inline-flex items-center" aria-label="Beranda Bintang CASN">
              <BrandLogo size="md" showSubtitle />
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed max-w-sm">
              Platform simulasi ujian CAT dan latihan drilling soal SKD CPNS 2026–2027 untuk persiapan mandiri calon aparatur sipil negara.
            </p>
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">
                Kontak Bantuan Resmi
              </p>
              <a
                href={`mailto:${supportEmail}`}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#1E2030] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span className="font-telemetry">{supportEmail}</span>
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs sm:text-sm">
            <p className="font-extrabold text-[#1E2030]">Navigasi Halaman</p>
            <ul className="space-y-1.5">
              <li><a href="#keunggulan" className="hover:text-[#2563EB]">Keunggulan CAT</a></li>
              <li><a href="#program" className="hover:text-[#2563EB]">Tryout & Drilling</a></li>
              <li><a href="#form-booking" className="hover:text-[#2563EB]">Jadwal Batch</a></li>
              <li><a href="#materi" className="hover:text-[#2563EB]">Kisi-Kisi & Passing Grade</a></li>
              <li><a href="#harga" className="hover:text-[#2563EB]">Alur & Biaya</a></li>
              <li><a href="#faq" className="hover:text-[#2563EB]">FAQ Peserta</a></li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3 text-xs">
            <p className="font-extrabold text-sm text-[#1E2030]">Akses & Disclaimer</p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-white text-[#1E2030] font-bold border border-slate-200 hover:border-[#2563EB]"
              >
                Masuk Akun
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#2563EB] text-white font-bold hover:bg-[#1D4ED8]"
              >
                Daftar Peserta
              </Link>
            </div>
            <p className="leading-relaxed">
              Catatan: Seluruh hasil tryout dan sertifikat digital Bintang CASN merupakan sarana evaluasi belajar mandiri dan bukan penentu kelulusan resmi instansi pemerintah.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-200/80 py-5 text-center text-xs text-[#525866]">
          <p>© 2026–2027 Bintang CASN. Seluruh hak cipta dilindungi.</p>
        </div>
      </footer>
    </div>
  );
}
