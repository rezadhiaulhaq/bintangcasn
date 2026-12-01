# Laporan Analisa & Audit Codebase — Platform Tryout CPNS 2026–2027 (Bintang CASN)

**Tanggal Analisa:** 1 Desember 2026  
**Target Repository:** `bintangcasn` (Platform Tryout SKD CPNS berbasis CAT Online)

---

## 1. Ringkasan Eksekutif

**Bintang CASN** adalah aplikasi web **Tryout SKD CPNS 2026–2027 berbasis Computer Assisted Test (CAT)** yang dibangun dengan arsitektur **Modular Monolith** (Node.js/Express + Sequelize/MySQL 8.0 + Socket.IO) dan **Single Page Application (SPA)** (React 18 + Vite + Tailwind CSS v4).

Secara fungsional, aplikasi ini sudah cukup matang dan lengkap untuk skala MVP hingga operasional awal: mencakup sistem registrasi peserta, RBAC multi-role, jadwal batch harian (maks. 7 batch/hari, 100 peserta/batch) dengan mekanisme *row-level locking* anti *double-booking*, pembayaran QRIS statis dengan nominal unik, ruang ujian CAT dengan *server-synced timer*, deteksi *anti-cheating*, penilaian otomatis SKD (TWK/TIU/TKP), leaderboard realtime, serta admin panel lengkap dengan import/export Excel.

Namun, hasil audit kode menemukan **beberapa celah keamanan kritis (Critical)** untuk lingkungan produksi, **bug logika/race condition** pada alur ujian & verifikasi pembayaran, serta **bottleneck performa** saat 100 peserta melakukan *submit* bersamaan.

### Ringkasan Penilaian (Scorecard)

| Aspek | Skor | Catatan Utama |
| :--- | :---: | :--- |
| **Kelengkapan Fitur & Bisnis** | 8.5 / 10 | Alur SKD CPNS (TWK/TIU/TKP), batch, QRIS, CAT, ranking, dan Excel export sudah lengkap. |
| **Arsitektur & Desain Data** | 7.5 / 10 | Pemisahan layer rapi, 27 model relasional lengkap, namun belum memakai migrasi berversi. |
| **Keamanan (Security)** | 4.5 / 10 | Kredensial demo tampil di halaman login produksi, `seed` dijalankan saat deploy, `password_hash` bocor di response admin, mass-assignment, dan file bukti bayar bersifat publik. |
| **Keandalan & Integritas Data** | 6.5 / 10 | Anti *double-booking* batch sudah baik, namun ada celah di *unique payment code*, *approve* transaksi expired, race condition *package/violation*, dan konflik scheduler vs admin override. |
| **Performa & Skalabilitas** | 6.0 / 10 | N+1 query saat scoring (110 UPDATE berurutan per peserta), query RBAC 3-tabel di tiap request, dan `releaseExpiredReservations()` dipanggil di setiap GET batch. |
| **Maintainability & DevOps** | 6.0 / 10 | `AdminDashboard.jsx` terlalu monolitik (1.265 baris), rute `/reset-password` hilang di frontend, `docker-compose.yml` tidak sinkron dengan repo (Redis tidak dipakai, `frontend/Dockerfile` tidak ada). |

---

## 2. Arsitektur Sistem & Tech Stack

```mermaid
flowchart LR
    Client["React 18 SPA (Vite + Tailwind v4 + Socket.IO Client)"]
    Nginx["Nginx Reverse Proxy (/api, /uploads, /socket.io)"]
    API["Express REST API (JWT + Helmet + Rate Limit + Multer)"]
    WS["Socket.IO Server (Rooms: user, batch, admin)"]
    Job["Scheduler (setInterval 15s: Expiry & Auto-Submit)"]
    DB[("MySQL 8.0 (Sequelize ORM + InnoDB Row Lock)")]
    Mail["NodeMailer (SMTP)"]
    FS[("Local Disk (/backend/uploads/images)")]

    Client -->|HTTPS| Nginx
    Nginx -->|/api| API
    Nginx -->|/socket.io| WS
    Nginx -->|/uploads| FS
    API --> DB
    API --> Mail
    API --> FS
    WS --> DB
    Job --> DB
    Job --> WS
```

