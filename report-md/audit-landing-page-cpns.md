# Audit Mendalam & Blueprint Redesain Landing Page Tryout CPNS (Bintang CASN)

**Target Audit:** `frontend/src/pages/LandingPage.jsx`, `frontend/index.html`, dan `frontend/src/index.css`  
**Mode Filter:** `antislop` (mode `during`), `antislop-ui`, dan `cpns-landing-page`  
**Status Dokumen:** Audit & Rekomendasi Desain (belum ada perubahan kode pada `frontend/`)

---

## Ringkasan Eksekutif & Design Read

Landing page saat ini (`frontend/src/pages/LandingPage.jsx`) sudah fungsional untuk menampilkan jadwal batch dinamis dari API dan mengarahkan calon peserta ke halaman registrasi. Namun secara visual, struktur informasi, dan pengalaman perangkat mobile (`360px` sampai `430px`), halaman ini masih terlihat seperti **template SaaS gelap generik** yang belum mencerminkan identitas **Bintang CASN** sebagai platform academy dan simulasi CAT CPNS.

Lebih penting lagi, aplikasi sebenarnya sudah memiliki fitur unggulan yang sangat dicari pejuang CPNS (ruang ujian CAT dengan tab TWK/TIU/TKP, mode *Drilling* soal per subkategori beserta pembahasan video, analitik waktu per kategori, pembanding passing grade per jalur formasi, dan sertifikat PDF ber-QR), tetapi **hampir seluruh kekuatan produk tersebut tidak terlihat di landing page**.

> **Design Read yang Direkomendasikan:**  
> Reading this as: Landing page edukasi dan simulasi CAT SKD CPNS untuk pejuang CPNS Indonesia (Bintang CASN), in a **Modern CPNS Academy & Bimbel** visual style, dial **ENERGY 2 / RHYTHM 3 / MOTION 1**.

Alasan penetapan dial:
- **ENERGY 2 (Balanced & Kredibel):** Tegas, berwibawa, dan serius seperti lembaga bimbingan belajar akademis, tanpa gimik visual berlebihan yang melelahkan mata.
- **RHYTHM 3 (Bervariasi Terstruktur):** Setiap section memiliki komposisi berbeda (hero asimetris dengan pratinjau CAT, tabel interaktif passing grade, split showcase Tryout vs Drilling, grid jadwal ringkas, stepper alur daftar, dan accordion FAQ) agar tidak terasa seperti kartu berulang.
- **MOTION 1 (Tenang & Fungsional):** Gerak dibatasi pada transisi hover/focus, pergantian tab pratinjau CAT, dan buka-tutup accordion FAQ, tanpa animasi float atau pulse berulang.

---

## 1. Audit Landing Page Saat Ini (Berdasarkan Kode Asli)

### 1.1 Inventarisasi Section, Komponen, Copywriting, dan CTA

Berikut inventarisasi seluruh elemen yang ada di `frontend/src/pages/LandingPage.jsx`, `frontend/index.html`, dan `frontend/src/index.css`:

| Urutan | Section & Anchor | Referensi Baris | Struktur & Komponen | Copywriting & CTA Utama |
| :--- | :--- | :--- | :--- | :--- |
| 0 | **Document & Font Base** | `index.html:L1-L15`, `index.css:L1-L16` | HTML `lang="id"`, font Google `Inter` & `Plus Jakarta Sans`, body `bg-slate-50`. | Title: `Tryout CPNS 2026–2027 \| Sistem Ujian CAT Nasional`. |
| 1 | **Navbar (Sticky Header)** | `LandingPage.jsx:L30-L65` | `sticky top-0 z-40 bg-white/95 backdrop-blur`. Logo ikon `ShieldCheck` + teks `TryoutCPNS.id`. 5 anchor desktop (`hidden md:flex`). 2 tombol kanan (atau 1 tombol dashboard jika login). | Anchor: `Keunggulan`, `Materi SKD`, `Jadwal Batch`, `Biaya`, `FAQ`. CTA: `Masuk` (`/login`), `Daftar Sekarang` (`/register`), atau `Buka Dashboard`. |
| 2 | **Hero Section** | `LandingPage.jsx:L68-L127` | Latar gelap gradasi `from-slate-950 via-slate-900 to-blue-900`, grid 2 kolom (`lg:grid-cols-2`). Kiri: eyebrow pill, H1, paragraf, 2 tombol CTA, disclaimer. Kanan: kartu `backdrop-blur` berisi 3 kotak statis (TWK, TIU, TKP) + box total durasi. | Eyebrow: `Simulasi CAT BKN Resmi • Periode 2026–2027`. H1: `Taklukkan Seleksi SKD CPNS 2026–2027 dengan Sistem CAT Serentak`. CTA primer: `Mulai Tryout Sekarang →`; CTA sekunder: `Lihat Jadwal Batch`. |
| 3 | **Keunggulan (`#keunggulan`)** | `LandingPage.jsx:L130-L153` | Judul & subjudul rata tengah, diikuti 6 kartu identik (`grid sm:grid-cols-2 lg:grid-cols-3`). Tiap kartu berisi kotak ikon `w-11 h-11 bg-blue-50 text-blue-600`, judul, dan deskripsi 2 baris. | Judul: `Dirancang Menyerupai Sistem CAT BKN`. 6 kartu: Timer Server, Bank Soal, Anti-Cheating, Pembobotan 5/0 & 1-5, Ranking Realtime, Pembayaran QRIS. |
| 4 | **Materi SKD (`#materi`)** | `LandingPage.jsx:L156-L189` | Latar `bg-slate-100/80 border-y`. Judul rata tengah + 3 kartu identik (`grid md:grid-cols-3`) untuk TWK, TIU, TKP dengan daftar checklist ikon `CheckCircle2` hijau. | Judul: `Kisi-Kisi Materi SKD 2026–2027`. Rincian topik TWK (30 soal), TIU (35 soal), TKP (45 soal). |
| 5 | **Jadwal Batch (`#jadwal`)** | `LandingPage.jsx:L192-L248` | Header 2 sisi (judul + link teks kanan), grid 4 kolom (`sm:grid-cols-2 lg:grid-cols-4`) menampilkan maksimal 8 batch dari `GET /batches`. | Judul: `Jadwal Batch Tryout Tersedia`. Link: `Daftar untuk pilih jadwal →`. CTA kartu: `Beli Paket / Daftar →` (jika kuota > 0 dan `OPEN`). |
| 6 | **Harga & Cara Daftar (`#harga`)** | `LandingPage.jsx:L251-L282` | Latar gelap `bg-slate-900 text-white`, grid 2 kolom. Kiri: daftar bernomor 1-4 cara daftar. Kanan: 1 kartu putih harga tunggal (`formatRupiah(price)` default `25000`) + 4 checklist + 1 CTA. | Kiri: `Cara Pendaftaran Mudah` (4 langkah). Kanan: `Paket Tryout SKD Lengkap`, harga `/ batch`, CTA: `Beli Paket & Daftar Batch`. |
| 7 | **FAQ (`#faq`)** | `LandingPage.jsx:L285-L299` | Container `max-w-4xl`, judul rata tengah, 3 kartu statis bertumpuk (`space-y-4`) yang langsung terbuka seluruhnya. | Judul: `Pertanyaan yang Sering Diajukan`. 3 tanya-jawab: Verifikasi QRIS, Koneksi terputus saat ujian, Kesamaan soal antar batch. |
| 8 | **Footer** | `LandingPage.jsx:L301-L303` | Blok gelap `bg-slate-950 py-8 text-center text-xs`. | Teks tunggal: `© 2026–2027 Platform Tryout CPNS Online. Seluruh hak cipta dilindungi.` |

