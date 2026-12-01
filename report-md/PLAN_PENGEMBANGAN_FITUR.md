# Rencana Pengembangan Fitur & Peningkatan Standar CAT BKN — Bintang CASN

**Tanggal:** 1 Desember 2026  
**Baseline:** Codebase & skema database 27 model saat ini (sudah ter-seed penuh & berjalan di lokal).  
**Tujuan:** Mengembangkan platform dari level MVP menjadi **Platform Tryout SKD CPNS Standar CAT BKN & Siap Jual (Fase 1–2)**, lalu siap ekspansi ke **Full CASN & Skala Bisnis (Fase 3)**.

---

## Ringkasan Fase Eksekusi

| Fase | Fokus Utama | Dampak Bisnis & Teknis |
| :--- | :--- | :--- |
| **Fase 0** | Perbaikan Kritis Keamanan, Bug, & Stabilitas | Menutup celah keamanan produksi, bug `EXPIRED` overbooking, N+1 query, dan false-positive anti-cheat. |
| **Fase 1** | Standar Minimal Layak Jual (SKD CPNS) | Soal bergambar (TIU Figural), acak soal per peserta, tie-breaker BKN, reset password, edit profil, & UX bayar/admin. |
| **Fase 2** | Standar Platform Profesional & Daya Saing | Analisis skor subkategori, grafik progres, passing grade formasi, monitoring intervensi, kurasi paket, voucher, & notifikasi. |
| **Fase 3** | Ekspansi Full CASN & Otomatisasi Skala Besar | Dukungan PPPK & SKB CPNS, payment gateway otomatis, WA gateway, tryout fleksibel/drilling, & sertifikat PDF. |

---

## Fase 0 — Hardening Keamanan, Integritas Data, & Performa (Wajib Sebelum Produksi)

### 0.1 Keamanan & Auth
1. **Hapus Kredensial Demo di UI Produksi & Pisahkan Seeder**
   - File: `frontend/src/pages/AuthPages.jsx`, `backend/src/scripts/seed.js`, `deploy/deploy-vps.sh`.
   - Bungkus kotak "Akun Demo" di `LoginPage` dengan `if (import.meta.env.DEV)`.
   - Pisahkan `seed.js` menjadi master data wajib (roles, permissions, categories, default settings) dan `seed-demo.js` (akun demo + soal simulasi).
2. **Lindungi Data User & Cegah Mass-Assignment**
   - File: `backend/src/models/UserModels.js`, `backend/src/controllers/adminController.js`, `backend/src/middlewares/validate.js`.
   - Tambahkan `defaultScope: { attributes: { exclude: ['password_hash', 'refresh_token_hash'] } }` pada model `User` dan bersihkan response `createUser`.
   - Tambahkan validasi Zod (`validateBody`) untuk `createPeriod`, `updatePeriod`, `createBatch`, `updateBatch`, `saveAnswer`, dan `verifyPayment`.
3. **Pisahkan Storage Bukti Pembayaran Privat**
   - File: `backend/src/app.js`, `backend/src/middlewares/upload.js`, `backend/src/controllers/paymentController.js`.
   - Pindahkan bukti transfer ke `uploads/private/proofs/` dan sajikan melalui endpoint terautentikasi `GET /api/payments/:id/proof` (hanya pemilik transaksi atau role ber-permission `VERIFY_PAYMENTS`).
   - Tambahkan validasi MIME type & ukuran ketat pada `uploadImage`.
4. **Rate Limiter Auth & Anti Enumerasi**
   - File: `backend/src/routes/authRoutes.js`, `backend/src/controllers/authController.js`.
   - Tambahkan rate limiter pada `/register`, `/forgot-password`, `/resend-verification`. Samakan pesan error `/resend-verification` agar tidak membocorkan eksistensi email.