### Tech Stack
- **Backend (`backend/`)**: Node.js (v20/22), Express 4.21, Sequelize 6.37, MySQL2 3.12, Socket.IO 4.8, JWT (`jsonwebtoken`), `bcryptjs`, Zod 3.24, ExcelJS 4.4, Multer 1.4, NodeMailer 6.10, Helmet 8, Express Rate Limit 7.5.
- **Frontend (`frontend/`)**: React 18.3, Vite 6.1, React Router v7, Tailwind CSS v4, Axios 1.7, React Hook Form + Zod, Socket.IO Client 4.8, Recharts 2.15, Lucide React.
- **Deployment (`deploy/` & root)**: PM2 (`ecosystem.config.cjs`), Nginx (`nginx-bintangcasn.com.conf`), Bash VPS script (`deploy-vps.sh`), dan `docker-compose.yml`.

---

## 3. Struktur Proyek & Peta Modul

### Backend (`backend/src/`)
| Folder / File | Tanggung Jawab |
| :--- | :--- |
| `app.js`, `server.js` | Konfigurasi Express, middleware global (Helmet, CORS, Rate Limit), bootstrap HTTP + Socket.IO + Scheduler. |
| `config/` | `env.js` (konfigurasi env) dan `database.js` (koneksi Sequelize, pool `max: 120`, timezone `+07:00`). |
| `models/` | 27 tabel Sequelize yang dibagi ke 5 file domain: `UserModels`, `BatchPaymentModels`, `QuestionModels`, `ExamModels`, `SystemModels`, plus relasi di `index.js`. |
| `controllers/` | 8 controller: `auth`, `batch`, `payment`, `exam`, `ranking`, `question`, `admin`, `export`. |
| `services/` | Logika bisnis inti: `batchService.js` (registrasi + lock + expiry), `questionPackageService.js` (acak soal & opsi), `scoringService.js` (penilaian SKD idempoten). |
| `middlewares/` | `auth.js` (JWT + RBAC), `upload.js` (Multer gambar & Excel), `validate.js` (Zod validator). |
| `sockets/index.js` | Autentikasi WebSocket, join room (`user:{id}`, `batch:{id}`, `admin`), dan heartbeat ujian. |
| `jobs/scheduler.js` | Background job tiap 15 detik untuk *release* reservasi expired, transisi status batch, dan auto-submit ujian habis waktu. |
| `scripts/` | `migrate.js` (`sequelize.sync`), `seed.js`, `questionSeeds.js`, `expandQuestionBank.js`. |
| `tests/` | Test otomatis (`node --test`): `phase1_auth.test.js`, `platform.test.js` (uji konkurensi 105 registrasi serentak), `loadTest100.js`, `simulate100Participants.js`. |

### Frontend (`frontend/src/`)
| Folder / File | Tanggung Jawab | Ukuran / Catatan |
| :--- | :--- | :--- |
| `App.jsx` | Routing publik, peserta, ujian CAT, dan admin (`ProtectedRoute`). | 75 baris |
| `contexts/AuthContext.jsx` | State user, login/logout, sinkronisasi `localStorage` & Socket.IO. | 70 baris |
| `services/api.js`, `socket.js` | Axios instance + interceptor refresh token, singleton Socket.IO client. | 44 & 31 baris |
| `pages/LandingPage.jsx` | Halaman publik & informasi jadwal tryout. | 290 baris |
| `pages/AuthPages.jsx` | Login, Register, Verify Email, Forgot Password. | 233 baris |
| `pages/ParticipantDashboard.jsx` | Overview, Jadwal Batch, Pembayaran QRIS, Riwayat, Profil. | 493 baris (5 halaman dalam 1 file) |
| `pages/CatExamPage.jsx` | Antarmuka ujian CAT fullscreen, timer, navigasi soal, offline queue, anti-cheat. | 513 baris |
| `pages/ExamResultPage.jsx` | Ringkasan skor TWK/TIU/TKP, grafik Recharts, pembahasan soal, cetak skor. | 175 baris |
| `pages/RankingPage.jsx` | Leaderboard per batch & per periode. | 111 baris |
| `pages/AdminDashboard.jsx` | Seluruh 8 halaman panel admin (Overview, Payments, Batches, Questions, Monitoring, Results, Users, Settings). | **1.265 baris (monolitik)** |

---