---

### 1.2 Kekurangan UI/UX, Keterbacaan, dan Konsistensi Produk

1. **Inkonsistensi Identitas Merek (`TryoutCPNS.id` vs `Bintang CASN`)**  
   - Navbar (`LandingPage.jsx:L36`) menampilkan merek `TryoutCPNS.id`, footer (`L302`) menulis `Platform Tryout CPNS Online`, dan `index.html:L6` menulis `Tryout CPNS 2026–2027`. Padahal di halaman registrasi dan konfirmasi WhatsApp (`AuthPages.jsx:L236`, `L285`), nama brand yang dipakai adalah **Bintang CASN**. Inkonsistensi ini menurunkan rasa percaya calon peserta sebelum mendaftar.

2. **Kontradiksi Klaim "Resmi BKN" vs Disclaimer**  
   - Badge Hero (`L72`) berbunyi `Simulasi CAT BKN Resmi • Periode 2026–2027`, sedangkan catatan kecil di bawah CTA Hero (`L95`) menyatakan hasil tryout *bukan penentu kelulusan resmi instansi pemerintah*. Menggunakan kata "Resmi" untuk menempel pada nama BKN berisiko melanggar prinsip kejujuran klaim (`antislop` R-36, C-5) dan membingungkan peserta baru. Copy yang akurat adalah *"Simulasi CAT SKD Berstandar BKN"* atau *"Mengacu Kisi-Kisi & Nilai Ambang Batas Resmi BKN"*.

3. **Tidak Memperlihatkan Produk Nyata ("Demo Without a Product")**  
   - Berdasarkan inspeksi kode `CatExamPage.jsx`, `DrillingPage.jsx`, `ExamResultPage.jsx`, dan `VerifyCertificatePage.jsx`, platform sudah memiliki fitur kuat:
     - Ruang ujian CAT lengkap dengan tab navigasi per subtes (`TWK`, `TIU`, `TKP`), pengatur ukuran huruf (`A-`, `A`, `A+`), zoom gambar soal, tombol ragu-ragu, simpan jawaban offline di `localStorage`, dan pengawasan pindah tab.
     - Mode **Drilling Soal Mandiri** berdasarkan kategori, subkategori, tingkat kesulitan, dan pembahasan video YouTube (`DrillingPage.jsx`).
     - Halaman hasil dengan grafik batang Nilai vs Ambang Batas per jalur formasi (`UMUM`, dll.), analitik subkategori, waktu pengerjaan per kategori, filter pembahasan soal salah/benar, serta **Sertifikat PDF ber-QR** yang bisa diverifikasi publik (`/verify-certificate/:attemptId`).
   - Di `LandingPage.jsx`, seluruh nilai jual nyata itu hanya dirangkum sebagai teks generik dan 3 kotak angka statis di Hero (`L99-L125`). Pengunjung tidak mendapat bukti visual seperti apa pengalaman belajarnya.

4. **Ketidaksesuaian Label CTA pada Batch Gratis & Harga Awal Hardcode**  
   - Pada `L231`, sistem sudah mendukung batch gratis (`b.is_free || b.period?.is_free ? 'GRATIS' : ...`), tetapi tombol aksi di `L239` selalu menulis **`Beli Paket / Daftar`**. Menampilkan kata "Beli Paket" pada batch gratis menimbulkan friksi dan kebingungan.
   - Pada `L14`, `const [price, setPrice] = useState(25000);` langsung merender harga `Rp 25.000` sebelum respons `/payments/qris-info` tiba atau ketika API gagal, sehingga bisa menampilkan harga yang tidak akurat jika admin mengubah tarif di pengaturan.

5. **Penanganan State Data yang Hilang (Loading, Empty, Error Disatukan)**  
   - Pada `L16-L25`, `api.get('/batches').catch(() => {})` menelan kegagalan jaringan secara diam-diam. Pada `L204-L207`, kondisi sedang memuat (*loading*), jadwal memang kosong (*empty*), dan gagal terhubung ke backend (*error*) disatukan dalam satu kalimat: *"Jadwal batch sedang dimuat atau belum tersedia."* Tidak ada skeleton loading maupun tombol *Muat Ulang* jika terjadi gangguan koneksi (melanggar `antislop` R-27).