### 0.2 Integritas Data & Stabilitas Sistem
1. **Kunci Status Verifikasi & Race Condition QRIS**
   - File: `backend/src/controllers/adminController.js`, `backend/src/services/batchService.js`.
   - Di `verifyPayment`: hanya izinkan verifikasi untuk status `WAITING_VERIFICATION` / `PENDING` yang belum expired; jika admin menyetujui manual transaksi `EXPIRED`, lakukan lock `ExamBatch` dan cek ulang kuota `< max_participants`.
   - Di `generateUniquePaymentCode`: gunakan MySQL advisory lock (`GET_LOCK('qris_unique_code', 10)`) agar tidak terjadi tabrakan kode unik lintas batch.
2. **Kunci Pembuatan Paket Soal & Log Pelanggaran**
   - File: `backend/src/services/questionPackageService.js`, `backend/src/controllers/examController.js`.
   - Di `generateOrGetPackageForBatch`: lakukan `ExamBatch.findByPk(batchId, { lock: tx.LOCK.UPDATE, transaction: tx })` sebelum cek `ExamPackage.findOne`.
   - Di `logViolation`: bungkus dengan `sequelize.transaction` dan `LOCK.UPDATE` pada `ExamAttempt`.
3. **Sinkronisasi Scheduler & Admin Override**
   - File: `backend/src/jobs/scheduler.js`, `backend/src/controllers/adminController.js`.
   - Tambahkan guard `isRunning` agar `setInterval` tidak tumpang tindih.
   - Tambahkan pembaruan `connection_status = 'OFFLINE'` untuk `ExamAttempt` dengan `status = 'IN_PROGRESS'` yang `last_heartbeat_at` > 45 detik lalu.
   - Tambahkan pengecekan `end_time` / grace flag saat admin melakukan override batch ke `ONGOING` agar tidak langsung ditutup scheduler.
4. **Eliminasi N+1 Query & Perbaiki Token Refresh Frontend**
   - File: `backend/src/services/scoringService.js`, `backend/src/controllers/examController.js`, `backend/src/controllers/batchController.js`, `frontend/src/services/api.js`.
   - Ganti loop `ans.update(...)` di `scoringService` dan `syncAnswers` dengan `ExamAnswer.bulkCreate(..., { updateOnDuplicate: [...] })`.
   - Hapus pemanggilan `releaseExpiredReservations()` dari `GET /batches` dan `GET /my-registrations` (cukup ditangani `scheduler.js`).
   - Terapkan *single-flight refresh queue* pada interceptor Axios di `api.js`.

---

## Fase 1 — Fitur Standar Minimal Layak Jual (SKD CPNS & CAT BKN)

### 1.1 Dukungan Soal & Opsi Bergambar (Wajib untuk TIU Figural)
- **Database (migrasi baru)**:
  - Tambah kolom `image_url VARCHAR(255) NULL` pada tabel `questions` dan `question_options`.
- **Backend**:
  - Endpoint upload gambar soal/opsi (`POST /api/admin/questions/upload-media`) menggunakan `uploadImage`.
  - Sertakan `image_url` pada payload `getExamQuestions`, `getExamResult` (review), `createQuestion`, `updateQuestion`, serta kolom opsional pada template/export Excel.
- **Frontend**:
  - `AdminQuestionsPage`: komponen uploader gambar untuk pertanyaan dan masing-masing opsi A–E, plus preview gambar di modal detail.
  - `CatExamPage` & `ExamResultPage`: render gambar soal/opsi dengan zoom-on-click untuk gambar figural kecil.

### 1.2 Acak Urutan Soal & Opsi Per Peserta + Single-Session Lock + Tie-Breaker BKN
- **Backend**:
  - File: `backend/src/controllers/examController.js`: saat `startOrResumeExam`, acak urutan `question_id` per bagian (`TWK`, `TIU`, `TKP` tetap berurutan sesuai BKN, soal di dalam tiap kategori diacak) dan simpan ke `ExamAttempt.question_order_snapshot` (dan variasi acak opsi per attempt jika diperlukan, atau per-user seed).
  - Gunakan `question_order_snapshot` di `getExamQuestions` & `getExamResult`.
  - Validasi `x-exam-token` (dari `attempt.exam_token`) pada `getExamQuestions`, `saveAnswer`, `syncAnswers`, dan `submitExam` untuk mencegah 1 akun mengerjakan di 2 device bersamaan.
  - File: `backend/src/controllers/rankingController.js` & `exportController.js`: ubah urutan tie-breaker resmi BKN menjadi **`total_score DESC → tkp_score DESC → tiu_score DESC → twk_score DESC → completion_seconds ASC`**, dan tambahkan cek `leaderboard_public` pada `getPeriodRanking`.

