# Gap Analysis Fitur — Standar Platform Tryout CPNS / CASN (Bintang CASN)

**Tanggal:** 1 Desember 2026  
**Referensi Codebase:** `bintangcasn` (Backend Express/Sequelize + Frontend React/Vite)  
**Acuan Standar:** CAT BKN (SKD CPNS), Cakupan CASN (CPNS, PPPK, Sekdin), & Standar Platform Tryout Komersial Modern

---

## 1. Ringkasan Kesiapan Terhadap Standar

| Level Standar | Kesiapan Saat Ini | Keterangan |
| :--- | :---: | :--- |
| **SKD CPNS Dasar (MVP)** | ~75% | Alur registrasi, batch 7x/hari (100 slot), QRIS nominal unik, CAT 110 soal (TWK/TIU/TKP), scoring, dan ranking sudah berjalan. |
| **SKD CPNS Profesional (Standar BKN + Siap Jual)** | ~45% | Masih kurang gambar soal (TIU Figural), acak soal per peserta, tie-breaker BKN, analisis subkategori, manajemen profil/reset password, serta kontrol admin lanjutan. |
| **Full CASN (CPNS + PPPK + Skala Besar)** | ~25% | Skema masih *hardcoded* SKD (`TWK/TIU/TKP`), belum mendukung PPPK/SKB, payment gateway otomatis, notifikasi WhatsApp, maupun mode tryout fleksibel. |

---

## 2. Daftar Fitur yang Kurang — Standar Resmi CAT BKN

| No | Fitur Standar CAT BKN | Status Saat Ini | Dampak & Detail Implementasi |
| :---: | :--- | :---: | :--- |
| 1 | **Soal & Opsi Bergambar (TIU Figural) + Rumus/Tabel** | Belum Ada | `Question` & `QuestionOption` hanya plain text. Soal TIU Figural (pola gambar, rotasi, serial, ketidaksamaan) tidak dapat ditampilkan. Perlu dukungan upload gambar pada pertanyaan & setiap opsi A–E serta Rich Text/LaTeX. |
| 2 | **Acak Urutan Soal & Opsi *Per Peserta*** | Parsial | Saat ini 100 peserta dalam 1 batch mendapat urutan soal & opsi yang **identik**. Kolom `exam_attempts.question_order_snapshot` sudah ada di database namun belum digunakan. |
| 3 | **Urutan Tie-Breaker Resmi BKN (`TKP → TIU → TWK`)** | Tidak Sesuai | Saat ini `rankingController.js` mengurutkan nilai sama dengan `Total → TWK → TIU → TKP`. Standar resmi SKD CPNS memprioritaskan **`TKP → TIU → TWK`**. |
| 4 | **Passing Grade Berdasarkan Jalur Formasi** | Belum Ada | Hanya ada 1 set PG per periode (Umum: 65/80/166). Belum mendukung jalur **Cumlaude/Diaspora** (Total ≥ 311, TIU ≥ 85) dan **Disabilitas/Papua** (Total ≥ 286, TIU ≥ 60, durasi 130 mnt). |
| 5 | **Target Instansi & Ranking per Formasi** | Belum Ada | Peserta belum bisa memilih target instansi/formasi untuk melihat simulasi peringkat dan peluang persaingan di instansi tujuan. |
| 6 | **Single-Session Exam Lock (Anti Login Ganda)** | Parsial | `exam_attempts.exam_token` sudah digenerate saat mulai ujian, tetapi tidak pernah diverifikasi di endpoint soal/jawaban/submit untuk mencegah 1 akun mengerjakan dari 2 perangkat sekaligus. |

---

## 3. Daftar Fitur yang Kurang — Sisi Peserta

