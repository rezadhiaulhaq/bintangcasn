import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock, Award, BarChart3, CheckCircle2,
  Calendar, ArrowRight, BookOpen, Lock, Users,
  Menu, X, Layers, Plus, Home, User as UserIcon, LayoutGrid, Send, Settings, Check,
  ChevronDown, RefreshCw, QrCode, FileDown, ShieldAlert, MessageCircle, Flag
} from 'lucide-react';
import api from '../services/api';
import { formatRupiah, formatTimeShort } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';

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
  const { user, isAdmin } = useAuth();
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState(false);
  const [price, setPrice] = useState(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState(false);
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSubtestIdx, setActiveSubtestIdx] = useState(0);

  // Interactive controls across sections
  const [showcaseMode, setShowcaseMode] = useState('CAT'); // 'CAT' | 'PG'
  const [miniCatSelected, setMiniCatSelected] = useState('');
  const [miniCatFlagged, setMiniCatFlagged] = useState(false);
  const [programTab, setProgramTab] = useState('TRYOUT'); // 'TRYOUT' | 'DRILLING'
  const [batchFilter, setBatchFilter] = useState('ALL'); // 'ALL' | 'FREE' | 'PAID'
  const [formationTrack, setFormationTrack] = useState('UMUM');
  const [activeMaterialIdx, setActiveMaterialIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const loadLandingData = () => {
    setBatchesLoading(true);
    setBatchesError(false);
    api.get('/batches')
      .then((res) => {
        const all = res.data.data || [];
        const open = all.filter((b) => b.registration_status === 'OPEN');
        setBatches((open.length > 0 ? open : all).slice(0, 8));
      })
      .catch(() => {
        setBatchesError(true);
      })
      .finally(() => {
        setBatchesLoading(false);
      });

    setPriceLoading(true);
    setPriceError(false);
    api.get('/payments/qris-info')
      .then((res) => {
        const data = res.data.data || {};
        if (data.tryout_price) setPrice(Number(data.tryout_price));
        if (data.admin_whatsapp) setAdminWhatsapp(String(data.admin_whatsapp));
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
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeSubtest = SKD_PREVIEW_ITEMS[activeSubtestIdx];
  const activeMaterial = SKD_PREVIEW_ITEMS[activeMaterialIdx];
  const activeThreshold = FORMATION_THRESHOLDS.find((f) => f.id === formationTrack) || FORMATION_THRESHOLDS[0];
  const filteredBatches = batches.filter((b) => {
    const isFree = Boolean(b.is_free || b.period?.is_free);
    if (batchFilter === 'FREE') return isFree;
    if (batchFilter === 'PAID') return !isFree;
    return true;
  });
  const waDigits = adminWhatsapp.replace(/[^\d]/g, '');

  const navLeft = [
    { href: '#keunggulan', label: 'Keunggulan' },
    { href: '#materi', label: 'Materi SKD' },
    { href: '#jadwal', label: 'Jadwal Batch' },
  ];
  const navRight = [
    { href: '#harga', label: 'Biaya' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-screen bg-[#FDFEFF] text-[#1E2030]">
      {/* Navbar (Clean White, Inset Divider, Centered Brand) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 lg:h-[72px] flex items-center justify-between lg:grid lg:grid-cols-3 gap-4 border-b border-slate-200/70">
            {/* Desktop Left Links */}
            <nav aria-label="Navigasi utama kiri" className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-[#475569]">
              {navLeft.map((item) => (
                <a key={item.href} href={item.href} className="hover:text-[#2563EB] transition-colors">
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Center Brand */}
            <Link
              to="/"
              className="inline-flex items-center font-extrabold text-lg sm:text-xl tracking-tight text-[#1E2030] lg:justify-center"
            >
              <span>
                Bintang<span className="text-[#2563EB]">CASN</span>
              </span>
            </Link>

            {/* Desktop Right Links + Account Circle */}
            <div className="hidden lg:flex items-center justify-end gap-6">
              <nav aria-label="Navigasi utama kanan" className="flex items-center gap-6 text-[13px] font-medium text-[#475569]">
                {navRight.map((item) => (
                  <a key={item.href} href={item.href} className="hover:text-[#2563EB] transition-colors">
                    {item.label}
                  </a>
                ))}
                {!user && (
                  <Link to="/login" className="hover:text-[#2563EB] transition-colors">
                    Masuk
                  </Link>
                )}
              </nav>
              {user ? (
                <Link
                  to={isAdmin ? '/admin' : '/dashboard'}
                  className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/register"
                  aria-label="Daftar akun peserta Bintang CASN"
                  title="Daftar Akun"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:bg-[#BAE6FD] transition-colors"
                >
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            {/* Mobile Actions & Menu Trigger */}
            <div className="flex lg:hidden items-center gap-2">
              {user ? (
                <Link
                  to={isAdmin ? '/admin' : '/dashboard'}
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-full bg-[#2563EB] text-white text-xs font-bold"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#1D4ED8] text-white text-xs font-bold"
                >
                  Daftar
                </Link>
              )}
              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-landing-nav"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white text-[#1E2030]"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div id="mobile-landing-nav" className="lg:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1 shadow-sm">
            {[...navLeft, ...navRight].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#1E2030] hover:bg-[#EFF6FF]"
              >
                {item.label}
              </a>
            ))}
            {!user && (
              <div className="pt-2 mt-2 border-t border-slate-100 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-full border border-slate-200 text-sm font-semibold text-[#1E2030]"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-full bg-[#1D4ED8] text-sm font-semibold text-white"
                >
                  Daftar Akun
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-[#FDFEFF] pt-4 pb-10 sm:pt-8 lg:pb-12">
          {/* Flat-bottom, Diagonal-top Blue Band */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute right-0 left-[max(2rem,calc((100vw-1220px)/2+1.5rem))] top-[235px] bottom-6 pointer-events-none"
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
                <div className="pt-4 sm:pt-8 lg:pt-12 pb-6 lg:pb-24 flex items-start gap-5">
                  {/* Subtle Vertical Left Navigation Rail (Desktop XL) */}
                  <nav
                    aria-label="Pintasan bagian halaman"
                    className="hidden xl:flex flex-col items-center gap-4 pr-5 border-r border-slate-200/70 pt-1 text-[#9CA3AF]"
                  >
                    <a href="#keunggulan" aria-label="Keunggulan Sistem CAT" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#jadwal" aria-label="Jadwal Batch Tryout" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#materi" aria-label="Materi SKD CPNS" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <a href="#faq" aria-label="Pertanyaan Umum" className="p-1.5 rounded-lg hover:text-[#2563EB] transition-colors">
                      <Settings className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </nav>

                  <div>
                    <h1 className="text-[34px] sm:text-[42px] lg:text-[46px] font-extrabold leading-[1.12] tracking-[-0.025em]">
                      <span className="block text-[#1E2030]">Taklukkan Seleksi</span>
                      <span className="block text-[#2563EB] mt-0.5">SKD CPNS 2026</span>
                    </h1>

                    <p className="mt-4 text-[14px] text-[#525866] leading-[1.65] max-w-[330px]">
                      Simulasi CAT serentak 110 soal TWK, TIU, dan TKP dengan timer sinkron server dan pembahasan terstruktur.
                    </p>

                    <div className="mt-7">
                      <Link
                        to={user ? (isAdmin ? '/admin' : '/dashboard') : '/register'}
                        className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-[13px] font-bold shadow-[0_14px_28px_-6px_rgba(37,99,235,0.45)] hover:opacity-95 transition-opacity"
                      >
                        <span>{user ? 'Buka Dashboard' : 'Daftar & Mulai'}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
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
                  {/* Upright Sleek White-Bezel Smartphone */}
                  <div className="relative shrink-0 w-[248px] sm:w-[258px] rounded-[36px] bg-white p-[8px] ring-1 ring-[#DBEAFE] shadow-[0_32px_72px_-16px_rgba(30,64,175,0.22)]">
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
                    <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white shadow-[0_14px_34px_-6px_rgba(30,64,175,0.22)] ring-1 ring-slate-100 absolute -left-28 top-[42.5%] z-20">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center text-[9px] font-extrabold">
                        <Check className="w-2.5 h-2.5" aria-hidden="true" />
                      </span>
                      <span className="text-[11px] font-bold text-[#1E2030] font-telemetry whitespace-nowrap">
                        Skor Maks 550
                      </span>
                    </div>

                    {/* Inner Phone Screen */}
                    <div className="rounded-[28px] bg-[#EFF6FF] overflow-hidden flex flex-col">
                      {/* Phone Top Header */}
                      <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-extrabold tracking-tight text-[#1E2030]">
                          Bintang<span className="text-[#2563EB]">CASN</span>
                        </span>
                        <span className="flex flex-col gap-[3px]" aria-hidden="true">
                          <span className="w-3.5 h-[1.5px] rounded-full bg-[#1E2030]" />
                          <span className="w-3.5 h-[1.5px] rounded-full bg-[#1E2030]" />
                          <span className="w-3.5 h-[1.5px] rounded-full bg-[#1E2030]" />
                        </span>
                      </div>

                      {/* Phone Greeting */}
                      <div className="px-4 pt-1 pb-3">
                        <p className="text-[10.5px] text-[#64697D] font-medium">Siap Lulus,</p>
                        <p className="text-[14px] font-extrabold text-[#1E2030] leading-tight">Target SKD 2026</p>
                      </div>

                      {/* Phone Featured Card */}
                      <div className="mx-3.5 mb-2.5 p-3.5 rounded-[20px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.5)]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                            <LayoutGrid className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-[11px] font-bold leading-snug">Tryout SKD Serentak</p>
                            <p className="text-[9.5px] text-[#DBEAFE] font-telemetry">110 Soal · 100 Menit</p>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center justify-between">
                          <Link
                            to={user ? (isAdmin ? '/admin' : '/dashboard/batches') : '/register'}
                            className="inline-flex items-center justify-center px-4 py-1 rounded-full bg-[#1E40AF] hover:bg-[#1E3A8A] text-[10px] font-bold text-white transition-colors"
                          >
                            Mulai
                          </Link>
                          <svg width="56" height="18" viewBox="0 0 56 18" fill="none" aria-hidden="true">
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
                      <div className="bg-[#F4F8FF] rounded-t-[24px] px-3.5 pt-8 pb-4">
                        <div className="flex items-center justify-between px-1 mb-2">
                          <span className="text-[10.5px] font-bold text-[#1E2030]">Subtes SKD</span>
                          <span className="text-[9.5px] font-semibold text-[#2563EB]">Rincian</span>
                        </div>

                        <div className="space-y-2" role="tablist" aria-label="Pilih subtes SKD untuk melihat rincian">
                          {SKD_PREVIEW_ITEMS.map((item, idx) => {
                            const selected = idx === activeSubtestIdx;
                            return (
                              <button
                                key={item.code}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => setActiveSubtestIdx(idx)}
                                className={`w-full text-left rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2 transition-all ${
                                  selected
                                    ? 'bg-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.20)] ring-1 ring-[#BFDBFE]'
                                    : 'bg-white/90 hover:bg-white shadow-[0_2px_8px_rgba(31,34,51,0.03)]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[8.5px] font-extrabold shrink-0 ${
                                      selected ? 'bg-[#2563EB] text-white' : 'bg-[#EFF6FF] text-[#2563EB]'
                                    }`}
                                  >
                                    {item.code}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[10.5px] font-bold text-[#1E2030] leading-none whitespace-nowrap">
                                      {item.shortName}
                                    </p>
                                    <p className="text-[9px] text-[#64697D] mt-1 font-telemetry">
                                      {item.count} · Maks {item.max}
                                    </p>
                                  </div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[8.5px] font-bold font-telemetry shrink-0 ${item.badgeClass}`}>
                                  PG {item.pg}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Phone Bottom Nav Bar */}
                      <div className="px-5 py-2.5 bg-white border-t border-slate-100/80 flex items-center justify-between text-[#9AA0B4]">
                        <Home className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white inline-flex items-center justify-center shadow-[0_6px_14px_rgba(37,99,235,0.4)]">
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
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
                  href="#jadwal"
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
                  href="#jadwal"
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

        {/* Section 4: Mid-Page Rounded Blue Banner with Tilted Phone (Evaluasi Hasil) */}
        <section className="py-12 sm:py-16 bg-white overflow-hidden">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[32px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] px-6 py-10 sm:px-10 lg:px-14 lg:py-12 text-white shadow-[0_24px_60px_-20px_rgba(29,78,216,0.38)] grid lg:grid-cols-12 gap-8 items-center">
              {/* Left Tilted Phone Showing Real Result Evaluation */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-[238px] sm:w-[252px] rounded-[34px] bg-white p-2 shadow-[0_28px_60px_-15px_rgba(15,23,42,0.38)] lg:-rotate-6 transition-transform">
                  <div className="rounded-[26px] bg-[#F4F8FF] p-3.5 text-[#1E2030] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold">Hasil Evaluasi SKD</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] text-[9px] font-bold">
                        Lulus PG
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#1E2030] text-white">
                      <p className="text-[9.5px] text-slate-300">Total Skor Simulasi (Jalur Umum)</p>
                      <p className="text-2xl font-extrabold font-telemetry mt-0.5">378 <span className="text-xs font-normal text-slate-300">/ 550</span></p>
                    </div>
                    <div className="space-y-1.5">
                      {[
                        { label: 'TWK', val: '85 / 150', pg: 'PG 65' },
                        { label: 'TIU', val: '115 / 175', pg: 'PG 80' },
                        { label: 'TKP', val: '178 / 225', pg: 'PG 166' },
                      ].map((s) => (
                        <div key={s.label} className="bg-white rounded-xl px-3 py-2 flex items-center justify-between text-[10.5px] shadow-xs">
                          <span className="font-bold text-[#1E2030]">{s.label}</span>
                          <span className="text-[#525866] font-telemetry">{s.pg}</span>
                          <span className="font-extrabold text-[#15803D] font-telemetry">{s.val}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-1 text-center">
                      <span className="inline-block w-full py-2 rounded-full bg-[#2563EB] text-white text-[10.5px] font-bold">
                        Unduh Sertifikat QR
                      </span>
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
                  <Link
                    to={user ? (isAdmin ? '/admin/batches' : '/dashboard/batches') : '/register'}
                    className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 rounded-full bg-white text-[#1D4ED8] text-sm font-bold shadow-[0_14px_28px_-6px_rgba(15,23,42,0.28)] hover:bg-[#EFF6FF] transition-colors"
                  >
                    <span>{user ? 'Pilih Jadwal Batch' : 'Buat Akun & Daftar Batch'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Jadwal Batch Tryout */}
        <section id="jadwal" className="scroll-mt-20 py-16 max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2030]">Jadwal Batch Tryout Tersedia</h2>
              <p className="mt-2 text-sm text-[#525866]">
                Hingga 7 batch per hari dengan kuota maksimal 100 peserta per batch agar pelaksanaan serentak tetap stabil.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter tipe jadwal batch">
              {[
                { key: 'ALL', label: 'Semua' },
                { key: 'FREE', label: 'Gratis' },
                { key: 'PAID', label: 'Berbayar' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={batchFilter === tab.key}
                  onClick={() => setBatchFilter(tab.key)}
                  className={`min-h-[44px] px-4 rounded-full text-xs font-bold border transition-colors ${
                    batchFilter === tab.key
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white text-[#525866] border-slate-200 hover:border-[#2563EB]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {batchesLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-live="polite">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="p-5 rounded-2xl border border-slate-100 bg-[#F4F8FF] animate-pulse space-y-3">
                  <div className="h-4 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="pt-4 h-10 w-full bg-slate-200 rounded-xl" />
                </div>
              ))}
            </div>
          ) : batchesError ? (
            <div className="p-8 text-center rounded-2xl border border-rose-200 bg-rose-50/70 space-y-3">
              <p className="text-sm font-bold text-rose-800">Jadwal batch belum berhasil dimuat dari server.</p>
              <p className="text-xs text-rose-700">Periksa koneksi internet Anda lalu muat ulang jadwal.</p>
              <button
                type="button"
                onClick={loadLandingData}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Muat Ulang Jadwal</span>
              </button>
            </div>
          ) : filteredBatches.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 bg-[#F4F8FF] space-y-3">
              <p className="text-sm font-bold text-[#1E2030]">
                {batches.length === 0
                  ? 'Belum ada batch tryout yang dibuka saat ini.'
                  : 'Tidak ada batch pada kategori filter ini.'}
              </p>
              <p className="text-xs text-[#525866]">
                Anda tetap dapat membuat akun dan berlatih langsung lewat fitur Drilling Mandiri per subtes.
              </p>
              <Link
                to={user ? '/dashboard/drilling' : '/register'}
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
              >
                {user ? 'Buka Drilling Mandiri' : 'Daftar & Coba Drilling'}
              </Link>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredBatches.map((b) => {
                const remaining = Math.max(0, b.max_participants - b.registered_count);
                const isFree = Boolean(b.is_free || b.period?.is_free);
                const batchPrice = b.price ?? b.period?.price ?? price;
                return (
                  <div
                    key={b.id}
                    className="p-5 rounded-2xl border border-slate-100 bg-white shadow-[0_14px_34px_-14px_rgba(30,64,175,0.10)] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1E2030] text-sm">{b.name}</span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full font-telemetry shrink-0 ${
                            remaining > 0 ? 'bg-[#ECFDF5] text-[#15803D]' : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {remaining > 0 ? `Sisa ${remaining}` : 'Penuh'}
                        </span>
                      </div>
                      <p className="text-xs text-[#525866] mt-2 flex items-center gap-1.5 font-telemetry">
                        <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                        <span>{b.exam_date}</span>
                      </p>
                      <p className="text-sm font-bold text-[#2563EB] mt-2 flex items-center gap-1.5 font-telemetry">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                        <span>{formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} WIB</span>
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#525866]">
                        <span className="flex items-center gap-1 font-telemetry">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{b.registered_count}/{b.max_participants}</span>
                        </span>
                        <span className="font-extrabold text-[#1E2030] font-telemetry">
                          {isFree ? 'GRATIS' : batchPrice ? formatRupiah(batchPrice) : 'Cek di Dashboard'}
                        </span>
                      </div>
                      {remaining > 0 && b.registration_status === 'OPEN' && (
                        <Link
                          to={user ? (isAdmin ? '/admin/batches' : `/dashboard/batches?batch=${b.id}`) : `/register?batch=${b.id}`}
                          className={`w-full inline-flex items-center justify-center min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                            isFree
                              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
                              : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                          }`}
                        >
                          {isFree ? 'Daftar Batch Gratis' : 'Pilih Jadwal Batch'}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

        {/* Section 7: Alur Pendaftaran & Transparansi Biaya */}
        <section id="harga" className="scroll-mt-20 py-16 sm:py-20 bg-white">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
            {/* Left: 4 Real Registration Steps */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2030]">
                  Alur Daftar hingga Evaluasi Skor
                </h2>
                <p className="mt-2 text-sm text-[#525866]">
                  Proses reservasi slot transparan tanpa biaya tersembunyi.
                </p>
              </div>

              <ol className="grid sm:grid-cols-2 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Daftar & Verifikasi Email',
                    desc: 'Buat akun peserta dengan WhatsApp aktif dan klik tautan konfirmasi di kotak masuk email Anda.',
                  },
                  {
                    step: '02',
                    title: 'Pilih Batch & Jalur Formasi',
                    desc: 'Pilih jadwal batch yang tersedia atau gunakan kode voucher potongan jika Anda memilikinya.',
                  },
                  {
                    step: '03',
                    title: 'Konfirmasi QRIS Kode Unik',
                    desc: 'Untuk batch berbayar, transfer sesuai nominal persis (3 digit unik) dalam 30 menit lalu unggah bukti.',
                  },
                  {
                    step: '04',
                    title: 'Ujian CAT & Sertifikat QR',
                    desc: 'Masuk ruang ujian sesuai jadwal, pantau ranking batch/periode, dan unduh sertifikat PDF ber-QR.',
                  },
                ].map((item) => (
                  <li key={item.step} className="p-5 rounded-2xl bg-[#F4F8FF] border border-slate-100 space-y-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#2563EB] text-white text-xs font-extrabold font-telemetry">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-extrabold text-[#1E2030]">{item.title}</h3>
                    <p className="text-xs text-[#525866] leading-relaxed">{item.desc}</p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Right: Single Transparent Pricing Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-[#1E2030] text-white p-7 sm:p-8 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                    Biaya Akses Tryout SKD
                  </span>
                  <QrCode className="w-5 h-5 text-[#93C5FD]" aria-hidden="true" />
                </div>

                <div className="mt-3 flex items-baseline gap-2">
                  {priceLoading ? (
                    <span className="text-xl font-bold text-slate-200">Memuat tarif batch...</span>
                  ) : priceError || price === null ? (
                    <span className="text-xl font-bold text-slate-200">Cek tarif langsung di jadwal batch</span>
                  ) : (
                    <>
                      <span className="text-4xl font-extrabold font-telemetry">{formatRupiah(price)}</span>
                      <span className="text-sm text-slate-300">/ batch reguler</span>
                    </>
                  )}
                </div>

                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  Batch uji coba gratis tersedia pada jadwal tertentu, dan kode voucher didukung pada saat pendaftaran batch.
                </p>

                <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                    <span>110 Soal CAT Serentak (TWK, TIU, TKP) + Timer Server</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                    <span>Pembahasan Soal, Analitik Waktu & Filter Jawaban Salah</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                    <span>Akses Drilling Mandiri per Topik & Ranking Periode</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                    <span>Sertifikat Ringkasan Skor PDF dengan Verifikasi QR</span>
                  </li>
                </ul>

                <Link
                  to={user ? (isAdmin ? '/admin/batches' : '/dashboard/batches') : '/register'}
                  className="mt-7 w-full inline-flex justify-center items-center min-h-[46px] px-6 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-sm font-bold hover:opacity-95 transition-opacity"
                >
                  {user ? 'Pilih Jadwal Batch' : 'Daftar & Pilih Jadwal'}
                </Link>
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
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#2563EB] text-xs font-bold shadow-xs hover:bg-[#EFF6FF] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Hubungi Admin via WhatsApp</span>
                </a>
              )}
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
            <Link to="/" className="inline-flex items-center font-extrabold text-xl tracking-tight text-[#1E2030]">
              Bintang<span className="text-[#2563EB]">CASN</span>
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed max-w-sm">
              Platform simulasi ujian CAT dan latihan drilling soal SKD CPNS 2026–2027 untuk persiapan mandiri calon aparatur sipil negara.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs sm:text-sm">
            <p className="font-extrabold text-[#1E2030]">Navigasi Halaman</p>
            <ul className="space-y-1.5">
              <li><a href="#keunggulan" className="hover:text-[#2563EB]">Keunggulan CAT</a></li>
              <li><a href="#program" className="hover:text-[#2563EB]">Tryout & Drilling</a></li>
              <li><a href="#jadwal" className="hover:text-[#2563EB]">Jadwal Batch</a></li>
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