## 4. Analisis Skema Database (27 Model)

Skema database dirancang cukup ternormalisasi dan menggunakan UUIDv4 untuk entitas utama serta *soft delete* (`paranoid: true`) pada entitas krusial (`users`, `exam_periods`, `exam_batches`, `batch_registrations`, `payments`, `questions`).

### Kelompok Tabel
1. **User & RBAC**: `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `email_verifications`, `password_resets`.
   - 4 Role bawaan: `SUPER_ADMIN`, `ADMIN_VERIFIER`, `ADMIN_CONTENT`, `PARTICIPANT`.
2. **Jadwal & Transaksi**: `exam_periods`, `exam_batches` (unique `exam_date + batch_number`), `batch_registrations`, `payments`, `payment_verifications`.
3. **Bank Soal**: `question_categories` (`TWK`/`TIU`/`TKP`), `question_subcategories`, `questions` (tracking `usage_count` & `last_used_at`), `question_options`.
4. **Eksekusi Ujian**: `exam_packages`, `exam_package_questions` (menyimpan `option_order_json`), `exam_attempts`, `exam_answers` (unique `attempt_id + question_id`), `exam_results`, `exam_violations`, `exam_activity_logs`.
5. **Sistem**: `ranking_snapshots` *(terdefinisi namun belum digunakan di controller)*, `notifications` *(terdefinisi namun belum digunakan)*, `system_settings`, `audit_logs`.

---

## 5. Analisis Alur Bisnis Utama

1. **Registrasi & Verifikasi Email**: User mendaftar (`POST /api/auth/register`) → mendapat role `PARTICIPANT` → token verifikasi 24 jam dikirim via email. User belum terverifikasi diblokir saat mendaftar batch oleh middleware `requireVerifiedEmail`.
2. **Pendaftaran Batch & Anti Double-Booking (`batchService.js`)**:
   - Menggunakan transaksi MySQL dengan `SELECT ... FOR UPDATE` pada baris `exam_batches`.
   - Menghitung ulang jumlah pendaftar aktif (`RESERVED`, `WAITING_VERIFICATION`, `APPROVED`). Jika sudah mencapai `max_participants` (100), menolak dengan HTTP 409 dan menyertakan `suggestedBatch`.
   - Membuat `BatchRegistration` (status `RESERVED`, masa berlaku default 30 menit) dan `Payment` dengan `unique_code` 3 digit (101–999, fallback 1–100).
   - Memancarkan event `batch:updated` via Socket.IO.
3. **Pembayaran QRIS & Verifikasi Admin**:
   - Peserta mengunggah bukti transfer (`POST /api/payments/:id/upload-proof`) → status berubah menjadi `WAITING_VERIFICATION`.
   - Admin menyetujui/menolak (`POST /api/admin/payments/:id/verify`). Jika ditolak, slot batch dilepas kembali; jika disetujui, email konfirmasi dikirim dan event `payment:status_changed` dipancarkan.
4. **Ujian CAT (`examController.js` & `CatExamPage.jsx`)**:
   - Validasi status `APPROVED` dan jendela waktu batch (menggunakan zona `+07:00`).
   - Paket soal 110 butir (30 TWK + 35 TIU + 45 TKP) dibuat 1 paket per batch (`generateOrGetPackageForBatch`) dengan urutan opsi diacak (`option_order_json`).
   - **Zero Answer Leak**: Endpoint `GET /api/exams/:attemptId/questions` hanya mengembalikan `id`, `option_label`, `option_text` tanpa `is_correct` dan `weight`.
   - Autosave setiap klik opsi + antrean offline `localStorage` + *heartbeat* Socket.IO tiap 15 detik.
5. **Penilaian & Ranking (`scoringService.js` & `rankingController.js`)**:
   - TWK/TIU: benar = 5, salah/kosong = 0. TKP: bobot 1–5 per opsi, kosong = 0.
   - Ambang batas default: TWK ≥ 65, TIU ≥ 80, TKP ≥ 166.
   - Attempt dengan status `FLAGGED` otomatis dikecualikan dari leaderboard sampai direview admin (`APPROVE_TO_RANKING`).

---

## 6. Temuan Audit (Temuan Kritis, Bug, Keamanan & Performa)

### A. CRITICAL (Wajib Segera Diperbaiki Sebelum Produksi)

1. **Kredensial Super Admin Demo Ditampilkan Terbuka di Halaman Login + Seeder Dijalankan di Script Deploy Produksi**
   - **Lokasi:** `frontend/src/pages/AuthPages.jsx` (baris 84–88), `deploy/deploy-vps.sh` (baris 34), `backend/src/scripts/seed.js` (baris 71–114).
   - **Dampak:** Halaman login menampilkan teks `Admin: admin@tryoutcpns.id / Admin123!`. Di saat yang sama, `deploy-vps.sh` menjalankan `npm run seed` yang membuat akun tersebut dengan password tersebut di server produksi. Siapa pun bisa langsung login sebagai `SUPER_ADMIN`.
   - **Solusi:** Hapus kotak "Akun Demo" di production build (bungkus dengan `import.meta.env.DEV`), pisahkan seed master data (roles, permissions, categories, settings) dari seed demo users, dan jangan buat akun default dengan password statis di produksi.

2. **Kebocoran `password_hash` pada Response API `POST /api/admin/users`**
   - **Lokasi:** `backend/src/controllers/adminController.js` (baris 160).
   - **Detail:** `return res.status(201).json({ ..., data: user })` mengembalikan seluruh objek Sequelize `User` termasuk field `password_hash`.
   - **Solusi:** Gunakan objek tersaring (`id`, `full_name`, `email`, `whatsapp`, `is_active`) atau definisikan `defaultScope` pada model `User` untuk selalu mengecualikan `password_hash` dan `refresh_token_hash`.

3. **Password Database Hardcoded di Script Deploy & MySQL Tanpa Password di Docker Compose**
   - **Lokasi:** `deploy/deploy-vps.sh` (baris 23: `GantiPasswordKuat2026!`) dan `docker-compose.yml` (baris 9: `MYSQL_ALLOW_EMPTY_PASSWORD: "yes"`).
   - **Solusi:** Ambil kredensial dari environment variable / secret manager saat deploy, dan wajibkan password kuat di `docker-compose.yml`.

4. **Fitur Reset Password Rusak Total di Frontend (Rute `/reset-password` Tidak Ada)**
   - **Lokasi:** `frontend/src/App.jsx` (baris 39–45) vs `backend/src/utils/mailer.js` (baris 80).
   - **Detail:** Email reset password mengarahkan user ke `${appUrl}/reset-password?token=...`, tetapi `App.jsx` tidak memiliki route `/reset-password` maupun komponen `ResetPasswordPage`. User otomatis terlempar ke `/` karena wildcard `<Route path="*" element={<Navigate to="/" />} />`.
   - **Solusi:** Buat `ResetPasswordPage` di `AuthPages.jsx` dan daftarkan `<Route path="/reset-password" ... />` di `App.jsx`.

---

### B. HIGH (Bug Logika, Celah Keamanan & Integritas Data)

5. **Admin Bisa Menyetujui Pembayaran yang Sudah `EXPIRED` → Berpotensi Melebihi Kuota 100 Peserta**
   - **Lokasi:** `backend/src/controllers/adminController.js` (`verifyPayment`, baris 448–498).
   - **Detail:** `verifyPayment` hanya menolak jika `payment.status === 'PAID'`. Jika transaksi berstatus `EXPIRED` (slotnya sudah dilepas ke peserta lain oleh scheduler) lalu admin klik `APPROVED`, status berubah menjadi `PAID`/`APPROVED` tanpa mengecek kapasitas batch dan tanpa mengupdate `registered_count`. Batch bisa terisi 101/100 peserta.
   - **Solusi:** Hanya izinkan verifikasi pada status `WAITING_VERIFICATION` (atau lakukan lock & cek kapasitas batch ulang jika ingin mendukung override pada `EXPIRED`/`REJECTED`).

6. **Race Condition pada `generateUniquePaymentCode` Lintas Batch**
   - **Lokasi:** `backend/src/services/batchService.js` (baris 19–44) & `backend/src/models/BatchPaymentModels.js`.
   - **Detail:** Dokumentasi `ARCHITECTURE.md` mengklaim nominal unik diikat `UNIQUE` constraint, namun pada model `Payment` **tidak ada unique constraint** untuk kode unik aktif. Lock `FOR UPDATE` hanya mengunci baris `exam_batches` per batch. Dua peserta yang mendaftar bersamaan di **batch berbeda** (dengan `base_amount` sama) bisa mendapat `unique_code` identik secara bersamaan, sehingga verifikasi mutasi QRIS menjadi ambigu.
   - **Solusi:** Gunakan *advisory lock* MySQL (`GET_LOCK('qris_unique_code', 10)`) atau kolom unik komposit/tabel pool kode unik aktif.

7. **Konflik Logika Antara `isAdminOngoingOverride` dan `scheduler.js`**
   - **Lokasi:** `backend/src/controllers/examController.js` (baris 128–131) vs `backend/src/jobs/scheduler.js` (baris 22–48).
   - **Detail:** `examController.js` mengizinkan admin mengubah batch yang waktunya sudah lewat menjadi `ONGOING` agar peserta bisa ujian susulan. Namun `scheduler.js` berjalan tiap 15 detik dan langsung mengubah semua batch `ONGOING` yang `now >= endDt` kembali menjadi `COMPLETED` serta men-**auto-submit** semua peserta yang baru saja mulai!
   - **Solusi:** Jika `exam_status` di-override manual oleh admin, perbarui juga `end_time` / tambah flag `manual_override_until` agar scheduler tidak langsung menutupnya.

8. **Race Condition Pembuatan Paket Soal (`generateOrGetPackageForBatch`)**
   - **Lokasi:** `backend/src/services/questionPackageService.js` (baris 72–98).
   - **Detail:** Saat 100 peserta klik "Mulai Ujian" bersamaan tepat di menit ke-0, beberapa request menjalankan `ExamPackage.findOne({ where: { batch_id, is_active: true } })` secara bersamaan sebelum paket pertama selesai commit, menghasilkan **lebih dari satu `ExamPackage`** berbeda dalam satu batch (peserta satu batch mendapat soal berbeda).
   - **Solusi:** Kunci baris `ExamBatch` (`lock: tx.LOCK.UPDATE`) sebelum mengecek/membuat `ExamPackage`, atau pra-generate paket saat batch dibuat/dibuka.

9. **Anti-Cheating di `CatExamPage.jsx` Mudah Memicu False Positive & Multi-Violation Sekaligus**
   - **Lokasi:** `frontend/src/pages/CatExamPage.jsx` (baris 126–173 & 335) dan `backend/src/controllers/examController.js` (`logViolation`, baris 366–431).
   - **Detail:**
     - Saat peserta klik tombol **"Selesai"**, `window.confirm(...)` memicu event `window.blur` di banyak browser → tercatat sebagai pelanggaran `WINDOW_BLUR` padahal peserta hanya mau mengakhiri ujian.
     - Satu aksi Alt+Tab memicu `window.blur`, `visibilitychange`, dan `fullscreenchange` hampir bersamaan → 1 aksi bisa langsung menghitung 3 pelanggaran dan **auto-submit** ujian seketika.
     - Di backend, `logViolation` tidak menggunakan transaksi/`LOCK.UPDATE`, sehingga `attempt.violation_count + 1` rawan *lost update* saat event masuk bersamaan.
   - **Solusi:** Ganti `window.confirm` dengan modal React kustom; tambahkan *cooldown/debounce* (mis. 3–5 detik) pada pelaporan pelanggaran di frontend; gunakan transaksi + `LOCK.UPDATE` di `logViolation`.

10. **Antrean Jawaban Offline (`offlineQueueRef`) Hilang Saat Submit Ujian**
    - **Lokasi:** `frontend/src/pages/CatExamPage.jsx` (baris 62–76).
    - **Detail:** `handleSubmitExam` langsung memanggil `POST /exams/:attemptId/submit` dan menghapus `localStorage` tanpa terlebih dahulu mengirim `offlineQueueRef.current` ke `/answers/sync`. Jika peserta sempat offline dan waktu habis, jawaban di antrean offline terhapus permanen.
    - **Solusi:** Flush `offlineQueueRef.current` ke `/answers/sync` sebelum memanggil `/submit`.

11. **Mass Assignment pada Endpoint Admin (`createPeriod`, `updatePeriod`, `updateBatch`)**
    - **Lokasi:** `backend/src/controllers/adminController.js` (baris 272, 283, 351–355).
    - **Detail:** `req.body` langsung diteruskan ke `ExamPeriod.create(req.body)`, `period.update(req.body)`, dan `batch.update(payload)` tanpa validasi Zod atau whitelist field.
    - **Solusi:** Terapkan skema validasi Zod (`validateBody`) pada seluruh endpoint POST/PUT admin.

12. **Bukti Pembayaran Peserta Dapat Diakses Publik Tanpa Autentikasi & Validasi Upload Lemah**
    - **Lokasi:** `backend/src/app.js` (baris 32), `deploy/nginx-bintangcasn.com.conf` (baris 28–32), `backend/src/middlewares/upload.js` (baris 26–33).
    - **Detail:** Direktori `/uploads` diekspos langsung sebagai file statis publik (berisi bukti transfer peserta yang memuat nama, rekening, nominal). Selain itu, `uploadImage` hanya memvalidasi ekstensi nama file, bukan MIME type atau *magic bytes*.
    - **Solusi:** Pisahkan direktori publik (`/uploads/public` untuk gambar QRIS) dan privat (`/uploads/private/proofs` yang dilayani melalui endpoint terautentikasi khusus pemilik transaksi & admin verifier).

13. **Celah Privasi pada `getPeriodRanking` (Mengabaikan Pengaturan `leaderboard_public`)**
    - **Lokasi:** `backend/src/controllers/rankingController.js` (baris 56–125).
    - **Detail:** `getBatchRanking` mengecek setting `leaderboard_public`, tetapi `getPeriodRanking` lupa mengeceknya. Peserta tetap bisa melihat ranking periode meskipun admin menonaktifkan leaderboard publik.

---

### C. MEDIUM (Performa, Skalabilitas & Reliability)

14. **N+1 Query Saat Scoring Ujian (`scoringService.js`)**
    - **Lokasi:** `backend/src/services/scoringService.js` (baris 70–98).
    - **Detail:** Di dalam transaksi dengan row lock, `await ans.update({ score_awarded: awarded })` dipanggil berurutan di dalam loop untuk 110 soal (110 query UPDATE per peserta). Jika 100 peserta selesai bersamaan saat waktu batch habis, MySQL dibebani **11.000 query UPDATE berurutan**.
    - **Solusi:** Gunakan `ExamAnswer.bulkCreate(..., { updateOnDuplicate: ['score_awarded'], transaction: tx })` agar 110 update menjadi 1 query saja. Hal yang sama berlaku di `examController.js` (`syncAnswers`, baris 340–358).

15. **`scheduler.js` Tidak Memiliki Re-Entrancy Guard & Tidak Mengupdate Status `OFFLINE`**
    - **Lokasi:** `backend/src/jobs/scheduler.js` (baris 15–73) dan `backend/src/sockets/index.js` (baris 54).
    - **Detail:**
      - `setInterval(..., 15000)` tidak memakai flag `isRunning`. Jika proses auto-submit 100 peserta memakan waktu >15 detik, eksekusi berikutnya akan menumpuk secara paralel.
      - `sockets/index.js` menyebut `// Connection status is tracked via heartbeat timeout`, tetapi tidak ada kode di `scheduler.js` yang mengubah `connection_status` menjadi `'OFFLINE'` ketika `last_heartbeat_at` sudah basi (>45 detik). Akibatnya monitoring status online/offline peserta di dashboard admin tidak akurat.

