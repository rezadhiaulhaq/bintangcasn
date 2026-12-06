const extraPngQuestions = require('./extraPngQuestions.json');
const {
  sequelize,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
} = require('../models');

const HOTS_TWK = [
  {
    sub: 'Pancasila',
    diff: 'HARD',
    q: 'Dalam rapat musyawarah desa mengenai pembangunan embung air, mayoritas warga menginginkan lokasi A karena dekat permukiman, namun kajian geologi menunjukkan lokasi A rawan longsor dan dapat membahayakan warga di kemudian hari. Kepala desa tetap mendengarkan seluruh aspirasi, lalu mengajak warga meninjau data teknis hingga tercapai kesepakatan memindahkan proyek ke lokasi B. Sikap kepala desa tersebut paling mencerminkan pengamalan sila ke-4 Pancasila yang dipadukan dengan nilai...',
    opts: [
      'Keadilan prosedural tanpa mempertimbangkan aspek teknis',
      'Hikmat kebijaksanaan berbasis kemaslahatan dan keselamatan publik',
      'Dominasi suara terbanyak sebagai penentu tunggal kebijakan',
      'Kewenangan mutlak pimpinan daerah dalam kondisi darurat',
      'Netralitas pasif terhadap konflik kepentingan masyarakat',
    ],
    ans: 'B',
    exp: 'Sila ke-4 menekankan "hikmat kebijaksanaan" dalam permusyawaratan, bukan sekadar menang-menangan suara terbanyak (voting). Mengedepankan keselamatan warga dengan persuasi berbasis data teknis merupakan perpaduan sila ke-4 dan sila ke-2/ke-5.',
    ref: 'BintangCASN HOTS TWK - Implementasi Pancasila',
  },
  {
    sub: 'Pancasila',
    diff: 'HARD',
    q: 'Sebuah kebijakan subsidi energi diubah dari subsidi terbuka berbasis komoditas menjadi subsidi tertutup berbasis data keluarga prasejahtera agar anggaran negara tidak lebih banyak dinikmati kelompok mampu. Dari perspektif filsafat Pancasila sebagai paradigma pembangunan nasional, langkah tersebut terutama bertujuan mewujudkan...',
    opts: [
      'Liberalisasi pasar energi agar harga mengikuti mekanisme global',
      'Kesetaraan formal di mana seluruh warga menerima nominal sama',
      'Keadilan distributif yang berpihak pada kelompok rentan',
      'Sentralisasi pengelolaan sumber daya oleh pemerintah pusat',
      'Penghapusan seluruh bentuk intervensi negara di sektor energi',
    ],
    ans: 'C',
    exp: 'Sila ke-5 Pancasila menghendaki keadilan sosial (keadilan distributif), yaitu menyalurkan sumber daya sesuai kebutuhan dan kerentanan sosial agar kesenjangan berkurang.',
    ref: 'BintangCASN HOTS TWK - Sila Ke-5',
  },
  {
    sub: 'UUD 1945',
    diff: 'HARD',
    q: 'DPR menyetujui rancangan undang-undang bersama Presiden, namun hingga 30 hari sejak disetujui bersama, Presiden belum juga menandatanganinya. Berdasarkan ketentuan Pasal 20 ayat (5) UUD NRI Tahun 1945, status hukum rancangan undang-undang tersebut adalah...',
    opts: [
      'Batal demi hukum dan harus diajukan ulang pada masa sidang berikutnya',
      'Sah menjadi undang-undang dan wajib diundangkan',
      'Dikembalikan kepada Mahkamah Konstitusi untuk uji materiil terlebih dahulu',
      'Berlaku sementara sebagai Peraturan Pemerintah Pengganti Undang-Undang',
      'Menunggu persetujuan ulang dari Dewan Perwakilan Daerah',
    ],
    ans: 'B',
    exp: 'Pasal 20 ayat (5) UUD NRI 1945 menyatakan: apabila RUU yang telah disetujui bersama tidak disahkan oleh Presiden dalam waktu 30 hari semenjak RUU tersebut disetujui, RUU tersebut sah menjadi UU dan wajib diundangkan.',
    ref: 'UUD NRI 1945 Pasal 20 Ayat (5)',
  },
  {
    sub: 'UUD 1945',
    diff: 'HARD',
    q: 'Dalam sebuah sengketa kewenangan antara Komisi Pemilihan Umum dan lembaga daerah terkait penyelenggaraan pemilu, salah satu pihak mengajukan permohonan uji ke Mahkamah Konstitusi. Namun perlu dibedakan: apabila yang dipersoalkan adalah uji peraturan menteri terhadap undang-undang, lembaga peradilan yang berwenang memutusnya menurut UUD 1945 adalah...',
    opts: [
      'Mahkamah Konstitusi melalui putusan final dan mengikat',
      'Mahkamah Agung melalui hak uji materiil di bawah undang-undang',
      'Komisi Yudisial sebagai pengawas perilaku hakim',
      'Dewan Perwakilan Rakyat melalui hak angket',
      'Pengadilan Tata Usaha Negara pada tingkat pertama saja',
    ],
    ans: 'B',
    exp: 'Menurut Pasal 24A ayat (1) UUD 1945, Mahkamah Agung berwenang menguji peraturan perundang-undangan di bawah undang-undang terhadap undang-undang, sedangkan MK menguji UU terhadap UUD.',
    ref: 'UUD NRI 1945 Pasal 24A & 24C',
  },
  {
    sub: 'UUD 1945',
    diff: 'MEDIUM',
    q: 'Pemerintah menerbitkan Peraturan Pemerintah Pengganti Undang-Undang (Perppu) dalam kondisi kegentingan yang memaksa. Agar tidak kehilangan kekuatan hukumnya, syarat konstitusional yang harus dipenuhi berdasarkan Pasal 22 UUD 1945 adalah...',
    opts: [
      'Mendapat persetujuan DPR pada masa persidangan yang berikut',
      'Disahkan oleh MPR dalam sidang istimewa',
      'Diuji oleh Mahkamah Agung sebelum berlaku efektif',
      'Mendapat pertimbangan tertulis dari DPD dalam 14 hari',
      'Disosialisasikan minimal enam bulan sebelum diterapkan',
    ],
    ans: 'A',
    exp: 'Pasal 22 ayat (2) dan (3) UUD 1945 mewajibkan Perppu diajukan ke DPR pada masa persidangan berikutnya; jika tidak mendapat persetujuan DPR, Perppu tersebut harus dicabut.',
    ref: 'UUD NRI 1945 Pasal 22',
  },
  {
    sub: 'Integritas',
    diff: 'HARD',
    q: 'Rina adalah pejabat pembuat komitmen (PPK) di sebuah dinas. Ia mendapat informasi bahwa salah satu peserta tender adalah perusahaan milik sepupunya yang menawarkan harga paling rendah dan dokumennya lengkap. Tindakan paling tepat yang mencerminkan integritas dan pencegahan benturan kepentingan adalah...',
    opts: [
      'Tetap memenangkan perusahaan sepupunya karena penawarannya paling murah',
      'Mendiskualifikasi perusahaan sepupunya secara diam-diam tanpa berita acara',
      'Melaporkan adanya hubungan kekerabatan secara tertulis kepada atasan/inspektorat dan mengundurkan diri dari proses evaluasi paket tersebut',
      'Meminta sepupunya mengganti nama direktur agar tidak terdeteksi sistem',
      'Melanjutkan evaluasi sambil meminta tambahan jaminan pelaksanaan',
    ],
    ans: 'C',
    exp: 'Prinsip tata kelola pemerintahan yang bersih menuntut deklarasi konflik kepentingan (conflict of interest) secara transparan dan menarik diri (recusal) dari pengambilan keputusan agar objektivitas terjaga.',
    ref: 'BintangCASN HOTS TWK - Integritas & Anti-Korupsi',
  },
  {
    sub: 'Integritas',
    diff: 'HARD',
    q: 'Dalam audit internal ditemukan bahwa seorang bendahara tidak mengambil uang negara untuk kepentingan pribadi, tetapi memindahkan dana belanja modal ke belanja perjalanan dinas tanpa persetujuan revisi anggaran agar penyerapan akhir tahun terlihat tinggi. Perbuatan tersebut tetap bermasalah dari aspek integritas pengelolaan negara karena...',
    opts: [
      'Menurunkan peringkat instansi dalam lomba kebersihan kantor',
      'Melanggar asas akuntabilitas, kepatuhan prosedur, dan peruntukan anggaran',
      'Mengakibatkan pegawai tidak mendapatkan uang lembur',
      'Mengharuskan seluruh proyek dihentikan permanen',
      'Mengurangi kewenangan bendahara dalam menyimpan kwitansi',
    ],
    ans: 'B',
    exp: 'Integritas ASN tidak hanya soal tidak mencuri uang, tetapi juga kepatuhan pada aturan akuntabilitas anggaran (asas spesialitas & otorisasi). Pengalihan pos anggaran tanpa mekanisme sah adalah maladministrasi/penyalahgunaan wewenang.',
    ref: 'UU Keuangan Negara & Nilai Dasar ASN BerAKHLAK',
  },
  {
    sub: 'Integritas',
    diff: 'MEDIUM',
    q: 'Seorang pejabat menerima hadiah berupa jam tangan mewah dari mitra kerja dua hari setelah proyek selesai dan diserahterimakan. Menurut UU Pemberantasan Tindak Pidana Korupsi, batas waktu maksimal bagi penyelenggara negara untuk melaporkan penerimaan gratifikasi kepada KPK agar terbebas dari ancaman pidana adalah...',
    opts: [
      '7 hari kerja sejak tanggal penerimaan',
      '14 hari kerja sejak tanggal penerimaan',
      '30 hari kerja sejak tanggal penerimaan',
      '60 hari kalender sejak tanggal penerimaan',
      '90 hari kalender sejak tanggal penerimaan',
    ],
    ans: 'C',
    exp: 'Pasal 12C UU No. 20 Tahun 2001 menetapkan bahwa penerimaan gratifikasi wajib dilaporkan kepada KPK paling lambat 30 hari kerja terhitung sejak tanggal gratifikasi tersebut diterima.',
    ref: 'UU No. 20 Tahun 2001 Pasal 12C',
  },
  {
    sub: 'Nasionalisme',
    diff: 'HARD',
    q: 'Di tengah persaingan produk impor murah di lokapasar digital, banyak pelaku UMKM lokal kesulitan bertahan. Sikap nasionalisme ekonomi yang paling rasional dan konstruktif bagi seorang ASN sekaligus warga negara adalah...',
    opts: [
      'Memboikot seluruh teknologi digital asing dan kembali ke transaksi tunai',
      'Memprioritaskan produk dalam negeri sesuai ketentuan TKDN dalam pengadaan serta membantu pendampingan kualitas UMKM',
      'Melarang warga membeli barang luar negeri meski belum diproduksi di dalam negeri',
      'Menutup seluruh akses perdagangan internasional secara sepihak',
      'Memberikan bantuan tunai tanpa pembinaan mutu produk',
    ],
    ans: 'B',
    exp: 'Nasionalisme modern bersifat inklusif dan konstruktif: memperkuat kemandirian ekonomi melalui penggunaan Produk Dalam Negeri (TKDN) sekaligus meningkatkan daya saing UMKM.',
    ref: 'BintangCASN HOTS TWK - Nasionalisme Ekonomi',
  },
  {
    sub: 'Nasionalisme',
    diff: 'MEDIUM',
    q: 'Peristiwa Rengasdengklok pada 16 Agustus 1945 dilatarbelakangi perbedaan pandangan antara golongan muda dan golongan tua mengenai waktu serta mekanisme proklamasi. Pelajaran utama kebangsaan dari penyelesaian peristiwa tersebut adalah...',
    opts: [
      'Golongan muda harus selalu mengambil alih kekuasaan secara paksa',
      'Kedaulatan bangsa lahir dari kemandirian tekad sendiri yang dipadukan dengan kematangan persatuan antargenerasi',
      'Proklamasi kemerdekaan bergantung sepenuhnya pada izin pemerintah pendudukan',
      'Perbedaan pendapat antarkelompok harus diselesaikan dengan pemisahan wilayah',
      'Keputusan strategis negara cukup dirumuskan oleh satu kelompok saja',
    ],
    ans: 'B',
    exp: 'Golongan muda mendorong kemandirian proklamasi tanpa campur tangan PPKI bentukan Jepang, sementara dialog di Rengasdengklok menyatukan tekad kedua generasi demi proklamasi 17 Agustus 1945.',
    ref: 'Sejarah Pergerakan & Kemerdekaan Indonesia',
  },
  {
    sub: 'Bela Negara',
    diff: 'HARD',
    q: 'Menjelang tahapan pemilu, beredar video suntingan (deepfake) yang menuduh instansi pelayanan publik memanipulasi data kependudukan sehingga memicu kepanikan warga. Sebagai ASN yang mengemban fungsi bela negara non-militer, langkah strategis yang paling tepat adalah...',
    opts: [
      'Menghapus seluruh akun media sosial resmi instansi agar tidak diserang komentar',
      'Melakukan klarifikasi cepat berbasis data valid, memperkuat literasi digital publik, dan melaporkan konten hoaks ke kanal berwenang',
      'Membalas komentar warganet dengan nada emosional untuk membela instansi',
      'Membiarkan isu tersebut mereda sendiri tanpa pernyataan resmi',
      'Memblokir seluruh akses layanan informasi publik sementara waktu',
    ],
    ans: 'B',
    exp: 'Ancaman kontemporer bela negara mencakup ancaman siber dan disinformasi (perang informasi) yang dapat merusak kepercayaan publik terhadap negara. Respon cepat, transparan, dan terukur adalah wujud bela negara ASN.',
    ref: 'BintangCASN HOTS TWK - Bela Negara Era Digital',
  },
  {
    sub: 'Bela Negara',
    diff: 'MEDIUM',
    q: 'Dalam kerangka Sistem Pertahanan dan Keamanan Rakyat Semesta (Sishankamrata) sesuai Pasal 30 UUD 1945, kedudukan Tentara Nasional Indonesia (TNI) dan Kepolisian Negara Republik Indonesia (Polri) adalah sebagai...',
    opts: [
      'Kekuatan pendukung, sedangkan rakyat adalah kekuatan utama',
      'Kekuatan utama, sedangkan rakyat sebagai kekuatan pendukung',
      'Satu-satunya pihak yang bertanggung jawab tanpa melibatkan warga sipil',
      'Lembaga politik yang menentukan arah kebijakan luar negeri',
      'Organisasi cadangan yang hanya aktif saat bencana alam',
    ],
    ans: 'B',
    exp: 'Pasal 30 ayat (2) UUD NRI 1945 menyatakan usaha pertahanan dan keamanan negara dilaksanakan melalui sistem pertahanan dan keamanan rakyat semesta oleh TNI dan Polri sebagai kekuatan utama, dan rakyat sebagai kekuatan pendukung.',
    ref: 'UUD NRI 1945 Pasal 30 Ayat (2)',
  },
  {
    sub: 'NKRI',
    diff: 'HARD',
    q: 'Pemerintah daerah A menerbitkan peraturan daerah tentang retribusi lintas batas yang menghambat arus distribusi bahan pokok menuju daerah B, sehingga harga pangan di daerah B melonjak tajam. Kebijakan daerah A tersebut bertentangan dengan prinsip Negara Kesatuan Republik Indonesia karena...',
    opts: [
      'Otonomi daerah memberikan kewenangan penuh untuk membatasi perdagangan antarwilayah',
      'Kewenangan otonomi daerah tidak boleh merusak kesatuan ekonomi nasional dan kepentingan umum lintas daerah',
      'Setiap provinsi berhak membentuk sistem bea cukai sendiri',
      'Distribusi pangan hanya menjadi tanggung jawab pemerintah desa',
      'Pemerintah pusat tidak berwenang mengevaluasi peraturan daerah',
    ],
    ans: 'B',
    exp: 'Dalam negara kesatuan dengan otonomi luas, daerah tidak boleh membuat kebijakan yang menciptakan ekonomi biaya tinggi atau menghambat lalu lintas barang/jasa antarwilayah NKRI (UU Pemda).',
    ref: 'UU Pemerintahan Daerah & Konsep NKRI',
  },
  {
    sub: 'NKRI',
    diff: 'MEDIUM',
    q: 'Konsep Wawasan Nusantara memandang wilayah Indonesia beserta segenap isinya sebagai satu kesatuan politik, ekonomi, sosial budaya, dan pertahanan keamanan. Implikasi langsung dari perwujudan satu kesatuan wilayah laut adalah...',
    opts: [
      'Laut di antara pulau-pulau dianggap sebagai pemisah kedaulatan antarprovinsi',
      'Laut merupakan penghubung yang menyatukan seluruh kepulauan Indonesia di bawah satu kedaulatan',
      'Kapal asing bebas mengeksploitasi sumber daya perikanan di laut pedalaman',
      'Setiap pulau memiliki batas zona ekonomi eksklusif yang terpisah secara hukum internasional',
      'Pengelolaan kelautan sepenuhnya diserahkan kepada pihak swasta asing',
    ],
    ans: 'B',
    exp: 'Sesuai Deklarasi Djuanda 1957 yang diakui UNCLOS 1982, Indonesia adalah negara kepulauan di mana laut menjadi penghubung pemersatu wilayah, bukan pemisah.',
    ref: 'Wawasan Nusantara & UNCLOS 1982',
  },
  {
    sub: 'Bhinneka Tunggal Ika',
    diff: 'HARD',
    q: 'Di sebuah kantor pelayanan kecamatan yang melayani masyarakat multietnis, terdapat keluhan bahwa pengumuman prosedur layanan hanya dipasang dalam satu bahasa daerah mayoritas sehingga pendatang dan lansia kesulitan memahami alur. Solusi paling sesuai dengan semangat Bhinneka Tunggal Ika adalah...',
    opts: [
      'Menghapus semua informasi tertulis dan menggantinya dengan pengumuman lisan',
      'Menyediakan informasi utama dalam bahasa Indonesia sebagai bahasa persatuan dan melengkapinya dengan panduan visual/multibahasa yang inklusif',
      'Mewajibkan seluruh pendatang menguasai bahasa daerah setempat sebelum dilayani',
      'Membuka loket khusus yang memisahkan warga berdasarkan suku asal',
      'Menyerahkan pemahaman prosedur sepenuhnya kepada masing-masing pemohon',
    ],
    ans: 'B',
    exp: 'Bhinneka Tunggal Ika menuntut pelayanan publik yang inklusif: bahasa Indonesia menjadi bahasa pemersatu yang dipahami semua pihak, disertai dukungan aksesibilitas bagi kelompok rentan.',
    ref: 'BintangCASN HOTS TWK - Inklusivitas Layanan Publik',
  },
  {
    sub: 'Bhinneka Tunggal Ika',
    diff: 'MEDIUM',
    q: 'Sikap etnosentrisme yang menganggap budaya kelompok sendiri paling unggul dibandingkan kelompok lain berpotensi melemahkan persatuan bangsa karena...',
    opts: [
      'Mendorong pelestarian kesenian tradisional di daerah',
      'Menumbuhkan prasangka sosial, diskriminasi, dan penolakan terhadap keberagaman',
      'Meningkatkan kebanggaan terhadap bahasa Indonesia',
      'Mempercepat integrasi antarwilayah kepulauan',
      'Mengurangi kesenjangan ekonomi antarprovinsi',
    ],
    ans: 'B',
    exp: 'Etnosentrisme berlebihan memicu sikap eksklusif dan merendahkan budaya lain, bertentangan dengan prinsip Bhinneka Tunggal Ika.',
    ref: 'Empat Pilar Kebangsaan',
  },
  {
    sub: 'Bahasa Indonesia',
    diff: 'HARD',
    q: 'Cermati kalimat berikut: "Bagi seluruh peserta seleksi yang telah mengunggah berkas persyaratan diwajibkan mencetak kartu ujian pada laman resmi." Perbaikan kalimat tersebut agar menjadi kalimat efektif sesuai kaidah EYD V adalah...',
    opts: [
      'Menghilangkan kata "telah" sebelum kata "mengunggah"',
      'Menghilangkan kata "Bagi" di awal kalimat agar fungsi subjek menjadi jelas',
      'Mengganti kata "mencetak" menjadi "dicetak"',
      'Menambahkan tanda koma setelah kata "peserta seleksi"',
      'Mengganti kata "pada" menjadi "di dalam"',
    ],
    ans: 'B',
    exp: 'Kata depan "Bagi" di awal kalimat membuat frasa "seluruh peserta seleksi..." menjadi keterangan sehingga kalimat kehilangan subjek. Menghapus "Bagi" menjadikan "Seluruh peserta seleksi..." sebagai subjek yang jelas.',
    ref: 'EYD V - Struktur Kalimat Efektif',
  },
  {
    sub: 'Bahasa Indonesia',
    diff: 'HARD',
    q: 'Bacalah paragraf berikut: "Transformasi digital birokrasi tidak cukup dimaknai sebagai pemindahan formulir kertas ke layar gawai. Tanpa penyederhanaan alur kerja dan integrasi data antarkementerian, aplikasi baru justru berisiko memindahkan antrean fisik menjadi antrean digital yang sama lambatnya." Ide pokok paragraf tersebut adalah...',
    opts: [
      'Penggunaan gawai di instansi pemerintah semakin meningkat setiap tahun',
      'Digitalisasi birokrasi harus disertai penyederhanaan proses dan integrasi data',
      'Formulir kertas lebih mudah dipahami masyarakat daripada aplikasi digital',
      'Antrean fisik di kantor layanan publik sudah sepenuhnya hilang',
      'Setiap kementerian wajib membuat aplikasi layanan yang berdiri sendiri',
    ],
    ans: 'B',
    exp: 'Ide pokok merangkum inti gagasan: digitalisasi bukan sekadar memindah media, melainkan menuntut penyederhanaan alur kerja dan integrasi data agar layanan benar-benar cepat.',
    ref: 'BintangCASN HOTS TWK - Penalaran Wacana',
  },
  {
    sub: 'Bahasa Indonesia',
    diff: 'MEDIUM',
    q: 'Manakah penulisan gabungan kata, kata serapan, dan tanda baca yang seluruhnya baku menurut EYD V dan KBBI?',
    opts: [
      'Diantaranya, penanggung jawab bekerja sama secara profesional demi efektifitas sistem.',
      'Di antaranya, penanggung jawab bekerja sama secara profesional demi efektivitas sistem.',
      'Di antaranya, penanggungjawab bekerjasama secara profesional demi efektivitas sistem.',
      'Diantaranya, penanggungjawab bekerja sama secara proporsional demi efektifitas sistem.',
      'Di antaranya, penanggung jawab bekerjasama secara profesional demi efektipitas sistem.',
    ],
    ans: 'B',
    exp: 'Bentuk baku: "di antaranya" (dipisah), "penanggung jawab" (dipisah), "bekerja sama" (dipisah), dan "efektivitas" (memakai v, bukan f/p).',
    ref: 'EYD V & KBBI Daring',
  },
  {
    sub: 'Bahasa Indonesia',
    diff: 'MEDIUM',
    q: 'Penulisan gelar akademik dan sapaan yang paling tepat sesuai EYD V adalah...',
    opts: [
      'Dr. Ratna Sari, M.Pd. dilantik sebagai kepala bagian pada Senin pagi.',
      'DR. Ratna Sari, M.Pd dilantik sebagai Kepala Bagian pada senin pagi.',
      'Dr Ratna Sari, M.Pd. dilantik sebagai kepala bagian pada Senin pagi.',
      'Dr. Ratna Sari M.Pd. dilantik sebagai kepala bagian pada hari senin pagi.',
      'Dr. Ratna Sari, Mpd. dilantik sebagai Kepala bagian pada Senin pagi.',
    ],
    ans: 'A',
    exp: 'Singkatan gelar doktor adalah "Dr." (huruf D kapital, r kecil, diikuti titik), dipisahkan koma dari gelar magister "M.Pd." (diakhiri titik), dan nama hari "Senin" diawali huruf kapital.',
    ref: 'EYD V - Pemakaian Tanda Baca & Huruf Kapital',
  },
];