### 1.3 Kelengkapan Akun Peserta (`/reset-password`, Edit Profil, Ganti Password)
- **Backend**:
  - Tambah `PUT /api/auth/profile` (ubah `full_name`, `whatsapp`) dan `PUT /api/auth/change-password` (verifikasi password lama).
- **Frontend**:
  - Buat `ResetPasswordPage` di `AuthPages.jsx` dan daftarkan `<Route path="/reset-password" ... />` di `App.jsx`.
  - Ubah `ParticipantProfilePage` menjadi form interaktif edit profil & ganti password.

### 1.4 Peningkatan UX Pembayaran QRIS & Ruang Ujian CAT
- **Frontend (`ParticipantPaymentsPage`)**:
  - Tambah **live countdown 30 menit** (`expires_at`) di setiap kartu pembayaran `PENDING`.
  - Tambah tombol **Salin Nominal** (copy `total_amount` ke clipboard).
  - Tambah input `payer_notes` sebelum upload bukti transfer.
  - Tampilkan alasan penolakan (`verifications[0].notes`) jika status `REJECTED`.
  - Tambah aksi **Batalkan Reservasi** (`POST /api/payments/:id/cancel` → melepas slot batch langsung).
- **Frontend (`CatExamPage.jsx`)**:
  - Ganti `window.confirm` pada tombol "Selesai" dengan **Modal Konfirmasi Ringkasan** (jumlah Terjawab, Ragu-Ragu, Belum Dijawab) agar tidak memicu `WINDOW_BLUR`.
  - Tambah *debounce/cooldown* 4 detik pada pelaporan pelanggaran agar 1 aksi Alt+Tab tidak langsung tercatat 3 pelanggaran sekaligus.
  - Flush `offlineQueueRef.current` ke `/answers/sync` sebelum `POST /submit`.
  - Tangani socket event `exam:auto_submitted` dan `exam:time_sync`.

### 1.5 Kelengkapan Fitur Admin Inti
- **Bank Soal (`questionController.js` & `AdminQuestionsPage`)**:
  - Perbaiki `exportQuestionsExcel` agar mengekspor seluruh kolom lengkap (Subkategori, Opsi A–E, Kunci/Bobot TKP, Pembahasan, Referensi, Tags) sesuai format import.
  - Tambah CRUD Subkategori Soal (`POST/PUT/DELETE /api/admin/questions/subcategories`).
- **Validasi Pembayaran (`AdminPaymentsPage`)**:
  - Hubungkan input **Search** (kode transaksi / nama / nominal unik) dan filter tanggal/batch.
  - Ganti `window.prompt` dengan **Modal Verifikasi** (preview bukti + preset alasan penolakan + tombol `APPROVED` / `REJECTED` / `REFUNDED`).
- **Pengaturan & RBAC Sidebar (`AdminSettingsPage` & `DashboardLayout`)**:
  - Lengkapi form pengaturan untuk `qris_bank_info`, `reservation_expiry_minutes`, `anti_cheat_auto_submit`, `show_explanation_after_exam`, dan `leaderboard_public`.
  - Filter menu `adminNav` di frontend sesuai `user.permissions` masing-masing role (`ADMIN_VERIFIER`, `ADMIN_CONTENT`, `SUPER_ADMIN`).

---

## Fase 2 — Standar Platform Tryout Profesional & Daya Saing

### 2.1 Evaluasi Mendalam & Leaderboard Cerdas (Peserta)
1. **Analisis Kelemahan per Subkategori & Pelacakan Waktu per Soal**
   - Database: tambah kolom `time_spent_seconds INT DEFAULT 0` pada `exam_answers`.
   - Backend: hitung akurasi per `QuestionSubcategory` pada `GET /api/exams/:attemptId/result` dan rata-rata waktu per kategori (`TWK`, `TIU`, `TKP`).
   - Frontend (`ExamResultPage` & `ParticipantHistoryPage`): tampilkan radar/bar chart penguasaan materi per subkategori serta grafik progres nilai antar tryout.