6. **Kontras & Keterbacaan**  
   - Pada Hero (`L94`), `text-slate-400` berukuran `text-xs` (`12px`) di atas latar gradasi biru tua berisiko tipis keterbacaannya di layar ponsel di bawah sinar matahari.
   - Pada `#harga` (`L255-L260`), daftar 4 langkah menggunakan teks `text-sm text-slate-300` dalam paragraf berjarak rapat tanpa penanda visual langkah yang memudahkan pemindaian cepat.
   - Sticky navbar (`h-16` / `64px`) tidak diimbangi `scroll-mt-20` pada section `#keunggulan`, `#materi`, `#jadwal`, `#harga`, dan `#faq`, sehingga saat link anchor diklik, judul section terpotong di bawah header.

---

### 1.3 Audit Responsivitas Mobile (`360px` sampai `430px`) & Aksesibilitas

| Aspek | Temuan pada Kode (`360px`–`430px`) | Dampak bagi Pengguna HP |
| :--- | :--- | :--- |
| **Navigasi Mobile Absen** | `L38`: `<nav className="hidden md:flex ...">` menyembunyikan seluruh link section pada `< 768px` tanpa tombol hamburger/drawer pengganti. | Pengguna HP tidak bisa melompat ke `#jadwal`, `#materi`, `#harga`, atau `#faq` dari navbar. |
| **Navbar Sempit di `360px`** | `L31-L63`: Logo `TryoutCPNS.id` (`text-lg`) berbagi baris 16 (`h-16`) dengan tombol `Masuk` dan `Daftar Sekarang` (`px-4 py-2`). | Di lebar `360px`, ruang horizontal tersisa sangat sempit dan berisiko membuat teks tombol membungkus atau berdempetan. |
| **Tap Target < `44px`** | Tombol navbar `py-2` (`L55`, `L58`, tinggi ~36px), link `Daftar untuk pilih jadwal` (`L198`), dan tombol kartu batch `py-2` (`L237`, tinggi ~34px). | Gagal standar minimum area sentuh `44x44px` (`R-03`), rawan salah tekan di layar sentuh. |
| **Kartu Subtes Hero 3 Kolom di `360px`** | `L101`: `grid grid-cols-3 gap-3` di dalam container `px-4` + `p-6` menyisakan lebar hanya ~`85px` per kolom untuk `text-2xl` (`30 Soal`, `35 Soal`, `45 Soal`) dan `PG: 166 / 225`. | Angka dan keterangan passing grade terlalu sempit, padat, dan mudah membungkus baris secara canggung di `360px`. |
| **Ketinggian Hero di Layar HP** | `L68`: `py-20` + eyebrow + H1 + deskripsi panjang 4 baris + 2 tombol + disclaimer mendorong kartu ringkasan SKD jauh ke bawah fold pertama. | Pengunjung mobile harus scroll cukup jauh hanya untuk melihat struktur 110 soal dan jadwal. |
| **Aksesibilitas & Semantik** | Tidak ada tag `<main>` landmark di `LandingPage.jsx`; FAQ (`L288-L297`) bukan accordion interaktif (`<details>` / button `aria-expanded`); tidak ada `:focus-visible` ring khusus di `index.css`. | Pengguna keyboard dan pembaca layar tidak memiliki navigasi landmark yang jelas serta tidak ada fokus visual seragam. |

---

### 1.4 Audit Pola AI Slop (`antislop` & `antislop-ui`)

| Kode Aturan | Pola Terdeteksi di Kode Saat Ini | Lokasi Kode | Mengapa Termasuk AI Slop & Solusinya |
| :--- | :--- | :--- | :--- |
| **R-01** | Hero memakai gradasi gelap default `from-slate-950 via-slate-900 to-blue-900` dengan aksen `cyan-400`/`cyan-500`. | `L68`, `L71`, `L75`, `L83` | Pola khas SaaS/devtool gelap buatan AI. Ganti ke tema terang khas academy belajar (`Warm Paper`) dengan navy akademis dan 1 aksen terkendali. |
| **R-04 & R-23** | Logo menggunakan ikon generik `ShieldCheck` di dalam kotak gradasi biru-cyan tanpa arahan brand Bintang CASN; seluruh ikon berasal dari Lucide uniform di dalam kotak `bg-blue-50`. | `L33-L36`, `L145-L147` | Ikon perisai di kotak gradasi adalah logo placeholder paling umum. Gunakan wordmark Bintang CASN yang jelas (atau tanda `[LOGO]` sampai aset resmi dikonfirmasi) dan gunakan ikon hanya jika memperjelas fungsi. |
| **R-05 & R-14** | Ritme section monoton: `#keunggulan` (judul tengah + 6 kartu identik `p-6`), `#materi` (judul tengah + 3 kartu identik checklist hijau), `#jadwal` (4 kolom kartu identik). | `L130-L247` | Semua fitur tampak memiliki bobot yang sama rata. Fitur inti (simulasi CAT sinkron server & anti-cheating) harus mendapat porsi visual lebih besar daripada fitur administratif (QRIS). |
| **R-08** | Ikon panah `ArrowRight` (`→`) dipasang berulang pada CTA Hero, link Jadwal, hingga muncul di setiap kartu batch (hingga 8 tombol sekaligus). | `L85`, `L199`, `L239` | Panah kehilangan fungsi penunjuk arah karena muncul di hampir semua tombol. Sisakan hanya pada CTA transisi utama bila memang diperlukan. |
| **R-09** | Eyebrow capsule pill (`rounded-full bg-cyan-500/15 border`) di atas H1 yang mengulang informasi `2026–2027` dan `SKD/CAT` yang sudah ada di H1. | `L71-L73` | Menambah satu baris bacaan sebelum H1 tanpa fakta baru dan meminjam gaya badge status. Hapus eyebrow pill; biarkan H1 berbicara langsung. |
| **R-10** | `backdrop-blur` dipakai di navbar (`L30`) sekaligus di kartu kanan Hero (`L99` `bg-white/5 backdrop-blur`). | `L30`, `L99` | Efek kaca berulang tidak memberi perbedaan hierarki yang jelas. Batasi atau hilangkan agar permukaan kartu terbaca tajam. |
| **R-15 & R-36** | Klaim `"Simulasi CAT BKN Resmi"` (`L72`), klaim `"secara realtime"` di kartu ranking sementara FAQ mengakui verifikasi admin manual, dan tombol `"Beli Paket / Daftar"` pada batch gratis. | `L72`, `L141`, `L239`, `L289` | Copywriting perlu jujur, spesifik, dan sesuai kondisi nyata aplikasi. |
| **R-20** | Jika logo `TryoutCPNS.id` diganti nama aplikasi lain, tampilan visualnya identik dengan landing page SaaS mana pun. | Seluruh file | Belum memiliki *identity motif* khusus dunia tryout/bimbel CPNS (lembar soal CAT, kartu skor passing grade, angka telemetri `tabular-nums`). |
| **R-27** | Tidak ada pemisahan state loading, empty, dan error pada pengambilan `/batches` dan `/payments/qris-info`. | `L16-L25`, `L204-L207` | UI hanya dirancang untuk kondisi *happy path*. |
| **R-28** | FAQ hanya memuat 3 pertanyaan teknis singkat dan terbuka statis. | `L285-L299` | Belum menjawab pertanyaan fundamental calon peserta CPNS (ambang batas, drilling vs batch serentak, kompatibilitas HP, dan sertifikat). |
| **C-5 / R-38** | Produk nyata (`CatExamPage`, `DrillingPage`, `ExamResultPage`) tidak ditunjukkan bentuknya di landing page. | `L99-L125` | Calon peserta membeli tanpa melihat tampilan ruang ujian atau hasil analitiknya. |