const HOTS_TIU = [
  // 8 Soal Gambar Figural (SVG)
  {
    sub: 'Kemampuan Figural',
    diff: 'MEDIUM',
    q: 'Perhatikan gambar analogi di bawah ini. Tentukan gambar yang paling tepat menggantikan tanda tanya (?) berdasarkan pola transformasi pasangan pertama.',
    img: '/api/question-assets/figural-01-rotasi.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'B',
    exp: 'Pada pasangan pertama, gambar diputar 90° searah jarum jam tanpa mengubah posisi relatif elemen (lingkaran biru tetap di sisi kiri arah panah, kotak tetap di sisi kanan). Pada gambar ketiga, segitiga menunjuk ke kiri dengan kotak hitam di atas (sisi kanan arah panah? perhatikan orientasi segitiga: ujung ke kiri, kotak hitam di sisi kanan arah hadap segitiga). Diputar 90° searah jarum jam menghasilkan segitiga menghadap ke atas dengan kotak hitam di kiri dan tanda + di kanan, yaitu Gambar (B).',
    ref: 'BintangCASN Figural SVG - Analogi Rotasi',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'MEDIUM',
    q: 'Perhatikan gambar di bawah ini. Manakah gambar hasil pencerminan yang paling tepat terhadap garis cermin vertikal berwarna merah?',
    img: '/api/question-assets/figural-02-pencerminan.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'C',
    exp: 'Pencerminan terhadap garis vertikal membalik arah kiri-kanan (horizontal) tanpa membalik atas-bawah. Bagian vertikal L yang semula di kiri berpindah ke kanan, titik biru di kiri-atas berpindah ke kanan-atas, dan garis merah miring di kanan-bawah berpindah ke kiri-bawah. Hasilnya adalah Gambar (C).',
    ref: 'BintangCASN Figural SVG - Pencerminan',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'MEDIUM',
    q: 'Perhatikan deret gambar berikut ini. Tentukan gambar ke-5 yang paling tepat untuk melanjutkan pola pada tanda tanya (?).',
    img: '/api/question-assets/figural-03-serial.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'D',
    exp: 'Terdapat dua aturan konsisten: (1) jarum berputar +45° searah jarum jam di setiap langkah (0° → 45° → 90° → 135° → 180° mengarah lurus ke bawah), dan (2) jumlah titik hitam bertambah 1 di setiap langkah (1 → 2 → 3 → 4 → 5 titik). Pilihan yang menunjukkan jarum ke bawah (180°) dengan 5 titik adalah Gambar (D).',
    ref: 'BintangCASN Figural SVG - Serial',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan kelima gambar (A) hingga (E). Empat gambar memiliki pola identik (hanya mengalami rotasi), sedangkan satu gambar berbeda. Manakah gambar yang berbeda tersebut?',
    img: '/api/question-assets/figural-04-ketaksamaan.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'D',
    exp: 'Pada gambar (A), (B), (C), dan (E), jika dilihat searah ujung panah, lingkaran biru selalu berada di sisi KIRI dan garis merah di sisi KANAN. Pada Gambar (D), posisinya terbalik (lingkaran biru di sisi kanan arah panah, hasil pencerminan bukan rotasi).',
    ref: 'BintangCASN Figural SVG - Ketidaksamaan',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan matriks figural 3×3 berikut ini. Tentukan gambar yang tepat untuk mengisi sel kanan bawah yang bertanda (?).',
    img: '/api/question-assets/figural-05-matriks.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'A',
    exp: 'Setiap baris dan kolom memuat tiga bentuk luar berbeda (persegi, segitiga, lingkaran) dan tiga pola isi berbeda (kosong, garis vertikal, silang). Pada baris ketiga sudah ada lingkaran kosong dan persegi bergaris vertikal, sehingga sel kanan bawah wajib berbentuk SEGITIGA dengan isi SILANG, yaitu Gambar (A).',
    ref: 'BintangCASN Figural SVG - Matriks 3x3',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan jaring-jaring kubus di sebelah kiri. Apabila jaring-jaring tersebut dilipat menjadi kubus utuh, manakah kubus (A)–(E) yang DAPAT dibentuk?',
    img: '/api/question-assets/figural-06-kubus.png',
    opts: ['Kubus (A)', 'Kubus (B)', 'Kubus (C)', 'Kubus (D)', 'Kubus (E)'],
    ans: 'E',
    exp: 'Dari jaring-jaring, pasangan sisi yang saling berhadapan (tidak mungkin bersebelahan pada kubus jadi) adalah: Lingkaran Hitam ↔ Segitiga Merah, Kotak Kosong ↔ Garis Diagonal, dan Tanda Plus ↔ Dua Titik. Kubus (A) & (D) salah karena Lingkaran dan Segitiga bersebelahan; (B) salah karena Kotak dan Diagonal bersebelahan; (C) salah karena Plus dan Dua Titik bersebelahan. Hanya Kubus (E) yang memadukan sisi-sisi yang saling bersebelahan (Lingkaran, Kotak, Plus).',
    ref: 'BintangCASN Figural SVG - Jaring-Jaring Kubus',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Selembar kertas persegi dilipat vertikal ke kanan, kemudian dilipat horizontal ke bawah, lalu dilubangi di dua titik merah seperti pada gambar. Manakah pola lubang yang terbentuk saat kertas dibuka penuh?',
    img: '/api/question-assets/figural-07-lipat-kertas.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'C',
    exp: 'Karena dilipat dua kali menjadi 4 lapisan simetris: (1) lubang di pojok kiri-atas area lipatan berada tepat di pusat kertas sehingga saat dibuka menjadi 1 lubang besar di tengah; (2) lubang di bagian dalam kuadran kanan-bawah terpantul secara simetris ke keempat kuadran. Pola yang tepat adalah Gambar (C).',
    ref: 'BintangCASN Figural SVG - Lipat Kertas',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'MEDIUM',
    q: 'Perhatikan pasangan analogi gambar berikut. Tentukan gambar yang tepat menggantikan tanda tanya (?) pada pasangan kedua.',
    img: '/api/question-assets/figural-08-analogi-jumlah.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'B',
    exp: 'Aturan transformasi: bangun luar dan bangun dalam saling bertukar posisi (bangun dalam yang berwarna biru menjadi bangun luar beroutline hitam, sedangkan bangun luar menjadi bangun dalam berwarna biru penuh). Pada pasangan kedua, segiempat luar + segilima biru dalam berubah menjadi segilima luar + segiempat biru dalam, yaitu Gambar (B).',
    ref: 'BintangCASN Figural SVG - Analogi Bentuk',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan bentuk Target di kiri atas. Dari lima pilihan (A)–(E), manakah bangun yang merupakan HASIL ROTASI murni (bentuk sama, tanpa dicerminkan) dari Target?',
    img: '/api/question-assets/figural-09-rotasi-blok.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'C',
    exp: 'Jika Target diputar 90° searah jarum jam (tanpa pencerminan), lengan kotak putih di sebelah kanan kotak hitam ikut berpindah ke sisi kanan-bawah arah hadapnya (orientasi searah jarum jam tetap sama), yaitu Gambar (C). Pilihan (A), (B), (D), dan (E) merupakan hasil pencerminan (Mirror Image) yang diputar.',
    ref: 'BintangCASN Figural SVG - Rotasi Spasial Blok',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan bentuk Target di kiri atas. Empat dari lima pilihan adalah hasil rotasi dari Target yang sama, sedangkan SATU pilihan merupakan hasil PENCERMINAN (Mirror Image). Manakah gambar Mirror Image tersebut?',
    img: '/api/question-assets/figural-10-pencerminan-blok.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'D',
    exp: 'Pada Target, jika kita menelusuri dari kotak hitam ke ujung batang lalu ke kotak samping, kotak samping berada di sisi KANAN arah perjalanan dan kotak diagonal di sisi KIRI. Pola ini tetap konsisten pada rotasi 0° (A), 90° (B), 135° (C), dan 180° (E). Hanya Gambar (D) yang arah sisinya terbalik karena mengalami pencerminan (Mirror Image).',
    ref: 'BintangCASN Figural PNG - Pencerminan Spasial Blok',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan bentuk Target berbentuk tangga di kiri atas. Dari lima pilihan (A)–(E), manakah bangun yang merupakan HASIL ROTASI murni (Same Shape, tanpa dicerminkan)?',
    img: '/api/question-assets/figural-11-rotasi-blok-2.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'D',
    exp: 'Jika Target tangga ditelusuri dari kotak hitam menyusuri belokan pertama ke kanan lalu turun, arah belokannya membentuk pola kanan-bawah-kanan-bawah. Setelah diputar 135° searah jarum jam tanpa pencerminan, urutan belokan relatif tetap sama pada Gambar (D). Pilihan (A), (B), (C), dan (E) merupakan hasil pencerminan.',
    ref: 'BintangCASN Figural PNG - Rotasi Spasial Tangga',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'HARD',
    q: 'Perhatikan bentuk Target di kiri atas. Empat dari lima pilihan adalah hasil rotasi dari Target yang sama, sedangkan SATU pilihan adalah hasil PENCERMINAN (Mirror Image). Manakah Mirror Image tersebut?',
    img: '/api/question-assets/figural-12-pencerminan-blok-2.png',
    opts: ['Gambar (A)', 'Gambar (B)', 'Gambar (C)', 'Gambar (D)', 'Gambar (E)'],
    ans: 'B',
    exp: 'Pada Target, dari kotak hitam ke bawah terdapat cabang di sisi KANAN dan ekor diagonal di ujung kiri bawah. Orientasi ini tetap konsisten pada rotasi 0° (A), 90° (C), 135° (D), dan 180° (E). Hanya Gambar (B) yang cabangnya berpindah ke sisi berlawanan akibat pencerminan.',
    ref: 'BintangCASN Figural PNG - Pencerminan Spasial Blok 2',
  },

  // 4 Soal Grafik / Diagram Visual (SVG)
  {
    sub: 'Kemampuan Numerik',
    diff: 'MEDIUM',
    q: 'Berdasarkan grafik Ekspor & Impor Nasional (2022–2026) di bawah ini, pada tahun berapakah terjadi lonjakan surplus neraca perdagangan (Ekspor dikurangi Impor) paling besar dibandingkan tahun sebelumnya?',
    img: '/api/question-assets/chart-01-ekspor.png',
    opts: ['Tahun 2023', 'Tahun 2024', 'Tahun 2025', 'Tahun 2026', 'Tahun 2022 dan 2024 sama besar'],
    ans: 'C',
    exp: 'Surplus tiap tahun (Miliar USD): 2022 = 180-150 = 30; 2023 = 210-170 = 40 (+10); 2024 = 195-185 = 10 (-30); 2025 = 240-180 = 60 (+50 dari 2024); 2026 = 270-200 = 70 (+10 dari 2025). Lonjakan surplus terbesar terjadi pada tahun 2025 (+50 Miliar USD).',
    ref: 'BintangCASN Grafik SVG - Interpretasi Data',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'MEDIUM',
    q: 'Perhatikan diagram alokasi anggaran dinas dengan total pagu Rp 20 Miliar di bawah ini. Jika pos Infrastruktur Digital mengalami efisiensi sebesar 10% dari alokasinya dan dana hasil efisiensi tersebut dialihkan seluruhnya ke pos Riset & Evaluasi, berapa total anggaran pos Riset & Evaluasi sekarang?',
    img: '/api/question-assets/chart-02-anggaran.png',
    opts: ['Rp 1,35 Miliar', 'Rp 1,50 Miliar', 'Rp 1,70 Miliar', 'Rp 2,00 Miliar', 'Rp 2,40 Miliar'],
    ans: 'C',
    exp: 'Alokasi awal Infrastruktur Digital = 35% × Rp 20 M = Rp 7,0 M. Efisiensi 10% = 0,10 × Rp 7,0 M = Rp 0,7 M. Alokasi awal Riset & Evaluasi = 5% × Rp 20 M = Rp 1,0 M. Setelah ditambah, menjadi Rp 1,0 M + Rp 0,7 M = Rp 1,70 Miliar.',
    ref: 'BintangCASN Grafik SVG - Persentase Anggaran',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Berdasarkan grafik tren jumlah pemohon layanan terpadu Januari–Juni 2026, rata-rata jumlah pemohon per bulan selama enam bulan tersebut adalah...',
    img: '/api/question-assets/chart-03-kunjungan.png',
    opts: ['1.650 pemohon', '1.700 pemohon', '1.750 pemohon', '1.800 pemohon', '1.850 pemohon'],
    ans: 'B',
    exp: 'Total pemohon Jan–Jun = 1.200 + 1.500 + 1.350 + 1.800 + 2.250 + 2.100 = 10.200 pemohon. Rata-rata per bulan = 10.200 / 6 = 1.700 pemohon.',
    ref: 'BintangCASN Grafik SVG - Rata-Rata Tren',
  },
  {
    sub: 'Analisis dan Pemecahan Masalah',
    diff: 'HARD',
    q: 'Perhatikan grafik capaian target vs realisasi kinerja 4 unit kerja berikut. Pernyataan manakah yang paling tepat berdasarkan data pada grafik?',
    img: '/api/question-assets/chart-04-produktivitas.png',
    opts: [
      'Seluruh unit kerja berhasil melampaui target yang ditetapkan',
      'Unit A mencatat persentase selisih realisasi di atas target paling besar dibanding unit lainnya',
      'Unit B mencapai realisasi lebih tinggi dibandingkan Unit D',
      'Unit C gagal mencapai target karena selisihnya hanya 5 poin persen',
      'Rata-rata realisasi keempat unit lebih rendah daripada rata-rata targetnya',
    ],
    ans: 'B',
    exp: 'Selisih (Realisasi - Target): Unit A = +8% (88-80), Unit B = -7% (78-85), Unit C = +5% (95-90), Unit D = 0% (75-75). Jadi Unit A memiliki kelebihan realisasi di atas target terbesar (+8 poin persen). Rata-rata realisasi = (88+78+95+75)/4 = 84% > rata-rata target (80+85+90+75)/4 = 82,5%.',
    ref: 'BintangCASN Grafik SVG - Analisis Kinerja',
  },

  // 12 Soal Penalaran HOTS TIU (Analitis, Silogisme Majemuk, Perbandingan Kuantitatif P vs Q, Deret Bertingkat)
  {
    sub: 'Penalaran Logis',
    diff: 'HARD',
    q: 'Semua pegawai yang lolos seleksi kompetensi bidang wajib mengikuti pelatihan dasar. Sebagian peserta pelatihan dasar ditempatkan di unit pelayanan terpadu. Tidak ada pegawai di unit pelayanan terpadu yang bekerja di hari Minggu kecuali petugas piket. Jika Andi lolos seleksi kompetensi bidang, simpulan yang paling pasti benar adalah...',
    opts: [
      'Andi pasti ditempatkan di unit pelayanan terpadu',
      'Andi tidak pernah bekerja di hari Minggu',
      'Andi wajib mengikuti pelatihan dasar',
      'Andi adalah petugas piket hari Minggu',
      'Sebagian pegawai yang bekerja di hari Minggu tidak ikut pelatihan dasar',
    ],
    ans: 'C',
    exp: 'Dari premis pertama (kuantor universal "Semua"): lolos SKB → wajib ikut pelatihan dasar. Karena Andi lolos SKB, maka pasti Andi wajib mengikuti pelatihan dasar. Penempatan di unit pelayanan terpadu hanya berlaku untuk "sebagian", sehingga belum tentu berlaku bagi Andi.',
    ref: 'BintangCASN HOTS TIU - Silogisme Majemuk',
  },
  {
    sub: 'Penalaran Logis',
    diff: 'HARD',
    q: 'Jika server utama mengalami gangguan atau jaringan listrik padam, maka sistem cadangan otomatis aktif. Jika sistem cadangan aktif, maka seluruh transaksi tetap tercatat tanpa kehilangan data. Diketahui hari ini transaksi tidak tercatat dengan baik dan terjadi kehilangan data. Simpulan yang sah adalah...',
    opts: [
      'Server utama mengalami gangguan namun listrik tetap menyala',
      'Sistem cadangan aktif tetapi server utama rusak',
      'Server utama tidak mengalami gangguan dan jaringan listrik tidak padam',
      'Jaringan listrik padam sementara server utama normal',
      'Tidak dapat ditarik kesimpulan mengenai kondisi listrik',
    ],
    ans: 'C',
    exp: 'Misal A = server gangguan, B = listrik padam, C = cadangan aktif, D = transaksi tercatat tanpa kehilangan data. Premis: (A ∨ B) → C dan C → D, sehingga (A ∨ B) → D. Fakta: ¬D. Dengan modus tollens: ¬(A ∨ B) ≡ ¬A ∧ ¬B (server tidak gangguan DAN listrik tidak padam).',
    ref: 'BintangCASN HOTS TIU - Logika Proposisi',
  },
  {
    sub: 'Analisis dan Pemecahan Masalah',
    diff: 'HARD',
    q: 'Enam peserta wawancara CPNS (F, G, H, I, J, K) duduk pada enam kursi berurutan bernomor 1 sampai 6 dari kiri ke kanan. Diketahui: (1) F duduk tepat di sebelah kiri H; (2) G tidak mau duduk di kursi ujung (1 atau 6); (3) I duduk di kursi nomor 4; (4) J duduk dua kursi di sebelah kanan F. Jika K duduk di kursi nomor 6, maka siapa yang duduk di kursi nomor 2?',
    opts: ['F', 'G', 'H', 'J', 'K'],
    ans: 'C',
    exp: 'Diketahui I = 4, K = 6. J duduk 2 kursi di kanan F (posisi J = F + 2) dan F tepat di kiri H (H = F + 1), jadi pola berurutan adalah F, H, J. Satu-satunya ruang berurutan 3 kursi atau kombinasi (F, H, J) dengan kursi 4=I dan 6=K adalah: F=1, H=2, J=3 (cek: F=1, H=2 tepat di kanannya, J=3 dua kursi di kanan F; tersisa kursi 5 untuk G yang bukan ujung). Maka kursi nomor 2 ditempati H!',
    ref: 'BintangCASN HOTS TIU - Penalaran Analitis',
  },
  {
    sub: 'Analisis dan Pemecahan Masalah',
    diff: 'HARD',
    q: 'Lima jadwal rapat instansi (Keuangan, Kepegawaian, Hukum, Humas, dan IT) berlangsung Senin sampai Jumat, satu rapat per hari. Rapat IT berlangsung sebelum rapat Keuangan, tetapi sesudah rapat Humas. Rapat Hukum tidak berlangsung pada hari Senin maupun Jumat, dan berlangsung tepat sehari setelah rapat Keuangan. Jika rapat Kepegawaian berlangsung pada hari Jumat, maka rapat yang dilaksanakan pada hari Selasa adalah...',
    opts: ['Keuangan', 'Kepegawaian', 'Hukum', 'Humas', 'IT'],
    ans: 'E',
    exp: 'Kepegawaian = Jumat (5). Hukum tepat sehari setelah Keuangan (Keuangan, Hukum berurutan) dan Hukum ≠ Senin/Jumat. Kemungkinan (Keuangan, Hukum) = (1,2), (2,3), atau (3,4). Namun IT sebelum Keuangan dan Humas sebelum IT, artinya ada minimal 2 rapat (Humas, IT) sebelum Keuangan! Maka Keuangan paling cepat hari ke-3 (Rabu), sehingga Keuangan = Rabu (3) dan Hukum = Kamis (4). Tersisa Senin & Selasa untuk Humas → IT: Senin = Humas, Selasa = IT!',
    ref: 'BintangCASN HOTS TIU - Penjadwalan Analitis',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Diketahui x dan y adalah bilangan bulat positif dengan x > y > 1. Jika P = (x² − y²) / (x − y) dan Q = x + y, maka hubungan antara P dan Q adalah...',
    opts: ['P > Q', 'P < Q', 'P = Q', 'P = 2Q', 'Hubungan P dan Q tidak dapat ditentukan'],
    ans: 'C',
    exp: 'Karena x > y, maka x − y ≠ 0. Dengan faktorisasi aljabar: (x² − y²) / (x − y) = (x − y)(x + y) / (x − y) = x + y. Jadi P = Q.',
    ref: 'BintangCASN HOTS TIU - Perbandingan Kuantitatif',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Sebuah proyek sistem informasi dikerjakan oleh 12 programmer dan ditargetkan selesai dalam 20 hari. Setelah berjalan 8 hari, pekerjaan dihentikan sementara selama 4 hari karena penyesuaian regulasi. Agar proyek tetap selesai tepat waktu pada hari ke-20, berapa jumlah programmer tambahan yang dibutuhkan?',
    opts: ['4 orang', '6 orang', '8 orang', '10 orang', '12 orang'],
    ans: 'B',
    exp: 'Total beban kerja = 12 × 20 = 240 orang-hari. Sudah dikerjakan 8 hari = 12 × 8 = 96 orang-hari. Sisa beban = 240 − 96 = 144 orang-hari. Sisa waktu = 20 − 8 − 4 = 8 hari. Pekerja yang dibutuhkan = 144 / 8 = 18 orang. Tambahan programmer = 18 − 12 = 6 orang.',
    ref: 'BintangCASN HOTS TIU - Perbandingan Berbalik Nilai',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Perhatikan deret bertingkat berikut: 3, 7, 15, 31, 63, ... Bilangan berikutnya yang paling tepat adalah...',
    opts: ['95', '115', '127', '129', '131'],
    ans: 'C',
    exp: 'Selisih antar suku membentuk deret geometri ×2: +4, +8, +16, +32, maka selisih berikutnya +64. 63 + 64 = 127 (atau pola 2n + 1).',
    ref: 'BintangCASN HOTS TIU - Deret Bertingkat',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Perhatikan barisan dua pola berikut: 4, 10, 8, 15, 16, 20, 32, 25, ..., ... Dua bilangan berikutnya yang tepat adalah...',
    opts: ['48, 30', '64, 30', '64, 35', '56, 30', '48, 35'],
    ans: 'B',
    exp: 'Pola suku ganjil (×2): 4, 8, 16, 32 → 64. Pola suku genap (+5): 10, 15, 20, 25 → 30. Jadi dua bilangan berikutnya adalah 64, 30.',
    ref: 'BintangCASN HOTS TIU - Deret Dua Pola',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'HARD',
    q: 'Rata-rata nilai ujian 20 peserta kelas A adalah 78. Ketika nilai 5 peserta baru digabungkan, rata-rata keseluruhan naik menjadi 80. Rata-rata nilai dari 5 peserta baru tersebut adalah...',
    opts: ['84', '86', '88', '90', '92'],
    ans: 'C',
    exp: 'Total nilai 20 peserta = 20 × 78 = 1.560. Total nilai 25 peserta = 25 × 80 = 2.000. Selisih (total 5 peserta baru) = 2.000 − 1.560 = 440. Rata-rata 5 peserta baru = 440 / 5 = 88.',
    ref: 'BintangCASN HOTS TIU - Statistika Gabungan',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'MEDIUM',
    q: 'Sebuah arsip digital berukuran 240 MB diunduh dengan kecepatan stabil 2 MB/detik selama 40 detik pertama, kemudian jaringan melambat menjadi 1 MB/detik hingga selesai. Total waktu yang dibutuhkan untuk mengunduh seluruh arsip tersebut adalah...',
    opts: ['160 detik', '180 detik', '200 detik', '220 detik', '240 detik'],
    ans: 'C',
    exp: 'Dalam 40 detik pertama terunduh 40 × 2 = 80 MB. Sisa ukuran = 240 − 80 = 160 MB. Dengan kecepatan 1 MB/detik, waktu sisa = 160 detik. Total waktu = 40 + 160 = 200 detik.',
    ref: 'BintangCASN HOTS TIU - Aritmetika Terapan',
  },
  {
    sub: 'Kemampuan Verbal',
    diff: 'MEDIUM',
    q: 'ANALISIS : KEPUTUSAN = ... : ... Pasangan kata yang memiliki hubungan analogi paling sejajar adalah...',
    opts: [
      'DIAGNOSIS : PENGOBATAN',
      'KERTAS : PENA',
      'MEJA : KURSI',
      'HUJAN : PAYUNG',
      'PINTU : KUNCI',
    ],
    ans: 'A',
    exp: 'Analisis dilakukan sebagai dasar untuk mengambil keputusan, sebagaimana diagnosis dilakukan dokter sebagai dasar untuk menentukan pengobatan.',
    ref: 'BintangCASN HOTS TIU - Analogi Verbal',
  },
  {
    sub: 'Kemampuan Verbal',
    diff: 'HARD',
    q: 'Semua dokumen rahasia disimpan dalam brankas digital terenkripsi. Beberapa laporan audit adalah dokumen rahasia. Namun, tidak ada dokumen publik yang disimpan dalam brankas digital terenkripsi. Berdasarkan pernyataan tersebut, manakah simpulan yang paling tepat?',
    opts: [
      'Semua laporan audit bukan dokumen publik',
      'Beberapa laporan audit bukan dokumen publik',
      'Semua dokumen rahasia adalah laporan audit',
      'Beberapa dokumen publik disimpan dalam brankas digital',
      'Tidak ada laporan audit yang bersifat rahasia',
    ],
    ans: 'B',
    exp: 'Sebagian laporan audit = dokumen rahasia → disimpan dalam brankas terenkripsi. Karena tidak ada dokumen publik di brankas tersebut, maka sebagian laporan audit itu pasti bukan dokumen publik.',
    ref: 'BintangCASN HOTS TIU - Penalaran Silogisme',
  },
];