### A. Akun & Keamanan
- [ ] **Halaman Reset Password (`/reset-password`)**: Backend sudah mengirim link ke `/reset-password?token=...`, tetapi route & halaman belum dibuat di `frontend/src/App.jsx` dan `AuthPages.jsx`.
- [ ] **Edit Profil & Ganti Password**: `ParticipantProfilePage` saat ini *read-only* sepenuhnya; peserta tidak bisa mengubah nama, nomor WhatsApp, maupun mengganti password.

### B. Pendaftaran & Pembayaran QRIS
- [ ] **Countdown Batas Waktu Reservasi (30 Menit)**: Tidak ada timer mundur di kartu pembayaran `PENDING`, sehingga peserta tidak tahu kapan slot akan hangus.
- [ ] **Tombol "Salin Nominal Persis" (Copy to Clipboard)**: Sangat krusial agar peserta tidak salah mengetik 3 digit kode unik QRIS.
- [ ] **Tampilkan Alasan Penolakan Pembayaran**: Jika admin menolak pembayaran dengan catatan (`notes`), peserta tidak melihat alasannya di UI.
- [ ] **Input Catatan Pengirim (`payer_notes`)**: Backend `uploadProof` sudah menerima `payer_notes`, tetapi form UI belum menyediakannya.
- [ ] **Batalkan Reservasi Mandiri**: Peserta yang salah pilih jadwal batch harus menunggu 30 menit hingga expired karena tidak ada tombol batalkan.

### C. Ruang Ujian CAT
- [ ] **Modal Konfirmasi Ringkasan Sebelum Submit**: Saat ini tombol "Selesai" memakai `window.confirm` (yang juga memicu *false positive* `WINDOW_BLUR`). Seharusnya berupa modal khusus yang menampilkan ringkasan: *Terjawab / Ragu-Ragu / Kosong*.
- [ ] **Pelacakan Waktu Pengerjaan per Soal / Subtes**: Membantu peserta mengevaluasi manajemen waktu 100 menit (mis. terlalu lama di TIU sehingga TKP terburu-buru).
- [ ] **Mode Tryout Gratis / Simulasi Demo CAT**: Agar calon peserta bisa mencoba antarmuka CAT sebelum membayar.

### D. Hasil, Pembahasan & Leaderboard
- [ ] **Analisis Skor per Subkategori**: Breakdown akurasi per topik (mis. *TWK: Bela Negara 40%, Pancasila 90%*; *TIU: Numerik 50%, Silogisme 80%*) untuk panduan belajar peserta.
- [ ] **Grafik Progres Perkembangan Skor**: Tren kenaikan/penurunan nilai peserta dari beberapa tryout di Dashboard/Riwayat.
- [ ] **Highlight Posisi Diri Sendiri & Pencarian di Leaderboard**: Di `RankingPage.jsx`, baris milik peserta yang sedang login tidak disorot dan belum ada ringkasan *"Peringkat Anda: #X dari Y peserta"* serta kolom cari nama.
- [ ] **Tombol "Lapor Soal Bermasalah"**: Di halaman pembahasan agar peserta bisa melaporkan typo, gambar buram, atau kunci jawaban yang keliru.
- [ ] **Notifikasi In-App (Lonceng Navbar)**: Tabel `notifications` sudah ada di DB tetapi belum dipakai untuk pengingat jadwal H-15 menit atau status pembayaran.
- [ ] **Sertifikat / Kartu Skor PDF Profesional**: Saat ini hanya `window.print()`, belum ada ekspor PDF rapi dengan nomor sertifikat & QR validasi.

---

## 4. Daftar Fitur yang Kurang — Sisi Admin