---

## 2. Analisis Section yang Kurang & Rekomendasi Blueprint Baru

### 2.1 Section yang Masih Kurang untuk Meyakinkan Pejuang CPNS

Berdasarkan kebutuhan nyata pelamar CPNS Indonesia dan kapabilitas riil yang sudah dibangun di `frontend/src/pages/`:

1. **Pratinjau Interaktif Antarmuka CAT BKN Nyata (Bukan Sekadar Kartu Angka)**  
   Peserta CPNS sering khawatir tampilan tryout sulit dipakai di HP atau tidak mirip alur ujian CAT BKN. Landing page perlu menampilkan **pratinjau ruang ujian nyata** (mengacu langsung pada fitur `CatExamPage.jsx`: timer sinkron server, tab `TWK` / `TIU` / `TKP`, daftar nomor soal, tombol Ragu-ragu, serta kontrol `A- / A / A+`), idealnya dalam bentuk **Mini-Simulasi 3 Soal Interaktif** (1 TWK, 1 TIU, 1 TKP) yang bisa dicoba langsung tanpa login.

2. **Penjelasan Nilai Ambang Batas (Passing Grade) & Pembobotan SKD**  
   Banyak peserta pemula belum paham mengapa TKP bernilai `1–5` (tanpa nilai `0`) sementara TWK dan TIU bernilai `5` atau `0`, serta bagaimana total nilai maksimal `550` dihitung. Karena sistem di `ExamResultPage.jsx` sudah mendukung **`formationTrack` (jalur formasi seperti Umum dan jalur khusus)**, landing page sebaiknya menyediakan **tabel/switcher interaktif Passing Grade** yang menjelaskan struktur `30 TWK (PG 65/150)`, `35 TIU (PG 80/175)`, `45 TKP (PG 166/225)`, serta mekanisme pembobotan secara ringkas.

3. **Kurikulum Latihan: Tryout Batch Serentak vs Drilling Mandiri**  
   Saat ini landing page hanya menjual "Tryout Batch". Padahal `DrillingPage.jsx` menyediakan **Drilling Mandiri** (latihan fokus per kategori TWK/TIU/TKP, pilih subkategori/topik, atur tingkat kesulitan dan jumlah soal, lengkap dengan pembahasan teks dan video YouTube bila tersedia). Memperkenalkan kedua mode ini memposisikan Bintang CASN sebagai **academy/bimbel persiapan CPNS terstruktur**, bukan sekadar ujian sekali lewat.

4. **Pratinjau Evaluasi Hasil, Analitik Subkategori, dan Sertifikat QR**  
   Peserta belajar butuh tahu apa yang mereka dapatkan *setelah* ujian selesai. Landing page harus memvisualkan komponen nyata dari `ExamResultPage.jsx` dan `VerifyCertificatePage.jsx`: grafik perbandingan skor vs ambang batas, waktu rata-rata per subtes, filter pembahasan soal salah, serta sertifikat hasil digital ber-QR yang dapat diverifikasi publik.

5. **Transparansi Akses & Biaya Tanpa Pola Paksa 3 Kolom**  
   Sesuai `antislop` R-05 dan `cpns-landing-page`, **jangan memaksa pola 3 kartu harga dengan badge "Most Popular"** karena di database saat ini skema harga adalah per batch/periode (termasuk dukungan batch `GRATIS`, harga batch reguler dari `/payments/qris-info`, dan potongan **kode voucher**). Tampilkan secara jujur: **Akses Akun & Batch Uji Coba Gratis (bila jadwal tersedia)** berdampingan dengan **Paket Tryout Batch SKD Reguler** lengkap dengan dukungan kode voucher.

6. **Alur Daftar hingga Evaluasi yang Jujur**  
   Jelaskan alur 4 langkah nyata secara terstruktur, termasuk fakta penting yang sering ditanyakan peserta: batas waktu pembayaran QRIS 30 menit dengan 3 digit kode unik dan verifikasi bukti pembayaran oleh admin (atau payment gateway jika diaktifkan), serta penyimpanan jawaban otomatis jika koneksi terganggu.