16. **Pemanggilan `releaseExpiredReservations()` pada Setiap Request `GET /api/batches` & `GET /api/my-registrations`**
    - **Lokasi:** `backend/src/controllers/batchController.js` (baris 19 & 80).
    - **Detail:** Setiap kali pengunjung membuka landing page atau halaman jadwal, backend menjalankan transaksi `SELECT ... FOR UPDATE` pada `batch_registrations`, padahal `scheduler.js` sudah menjalankannya tiap 15 detik. Di bawah trafik tinggi, ini menciptakan *lock contention* yang tidak perlu.
    - **Solusi:** Serahkan sepenuhnya ke `scheduler.js` (atau beri throttle in-memory minimal 10–15 detik).

17. **Interceptor Refresh Token Frontend Rawan Race Condition Saat Multiple 401**
    - **Lokasi:** `frontend/src/services/api.js` (baris 18–41).
    - **Detail:** Backend melakukan *refresh token rotation* (`refresh_token_hash` diperbarui setiap `/auth/refresh`). Jika 2–3 request paralel di frontend sama-sama mendapat HTTP 401 saat access token kedaluwarsa, semuanya memanggil `/auth/refresh` dengan refresh token lama. Request pertama sukses & merotasi hash, request kedua gagal 401 lalu langsung menghapus `localStorage` dan mengeluarkan user!
    - **Solusi:** Gunakan pola *single-flight refresh queue* (simpan promise refresh yang sedang berjalan agar request 401 lain menunggu hasil token baru).