### A. Bank Soal & Paket Ujian
- [ ] **Upload Gambar Soal/Opsi & Rich Text Editor**: Form tambah/edit soal saat ini hanya `<textarea>` teks polos.
- [ ] **Export Excel Bank Soal Lengkap**: `exportQuestionsExcel` saat ini hanya mengekspor teks pertanyaan (tanpa opsi A–E, kunci jawaban, bobot TKP, maupun pembahasan), sehingga tidak bisa dipakai untuk backup atau *re-import*.
- [ ] **Manajemen Subkategori Soal**: Tidak ada UI untuk menambah/mengedit/menghapus subkategori.
- [ ] **Workflow Review Soal (`DRAFT` → `APPROVED` → `ARCHIVED`)**: Field `review_status` sudah ada di database namun belum diekspos di UI admin.
- [ ] **Manajemen & Kurasi Paket Soal Manual per Batch**: Admin belum bisa melihat daftar 110 soal yang terpilih pada suatu batch, mengganti soal bermasalah, atau menyusun paket tetap (*Tryout Akbar*).
- [ ] **Analisis Butir Soal**: Statistik persentase jawaban benar/salah per soal untuk mengidentifikasi soal cacat atau terlalu mudah/sulit.
- [ ] **Inbox Laporan Soal Bermasalah**: Menangani laporan typo/kunci salah dari peserta.

### B. Jadwal, Periode & Peserta Batch
- [ ] **CRUD Periode Tryout di UI**: Backend `POST /api/admin/periods` sudah ada, tetapi `AdminBatchesPage` hanya menampilkan/mengedit `periods[0]` tanpa tombol buat periode baru atau dropdown pilih periode.
- [ ] **Daftar Peserta per Batch & Fitur Reschedule**: Admin belum bisa melihat daftar 100 peserta dalam satu batch (status bayar & kehadiran) maupun memindahkan peserta ke batch lain jika berhalangan.

### C. Validasi Pembayaran
- [ ] **Kolom Pencarian Transaksi / Nama / Nominal Unik**: Backend `listPayments` sudah mendukung `?search=`, tetapi UI `AdminPaymentsPage` belum punya input search — menyulitkan pencocokan mutasi bank saat transaksi banyak.
- [ ] **Filter berdasarkan Tanggal & Batch**: Untuk memudahkan rekonsiliasi keuangan harian.
- [ ] **Modal Verifikasi Profesional & Fitur Refund**: Mengganti `window.prompt` dengan modal khusus (pilihan alasan penolakan cepat) serta menambahkan aksi `REFUNDED` (enum sudah ada di DB).

### D. Monitoring Ujian Realtime
- [ ] **Indikator Progres Soal & Sisa Waktu Peserta**: Menampilkan progres (mis. `62/110 terjawab`) dan sisa waktu tiap peserta yang sedang ujian.
- [ ] **Status Online/Offline yang Akurat**: `scheduler.js` belum mengubah `connection_status` menjadi `OFFLINE` ketika heartbeat timeout (>45 detik).
- [ ] **Aksi Intervensi Pengawas**: Tombol **Force Submit / Diskualifikasi** peserta curang, **Reset Sesi**, dan **Tambah Waktu (Extend Time)** untuk peserta terdampak gangguan teknis.

### E. Pengaturan, RBAC & Operasional
- [ ] **Lengkapi Form Pengaturan Sistem**: Setting yang sudah ada di backend (`qris_bank_info`, `reservation_expiry_minutes`, `anti_cheat_auto_submit`, `show_explanation_after_exam`, `leaderboard_public`) belum memiliki input/toggle di `AdminSettingsPage`.
- [ ] **Filter & Pagination Audit Log**: Saat ini hanya menampilkan 100 log terakhir tanpa filter user, aksi, atau rentang tanggal.
- [ ] **Filter Menu Sidebar Berdasarkan RBAC Role**: Saat ini `ADMIN_VERIFIER` dan `ADMIN_CONTENT` melihat seluruh 9 menu admin (dan terkena error 403 saat membuka menu di luar izinnya).
- [ ] **Manajemen Voucher / Kode Promo / Tryout Gratis**: Mendukung diskon, bundling paket (mis. 5x tryout), dan campaign marketing.
- [ ] **Broadcast Pengumuman / Banner Dashboard**: Mengirim info jadwal atau pemeliharaan sistem langsung ke dashboard peserta.

---