7. **FAQ Komprehensif Pejuang CPNS (Accordion)**  
   Perluas FAQ dari 3 poin menjadi 6-7 pertanyaan nyata seputar ujian CPNS dan penggunaan platform di HP maupun laptop.

---

### 2.2 Blueprint Urutan Section Baru (Hero sampai Footer)

Blueprint berikut dirancang dengan **RHYTHM 3** sehingga tidak ada dua section berurutan yang memiliki tata letak sama:

| No | Nama Section & ID | Tujuan Utama | Komposisi Visual & Variasi Layout | Elemen Interaktif Ringan |
| :--- | :--- | :--- | :--- | :--- |
| **0** | **Header / Navbar** | Navigasi cepat & akses masuk/daftar tanpa sesak di HP. | Bar horizontal putih bersih (`border-b`), logo wordmark **Bintang CASN**, 4-5 tautan ringkas di desktop, 1 CTA utama + 1 tombol Masuk. | Menu drawer/sheet mobile (`aria-expanded`, tutup via `Escape`), `scroll-mt-20` pada semua target anchor. |
| **1** | **Hero: Value Proposition + Simulasi CAT Mini** | Menjelaskan nilai inti dalam 5 detik dan langsung membuktikan tampilan CAT nyata. | **Grid Asimetris 12 kolom (5 : 7)**. Kiri: H1 tajam, subjudul singkat fokus SKD 2026–2027, 1 CTA primer (`Daftar & Mulai Belajar`), 1 tautan sekunder (`Lihat Jadwal Batch`), catatan disclaimer jujur. Kanan: **Mockup Interaktif Ruang CAT** (bukan kartu statistik). | **Mini-Coba 3 Soal CAT** (tab `TWK` / `TIU` / `TKP`, pilih opsi A-E, lihat kunci & pembahasan singkat langsung di tempat, plus contoh timer `tabular-nums`). |
| **2** | **Struktur SKD & Nilai Ambang Batas (`#ambang-batas`)** | Mengedukasi peserta tentang format soal resmi, bobot nilai, dan target kelulusan. | **Split Editorial + Tabel Terstruktur** (latar `#F3F1EC`). Kiri: penjelasan singkat bobot nilai (`5/0` vs `1-5`) dan kisi-kisi ringkas. Kanan: kartu tabel perbandingan `TWK`, `TIU`, `TKP` beserta skor maksimal `550`. | **Tab Switcher Subtes / Kisi-kisi** (`TWK` \| `TIU` \| `TKP`) atau toggle ringkasan materi agar tidak memakan tinggi layar dengan 3 kartu raksasa sekaligus. |
| **3** | **Program Belajar: Tryout Serentak & Drilling Mandiri (`#program`)** | Menunjukkan bahwa Bintang CASN punya sistem latihan menyeluruh ala bimbel/academy. | **2 Blok Showcase Berbeda Berat** (bukan grid 6 kartu). Atas: sorotan **Simulasi Tryout Serentak** (timer server, pengawasan fullscreen/anti-tab switch, kontrol font `A-/A/A+`, simpan offline). Bawah: sorotan **Drilling Soal Terarah** per subkategori & tingkat kesulitan beserta pembahasan terstruktur. | **Tab Ganti Fokus Mode** (`Mode Tryout CAT` vs `Mode Drilling Topik`) dengan preview visual UI yang sesuai fitur di kode asli. |
| **4** | **Evaluasi Skor, Analitik & Sertifikat QR (`#evaluasi`)** | Meyakinkan peserta bahwa hasil ujian bisa dipakai untuk memperbaiki kelemahan. | **Visual Mockup Hasil Ujian + 3 Poin Bukti** di sisi kanan. Menampilkan contoh kartu skor lulus/evaluasi passing grade, analitik waktu per kategori, filter soal salah, dan lencana **Sertifikat PDF ber-QR**. | **Toggle Simulasi Status Nilai** (contoh tampilan *Memenuhi Ambang Batas* vs *Perlu Perbaikan di TIU*) untuk memperlihatkan cara kerja evaluasi. |
| **5** | **Jadwal Batch Terdekat (`#jadwal`)** | Mengubah minat menjadi reservasi jadwal nyata. | **Header Kontrol + Grid Batch Adaptif** (maks 6-8 batch terdekat, fokus pada info esensial: nama batch, tanggal, jam WIB, sisa kuota, harga/`GRATIS`). | **Filter cepat** (`Semua` / `Gratis` / `Berbayar`), skeleton saat loading, empty state jujur + link ke Drilling/Notifikasi, error state + tombol *Muat Ulang*, serta label CTA kontekstual (`Daftar Gratis` vs `Pilih Batch`). |
| **6** | **Alur Belajar & Transparansi Biaya (`#biaya`)** | Menjelaskan langkah pendaftaran dan biaya tanpa jebakan tier palsu. | **2 Kolom Asimetris (7 : 5)**. Kiri: **Timeline Vertikal 4 Langkah** (Daftar & Verifikasi Email -> Pilih Batch/Voucher -> Konfirmasi QRIS Kode Unik -> Ujian & Evaluasi). Kanan: **1 Kartu Biaya Transparan** (tarif dinamis dari API + info ketersediaan batch gratis & kolom kode voucher). | Tooltip/penjelasan singkat cara kerja kode unik 3 digit & estimasi verifikasi admin tanpa kejutan. |
| **7** | **FAQ Pejuang CPNS (`#faq`)** | Menuntaskan keraguan terakhir sebelum daftar. | **2 Kolom (Judul + Bantuan di kiri, Accordion di kanan)** pada desktop; tumpuk rapi di mobile. | **Accordion Interaktif (`button` + `aria-expanded` / `<details>`)** berisi 6 pertanyaan spesifik CPNS; hanya 1 terbuka atau bebas buka-tutup. |
| **8** | **Footer Bintang CASN** | Menutup halaman dengan identitas kredibel, navigasi legal/bantuan, dan disclaimer jelas. | **Footer 3 Zona Fungsional** (bukan 4 kolom template kosong): Identitas & misi singkat Bintang CASN, Tautan Bagian Halaman, serta Bantuan & Disclaimer Simulasi Mandiri. | Link menuju WhatsApp bantuan (jika dikonfigurasi) atau rute login/daftar yang nyata. |