18. **Socket Events `exam:time_sync` dan `exam:auto_submitted` Tidak Ditangani di Frontend**
    - **Lokasi:** `frontend/src/pages/CatExamPage.jsx` (baris 95–123).
    - **Detail:** Backend memancarkan `exam:time_sync` saat heartbeat dan `exam:auto_submitted` saat scheduler menutup ujian, tetapi `CatExamPage.jsx` tidak pernah mendaftarkan listener `socket.on(...)` untuk kedua event tersebut.

19. **Validasi Input `saveAnswer` & `exam_token` Tidak Dipakai**
    - **Lokasi:** `backend/src/controllers/examController.js` (baris 133, 278–322).
    - **Detail:** `exam_token` dibuat dan disimpan di `ExamAttempt`, tetapi tidak pernah diverifikasi di endpoint ujian mana pun (bisa dipakai untuk mencegah sesi ganda di 2 device sekaligus). Selain itu, `saveAnswer` tidak memvalidasi bahwa `question_id` memang bagian dari `attempt.package_id`.

20. **Rate Limiting Belum Spesifik untuk Register, Forgot Password & Resend Verification**
    - **Lokasi:** `backend/src/routes/authRoutes.js` (baris 9–25) & `backend/src/app.js` (baris 24–30).
    - **Detail:** Hanya `/login` yang memiliki `loginLimiter` (20 req/15 menit). Endpoint `/register`, `/forgot-password`, dan `/resend-verification` hanya dilindungi global limiter `2000 req/menit` sehingga rentan *email bombing* / spam registrasi. Selain itu `/resend-verification` membalas 404 jika email tidak ada (*email enumeration*).

