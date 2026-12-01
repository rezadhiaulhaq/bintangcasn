import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Clock, Award, BarChart3, CheckCircle2,
  Calendar, ArrowRight, BookOpen, Lock, FileSpreadsheet, Users
} from 'lucide-react';
import api from '../services/api';
import { formatRupiah, formatTimeShort } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';

export default function LandingPage() {
  const { user, isAdmin } = useAuth();
  const [batches, setBatches] = useState([]);
  const [price, setPrice] = useState(25000);

  useEffect(() => {
    api.get('/batches').then((res) => {
      const all = res.data.data || [];
      const open = all.filter((b) => b.registration_status === 'OPEN');
      setBatches((open.length > 0 ? open : all).slice(0, 8));
    }).catch(() => {});
    api.get('/payments/qris-info').then((res) => {
      if (res.data.data?.tryout_price) setPrice(Number(res.data.data.tryout_price));
    }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-extrabold text-lg text-slate-900">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-900 to-blue-700 flex items-center justify-center text-cyan-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span>TryoutCPNS<span className="text-blue-600">.id</span></span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#keunggulan" className="hover:text-blue-600">Keunggulan</a>
            <a href="#materi" className="hover:text-blue-600">Materi SKD</a>
            <a href="#jadwal" className="hover:text-blue-600">Jadwal Batch</a>
            <a href="#harga" className="hover:text-blue-600">Biaya</a>
            <a href="#faq" className="hover:text-blue-600">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
              >
                Buka Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100">
                  Masuk
                </Link>
                <Link to="/register" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-sm">
                  Daftar Sekarang
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-900 text-white py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-semibold mb-5">
              Simulasi CAT BKN Resmi • Periode 2026–2027
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
              Taklukkan Seleksi <span className="text-cyan-400">SKD CPNS 2026–2027</span> dengan Sistem CAT Serentak
            </h1>
            <p className="mt-5 text-slate-300 text-base sm:text-lg leading-relaxed max-w-xl">
              Rasakan atmosfer ujian sesungguhnya: 110 soal (TWK, TIU, TKP), durasi 100 menit, timer sinkron server, pengawasan anti-cheating berlapis, penilaian otomatis, serta ranking nasional per batch dan periode.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400 transition shadow-lg shadow-cyan-500/20"
              >
                Mulai Tryout Sekarang <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#jadwal"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 text-white font-semibold hover:bg-white/20 border border-white/15 transition"
              >
                Lihat Jadwal Batch
              </a>
            </div>
            <p className="mt-5 text-xs text-slate-400">
              * Catatan: Hasil tryout merupakan simulasi evaluasi mandiri dan bukan penentu kelulusan resmi instansi pemerintah.
            </p>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur">
            <h3 className="text-sm font-semibold text-cyan-300 uppercase tracking-wider mb-4">Standar SKD CPNS 2026</h3>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-900/70 rounded-xl p-4 border border-slate-800">
                <p className="text-xs text-slate-400">TWK</p>
                <p className="text-2xl font-extrabold text-white mt-1">30 Soal</p>
                <p className="text-xs text-cyan-300 mt-1">PG: 65 / 150</p>
              </div>
              <div className="bg-slate-900/70 rounded-xl p-4 border border-slate-800">
                <p className="text-xs text-slate-400">TIU</p>
                <p className="text-2xl font-extrabold text-white mt-1">35 Soal</p>
                <p className="text-xs text-cyan-300 mt-1">PG: 80 / 175</p>
              </div>
              <div className="bg-slate-900/70 rounded-xl p-4 border border-slate-800">
                <p className="text-xs text-slate-400">TKP</p>
                <p className="text-2xl font-extrabold text-white mt-1">45 Soal</p>
                <p className="text-xs text-cyan-300 mt-1">PG: 166 / 225</p>
              </div>
            </div>
            <div className="mt-4 p-4 rounded-xl bg-blue-950/60 border border-blue-800/60 flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-300">Total Durasi Ujian Serentak</p>
                <p className="text-lg font-bold text-white">110 Soal • 100 Menit</p>
              </div>
              <Clock className="w-8 h-8 text-cyan-400" />
            </div>
          </div>
        </div>
      </section>

      {/* Keunggulan */}
      <section id="keunggulan" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Dirancang Menyerupai Sistem CAT BKN</h2>
          <p className="mt-3 text-slate-600">Infrastruktur ujian serentak hingga 7 batch per hari dengan keadilan paket soal dan keamanan data.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { icon: Clock, title: 'Ujian Serentak & Timer Server', desc: 'Seluruh peserta dalam satu batch memulai dan mengakhiri ujian secara sinkron berdasarkan waktu server.' },
            { icon: BookOpen, title: 'Bank Soal Skala Besar', desc: 'Paket soal diacak otomatis antar-batch dengan keseimbangan tingkat kesulitan dan pembahasan lengkap.' },
            { icon: Lock, title: 'Anti-Cheating Berlapis', desc: 'Mode fullscreen wajib, deteksi pindah tab & blur, blokir copy-paste, serta log pelanggaran otomatis.' },
            { icon: Award, title: 'Penilaian & Pembobotan Akurat', desc: 'TWK & TIU bernilai 5/0, sedangkan TKP menggunakan pembobotan 1–5 sesuai ketentuan resmi.' },
            { icon: BarChart3, title: 'Ranking Batch & Periode', desc: 'Pantau peringkat Anda per batch maupun akumulasi keseluruhan periode secara realtime.' },
            { icon: FileSpreadsheet, title: 'Pembayaran QRIS & Verifikasi Cepat', desc: 'Reservasi slot aman anti double-booking dengan kode nominal unik dan verifikasi transparan.' },
          ].map((f, i) => (
            <div key={i} className="p-6 rounded-2xl border border-slate-200 bg-white hover:shadow-md transition">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Materi SKD */}
      <section id="materi" className="py-16 bg-slate-100/80 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center text-slate-900 mb-10">Kisi-Kisi Materi SKD 2026–2027</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <span className="text-xs font-bold text-blue-600 uppercase">TWK • 30 Soal</span>
              <h3 className="text-lg font-bold mt-1 mb-3">Tes Wawasan Kebangsaan</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                {['Nasionalisme', 'Integritas', 'Bela Negara', 'Pancasila & UUD 1945', 'NKRI & Bhinneka Tunggal Ika', 'Bahasa Indonesia'].map((x) => (
                  <li key={x} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> {x}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <span className="text-xs font-bold text-blue-600 uppercase">TIU • 35 Soal</span>
              <h3 className="text-lg font-bold mt-1 mb-3">Tes Intelegensi Umum</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                {['Kemampuan Verbal (Analogi, Silogisme)', 'Kemampuan Numerik (Deret, Berhitung)', 'Kemampuan Figural', 'Penalaran Logis', 'Analisis & Pemecahan Masalah'].map((x) => (
                  <li key={x} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> {x}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <span className="text-xs font-bold text-blue-600 uppercase">TKP • 45 Soal</span>
              <h3 className="text-lg font-bold mt-1 mb-3">Tes Karakteristik Pribadi</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                {['Pelayanan Publik', 'Jejaring Kerja', 'Sosial Budaya', 'Teknologi Informasi & Komunikasi', 'Profesionalisme', 'Anti-Radikalisme'].map((x) => (
                  <li key={x} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> {x}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Jadwal Batch */}
      <section id="jadwal" className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Jadwal Batch Tryout Tersedia</h2>
            <p className="mt-2 text-slate-600 text-sm">Maksimal 7 batch per hari dengan kuota 100 peserta per batch.</p>
          </div>
          <Link to="/register" className="text-sm font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
            Daftar untuk pilih jadwal <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {batches.length === 0 ? (
            <div className="col-span-full p-8 text-center rounded-2xl border border-dashed border-slate-300 text-slate-500">
              Jadwal batch sedang dimuat atau belum tersedia.
            </div>
          ) : (
            batches.map((b) => {
              const remaining = Math.max(0, b.max_participants - b.registered_count);
              return (
                <div key={b.id} className="p-5 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{b.name}</span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${remaining > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {remaining > 0 ? `Sisa ${remaining}` : 'Penuh'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> {b.exam_date}
                    </p>
                    <p className="text-sm font-semibold text-blue-700 mt-2 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" /> {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} WIB
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {b.registered_count}/{b.max_participants}</span>
                      <span className="font-semibold text-slate-700">
                        {b.is_free || b.period?.is_free ? 'GRATIS' : formatRupiah(b.price ?? b.period?.price ?? price)}
                      </span>
                    </div>
                    {remaining > 0 && b.registration_status === 'OPEN' && (
                      <Link
                        to={user ? (isAdmin ? '/admin/batches' : `/dashboard/batches?batch=${b.id}`) : `/register?batch=${b.id}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
                      >
                        Beli Paket / Daftar <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Harga & Cara Daftar */}
      <section id="harga" className="py-16 bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">Cara Pendaftaran Mudah</h2>
            <ol className="mt-6 space-y-4 text-sm text-slate-300">
              <li><strong className="text-white">1. Daftar & Verifikasi Email:</strong> Buat akun peserta dan klik tautan verifikasi di email Anda.</li>
              <li><strong className="text-white">2. Pilih Jadwal Batch:</strong> Pilih 1 dari 7 batch harian yang masih tersedia (kuota 100 peserta).</li>
              <li><strong className="text-white">3. Bayar via QRIS:</strong> Transfer sesuai nominal unik (3 digit terakhir) dalam waktu 30 menit dan unggah bukti.</li>
              <li><strong className="text-white">4. Ikuti Ujian Serentak:</strong> Masuk ke ruang CAT sesuai jadwal dan lihat hasil serta ranking seketika.</li>
            </ol>
          </div>
          <div className="bg-white text-slate-900 rounded-2xl p-8 shadow-xl">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Paket Tryout SKD Lengkap</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold">{formatRupiah(price)}</span>
              <span className="text-sm text-slate-500">/ batch</span>
            </div>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> 110 Soal Standar SKD CPNS 2026–2027</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Pembahasan Lengkap & Referensi Materi</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Ranking Batch & Periode Realtime</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Sertifikat / Ringkasan Skor Digital</li>
            </ul>
            <Link
              to={user ? (isAdmin ? '/admin/batches' : '/dashboard/batches') : '/register'}
              className="mt-7 w-full inline-flex justify-center items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition"
            >
              Beli Paket & Daftar Batch
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-4 sm:px-6">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-10">Pertanyaan yang Sering Diajukan</h2>
        <div className="space-y-4">
          {[
            { q: 'Apakah pembayaran QRIS langsung terverifikasi otomatis?', a: 'Saat ini menggunakan QRIS statis penyelenggara dengan kode nominal unik. Setelah mengunggah bukti transfer, admin verifikator akan mengecek mutasi dan menyetujui akses ujian Anda.' },
            { q: 'Bagaimana jika internet terputus saat ujian berlangsung?', a: 'Jawaban Anda disimpan otomatis ke server dan ditampung sementara di browser. Anda dapat melanjutkan ujian selama waktu server batch masih tersedia.' },
            { q: 'Apakah soal antar batch sama?', a: 'Tidak. Setiap batch mendapatkan paket soal acak berbeda dari bank soal dengan komposisi TWK (30), TIU (35), dan TKP (45) yang setara.' },
          ].map((item, idx) => (
            <div key={idx} className="p-5 rounded-xl border border-slate-200 bg-white">
              <h3 className="font-bold text-slate-900">{item.q}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-slate-950 text-slate-400 py-8 border-t border-slate-800 text-center text-xs">
        <p>© 2026–2027 Platform Tryout CPNS Online. Seluruh hak cipta dilindungi.</p>
      </footer>
    </div>
  );
}