---

## 3. Rekomendasi Tema Khusus: Modern CPNS Academy & Bimbel

### 3.1 Konsep Visual: "Kertas Ujian Modern & Ruang Belajar Terstruktur"

Pendekatan ini menghindari dua ekstrem yang salah:
1. **Bukan portal instansi pemerintah lama** yang kaku, penuh banner penuh warna, dan padat teks tanpa hierarki.
2. **Bukan landing page SaaS/AI gelap** bergradasi biru-ungu/cyan yang terasa asing bagi pelajar Indonesia.

Tema **Modern CPNS Academy & Bimbel** menghadirkan suasana **bersih seperti kertas modul belajar**, **berwibawa melalui biru navy akademis**, **berenergi lewat satu aksen merah-marwah / terakota Nusantara yang terkendali**, dan **presisi seperti perangkat CAT** lewat tipografi angka `tabular-nums`.

**Identitas Motif (*Identity Motif*):**  
Bingkai kartu soal dan kotak nomor CAT dengan sudut terukur (`8px`–`12px`), garis pemisah tipis warna kertas (`#E2DFD7`), serta penanda status nilai ambang batas yang konsisten antara landing page, ruang ujian, dan laporan hasil.

---

### 3.2 Palet Warna Khas Academy CPNS (`antislop` R-29 & R-25 WCAG AA)

Mengikuti aturan `R-29` (maksimal 2-3 warna inti + 1 aksen, di luar netral dan warna status fungsional):

| Peran Warna | Nama Token | Kode Hex | Penggunaan Tepat | Catatan Kepatuhan Kontras (Dihitung WCAG 2.1) |
| :--- | :--- | :--- | :--- | :--- |
| **Netral Dasar (Ground)** | `Warm Paper` | `#FAF9F6` | Latar utama halaman agar nyaman dibaca lama dan tidak silau | Teks `#0F172A` di atas `#FAF9F6` = **16.96 : 1** (AAA) |
| **Netral Permukaan** | `Crisp Sheet` | `#FFFFFF` | Kartu batch, kartu pratinjau CAT, kartu biaya, header | Teks `#475569` di atas `#FFFFFF` = **7.58 : 1** (AAA) |
| **Netral Sekunder** | `Stone Tint` | `#F3F1EC` | Latar section pemisah (Passing Grade / Evaluasi), tombol opsi hover | Teks `#475569` di atas `#F3F1EC` = **6.71 : 1** (AA/AAA) |
| **Netral Garis & Teks** | `Paper Border` / `Ink Slate` | `#E2DFD7` / `#475569` | Border tipis 1px kartu, subjudul, deskripsi bacaan | Teks `#475569` di atas `#FAF9F6` = **7.20 : 1** (AA/AAA) |
| **Core 1 (Primer Wibawa)** | `Academic Navy` | `#132A4E` | Heading utama, blok penegas ringkasan CAT, footer terstruktur | Teks `#FFFFFF` di atas `#132A4E` = **14.30 : 1** (AAA); `#132A4E` di `#FAF9F6` = **13.58 : 1** |
| **Core 2 (Aksi Belajar)** | `Study Cobalt` | `#1E40AF` | Tab subtes aktif (`TWK/TIU/TKP`), link navigasi, tombol sekunder | Teks `#FFFFFF` di atas `#1E40AF` = **8.72 : 1** (AAA); `#1E40AF` di `#EFF6FF` = **8.01 : 1** |
| **Aksen Tunggal (Key Moment)** | `Nusantara Crimson` | `#B91C1C` | **Hanya** pada CTA utama Hero/Registrasi dan label batas akhir/kuota kritis | Teks `#FFFFFF` di atas `#B91C1C` = **6.47 : 1** (AA/AAA) |
| **Status: Lulus PG** | `Pass Emerald` | `#15803D` (latar `#ECFDF5`) | Badge `"Lulus Ambang Batas"` & status `"Tersedia"` | `#15803D` di atas `#ECFDF5` = **4.76 : 1** (Lolos WCAG AA) |
| **Status: Evaluasi / Ragu** | `Caution Amber` | `#92400E` (latar `#FEF3C7`) | Badge `"Perlu Evaluasi"`, tombol ragu-ragu CAT, sisa kuota menipis | `#92400E` di atas `#FEF3C7` = **6.37 : 1** (AA) |
| **Status: Kritis / Penuh** | `Alert Crimson` | `#B91C1C` (latar `#FEE2E2`) | Batch `"Penuh"` & timer ujian < 5 menit | `#B91C1C` di atas `#FEE2E2` = **5.30 : 1** (AA) |

> **Aturan Disiplin Warna:** Dilarang keras memakai gradasi biru-ungu/cyan di Hero, dilarang memakai `cyan-400` sebagai aksen teks di latar terang, dan dilarang menaruh warna aksen `#B91C1C` di seluruh ikon kartu.

---

### 3.3 Tipografi & Hierarki