const HOTS_TKP = [
  {
    sub: 'Pelayanan Publik',
    diff: 'HARD',
    q: 'Saat jam layanan hampir tutup, datang seorang warga penyandang disabilitas dari desa terpencil untuk mengurus dokumen mendesak, namun satu berkas fotokopi KTP miliknya tertinggal sementara ia sudah membawa KTP asli dan dokumen pendukung lengkap. Antrean loket lain sudah kosong. Sikap paling tepat yang Anda lakukan adalah...',
    opts: [
      'Memintanya kembali esok hari karena persyaratan fotokopi tidak lengkap sesuai daftar cek',
      'Membantu memfotokopikan KTP aslinya menggunakan mesin kantor atau memverifikasi langsung via data kependudukan, lalu memproses permohonannya hari itu juga',
      'Menerima berkasnya tetapi menunda pemrosesan hingga minggu depan',
      'Menyuruhnya mencari tempat fotokopi di luar kantor terlebih dahulu meski layanan hampir tutup',
      'Menjelaskan secara sopan bahwa aturan tidak bisa ditawar sama sekali dalam kondisi apa pun',
    ],
    weights: [2, 5, 3, 4, 1],
    exp: 'Pelayanan publik prima (berorientasi solusi & inklusif terhadap kelompok rentan) menuntut ASN membantu menyelesaikan kendala administratif ringan jika dokumen asli sudah sah, bukan mempersulit warga.',
  },
  {
    sub: 'Pelayanan Publik',
    diff: 'HARD',
    q: 'Sistem antrean daring di unit kerja Anda mengalami gangguan selama 30 menit sehingga warga yang sudah mendaftar online dan warga yang datang langsung saling berebut giliran dan mulai berdebat keras. Sebagai petugas layanan, tindakan terbaik Anda adalah...',
    opts: [
      'Mematikan loket sementara dan meminta seluruh warga menunggu di luar sampai sistem pulih',
      'Segera menenangkan kedua pihak dengan sopan, membuka pencatatan antrean manual berbasis bukti daftar online dan jam datang, serta memberi estimasi waktu layanan',
      'Mendahulukan warga yang datang langsung karena sistem online sedang error',
      'Melayani siapa saja yang suaranya paling keras agar keributan cepat berhenti',
      'Menyerahkan penanganan sepenuhnya kepada petugas keamanan tanpa memberi penjelasan teknis',
    ],
    weights: [2, 5, 3, 1, 4],
    exp: 'Poin 5 menggabungkan kendali situasi, empati komunikasi publik, keadilan antrean (mengakui bukti pendaftaran online maupun kedatangan manual), dan transparansi estimasi.',
  },
  {
    sub: 'Pelayanan Publik',
    diff: 'MEDIUM',
    q: 'Seorang pemohon layanan mengirimkan pesan keluhan bernada tinggi di kanal pengaduan resmi karena berkasnya terlambat 2 hari dari standar waktu pelayanan akibat kendala verifikasi antarunit. Langkah Anda sebagai penanggung jawab pengaduan adalah...',
    opts: [
      'Meminta maaf secara profesional, menelusuri posisi berkas saat itu juga, memberi kepastian tanggal selesai, dan memantau hingga tuntas',
      'Menjelaskan bahwa keterlambatan bukan kesalahan unit Anda melainkan unit lain',
      'Mengirimkan balasan template otomatis bahwa laporan sedang diproses',
      'Menghapus komentar tersebut jika mengandung kata-kata kasar',
      'Menunggu laporan selesai dulu baru menghubungi pemohon minggu depan',
    ],
    weights: [5, 2, 3, 1, 4],
    exp: 'Standar layanan publik menuntut akuntabilitas, empati tanpa menyalahkan unit lain, penelusuran aktif, dan kepastian penyelesaian.',
  },
  {
    sub: 'Jejaring Kerja',
    diff: 'HARD',
    q: 'Anda ditunjuk menjadi ketua tim lintas bidang untuk menyusun laporan evaluasi tahunan. Dua hari sebelum batas waktu, salah satu anggota dari bidang lain belum mengirim datanya karena sedang menangani kegiatan mendadak di luar kota. Tindakan paling efektif yang Anda lakukan adalah...',
    opts: [
      'Melaporkannya langsung kepada pimpinan agar yang bersangkutan diberi sanksi disiplin',
      'Menghubunginya secara proaktif untuk menanyakan kendala, menawarkan bantuan koordinasi dengan staf cadangan di bidangnya, dan menyusun kerangka laporan terlebih dahulu',
      'Mengumpulkan laporan tanpa data bidang tersebut dan menulis catatan bahwa datanya kosong',
      'Menunda pengumpulan laporan melewati tenggat waktu sampai semua data lengkap',
      'Mengerjakan seluruh data bidang tersebut sendirian berdasarkan perkiraan',
    ],
    weights: [2, 5, 3, 3, 1],
    exp: 'Jejaring kerja efektif mengutamakan komunikasi kolaboratif, mencari jalur solusi bersama (staf cadangan/delegasi), dan menjaga target waktu tim.',
  },
  {
    sub: 'Jejaring Kerja',
    diff: 'HARD',
    q: 'Dalam rapat koordinasi lintas instansi, usulan program Anda mendapat kritik tajam dari perwakilan instansi mitra karena dianggap tumpang tindih dengan program mereka. Sikap Anda yang paling konstruktif adalah...',
    opts: [
      'Mempertahankan seluruh rancangan tanpa perubahan karena sudah disetujui atasan Anda',
      'Mendengarkan kritik dengan terbuka, memetakan titik irisan program bersama mitra, dan menyepakati pembagian peran yang saling melengkapi',
      'Menarik seluruh usulan Anda agar rapat tidak memanas',
      'Menyampaikan bahwa instansi Anda memiliki dasar hukum lebih tinggi',
      'Menunda pembahasan sampai pimpinan kedua instansi bertemu terpisah',
    ],
    weights: [2, 5, 3, 1, 4],
    exp: 'Sinergi antarinstansi menuntut keterbukaan terhadap masukan dan kemampuan mengintegrasikan program agar tidak tumpang tindih.',
  },
  {
    sub: 'Jejaring Kerja',
    diff: 'MEDIUM',
    q: 'Anda baru saja dimutasi ke unit kerja baru yang pola kerjanya sangat cepat dan menggunakan aplikasi kolaborasi yang belum pernah Anda pakai sebelumnya. Langkah pertama Anda adalah...',
    opts: [
      'Mempelajari panduan aplikasi secara mandiri, bertanya kepada rekan yang berpengalaman, dan langsung mempraktikkannya pada tugas harian',
      'Menunggu jadwal pelatihan resmi dari bagian kepegawaian bulan depan',
      'Meminta rekan kerja mengerjakan bagian input aplikasi sementara Anda mengerjakan versi manualnya',
      'Mengusulkan agar unit kembali memakai cara manual yang lebih mudah',
      'Mengamati saja selama dua minggu pertama sebelum mulai bekerja aktif',
    ],
    weights: [5, 3, 2, 1, 2],
    exp: 'Kemampuan beradaptasi dan membangun relasi kerja positif di lingkungan baru ditunjukkan dengan inisiatif belajar cepat dan berkolaborasi aktif.',
  },
  {
    sub: 'Sosial Budaya',
    diff: 'HARD',
    q: 'Anda ditempatkan di daerah dengan tradisi musyawarah adat yang sangat kuat. Saat menyosialisasikan program digitalisasi layanan desa, sebagian tokoh masyarakat khawatir sistem baru akan menggeser peran forum warga. Pendekatan terbaik Anda adalah...',
    opts: [
      'Menegaskan bahwa program pusat wajib dijalankan tanpa perlu persetujuan forum warga',
      'Berdialog dengan tokoh masyarakat secara santun, menjelaskan bahwa sistem digital hanya alat bantu administrasi sementara keputusan tetap melalui musyawarah warga',
      'Membatalkan program digitalisasi di desa tersebut agar tidak terjadi penolakan',
      'Menyosialisasikan program hanya kepada kalangan pemuda yang melek teknologi',
      'Meminta aparat kecamatan menekan tokoh adat agar segera menyetujui',
    ],
    weights: [2, 5, 1, 3, 1],
    exp: 'Kepekaan sosial budaya menuntut ASN menghormati kearifan lokal dan merangkul tokoh masyarakat dengan komunikasi persuasif.',
  },
  {
    sub: 'Sosial Budaya',
    diff: 'HARD',
    q: 'Di ruang kerja bersama, terjadi ketegangan kecil karena perbedaan kebiasaan saat jam istirahat dan perayaan hari besar antarpegawai berbeda latar belakang budaya. Sebagai bagian dari tim kerja, sikap Anda adalah...',
    opts: [
      'Memilih diam dan berpihak pada kelompok yang budayanya sama dengan Anda',
      'Mengajak rekan-rekan berdiskusi santai untuk menyepakati tata tertib ruang bersama yang saling menghormati tanpa menyinggung tradisi siapa pun',
      'Meminta atasan memisahkan ruangan pegawai berdasarkan latar belakang',
      'Menyindir kelompok yang dianggap mengganggu di grup percakapan kantor',
      'Menghindari interaksi dengan seluruh rekan kerja agar tidak terlibat konflik',
    ],
    weights: [1, 5, 2, 1, 3],
    exp: 'Menjaga harmoni keberagaman dilakukan melalui dialog yang setara, saling menghormati, dan kesepakatan bersama.',
  },
  {
    sub: 'Sosial Budaya',
    diff: 'MEDIUM',
    q: 'Seorang rekan kerja yang baru pindah dari luar daerah tampak canggung dan sering makan siang sendirian karena belum terbiasa dengan bahasa pergaulan setempat. Tindakan Anda adalah...',
    opts: [
      'Menyapanya ramah, mengajaknya bergabung makan siang bersama, dan menggunakan bahasa Indonesia agar ia merasa diterima',
      'Membiarkannya beradaptasi sendiri seiring berjalannya waktu',
      'Menunggu ia menyapa terlebih dahulu baru merespons',
      'Tetap berbicara bahasa daerah di dekatnya agar ia cepat belajar',
      'Mengajaknya berbicara hanya jika ada urusan pekerjaan mendesak',
    ],
    weights: [5, 3, 3, 2, 2],
    exp: 'Sikap inklusif, empati, dan penggunaan bahasa pemersatu membangun lingkungan kerja yang harmonis.',
  },
  {
    sub: 'Teknologi Informasi dan Komunikasi',
    diff: 'HARD',
    q: 'Anda menerima email yang mengatasnamakan admin sistem kepegawaian berisi tautan pembaruan data gaji dengan batas waktu 1 jam. Setelah diamati, alamat pengirim menggunakan domain gratisan dan meminta Anda memasukkan password akun SSO instansi. Tindakan paling tepat adalah...',
    opts: [
      'Segera mengisi tautan tersebut agar tunjangan tidak tertunda',
      'Tidak mengklik tautan, memverifikasi keasliannya ke unit IT resmi, dan mengingatkan rekan kerja agar waspada terhadap phishing',
      'Meneruskan email tersebut ke grup WhatsApp kantor untuk menanyakan apakah ada yang sudah mengisi',
      'Membalas email tersebut dengan menanyakan identitas pengirim',
      'Mengabaikannya saja tanpa melapor ke tim keamanan informasi instansi',
    ],
    weights: [1, 5, 2, 2, 3],
    exp: 'Literasi keamanan siber ASN (TIK): tidak mengklik tautan mencurigakan, tidak meneruskan link phishing ke grup, dan melapor ke unit IT resmi untuk melindungi data instansi.',
  },
  {
    sub: 'Teknologi Informasi dan Komunikasi',
    diff: 'HARD',
    q: 'Untuk mempercepat pengiriman laporan proyek, seorang rekan menyarankan mengunggah dokumen internal berisi data NIK warga ke layanan AI publik gratis agar cepat dirangkum. Sikap Anda adalah...',
    opts: [
      'Setuju karena mempercepat pekerjaan dan hasilnya rapi',
      'Menolak secara santun dan menjelaskan risiko kebocoran data pribadi warga, lalu menyarankan pengolahan data tetap dilakukan di perangkat/sistem internal instansi',
      'Mengunggah dokumen setelah menghapus nama file-nya saja',
      'Membiarkan rekan tersebut melakukannya asalkan tidak memakai akun Anda',
      'Meminta izin lisan kepada sesama staf tanpa melibatkan aturan perlindungan data',
    ],
    weights: [1, 5, 2, 2, 3],
    exp: 'Pemanfaatan TIK harus tetap mematuhi prinsip perlindungan data pribadi (UU PDP) dan keamanan informasi instansi.',
  },
  {
    sub: 'Teknologi Informasi dan Komunikasi',
    diff: 'MEDIUM',
    q: 'Instansi Anda beralih dari arsip fisik ke sistem manajemen dokumen berbasis cloud internal. Beberapa pegawai senior mengeluhkan kesulitan menamai dan mengelompokkan folder digital. Tindakan Anda yang paling bermanfaat adalah...',
    opts: [
      'Membuat panduan ringkas bergambar langkah demi langkah serta meluangkan waktu mendampingi mereka saat praktik',
      'Menyarankan mereka meminta staf magang melakukan seluruh unggahan',
      'Menyampaikan bahwa semua pegawai wajib bisa sendiri karena sudah ada surat edaran',
      'Mengerjakan seluruh arsip milik mereka setiap hari tanpa mengajari caranya',
      'Membiarkan mereka tetap menyimpan arsip di flashdisk pribadi',
    ],
    weights: [5, 2, 2, 3, 1],
    exp: 'Berbagi pengetahuan teknis melalui panduan sederhana dan pendampingan mendorong adopsi TIK yang merata dan berkelanjutan.',
  },
  {
    sub: 'Profesionalisme',
    diff: 'HARD',
    q: 'Pada pukul 16.45 (15 menit sebelum jam pulang), pimpinan meminta revisi data presentasi yang akan dipakai rapat dengan kementerian keesokan paginya pukul 08.00. Di sisi lain, Anda sudah berjanji menjemput anggota keluarga yang sebenarnya masih bisa diatur dengan transportasi daring. Sikap Anda yang paling profesional adalah...',
    opts: [
      'Menolak tugas tersebut karena sudah mendekati jam pulang kerja',
      'Mengomunikasikan rencana keluarga secara tenang (mengatur alternatif penjemputan) dan menyelesaikan revisi data tersebut dengan teliti hingga tuntas',
      'Mengirimkan data lama tanpa revisi agar bisa pulang tepat waktu',
      'Mengerjakan seadanya dalam 10 menit tanpa memeriksa ulang keakuratan angka',
      'Melimpahkan revisi sepenuhnya kepada staf junior yang baru masuk minggu lalu',
    ],
    weights: [1, 5, 1, 2, 3],
    exp: 'Profesionalisme menuntut tanggung jawab terhadap kualitas pekerjaan mendesak dan kemampuan mengelola prioritas dengan bijak.',
  },
  {
    sub: 'Profesionalisme',
    diff: 'HARD',
    q: 'Anda menyadari bahwa laporan kinerja yang sudah Anda kirim ke atasan kemarin sore ternyata mengandung kesalahan rumus pada salah satu tabel ringkasan, meskipun atasan belum menyadarinya. Tindakan yang paling tepat adalah...',
    opts: [
      'Diam saja berharap atasan tidak memeriksa bagian tabel tersebut',
      'Segera menghubungi atasan secara jujur, menjelaskan letak kekeliruan rumus, dan langsung mengirimkan versi koreksi yang sudah diverifikasi ulang',
      'Menunggu hingga rapat pembahasan minggu depan baru memperbaikinya',
      'Menyalahkan aplikasi pengolah angka yang tiba-tiba berubah format',
      'Mengganti file di folder bersama secara diam-diam tanpa memberi tahu atasan',
    ],
    weights: [1, 5, 3, 1, 3],
    exp: 'Profesionalisme dan akuntabilitas berarti mengakui kekeliruan secara proaktif, transparan, dan segera memperbaikinya sebelum berdampak pada keputusan pimpinan.',
  },
  {
    sub: 'Profesionalisme',
    diff: 'MEDIUM',
    q: 'Ketika menghadapi tugas baru dengan target waktu ketat dan standar kualitas tinggi yang belum pernah Anda tangani sebelumnya, sikap Anda adalah...',
    opts: [
      'Memecah pekerjaan menjadi tahapan terukur, mempelajari referensi proyek serupa, dan berkoordinasi dengan atasan bila ada titik kritis',
      'Mengerjakannya dengan tempo santai karena yakin bisa selesai di hari terakhir',
      'Meminta tugas tersebut dipindahkan ke rekan lain yang lebih senior',
      'Menurunkan standar ketelitian demi mengejar kecepatan semata',
      'Menunggu instruksi rinci setiap jam sebelum mengambil langkah kerja',
    ],
    weights: [5, 2, 2, 2, 3],
    exp: 'Perencanaan terukur, kemauan belajar, dan komunikasi proaktif merupakan ciri ASN profesional.',
  },
  {
    sub: 'Anti-Radikalisme',
    diff: 'HARD',
    q: 'Di grup percakapan tidak resmi antarpegawai, seorang anggota membagikan artikel yang mengajak menolak kebijakan pemerintah pusat dengan dalih ideologi tertentu dan menyebut konstitusi negara tidak perlu dipatuhi. Sebagai ASN, respons Anda yang paling tepat adalah...',
    opts: [
      'Ikut menyebarkan ke grup lain untuk melihat reaksi pegawai lain',
      'Tidak menyebarkan ulang, mengingatkan secara bijak di forum tersebut mengenai netralitas dan sumpah setia ASN pada Pancasila/UUD 1945, serta melaporkan indikasi radikalisme sesuai mekanisme internal',
      'Langsung memaki pengirim artikel di depan seluruh anggota grup',
      'Keluar dari grup tanpa mengambil langkah apa pun',
      'Mengomentari dengan emoji tertawa agar suasana tidak canggung',
    ],
    weights: [1, 5, 2, 3, 2],
    exp: 'ASN wajib menjaga komitmen terhadap Pancasila dan UUD 1945, bersikap tenang namun tegas menolak narasi anti-konstitusi, serta melaporkannya melalui saluran resmi pembinaan pegawai.',
  },
  {
    sub: 'Anti-Radikalisme',
    diff: 'HARD',
    q: 'Seorang rekan kerja mulai menunjukkan sikap eksklusif, menolak bekerja sama dengan rekan lain yang berbeda keyakinan dalam satu tim proyek, dan menyebut kerja sama lintas keyakinan dilarang. Tindakan paling bijak yang Anda lakukan adalah...',
    opts: [
      'Mengabulkan permintaannya dengan memisahkan tim berdasarkan keyakinan',
      'Mengajak berdialog secara persuasif tentang profesionalisme dan nilai kebangsaan ASN yang melayani semua golongan, serta berkonsultasi dengan atasan/unit pembinaan bila sikap tersebut mengganggu kinerja layanan',
      'Mengucilkannya dari seluruh kegiatan kantor tanpa komunikasi',
      'Mengunggah sikap rekan tersebut ke media sosial pribadi agar viral',
      'Membiarkan proyek terbengkalai sampai ia berubah pikiran sendiri',
    ],
    weights: [1, 5, 2, 1, 2],
    exp: 'Penanganan indikasi intoleransi/eksklusivisme di birokrasi dilakukan secara persuasif, menjaga profesionalisme kerja tim, dan melapor berjenjang jika mengganggu tugas pelayanan.',
  },
  {
    sub: 'Anti-Radikalisme',
    diff: 'MEDIUM',
    q: 'Sebuah organisasi luar kantor mengundang Anda mengisi acara diskusi, namun dari materi undangannya terlihat mengarah pada penggalangan opini untuk mengganti sistem negara dengan paham ekstrem. Sikap Anda adalah...',
    opts: [
      'Menolak undangan tersebut secara tegas namun sopan dan melaporkannya kepada atasan sebagai bentuk kewaspadaan dini',
      'Tetap hadir sebagai pembicara dengan alasan menghormati kebebasan berpendapat',
      'Menghadiri acara secara diam-diam tanpa memakai seragam dinas',
      'Menyebarkan undangan acara tersebut ke sesama ASN di instansi lain',
      'Menerima undangan hanya jika honornya besar',
    ],
    weights: [5, 2, 1, 1, 1],
    exp: 'Kewaspadaan dini dan penolakan tegas terhadap kegiatan yang bertentangan dengan dasar negara merupakan kewajiban setiap ASN.',
  },
  {
    sub: 'Pelayanan Publik',
    diff: 'HARD',
    q: 'Anda menemukan bahwa formulir pendaftaran layanan di situs web instansi menggunakan istilah hukum yang sangat rumit sehingga banyak warga gagal mengisi dan harus bolak-balik ke kantor. Langkah inovatif terbaik Anda adalah...',
    opts: [
      'Menyusun usulan penyederhanaan bahasa formulir disertai contoh pengisian dan panduan singkat untuk diajukan kepada pimpinan unit',
      'Membiarkannya karena istilah tersebut sudah dipakai sejak lima tahun lalu',
      'Membuka jasa pengisian formulir berbayar di luar jam kerja',
      'Menyalahkan tingkat literasi pemohon yang kurang teliti membaca',
      'Menghapus seluruh formulir online dan mewajibkan warga datang langsung',
    ],
    weights: [5, 2, 1, 1, 2],
    exp: 'Inovasi pelayanan publik berfokus pada kemudahan pengguna (user-centric) sesuai prosedur perbaikan berkelanjutan.',
  },
  {
    sub: 'Profesionalisme',
    diff: 'HARD',
    q: 'Dalam proses seleksi pengadaan barang, seorang kenalan lama menawari Anda komisi jika bersedia membocorkan perkiraan harga referensi sebelum pengumuman resmi. Respons Anda yang paling berintegritas dan profesional adalah...',
    opts: [
      'Menolak tegas tawaran tersebut, menjaga kerahasiaan dokumen pengadaan, dan melaporkan upaya suap/intervensi itu kepada atasan atau unit pengendalian gratifikasi',
      'Memberikan kisaran angka secara samar agar tidak melanggar aturan tertulis',
      'Menolak tawaran namun tetap menjanjikan bantuan pada tahap evaluasi',
      'Meminta kenalan tersebut menghubungi rekan panitia lain saja',
      'Diam saja tanpa menolak jelas agar hubungan pertemanan tidak rusak',
    ],
    weights: [5, 1, 1, 1, 2],
    exp: 'Integritas dan profesionalisme dalam pengadaan barang/jasa menuntut penolakan tegas atas suap, menjaga kerahasiaan data, dan pelaporan upaya intervensi.',
  },
];

