# Arsitektur Sistem & Desain Platform Tryout CPNS 2026–2027

## 1. Arsitektur Tingkat Tinggi
Platform ini dibangun dengan arsitektur **Modular Monolith** (Backend Express + Sequelize + Socket.IO) yang terpisah penuh dari **SPA Frontend** (React + Vite + Tailwind + Socket.IO Client), didukung oleh **MySQL 8.0** sebagai *Single Source of Truth* untuk transaksi, kapasitas batch, timer server, dan penilaian.

```mermaid
flowchart LR
    Client["React SPA (Vite + Tailwind + Socket.IO Client)"]
    API["Express REST API + JWT + Rate Limiter + Helmet"]
    WS["Socket.IO Server (Realtime Rooms: batch, exam, admin)"]
    Jobs["Background Jobs (Reservation Expiry, Auto-Submit)"]
    DB[("MySQL 8.0 (InnoDB Row Locking & Transactions)")]
    Mail["NodeMailer (SMTP Verification & Notifications)"]

    Client -->|HTTPS / JSON| API
    Client -->|WebSocket| WS
    API --> DB
    WS --> DB
    Jobs --> DB
    API --> Mail
```

### Prinsip Keamanan & Integritas Data
1. **Anti Double-Booking**: Registrasi batch menggunakan `sequelize.transaction` dengan `SELECT ... FOR UPDATE` pada baris `exam_batches` sehingga 100 slot per batch tidak pernah terlampaui meski ada request bersamaan.
2. **Server-Side Source of Truth**: Waktu mulai, durasi (default 100 menit), dan batas akhir ujian dihitung oleh server. Browser hanya menerima `serverEndTime` dan melakukan sinkronisasi berkala.
3. **Zero Answer Leak**: Endpoint `/api/exams/:attemptId/questions` tidak pernah mengirimkan `correct_option` atau `weight` ke frontend selama `status === 'IN_PROGRESS'`.
4. **QRIS Nominal Unik**: Kode unik 3 digit (001–999) dihasilkan di backend dengan pengecekan tabrakan pada transaksi aktif (`PENDING` / `WAITING_VERIFICATION`), diikat oleh `UNIQUE` constraint.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : granted_to
    users ||--o{ email_verifications : verifies
    users ||--o{ password_resets : resets

    exam_periods ||--o{ exam_batches : contains
    exam_batches ||--o{ batch_registrations : receives
    users ||--o{ batch_registrations : registers
    batch_registrations ||--o| payments : has
    payments ||--o{ payment_verifications : audited_by

    question_categories ||--o{ question_subcategories : groups
    question_categories ||--o{ questions : classifies
    question_subcategories ||--o{ questions : sub_classifies
    questions ||--o{ question_options : has_options

    exam_batches ||--o{ exam_packages : uses
    exam_packages ||--o{ exam_package_questions : includes
    questions ||--o{ exam_package_questions : selected_in

    batch_registrations ||--o| exam_attempts : starts
    exam_attempts ||--o{ exam_answers : records
    exam_attempts ||--o| exam_results : produces
    exam_attempts ||--o{ exam_violations : logs
    exam_attempts ||--o{ exam_activity_logs : traces
```

---

## 3. Daftar Lengkap Endpoint REST API

### Auth (`/api/auth`)
- `POST /register` — Registrasi peserta baru + kirim email verifikasi
- `GET /verify-email?token=...` — Verifikasi email peserta
- `POST /resend-verification` — Kirim ulang tautan verifikasi
- `POST /login` — Login peserta/admin (JWT access + refresh token)
- `POST /refresh` — Perbarui access token
- `POST /logout` — Logout & invalidasi sesi
- `POST /forgot-password` — Kirim email reset password
- `POST /reset-password` — Simpan password baru dengan token
- `GET /me` — Profil pengguna saat ini + role & permissions

### Jadwal & Batch (`/api/batches`)
- `GET /api/periods` — Daftar periode tryout aktif
- `GET /api/batches` — Daftar batch tersedia (filter tanggal, periode, status) + sisa slot
- `GET /api/batches/:id` — Detail batch
- `POST /api/batches/:id/register` — Reservasi slot batch (transactional + row lock)
- `GET /api/my-registrations` — Daftar pendaftaran saya

### Pembayaran QRIS (`/api/payments`)
- `GET /api/payments/qris-info` — Info QRIS statis penyelenggara & harga
- `GET /api/payments/my` — Riwayat pembayaran peserta
- `GET /api/payments/:id` — Detail transaksi & nominal unik
- `POST /api/payments/:id/upload-proof` — Upload bukti transfer (Multer)

### Ujian CAT & Anti-Cheating (`/api/exams`)
- `POST /api/exams/start/:registrationId` — Mulai / lanjutkan ujian (validasi jadwal, status PAID, generate/ambil paket soal)
- `GET /api/exams/:attemptId/questions` — Ambil soal ujian (tanpa kunci/bobot!) + jawaban tersimpan
- `POST /api/exams/:attemptId/answer` — Autosave satu jawaban & status ragu-ragu
- `POST /api/exams/:attemptId/answers/sync` — Sinkronisasi batch jawaban offline
- `POST /api/exams/:attemptId/violation` — Catat pelanggaran (fullscreen/tab/blur) & evaluasi auto-submit
- `POST /api/exams/:attemptId/submit` — Submit ujian & hitung nilai otomatis
- `GET /api/exams/:attemptId/result` — Hasil ujian, breakdown TWK/TIU/TKP, dan pembahasan (jika diizinkan)
- `GET /api/exams/my-history` — Riwayat seluruh ujian peserta

### Ranking (`/api/rankings`)
- `GET /api/rankings/batch/:batchId` — Leaderboard per batch
- `GET /api/rankings/period/:periodId` — Leaderboard keseluruhan periode

### Admin Panel (`/api/admin`)
- `GET /api/admin/dashboard` — Statistik operasional & grafik
- `GET /api/admin/users` — Manajemen peserta & admin
- `POST /api/admin/periods` / `PUT /api/admin/periods/:id` — Kelola periode tryout
- `POST /api/admin/batches` / `PUT /api/admin/batches/:id` / `POST /api/admin/batches/generate-daily` — Kelola batch (maks 7/hari, 100 slot)
- `GET /api/admin/payments` — Daftar pembayaran menunggu/riwayat
- `POST /api/admin/payments/:id/verify` — Setujui atau tolak pembayaran + email notifikasi + audit log
- `GET /api/admin/questions` / `POST` / `PUT` / `DELETE` — CRUD Bank Soal
- `GET /api/admin/questions/template` — Download template Excel import soal
- `POST /api/admin/questions/import` — Import massal soal dari Excel
- `GET /api/admin/questions/export` — Export bank soal ke Excel
- `GET /api/admin/monitoring` — Monitoring ujian realtime & pelanggaran
- `GET /api/admin/export/batch-ranking/:batchId` — Export Excel ranking batch
- `GET /api/admin/export/period-ranking/:periodId` — Export Excel ranking periode
- `GET /api/admin/export/payments` — Export Excel laporan pembayaran
- `GET /api/admin/export/participants` — Export Excel laporan peserta
- `GET /api/admin/settings` / `PUT /api/admin/settings` — Pengaturan QRIS, harga, ambang batas, anti-cheating
- `GET /api/admin/audit-logs` — Audit log sistem
