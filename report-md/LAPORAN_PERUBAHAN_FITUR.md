# Laporan Penambahan & Pembaruan Fitur — Platform Tryout CPNS / CASN (Bintang CASN)

**Tanggal:** 1 Desember 2026  
**Cakupan:** Seluruh pekerjaan dari tahap inisialisasi database, audit & perencanaan, Fase 0–3, hingga penyempurnaan akhir alur pembelian QRIS, editor soal, dan broadcast pengumuman.

---

## 1. Ringkasan Kronologis Perubahan (Awal s.d. Akhir)

### A. Inisialisasi Database, Seeding & Dokumentasi Audit
| No | Pekerjaan | Detail Implementasi | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Setup & Migrasi Database | Menjalankan MariaDB lokal, sinkronisasi seluruh tabel, penambahan kolom & indeks baru, serta tabel `schema_migrations`. | `backend/src/scripts/migrate.js`, `backend/src/models/*` | Selesai |
| 2 | Seeding Data Lengkap | Mengisi 27 model (role, permission, periode, 7 batch/hari, bank soal TWK/TIU/TKP lengkap, paket, registrasi, transaksi QRIS, riwayat CAT). | `backend/src/scripts/seed.js` | Selesai |
| 3 | Audit, Gap Analysis & Plan | Menyusun dokumen audit keamanan/performa, analisis gap standar CAT BKN/CASN, serta roadmap Fase 0–3. | `report-md/ANALISA_CODEBASE_BINTANGCASN.md`, `report-md/GAP_ANALYSIS_FITUR_TRYOUT_CASN.md`, `report-md/PLAN_PENGEMBANGAN_FITUR.md` | Selesai |

---

### B. Fase 0 — Hardening Keamanan, Integritas Data & Performa
| No | Area | Fitur / Perbaikan yang Ditambah & Diupdate | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Autentikasi & Mass-Assignment | Menambah `defaultScope` pada model `User` agar `password_hash`/`refresh_token_hash` tidak bocor, validasi Zod terpusat, rate limiter auth, dan menyembunyikan kredensial demo di produksi (`import.meta.env.DEV`). | `backend/src/models/UserModels.js`, `backend/src/validators/schemas.js`, `backend/src/routes/authRoutes.js`, `frontend/src/pages/AuthPages.jsx` | Selesai |
| 2 | Storage Bukti Bayar Privat | Memindahkan bukti transfer ke folder privat `uploads/private/proofs` yang hanya bisa diakses pemilik transaksi atau admin verifikator melalui endpoint terautentikasi. | `backend/src/middlewares/upload.js`, `backend/src/controllers/paymentController.js`, `frontend/src/components/AuthProofImage.jsx` | Selesai |
| 3 | Locking & Anti-Race-Condition | Menambah `GET_LOCK` pada generate kode unik QRIS, row lock saat verifikasi pembayaran expired & pembuatan paket soal, serta guard `isRunning` + deteksi status `OFFLINE` di scheduler. | `backend/src/services/batchService.js`, `backend/src/services/questionPackageService.js`, `backend/src/controllers/adminController.js`, `backend/src/jobs/scheduler.js` | Selesai |
| 4 | Performa Query & Token Refresh | Mengganti N+1 scoring dengan `bulkCreate(..., { updateOnDuplicate })`, memindahkan cleanup expired ke scheduler, dan menerapkan single-flight token refresh di Axios. | `backend/src/services/scoringService.js`, `backend/src/controllers/examController.js`, `frontend/src/services/api.js` | Selesai |

---

### C. Fase 1 — Standar Minimal Layak Jual (SKD CPNS & CAT BKN)
| No | Area | Fitur / Perbaikan yang Ditambah & Diupdate | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Soal & Opsi Bergambar (TIU Figural) | Upload gambar soal & opsi A–E (`POST /api/admin/questions/upload-media`), preview admin, serta tampilan + zoom gambar saat CAT & pembahasan. | `backend/src/controllers/questionController.js`, `frontend/src/pages/admin/AdminQuestionsPage.jsx`, `frontend/src/pages/CatExamPage.jsx`, `frontend/src/pages/ExamResultPage.jsx` | Selesai |
| 2 | Acak Soal, Lock Sesi & Tie-Breaker BKN | Acak urutan soal & opsi per peserta, kunci single-session `x-exam-token`, debounce pelanggaran + flush offline queue, dan urutan ranking resmi (`total -> TKP -> TIU -> TWK -> waktu`). | `backend/src/controllers/examController.js`, `backend/src/controllers/rankingController.js`, `backend/src/controllers/exportController.js`, `frontend/src/pages/CatExamPage.jsx` | Selesai |
| 3 | Kelengkapan Akun Peserta | Form edit profil (`PUT /api/auth/profile`), ganti password (`PUT /api/auth/change-password`), dan rute publik `/reset-password`. | `backend/src/controllers/authController.js`, `frontend/src/pages/participant/ParticipantProfilePage.jsx`, `frontend/src/App.jsx`, `frontend/src/pages/AuthPages.jsx` | Selesai |
| 4 | UX Pembayaran QRIS & Ujian CAT | Countdown 30 menit, tombol Salin Nominal, input `payer_notes`, tampilan alasan penolakan, batal reservasi, serta modal konfirmasi ringkasan submit CAT. | `frontend/src/pages/participant/ParticipantPaymentsPage.jsx`, `frontend/src/pages/CatExamPage.jsx` | Selesai |
| 5 | Fitur Admin Inti & RBAC Sidebar | Export bank soal Excel lengkap, CRUD subkategori soal, search & modal verifikasi pembayaran (`APPROVED`/`REJECTED`/`REFUNDED`), pengaturan sistem lengkap, serta filter menu sidebar sesuai permission role. | `backend/src/controllers/questionController.js`, `frontend/src/pages/admin/AdminPaymentsPage.jsx`, `frontend/src/pages/admin/AdminSettingsPage.jsx`, `frontend/src/layouts/DashboardLayout.jsx` | Selesai |