async function seedHotsQuestions() {
  const categories = await QuestionCategory.findAll();
  const catByCode = Object.fromEntries(categories.map((c) => [c.code, c]));

  const subcategories = await QuestionSubcategory.findAll();
  const subByKey = Object.fromEntries(
    subcategories.map((s) => [`${s.category_id}:${s.name.toLowerCase()}`, s])
  );

  const tx = await sequelize.transaction();
  try {
    let inserted = 0;

    async function ensureSubcategory(catId, subName) {
      const key = `${catId}:${subName.toLowerCase()}`;
      if (subByKey[key]) return subByKey[key];
      const [created] = await QuestionSubcategory.findOrCreate({
        where: { category_id: catId, name: subName },
        defaults: { category_id: catId, name: subName },
        transaction: tx,
      });
      subByKey[key] = created;
      return created;
    }

    async function insertBatch(catCode, items, isTkp = false) {
      const cat = catByCode[catCode];
      if (!cat) return;
      for (const item of items) {
        const whereClause = item.img
          ? { category_id: cat.id, image_url: item.img }
          : { category_id: cat.id, question_text: item.q };
        const existing = await Question.findOne({
          where: whereClause,
          transaction: tx,
        });
        if (existing) {
          if (item.img && existing.image_url !== item.img) {
            await existing.update({ image_url: item.img }, { transaction: tx });
          }
          continue;
        }

        const sub = await ensureSubcategory(cat.id, item.sub);
        const qRow = await Question.create(
          {
            category_id: cat.id,
            subcategory_id: sub.id,
            difficulty: item.diff || 'HARD',
            question_text: item.q,
            image_url: item.img || null,
            explanation: item.exp,
            reference_source: item.ref || `BintangCASN HOTS ${catCode} 2026`,
            tags: `HOTS,${item.sub}${item.img ? ',GAMBAR' : ''}`,
            is_active: true,
            review_status: 'APPROVED',
            usage_count: 0,
          },
          { transaction: tx }
        );

        const labels = ['A', 'B', 'C', 'D', 'E'];
        const optionsPayload = labels.map((lbl, idx) => ({
          question_id: qRow.id,
          option_label: lbl,
          option_text: item.opts[idx],
          is_correct: isTkp ? item.weights[idx] === 5 : item.ans === lbl,
          weight: isTkp ? item.weights[idx] : item.ans === lbl ? 5 : 0,
        }));
        await QuestionOption.bulkCreate(optionsPayload, { transaction: tx });
        inserted++;
      }
    }

    await insertBatch('TWK', HOTS_TWK, false);
    await insertBatch('TIU', [...HOTS_TIU, ...extraPngQuestions], false);
    await insertBatch('TKP', HOTS_TKP, true);

    await tx.commit();
    console.log(`HOTS & Image question bank verified (${inserted} new questions inserted).`);
    return inserted;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

if (require.main === module) {
  sequelize
    .authenticate()
    .then(() => seedHotsQuestions())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('seedHotsQuestions failed:', err);
      process.exit(1);
    });
}

module.exports = { seedHotsQuestions, HOTS_TWK, HOTS_TIU, HOTS_TKP };