21. **Query RBAC 3-Tabel pada Setiap Authenticated Request**
    - **Lokasi:** `backend/src/middlewares/auth.js` (baris 14–22).
    - **Detail:** Setiap request terautentikasi (termasuk autosave jawaban ujian) melakukan query `User` + JOIN `Role` + JOIN `Permission`. Untuk ratusan peserta aktif, ini menambah beban DB yang mudah dihindari dengan caching ringan (TTL 1–5 menit) atau menyertakan `roles` & `permissions` di JWT payload dengan `expiresIn` lebih pendek (mis. 15–30 menit).

---

### D. LOW (Kualitas Kode, DevOps & Konsistensi)

22. **Ketidaksinkronan Konfigurasi Docker & Deploy**
    - `docker-compose.yml` mendefinisikan service `redis:7-alpine`, tetapi Redis sama sekali tidak digunakan di kode backend maupun terdaftar di `package.json`.
    - `docker-compose.yml` mereferensikan `./frontend/Dockerfile`, tetapi file `frontend/Dockerfile` **tidak ada** di repository sehingga `docker-compose up --build` akan gagal.
    - `backend/.env.production.example` menyetel `PORT=5000`, sedangkan `deploy/ecosystem.config.cjs` dan `deploy/nginx-bintangcasn.com.conf` menggunakan port `5001`.