---

### D. Fase 2 — Standar Platform Profesional & Kontrol Operasional
| No | Area | Fitur / Perbaikan yang Ditambah & Diupdate | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Evaluasi Subkategori & Grafik Progres | Pelacakan waktu pengerjaan per soal (`time_spent_seconds`), analisis akurasi & grafik kelemahan per subkategori, serta grafik progres skor antar tryout. | `backend/src/models/ExamModels.js`, `backend/src/controllers/examController.js`, `frontend/src/pages/ExamResultPage.jsx`, `frontend/src/pages/participant/ParticipantHistoryPage.jsx` | Selesai |
| 2 | Leaderboard Cerdas | Kartu highlight posisi peringkat diri sendiri (`#X dari Y Peserta`), penandaan baris user login, dan kolom pencarian nama peserta. | `frontend/src/pages/RankingPage.jsx` | Selesai |
| 3 | Notifikasi In-App & Lapor Soal | Tabel `notifications` + lonceng notifikasi realtime di navbar, serta tombol **Laporkan Soal** di pembahasan + panel review laporan di Bank Soal admin. | `backend/src/services/notificationService.js`, `backend/src/controllers/notificationController.js`, `backend/src/routes/notificationRoutes.js`, `frontend/src/layouts/DashboardLayout.jsx`, `frontend/src/pages/ExamResultPage.jsx` | Selesai |
| 4 | Periode, Jalur Formasi, Peserta & Kurasi Paket | CRUD periode tryout, pilihan jalur formasi (`UMUM`, `CUMLAUDE`, `DISABILITAS_PAPUA`), daftar peserta per batch + `reschedule`, serta kurasi & penggantian butir soal paket batch. | `backend/src/utils/formationTracks.js`, `backend/src/controllers/adminController.js`, `frontend/src/pages/admin/AdminBatchesPage.jsx`, `frontend/src/pages/participant/BatchSchedulePage.jsx` | Selesai |
| 5 | Monitoring Ujian Penuh & Promo | Progres soal terjawab (`answered_count`), status `ONLINE`/`OFFLINE`, aksi `Force Submit`, `Extend Time (+10 menit)`, `Reset Sesi`, manajemen kode voucher, dan dukungan tryout gratis (`is_free`). | `frontend/src/pages/admin/AdminMonitoringPage.jsx`, `frontend/src/pages/admin/AdminBatchesPage.jsx`, `backend/src/routes/adminRoutes.js` | Selesai |

---