## 5. Daftar Fitur yang Kurang — Cakupan Full CASN & Skala Bisnis

Jika platform ingin dikembangkan dari **SKD CPNS saja** menjadi **Platform CASN Lengkap (CPNS + PPPK + Sekdin)** berskala besar:

1. **Arsitektur Kategori Ujian Dinamis (PPPK & SKB CPNS)**
   - Saat ini `QuestionCategory` memakai `ENUM('TWK', 'TIU', 'TKP')` dan `ExamResult` memiliki kolom tetap `twk_score`, `tiu_score`, `tkp_score`.
   - Perlu skema dinamis berbasis `exam_types` (SKD CPNS, SKB CPNS, PPPK Teknis/Manajerial/Sosiokultural/Wawancara) agar bisa menampung bobot 1–4 (PPPK) maupun 100 soal 90 menit (SKB).
2. **Mode Tryout Fleksibel & Latihan/Drilling per Subtes**
   - Selain tryout serentak berbasis batch, tambahkan mode tryout fleksibel (bisa dikerjakan kapan saja) dan mini-drill khusus per subtes/subkategori.
3. **Integrasi Payment Gateway Otomatis (QRIS Dinamis / VA / E-Wallet)**
   - Integrasi Midtrans / Xendit / Tripay dengan webhook otomatis agar tidak bergantung pada verifikasi manual admin saat transaksi mencapai ratusan per hari.
4. **Integrasi Notifikasi WhatsApp Otomatis**
   - Pengiriman pengingat jadwal H-15 menit, status verifikasi pembayaran, dan ringkasan hasil via WA Gateway (Fonnte / Wablas / Official WhatsApp Cloud API).
5. **Sistem Bundling Paket & Referral / Afiliasi**
   - Pembelian paket multi-tryout (mis. Paket 5x/10x Tryout) serta kode referral dengan pelacakan komisi untuk partner/kreator CPNS.
6. **Lampiran Video Pembahasan & Modul PDF**
   - Menambahkan tautan video pembahasan (YouTube unlisted/Vimeo) atau modul rangkuman materi sebagai nilai tambah paket tryout.

---

## 6. Prioritas Implementasi yang Disarankan

### Fase 1 — Wajib Sebelum Launch Publik (Standar Minimal Layak Jual)
1. Dukungan **gambar pada soal & opsi** (wajib untuk TIU Figural).
2. Halaman **`/reset-password`**, **edit profil**, dan **ganti password** peserta.
3. **Acak urutan soal & opsi per peserta** + perbaiki **tie-breaker BKN (`TKP → TIU → TWK`)**.
4. **Search transaksi** di Admin Payments + **countdown & tombol salin nominal** di Pembayaran Peserta + tampilkan alasan penolakan.
5. **Lengkapi toggle Pengaturan Admin** (`leaderboard_public`, `show_explanation_after_exam`, dll.) & filter menu sidebar sesuai RBAC.
6. **Modal konfirmasi submit CAT** (ganti `window.confirm`) + perbaiki export Excel bank soal lengkap.

### Fase 2 — Peningkatan Daya Saing (Standar Platform Profesional)
1. **Analisis kelemahan per subkategori** + **grafik progres skor** + **highlight peringkat sendiri** di Leaderboard.
2. **CRUD Periode**, **daftar peserta per batch**, dan **kurasi paket soal manual** di Admin.
3. **Monitoring ujian lengkap** (progres soal, status online/offline akurat, force submit & extend time).
4. **Lapor soal bermasalah**, **notifikasi in-app**, **voucher/promo**, dan **try out gratis/demo**.

### Fase 3 — Ekspansi Skala & Full CASN
1. Integrasi **Payment Gateway otomatis** & **WhatsApp Notification Gateway**.
2. Mode **Tryout Fleksibel / Drilling Subtes** & **Bundling/Referral**.
3. Refactor skema dinamis untuk mendukung **PPPK & SKB CPNS** + **sertifikat PDF ber-QR**.