23. **Migrasi Database Belum Berversi (`sequelize.sync`)**
    - **Lokasi:** `backend/src/scripts/migrate.js` (baris 8).
    - **Detail:** Menggunakan `sequelize.sync({ alter: false })`. Untuk pengembangan lanjutan di produksi (menambah kolom, index, atau mengubah enum), dibutuhkan Sequelize CLI / Umzug migrations agar perubahan skema terukur dan bisa di-*rollback*.

24. **Urutan Tie-Breaker Ranking Berbeda dari Standar BKN CPNS**
    - **Lokasi:** `backend/src/controllers/rankingController.js` (baris 25–31, 111–117).
    - **Detail:** Saat ini urutan tie-breaker adalah `Total → TWK → TIU → TKP → Waktu`. Pada seleksi SKD CPNS resmi BKN (PermenPANRB), tie-breaker standar saat total nilai sama biasanya memprioritaskan `TKP → TIU → TWK` (tergantung regulasi tahun berjalan). Sebaiknya dikonfirmasi sesuai kebijakan produk.

25. **File Frontend Terlalu Monolitik & Model Tidak Terpakai**
    - `AdminDashboard.jsx` berisi 1.265 baris (8 halaman sekaligus) dan `ParticipantDashboard.jsx` 493 baris (5 halaman sekaligus). Sulit dirawat dan tidak mendukung *code-splitting* (`React.lazy`).
    - Model `RankingSnapshot` dan `Notification` sudah dibuat di database, namun belum dimanfaatkan di controller/UI.