### E. Fase 3 — Ekspansi Full CASN, Otomatisasi & Infrastruktur
| No | Area | Fitur / Perbaikan yang Ditambah & Diupdate | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Payment Gateway & Konfirmasi WhatsApp | Webhook & sandbox simulator pembayaran instan (`Bayar Instan`), integrasi WA Gateway otomatis, serta tombol konfirmasi transfer ke **WhatsApp Admin** (`admin_whatsapp`). | `backend/src/services/paymentGatewayService.js`, `backend/src/services/whatsappService.js`, `frontend/src/pages/participant/ParticipantPaymentsPage.jsx` | Selesai |
| 2 | Mode Fleksibel & Latihan Drilling | Dukungan batch mode `FLEXIBLE` (ujian di luar jam kaku) dan modul **Latihan Drilling** singkat per kategori/subkategori. | `backend/src/controllers/drillingController.js`, `backend/src/routes/drillingRoutes.js`, `frontend/src/pages/DrillingPage.jsx` | Selesai |
| 3 | Skema Dinamis Full CASN (PPPK & SKB) | Dukungan kategori & hasil dinamis per ujian (`exam_type`: `CPNS_SKD`, `CPNS_SKB`, `PPPK`) lengkap dengan opsi konfigurasi bobot dan tampilan hasil adaptif. | `backend/src/models/QuestionModels.js`, `backend/src/models/ExamModels.js`, `backend/src/services/scoringService.js`, `frontend/src/pages/ExamResultPage.jsx` | Selesai |
| 4 | Sertifikat PDF & Video Pembahasan | Generator sertifikat skor PDF ber-QR verifikasi, halaman verifikasi sertifikat publik (`/verify-certificate/:attemptId`), dan dukungan tautan video pembahasan soal (`video_url`). | `backend/src/services/certificateService.js`, `frontend/src/pages/VerifyCertificatePage.jsx`, `frontend/src/pages/DrillingPage.jsx`, `frontend/src/pages/ExamResultPage.jsx` | Selesai |
| 5 | Infrastruktur & Modularisasi Kode | Dukungan Redis cache opsional, `frontend/Dockerfile` + `nginx.conf`, serta pemecahan komponen monolitik ke `frontend/src/pages/admin/*` dan `frontend/src/pages/participant/*`. | `backend/src/services/cacheService.js`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/src/pages/AdminDashboard.jsx`, `frontend/src/pages/ParticipantDashboard.jsx` | Selesai |

---

### F. Penyempurnaan Terakhir — Checkout QRIS Register, Rich Editor & Broadcast Pengumuman
| No | Area | Fitur / Perbaikan yang Ditambah & Diupdate | File Terkait | Status |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Pemasangan QRIS Resmi & Info Publik Voucher | Menyimpan gambar QRIS yang diberikan ke storage aktif (`qris_image_url = '/uploads/images/qris-bintangcasn.png'`) dan membuka endpoint validasi voucher untuk calon pendaftar. | `backend/uploads/images/qris-bintangcasn.png`, `backend/src/scripts/seed.js`, `backend/src/routes/batchRoutes.js`, `backend/src/controllers/paymentController.js` | Selesai |
| 2 | Beli Paket TO Saat Register → Langsung Muncul QRIS | Endpoint `POST /api/auth/register-and-buy`, tombol beli per batch terbuka di Landing Page, serta form `/register` yang langsung menampilkan gambar QRIS, kode unik, countdown, salin nominal, konfirmasi WA, dan upload bukti setelah submit. | `backend/src/controllers/authController.js`, `backend/src/routes/authRoutes.js`, `backend/src/utils/mailer.js`, `frontend/src/contexts/AuthContext.jsx`, `frontend/src/pages/LandingPage.jsx`, `frontend/src/pages/AuthPages.jsx`, `frontend/src/pages/participant/BatchSchedulePage.jsx` | Selesai |
| 3 | Rich Text Editor, Rumus & Tabel pada Soal | Toolbar editor teks kaya (`Bold`, `Italic`, `Underline`, `List`), rumus matematika (`$...$` / `$$...$$`, pecahan, akar, pangkat), dan tabel Markdown lengkap dengan preview serta renderer aman di ujian & pembahasan. | `frontend/src/components/RichQuestionEditor.jsx`, `frontend/src/components/RichContent.jsx`, `frontend/src/pages/admin/AdminQuestionsPage.jsx`, `frontend/src/pages/CatExamPage.jsx`, `frontend/src/pages/DrillingPage.jsx`, `frontend/src/pages/ExamResultPage.jsx` | Selesai |
| 4 | Broadcast Pengumuman (Admin → Peserta) | Endpoint `POST /api/admin/announcements/broadcast`, `DELETE /api/admin/announcements/active`, & `GET /api/notifications/announcement`, form broadcast di Pengaturan Admin, notifikasi massal ke seluruh peserta, dan banner pengumuman realtime di Dashboard Peserta. | `backend/src/controllers/adminController.js`, `backend/src/controllers/notificationController.js`, `backend/src/routes/adminRoutes.js`, `backend/src/routes/notificationRoutes.js`, `frontend/src/pages/admin/AdminSettingsPage.jsx`, `frontend/src/pages/participant/ParticipantOverview.jsx` | Selesai |

---

## 2. Ringkasan Verifikasi Terakhir

| Pemeriksaan | Perintah / Target | Hasil Observasi |
| :--- | :--- | :--- |
| Automated Test Suite Backend | `cd backend; npm test` | **Lulus 3/3** (`phase1_auth.test.js`, `phase2_health.test.js`, `load_concurrency_100.test.js`) |
| Production Build Frontend | `cd frontend; npm run build` | **Berhasil** (`vite build` selesai tanpa error) |
| Live API & Asset Probe | `http://localhost:5000` | `qris-info` (`200`), gambar QRIS (`200`), `validate-voucher` (`200`), `register-and-buy` (`201`), `announcements/broadcast` (`200`) |