2. **Leaderboard Cerdas**
   - Tambah kartu **"Peringkat Anda: #X dari Y Peserta"** di `RankingPage.jsx`, highlight baris milik user login, dan input pencarian nama peserta.
3. **Notifikasi In-App & Lapor Soal Bermasalah**
   - Aktifkan tabel `notifications` (lonceng notifikasi di navbar untuk status pembayaran, pengingat H-15 menit, dan hasil ujian).
   - Tambah tabel `question_reports` + tombol "Laporkan Soal" di halaman pembahasan untuk review tim konten.

### 2.2 Kontrol Operasional Lanjutan (Admin)
1. **CRUD Periode Tryout & Passing Grade Jalur Formasi**
   - UI tambah/edit/pilih periode di `AdminBatchesPage`, serta dukungan konfigurasi jalur formasi (`UMUM`, `CUMLAUDE`, `DISABILITAS_PAPUA`) di `ExamPeriod` + pilihan jalur formasi saat peserta mendaftar.
2. **Daftar Peserta per Batch & Reschedule**
   - Endpoint & modal lihat 100 peserta dalam 1 batch beserta status bayar/hadir, dan fitur pindah batch (`reschedule`) oleh admin.
3. **Kurasi Paket Soal Manual & Analisis Butir Soal**
   - UI preview/ganti soal pada `ExamPackage` sebuah batch dan metrik persentase benar per soal.
4. **Monitoring Ujian Penuh**
   - Tampilkan progres terjawab (`answered_count / 110`), status `ONLINE` / `OFFLINE` akurat, dan aksi pengawas: **Force Submit**, **Extend Time (+menit)**, dan **Reset Attempt**.
5. **Voucher / Kode Promo & Tryout Gratis / Demo**
   - Tabel `vouchers` (kode, tipe diskon nominal/persen, kuota, masa berlaku) dan mode `is_free` pada batch/periode untuk tryout gratis/akuisisi pengguna baru.

---

## Fase 3 — Ekspansi Skala Bisnis & Full CASN

1. **Integrasi Payment Gateway Otomatis (Midtrans / Xendit / Tripay)**
   - Webhook handler terverifikasi signature untuk aktivasi instan QRIS Dinamis, Virtual Account, dan E-Wallet tanpa verifikasi manual admin.
2. **Integrasi WhatsApp Notification Gateway**
   - Pengingat otomatis H-15 menit sebelum batch mulai, konfirmasi pendaftaran, dan notifikasi pembayaran disetujui.
3. **Mode Tryout Fleksibel & Latihan Drilling Subtes**
   - Tambah mode ujian non-batch (kerjakan kapan saja) dan mode latihan singkat per subkategori (15–30 soal).
4. **Refactor Skema Dinamis untuk Full CASN (PPPK & SKB CPNS)**
   - Generalisasi `QuestionCategory` dan `ExamResult` dari kolom statis `twk_score/tiu_score/tkp_score` menjadi tabel skor per kategori (`exam_result_categories`) agar mendukung PPPK (Teknis, Manajerial, Sosiokultural, Wawancara dengan bobot 1–4) dan SKB CPNS.
5. **Sertifikat Hasil Skor PDF & Lampiran Materi/Video**
   - Generator PDF sertifikat simulasi ber-QR verifikasi dan dukungan tautan video pembahasan per soal.
6. **Infrastruktur & DevOps Skala Tinggi**
   - Migrasi ke **Sequelize CLI / Umzug** untuk skema berversi.
   - Aktifkan **Redis** (yang sudah disiapkan di `docker-compose.yml`) untuk cache RBAC, rate-limiter terdistribusi, dan Socket.IO Redis Adapter.
   - Lengkapi `frontend/Dockerfile`, pecah `AdminDashboard.jsx` & `ParticipantDashboard.jsx` menjadi modul terpisah dengan `React.lazy`.