---

## 7. Roadmap Rekomendasi Perbaikan

### Prioritas 1 — Quick Wins & Keamanan Produksi (1–2 Hari)
1. **Hapus kredensial demo** dari `AuthPages.jsx` (atau tampilkan hanya saat `import.meta.env.DEV`) dan pisahkan seed user demo dari `deploy-vps.sh`.
2. **Buat halaman & route `/reset-password`** di `AuthPages.jsx` dan `App.jsx`.
3. **Sembunyikan `password_hash`** di response `createUser` (`adminController.js`) dan tambahkan `defaultScope` di model `User`.
4. **Kunci status verifikasi pembayaran** di `verifyPayment` agar tidak bisa meng-approve transaksi `EXPIRED` tanpa cek kuota.
5. **Perbaiki anti-cheating & offline submit** di `CatExamPage.jsx`: ganti `window.confirm` dengan modal React, tambah debounce pelaporan pelanggaran, dan flush `offlineQueueRef` sebelum submit.
6. **Tambahkan cek `leaderboard_public`** di `getPeriodRanking` dan rate-limiter khusus untuk `/register`, `/forgot-password`, `/resend-verification`.

### Prioritas 2 — Integritas Data & Performa Skala 100+ Peserta (3–5 Hari)
1. **Refactor `scoringService.js` dan `syncAnswers`** menggunakan `bulkCreate(..., { updateOnDuplicate })` untuk menghilangkan N+1 query.
2. **Perbaiki `scheduler.js`**: tambahkan flag `isRunning`, implementasikan update `connection_status = 'OFFLINE'` jika heartbeat > 45 detik, dan selaraskan logika admin override agar tidak langsung ditutup scheduler.
3. **Lindungi race condition** pada `generateOrGetPackageForBatch` (lock `ExamBatch`), `generateUniquePaymentCode` (advisory lock / tabel pool), dan `logViolation` (transaksi + row lock).
4. **Hapus `releaseExpiredReservations()`** dari endpoint `GET /batches` dan `GET /my-registrations`.
5. **Terapkan validasi Zod** pada seluruh endpoint admin (`createPeriod`, `updatePeriod`, `updateBatch`, `createBatch`, `saveAnswer`).
6. **Pisahkan storage bukti pembayaran privat** dari `/uploads` publik dan lindungi dengan endpoint terautentikasi.
7. **Implementasikan single-flight refresh token queue** di `frontend/src/services/api.js` serta listener `exam:auto_submitted` & `exam:time_sync` di `CatExamPage.jsx`.

### Prioritas 3 — Maintainability & Infrastruktur (1–2 Minggu)
1. **Pecah `AdminDashboard.jsx` (1.265 baris) dan `ParticipantDashboard.jsx`** menjadi komponen halaman terpisah per fitur + `React.lazy` untuk mengecilkan bundle awal peserta.
2. **Migrasi ke Sequelize CLI / Umzug** untuk manajemen skema database berversi.
3. **Sinkronkan Docker & Deploy**: tambahkan `frontend/Dockerfile` (multi-stage Vite build + Nginx), hapus service `redis` dari `docker-compose.yml` jika belum dipakai (atau manfaatkan Redis untuk caching RBAC, rate limiter, dan Socket.IO adapter saat *horizontal scaling*), serta samakan port produksi (`5001`).
4. **Pertimbangkan HttpOnly Cookie** untuk `refreshToken` guna mengurangi risiko pencurian sesi via XSS.