| Peran Teks | Jenis Font | Spesifikasi & Skala (Mobile `360px` -> Desktop) | Alasan Pemilihan (`R-06`, `R-31`) |
| :--- | :--- | :--- | :--- |
| **Display & Heading (`h1`–`h3`)** | `Plus Jakarta Sans` (Weight `700`, `800`) | H1: `28px` (`1.75rem`) di `360px` -> `44px` (`2.75rem`) di desktop, `leading-[1.18]`, `tracking-[-0.02em]`. H2: `24px` -> `32px`. | Sudah dimuat di `index.html`, berkarakter geometris hangat dan modern dari karya desainer Indonesia, sangat cocok dengan identitas Bintang CASN dan terbaca tegas tanpa kesan kaku. |
| **Body & Teks Soal** | `Inter` (Weight `400`, `500`, `600`) | Base: `16px` (`1rem`), `leading-[1.65]` untuk deskripsi & bacaan soal simulasi; `14px` untuk label pendukung. | Dirancang khusus untuk keterbacaan teks panjang di layar ponsel maupun desktop sehingga soal TWK/TKP yang panjang tetap nyaman dipindai. |
| **Angka Telemetri & Skor CAT** | `JetBrains Mono` (atau stack monospace sistem) + `tabular-nums` | Timer CAT (`01:40:00`), skor (`65 / 150`), sisa kuota (`14 / 100`), nominal unik (`Rp25.147`). | Mencegah angka melompat saat timer berdetik dan menyelaraskan kolom tabel skor passing grade secara vertikal. **Hanya untuk data numerik/telemetri**, bukan untuk heading dekoratif (`R-06`). |

---

### 3.4 Detail Mikro, Gaya Komponen, dan Micro-Copy

1. **Border Radius Terstruktur (`R-11`):**
   - `rounded-md` (`6px`): kotak nomor navigasi soal CAT (`01`, `02`), badge status kuota/lulus PG.
   - `rounded-lg` (`8px`–`10px`): seluruh tombol CTA, input voucher/filter, tab switcher `TWK / TIU / TKP`.
   - `rounded-xl` (`12px`–`14px`): kartu modul CAT, kartu jadwal batch, kartu biaya.
   - Hindari `rounded-full` untuk tombol atau kartu besar agar tidak terlihat seragam seperti kapsul.

2. **Shadow & Elevasi (`R-12`):**
   - Kartu informasi reguler (jadwal, daftar materi, FAQ) duduk datar (`shadow-none`, hanya `border border-[#E2DFD7]`).
   - Shadow halus (`shadow-sm` atau `shadow-md` warna slate hangat) hanya dipakai pada **Komponen Pratinjau Ruang CAT di Hero** dan **Kartu Biaya Utama** agar fokus visual tertuju ke sana.

3. **Ikonografi Edukasi/Ujian (`R-04`):**
   - Gunakan ikon fungsional hanya bila memperjelas arti: jam/stopwatch untuk durasi 100 menit, kalender untuk tanggal batch, lembar soal/centang untuk status terjawab, QR/verifikasi untuk sertifikat.
   - Hilangkan kotak ikon dekoratif berukuran besar di setiap paragraf keunggulan. Jangan gunakan ikon generik seperti `Sparkles`, `Zap`, `Rocket`, atau `Bot`.

4. **Contoh Desain Komponen Khas Bintang CASN (Pratinjau CAT & Kartu Nilai Passing Grade):**

```text
+-----------------------------------------------------------------------+
| [Bintang CASN · Simulasi CAT]        TWK (1/1)  TIU (0/1)  TKP (0/1)  |
|                                               Sisa Waktu: 01:39:42    |
+-----------------------------------------------------------------------+
| Soal No. 1 · TWK (Integritas)                     Ukuran: [A-] [A] [A+]|
|                                                                       |
| Seorang ASN menemukan selisih anggaran perjalanan dinas di unitnya.   |
| Sikap yang paling mencerminkan nilai integritas adalah...             |
|                                                                       |
| ( ) A. Melaporkan temuan sesuai prosedur inspektorat internal         |
| (x) B. Mengembalikan selisih secara diam-diam agar unit tetap aman    |
| ( ) C. ...                                                            |
|                                                                       |
| [ Tersimpan otomatis ]                     [ Ragu-ragu ]  [ Lanjut ]  |
+-----------------------------------------------------------------------+
```

```text
+-----------------------------------------------------------------------+
| Evaluasi Nilai Ambang Batas (Jalur: UMUM)                             |
+-------------------+-------------+--------------+----------------------+
| Subtes            | Skor Anda   | Ambang Batas | Status               |
+-------------------+-------------+--------------+----------------------+
| TWK (30 Soal)     |  85 / 150   | Min. 65      | Memenuhi             |
| TIU (35 Soal)     | 115 / 175   | Min. 80      | Memenuhi             |
| TKP (45 Soal)     | 178 / 225   | Min. 166     | Memenuhi             |
+-------------------+-------------+--------------+----------------------+
| Total SKD: 378 / 550   |   Sertifikat PDF ber-QR: Terverifikasi       |
+-----------------------------------------------------------------------+
```

5. **Aturan Micro-Copy Khas Bimbel CPNS (Bebas Em Dash & Bebas Fake Social Proof):**
   - **Larangan Mutlak:** Nol karakter em dash (`U+2014`) di seluruh copywriting (`R-02`). Gunakan titik dua (`:`), koma (`,`), titik tengah (`·`), atau tanda kurung `()`.
   - **Larangan Buzzword AI (`R-16`):** Hindari kata *"Revolusioner"*, *"Seamless"*, *"AI-Powered"*, *"Terdepan"*, *"Next-Gen"*.
   - **Larangan Klaim Palsu (`R-17`, `R-18`, `R-36`):** Jangan menulis *"10.000+ Peserta Lulus CPNS"* atau *"99% Soal Mirip BKN"* atau testimoni fiktif. Tampilkan fakta sistem yang bisa diverifikasi.

| Lokasi | Copy Lama (Bermasalah) | Rekomendasi Micro-Copy Baru |
| :--- | :--- | :--- |
| **Nama Brand** | `TryoutCPNS.id` / `Platform Tryout CPNS Online` | `Bintang CASN` |
| **Badge / Pengantar Hero** | `Simulasi CAT BKN Resmi • Periode 2026–2027` | *(Dihapus dari eyebrow pill, digabung ke subjudul)*: `Simulasi CAT SKD berstandar kisi-kisi BKN 2026–2027` |
| **Headline Hero** | `Taklukkan Seleksi SKD CPNS 2026–2027 dengan Sistem CAT Serentak` | `Latihan Tryout CAT SKD CPNS Sesuai Pola Ujian Sebenarnya` |
| **CTA Hero** | `Mulai Tryout Sekarang →` | `Daftar & Coba Tryout` (atau `Ikuti Batch Terdekat`) |
| **Tombol Batch Gratis** | `Beli Paket / Daftar →` | `Daftar Batch Gratis` (jika gratis) / `Pilih Jadwal Batch` (jika berbayar) |
| **Catatan Kaki Hero** | `* Catatan: Hasil tryout merupakan simulasi evaluasi mandiri dan bukan penentu kelulusan resmi instansi pemerintah.` | `Catatan: Bintang CASN adalah platform latihan mandiri independen yang mengacu pada kisi-kisi SKD dan bukan instansi penyelenggara resmi pemerintah.` |

---

## 4. Prioritas Eksekusi Bertahap (`P0`, `P1`, `P2`)

### Prioritas P0: Wajib Beres Dulu (Kredibilitas, Mobile `360px`, & Keadaan Data)
1. **Sinkronisasi Identitas & Kejujuran Klaim:** Ubah `TryoutCPNS.id` menjadi **Bintang CASN** di Navbar, Footer, dan `<title>` di `index.html`; hapus frasa "Resmi BKN" yang menyesatkan; hapus eyebrow pill di atas H1 (`R-09`, `R-36`).
2. **Perbaikan Mobile Layout (`360px`–`430px`) & Tap Target (`R-03`):**
   - Tambahkan tombol menu mobile + drawer/sheet navigasi agar semua anchor bisa diakses di HP.
   - Pastikan seluruh tombol CTA, menu mobile, dan link utama memiliki tinggi minimal `44px`.
   - Rombak kartu 3-kolom sempit di Hero agar nyaman dibaca pada lebar `360px` (stack vertikal atau pratinjau CAT adaptif).
   - Tambahkan `scroll-mt-20` pada semua section target anchor.
3. **Pisahkan Loading, Empty, dan Error State (`R-27`):**
   - Hapus silent `.catch(() => {})` pada `GET /batches` dan `GET /payments/qris-info`.
   - Tampilkan skeleton saat memuat, pesan kosong yang jelas + ajakan drilling jika belum ada batch terbuka, serta pesan error + tombol *Muat Ulang* jika API gagal.
   - Jangan tampilkan harga `Rp 25.000` sebelum data harga selesai dimuat dari server.
4. **Perbaikan CTA Kontekstual & Aksesibilitas Dasar (`R-26`, `R-32`, `R-39`):**
   - Bedakan teks tombol kartu batch antara batch `GRATIS` dan berbayar.
   - Bungkus isi utama halaman dengan `<main>`, ubah FAQ menjadi elemen accordion interaktif aksesibel, dan pastikan indikator `:focus-visible` aktif di seluruh elemen.

### Prioritas P1: Peningkatan Konversi & Nilai Produk Nyata
1. **Integrasikan Mini-Simulasi CAT Interaktif di Hero:** Pengguna bisa langsung mencoba 3 contoh soal (1 TWK, 1 TIU, 1 TKP) lengkap dengan timer, tombol Ragu-ragu, dan pembahasan singkat tanpa login.
2. **Tambahkan Section Struktur SKD & Passing Grade:** Jelaskan pembobotan `5/0` (TWK/TIU) vs `1–5` (TKP), skor maksimal `550`, dan tab/rincian kisi-kisi agar halaman tidak penuh 3 kartu identik.
3. **Tambahkan Showcase "Tryout Serentak vs Drilling Mandiri & Evaluasi QR":** Tampilkan fitur nyata aplikasi (`CatExamPage`, `DrillingPage`, `ExamResultPage`, `VerifyCertificatePage`) dalam komposisi asimetris yang bervariasi (`RHYTHM 3`).
4. **Rombak Section Biaya & Alur Daftar:** Gunakan stepper 4 langkah yang jujur (termasuk info kode unik QRIS & verifikasi bukti) serta kartu biaya transparan tunggal + info batch gratis dan dukungan voucher (`R-05`).
5. **Perluas FAQ Spesifik Pejuang CPNS:** Tambahkan pertanyaan nyata tentang akses via HP, penanganan putus koneksi saat ujian, perbedaan Drilling vs Tryout, dan fungsi sertifikat QR.

### Prioritas P2: Polesan Visual, Tipografi Academy, & Verifikasi Akhir
1. **Terapkan Token Warna & Tipografi "Modern CPNS Academy":** Implementasikan palet `Warm Paper` (`#FAF9F6`), `Academic Navy` (`#132A4E`), `Study Cobalt` (`#1E40AF`), dan `Nusantara Crimson` (`#B91C1C`) beserta `JetBrains Mono` (`tabular-nums`) untuk seluruh angka CAT/kuota/harga (`R-29`, `R-06`).
2. **Bersihkan Sisa AI Slop Visual:** Hapus `ArrowRight` berulang (`R-08`), hapus `backdrop-blur` ganda (`R-10`), atur radius terstruktur (`R-11`), dan batasi shadow hanya pada pratinjau utama serta kartu biaya (`R-12`).
3. **Verifikasi Delivery Gate Menyeluruh (`R-35`, `R-40`):** Jalankan build (`npm run build`), uji klik seluruh kontrol (navigasi mobile, mini-simulasi CAT, filter jadwal, accordion FAQ, form/link registrasi), uji keyboard-only (`Tab`, `Enter`, `Escape`), dan cek responsivitas langsung di viewport `360px`, `390px`, `430px`, `768px`, dan `1280px`.
